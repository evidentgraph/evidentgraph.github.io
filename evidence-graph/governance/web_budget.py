"""Persistent admission limits for the public assistant using private Vercel Blob."""

from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from hmac import digest
from http.client import HTTPException
from ipaddress import IPv6Address, ip_address, ip_network
import json
import re
from time import monotonic, sleep
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import ProxyHandler, Request, build_opener
from uuid import uuid4

from serve import NoRedirect, unique_object


TOKEN = re.compile(r"vercel_blob_rw_([A-Za-z0-9]+)_[A-Za-z0-9_-]+")
VISITOR = re.compile(r"[0-9a-f]{64}")
MAX_REQUESTS = 10_000
MAX_LEDGER_BYTES = 800_000
MAX_ATTEMPTS = 6


class BudgetUnavailable(Exception):
    """The upstream model must not be called without a confirmed reservation."""


@dataclass(frozen=True)
class BudgetConfiguration:
    token: str = field(repr=False)
    store_id: str
    scope: str
    daily_limit: int
    monthly_limit: int
    visitor_daily_limit: int


def configuration_from_env(environment):
    token = environment.get("BLOB_READ_WRITE_TOKEN", "").strip()
    match = TOKEN.fullmatch(token)
    explicit_store = environment.get("BLOB_STORE_ID", "").strip().removeprefix("store_")
    store_id = match[1] if match else explicit_store
    if not re.fullmatch(r"[!-~]{1,4096}", token) or not re.fullmatch(r"[A-Za-z0-9]{1,63}", store_id):
        return None
    if explicit_store and explicit_store != store_id:
        return None
    raw_limits = (
        environment.get("EG_CHAT_DAILY_LIMIT", "40").strip(),
        environment.get("EG_CHAT_MONTHLY_LIMIT", "200").strip(),
        environment.get("EG_CHAT_VISITOR_DAILY_LIMIT", "6").strip(),
    )
    if not all(re.fullmatch(r"[1-9][0-9]{0,4}", value) for value in raw_limits):
        return None
    daily, monthly, visitor = map(int, raw_limits)
    if not visitor <= daily <= monthly <= MAX_REQUESTS:
        return None
    scope = environment.get("VERCEL_ENV", "development")
    if scope not in {"production", "preview", "development"}:
        return None
    return BudgetConfiguration(token, store_id, scope, daily, monthly, visitor)


def visitor_id(configuration, day, visitor):
    try:
        canonical = ip_address(visitor)
    except ValueError:
        canonical = None
    if isinstance(canonical, IPv6Address):
        canonical = canonical.ipv4_mapped or ip_network((canonical, 64), strict=False).network_address
    # A missing platform header gets a shared bucket with the same visitor limit.
    value = str(canonical) if canonical is not None else "unidentified"
    return digest(configuration.token.encode("ascii"), f"{day}/{value}".encode("utf-8"), "sha256").hex()


def count(value):
    return type(value) is int and 0 <= value <= MAX_REQUESTS


def validate_ledger(data, month):
    try:
        day = data["day"]
        monthly = data["monthly"]
        by_visitor = data["visitors"]
        if date.fromisoformat(day).isoformat() != day or day[:7] != month:
            raise ValueError
        if not count(monthly) or not isinstance(by_visitor, dict):
            raise ValueError
        if any(not VISITOR.fullmatch(key) or not count(value) or value == 0 for key, value in by_visitor.items()):
            raise ValueError
        if sum(by_visitor.values()) > monthly:
            raise ValueError
    except (KeyError, TypeError, ValueError) as error:
        raise BudgetUnavailable("Invalid quota ledger") from error
    return day, monthly, by_visitor


