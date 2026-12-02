"""Run the synthetic order consumer against both versions of the fixture."""
import argparse
import hashlib
import json
from pathlib import Path


def run(revision):
    versions = Path(__file__).resolve().parent
    expected = 'customer-01'
    payloads = {
        'before': {'id': 'order-01', 'customer_id': expected},
        'after': {'id': 'order-01', 'buyer_id': expected},
    }
    checks = {}
    for stage, payload in payloads.items():
        customer_id = payload.get('customer_id')
        if revision == 'adapted':
            customer_id = payload.get('buyer_id', customer_id)
        checks[stage] = {
            'contract_sha256': hashlib.sha256((versions / f'{stage}.json').read_bytes()).hexdigest(),
            'outcome': 'passed' if customer_id == expected else 'failed',
        }
    return {
        'schema_version': 'eg-consumer-test/v1',
        'id': 'order-customer-association',
        'integration': 'synthetic-order-importer',
        'revision': revision,
        'expectation': 'O pedido continua associado a customer-01',
        'scope': {
            'method': 'GET', 'endpoint': '/orders/{id}', 'response_status': '200',
            'field': ['customer_id'],
        },
        **checks,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('revision', choices=('legacy', 'adapted'))
    print(json.dumps(run(parser.parse_args().revision), indent=2))
