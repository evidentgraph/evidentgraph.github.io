from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from datetime import UTC, datetime
from email.message import Message
from io import BytesIO
from threading import Barrier, Lock
from urllib.error import HTTPError
import json
import unittest

from web_budget import (
    BlobBudgetStore,
    BudgetUnavailable,
    configuration_from_env,
    reserve_request,
    visitor_id,
)


ENV = {
    "BLOB_READ_WRITE_TOKEN": "vercel_blob_rw_StoreID_example-token",
    "VERCEL_ENV": "production",
    "EG_CHAT_DAILY_LIMIT": "3",
    "EG_CHAT_MONTHLY_LIMIT": "4",
    "EG_CHAT_VISITOR_DAILY_LIMIT": "2",
}
NOW = datetime(2026, 12, 2, 15, 0, tzinfo=UTC)
KEY = "evidentgraph/chat-quota/v1/production/2026-12.json"


class MemoryStore:
    def __init__(self, *, concurrent_readers=0):
        self.snapshots = {}
        self.lock = Lock()
        self.first_reads = concurrent_readers
        self.barrier = Barrier(concurrent_readers) if concurrent_readers else None

    def read(self, key):
        with self.lock:
            snapshot = deepcopy(self.snapshots.get(key))
            synchronized = self.first_reads > 0
            if synchronized:
                self.first_reads -= 1
        if synchronized:
            self.barrier.wait(timeout=4)
        return snapshot

    def write(self, key, data, version):
        with self.lock:
            current = self.snapshots.get(key)
            existing = current[1] if current else None
            if version != existing:
                return False
            self.snapshots[key] = deepcopy(data), (existing or 0) + 1
            return True


class BlobResponse(BytesIO):
    def __init__(self, code, body, etag=None):
        super().__init__(body)
        self.status = code
        self.headers = Message()
        if etag:
            self.headers["ETag"] = etag


class ScriptedBlob:
    def __init__(self, *responses):
        self.responses = iter(responses)
        self.requests = []

    def open(self, request, *, timeout):
        self.requests.append(request)
        result = next(self.responses)
        if isinstance(result, int):
            raise HTTPError(request.full_url, result, "", Message(), BytesIO())
        return result