class BlobBudgetStore:
    """Vercel Blob wire protocol, using the SDK's uncached GET and conditional PUT."""

    def __init__(self, configuration, *, opener=None):
        self.authorization = f"Bearer {configuration.token}"
        self.store_id = configuration.store_id
        self.opener = opener or build_opener(ProxyHandler({}), NoRedirect())
        self.deadline = monotonic() + 4

    def open(self, request):
        timeout = min(2, self.deadline - monotonic())
        if timeout <= 0:
            raise BudgetUnavailable("Quota storage timed out")
        return self.opener.open(request, timeout=timeout)

    def read(self, key):
        url = f"https://{self.store_id}.private.blob.vercel-storage.com/{key}?cache=0"
        try:
            with self.open(Request(url, headers={"Authorization": self.authorization})) as response:
                version = response.headers.get("ETag")
                payload = response.read(MAX_LEDGER_BYTES + 1)
                if response.status != 200 or not version or len(payload) > MAX_LEDGER_BYTES:
                    raise BudgetUnavailable("Missing or unsupported quota version")
                return json.loads(payload, object_pairs_hook=unique_object), version
        except HTTPError as error:
            error.close()
            if error.code == 404:
                return None
            raise

    def write(self, key, data, version):
        headers = {
            "Authorization": self.authorization,
            "Content-Type": "application/json",
            "x-api-version": "13",
            "x-api-blob-request-id": str(uuid4()),
            "x-api-blob-request-attempt": "0",
            "x-vercel-blob-store-id": self.store_id,
            "x-vercel-blob-access": "private",
            "x-content-type": "application/json",
            "x-add-random-suffix": "0",
            "x-allow-overwrite": "0" if version is None else "1",
        }
        if version is not None:
            headers["x-if-match"] = version
        request = Request(
            f"https://vercel.com/api/blob/?{urlencode({'pathname': key})}",
            data=json.dumps(data, separators=(",", ":")).encode("utf-8"),
            headers=headers,
            method="PUT",
        )
        try:
            with self.open(request) as response:
                result = json.loads(response.read(4097))
                if response.status not in (200, 201) or result.get("pathname") != key:
                    raise BudgetUnavailable("Quota write was not confirmed")
                return True
        except HTTPError as error:
            with error:
                if error.code in (409, 412):
                    return False
                if error.code == 400 and version is not None:
                    try:
                        code = json.loads(error.read(4097)).get("error", {}).get("code")
                    except (ValueError, AttributeError):
                        code = None
                    if code == "precondition_failed":
                        return False
            # Blob can report competing first writers as a generic bad request.
            if error.code == 400 and version is None and self.read(key) is not None:
                return False
            raise


def reserve_request(configuration, visitor=None, *, now=None, store=None):
    """Reserve one request before contacting a provider. Reservations are final."""
    day = (now or datetime.now(UTC)).astimezone(UTC).date().isoformat()
    month = day[:7]
    key = f"evidentgraph/chat-quota/v1/{configuration.scope}/{month}.json"
    visitor_key = visitor_id(configuration, day, visitor)
    store = store if store is not None else BlobBudgetStore(configuration)
    try:
        for attempt in range(MAX_ATTEMPTS):
            snapshot = store.read(key)
            if snapshot is None:
                stored_day, monthly, by_visitor, version = day, 0, {}, None
            else:
                data, version = snapshot
                stored_day, monthly, by_visitor = validate_ledger(data, month)
            if stored_day > day:
                raise BudgetUnavailable("Quota ledger is ahead of the server clock")
            if stored_day < day:
                by_visitor = {}
            visitor_total = by_visitor.get(visitor_key, 0)
            if (
                monthly >= configuration.monthly_limit
                or sum(by_visitor.values()) >= configuration.daily_limit
                or visitor_total >= configuration.visitor_daily_limit
            ):
                return False
            next_ledger = {
                "day": day,
                "monthly": monthly + 1,
                "visitors": {**by_visitor, visitor_key: visitor_total + 1},
            }
            if store.write(key, next_ledger, version):
                return True
            sleep(0.01 * (attempt + 1))
    except (OSError, HTTPException, ValueError, TypeError, AttributeError, RecursionError) as error:
        raise BudgetUnavailable("Quota storage unavailable") from error
    raise BudgetUnavailable("Concurrent quota reservations exhausted the retry limit")