class BudgetTests(unittest.TestCase):
    def setUp(self):
        self.configuration = configuration_from_env(ENV)

    def test_defaults_invalid_configuration_and_hidden_credential(self):
        config = configuration_from_env({"BLOB_READ_WRITE_TOKEN": ENV["BLOB_READ_WRITE_TOKEN"]})
        self.assertEqual((config.daily_limit, config.monthly_limit, config.visitor_daily_limit), (40, 200, 6))
        self.assertNotIn(config.token, repr(config))
        for extra in (
            {"BLOB_READ_WRITE_TOKEN": "not-a-token"},
            {"BLOB_STORE_ID": "store_wRongStore"},
            {"VERCEL_ENV": "../../invalid"},
            {"EG_CHAT_MONTHLY_LIMIT": "2"},
            {"EG_CHAT_DAILY_LIMIT": "0"},
            {"EG_CHAT_VISITOR_DAILY_LIMIT": "2.5"},
        ):
            with self.subTest(extra=extra):
                self.assertIsNone(configuration_from_env({**ENV, **extra}))

    def test_explicit_store_id_supports_an_opaque_blob_token(self):
        config = configuration_from_env({**ENV, "BLOB_STORE_ID": "store_RawCode", "BLOB_READ_WRITE_TOKEN": "opaque.blob.token"})
        self.assertEqual(config.store_id, "RawCode")
        self.assertEqual(config.token, "opaque.blob.token")

    def test_visitor_limit_global_daily_and_monthly_rollover(self):
        store = MemoryStore()
        ask = lambda visitor, at=NOW: reserve_request(self.configuration, visitor, store=store, now=at)
        self.assertTrue(ask("192.0.2.1"))
        self.assertTrue(ask("::ffff:192.0.2.1"))
        self.assertFalse(ask("192.0.2.1"))
        self.assertTrue(ask("192.0.2.2"))
        self.assertFalse(ask("192.0.2.3"))
        self.assertEqual(store.snapshots[KEY][0]["monthly"], 3)
        self.assertTrue(ask("192.0.2.1", NOW.replace(day=3)))
        self.assertFalse(ask("192.0.2.3", NOW.replace(day=4)))
        self.assertTrue(ask("192.0.2.3", NOW.replace(year=2027, month=1)))

    def test_ipv6_prefix_and_missing_headers_share_their_own_buckets(self):
        day = NOW.date().isoformat()
        keys = [
            visitor_id(self.configuration, day, visitor)
            for visitor in ("2001:db8:2:3::1", "2001:db8:2:3:ffff::a", "2001:db8:2:4::1", None, "not-an-ip")
        ]
        self.assertEqual(keys[0], keys[1])
        self.assertNotEqual(keys[0], keys[2])
        self.assertEqual(keys[3], keys[4])
        self.assertEqual(len(keys[0]), 64)

    def test_concurrent_first_writers_cannot_exceed_the_daily_limit(self):
        store = MemoryStore(concurrent_readers=5)
        with ThreadPoolExecutor(max_workers=5) as workers:
            calls = list(workers.map(
                lambda n: reserve_request(self.configuration, f"192.0.2.{n}", store=store, now=NOW),
                range(1, 6),
            ))
        self.assertEqual(calls.count(True), 3)
        self.assertEqual(store.snapshots[KEY][0]["monthly"], 3)
        self.assertNotIn("192.0.2.", str(store.snapshots[KEY]))

    def test_invalid_ledger_and_storage_exception_fail_closed(self):
        store = MemoryStore()
        store.snapshots[KEY] = ({"day": NOW.date().isoformat(), "monthly": True, "visitors": {}}, 2)
        with self.assertRaises(BudgetUnavailable):
            reserve_request(self.configuration, store=store, now=NOW)
        missing_write = BlobBudgetStore(self.configuration, opener=ScriptedBlob(404, 503))
        with self.assertRaises(BudgetUnavailable):
            reserve_request(self.configuration, store=missing_write, now=NOW)

    def test_blob_create_and_update_use_the_official_wire(self):
        ledger = {"day": "2026-12-02", "monthly": 1, "visitors": {}}
        updated = json.dumps({"pathname": KEY}).encode()
        upstream = ScriptedBlob(
            404,
            BlobResponse(200, updated),
            BlobResponse(200, json.dumps(ledger).encode(), '"initial"'),
            412,
        )
        store = BlobBudgetStore(self.configuration, opener=upstream)
        self.assertIsNone(store.read(KEY))
        self.assertTrue(store.write(KEY, ledger, None))
        self.assertEqual(store.read(KEY), (ledger, '"initial"'))
        self.assertFalse(store.write(KEY, ledger, '"initial"'))
        before, creation, after, modification = upstream.requests
        self.assertEqual(before.full_url, f"https://StoreID.private.blob.vercel-storage.com/{KEY}?cache=0")
        self.assertEqual(before.full_url, after.full_url)
        self.assertEqual(before.get_header("Authorization"), f"Bearer {self.configuration.token}")
        self.assertEqual(creation.get_method(), "PUT")
        self.assertTrue(creation.full_url.startswith("https://vercel.com/api/blob/?pathname="))
        self.assertEqual(creation.get_header("X-vercel-blob-access"), "private")
        self.assertEqual(creation.get_header("X-allow-overwrite"), "0")
        self.assertEqual(modification.get_header("X-allow-overwrite"), "1")
        self.assertEqual(modification.get_header("X-if-match"), '"initial"')
        self.assertEqual(json.loads(creation.data), ledger)

    def test_blob_conflict_only_retries_an_ambiguous_create_if_file_exists(self):
        ledger = {"day": "2026-12-02", "monthly": 1, "visitors": {}}
        created = BlobResponse(200, json.dumps(ledger).encode(), '"first"')
        store = BlobBudgetStore(self.configuration, opener=ScriptedBlob(400, created))
        self.assertFalse(store.write(KEY, ledger, None))
        missing = BlobBudgetStore(self.configuration, opener=ScriptedBlob(400, 404))
        with self.assertRaises(HTTPError) as failed:
            missing.write(KEY, ledger, None)
        self.assertEqual(failed.exception.code, 400)
