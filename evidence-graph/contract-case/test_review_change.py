"""Exercise the local revisor with contracts and test evidence outside Stripe."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


HERE = Path(__file__).resolve().parent
ORDERS = HERE / 'examples/orders'


class ReviewChangeTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.before = ORDERS / 'before.json'
        self.after = ORDERS / 'after.json'

    def record_test(self, revision):
        run = subprocess.run([sys.executable, '-B', str(ORDERS / 'run_test.py'), revision],
                             cwd=self.root, check=True, capture_output=True, encoding='utf-8')
        return json.loads(run.stdout)

    def run_review(self, evidence=None, *, field='customer_id', output='json'):
        arguments = [
            sys.executable, '-B', '-X', 'utf8=0', str(HERE / 'review_change.py'),
            '--before', str(self.before), '--after', str(self.after),
            '--method', 'get', '--endpoint', '/orders/{id}', '--field', field, '--format', output,
        ]
        if evidence is not None:
            path = self.root / 'resultado-edição.json'
            path.write_text(json.dumps(evidence), encoding='utf-8')
            arguments.extend(['--evidence', str(path)])
        return subprocess.run(arguments, cwd=self.root, capture_output=True, encoding='utf-8', timeout=10)

    def report(self, evidence=None):
        run = self.run_review(evidence)
        self.assertEqual(run.returncode, 0, run.stderr)
        return json.loads(run.stdout)

    def test_regression_matches_recorded_baseline_and_changed_contract(self):
        before_inputs = self.before.read_bytes(), self.after.read_bytes()
        report = self.report(self.record_test('legacy'))
        self.assertEqual(report['change'], 'RESPONSE_FIELD_REMOVED')
        self.assertEqual(report['consumer_assessment'], 'REGRESSION_CONFIRMED')
        self.assertTrue(report['contracts']['before']['field_declared'])
        self.assertFalse(report['contracts']['after']['field_declared'])
        self.assertEqual(report['recorded_test']['after']['outcome'], 'failed')
        self.assertEqual(before_inputs, (self.before.read_bytes(), self.after.read_bytes()))
        self.assertNotIn(str(ORDERS), json.dumps(report))
        self.assertEqual(sorted(path.name for path in self.root.iterdir()), ['resultado-edição.json'])

    def test_adapted_integration_passes_the_selected_scenario(self):
        report = self.report(self.record_test('adapted'))
        self.assertEqual(report['consumer_assessment'], 'NO_REGRESSION_OBSERVED')
        self.assertEqual(report['recorded_test']['revision'], 'adapted')
        self.assertEqual(report['recorded_test']['after']['outcome'], 'passed')

    def test_missing_or_unexecuted_test_leaves_impact_undetermined(self):
        self.assertEqual(self.report()['consumer_assessment'], 'INSUFFICIENT_EVIDENCE')
        test = self.record_test('legacy')
        test['after']['outcome'] = 'not_run'
        self.assertEqual(self.report(test)['consumer_assessment'], 'INSUFFICIENT_EVIDENCE')

    def test_failure_before_change_is_not_classified_as_regression(self):
        test = self.record_test('legacy')
        test['before']['outcome'] = 'failed'
        self.assertEqual(self.report(test)['consumer_assessment'], 'INSUFFICIENT_EVIDENCE')

    def test_mismatched_contract_or_scope_retains_the_record_without_using_it(self):
        test = self.record_test('legacy')
        test['after']['contract_sha256'] = '0' * 64
        mismatched = self.report(test)
        self.assertEqual(mismatched['consumer_assessment'], 'INSUFFICIENT_EVIDENCE')
        self.assertIn('hashes', mismatched['reason'])
        self.assertEqual(mismatched['recorded_test']['after']['outcome'], 'failed')
        test = self.record_test('legacy')
        test['scope']['field'] = ['irrelevant']
        self.assertEqual(self.report(test)['consumer_assessment'], 'INSUFFICIENT_EVIDENCE')

    def test_rejects_a_field_that_remains_in_the_contract(self):
        run = self.run_review(field='id')
        self.assertEqual(run.returncode, 2)
        self.assertEqual(run.stdout, '')
        self.assertIn('ausente no objeto posterior', run.stderr)

    def test_rejects_malformed_evidence(self):
        run = self.run_review({'schema_version': 'unsupported'})
        self.assertEqual(run.returncode, 2)
        self.assertIn('eg-consumer-test/v1', run.stderr)
        self.assertEqual(run.stdout, '')

    def test_preserves_optional_ci_run_reference_in_both_formats(self):
        test = self.record_test('legacy')
        self.assertNotIn('run_url', self.report(test)['recorded_test']['source'])
        url = 'https://github.com/example/orders/actions/runs/123'
        test['run_url'] = url
        report = self.report(test)
        self.assertEqual(report['recorded_test']['source']['run_url'], url)
        self.assertEqual(report['consumer_assessment'], 'REGRESSION_CONFIRMED')
        rendered = self.run_review(test, output='markdown')
        self.assertEqual(rendered.returncode, 0, rendered.stderr)
        self.assertIn(f'<{url}>', rendered.stdout)

    def test_rejects_ci_run_references_unsuitable_for_sharing(self):
        test = self.record_test('legacy')
        for url in (None, 'http://example.org/run', 'https://user@example.org/run',
                    'https://example.org/run?token=example', 'https://example.org/run#fragment',
                    'https://example.org/run>'):
            with self.subTest(url=url):
                test['run_url'] = url
                run = self.run_review(test)
                self.assertEqual(run.returncode, 2)
                self.assertEqual(run.stdout, '')

    def test_markdown_presents_source_names_and_limits(self):
        run = self.run_review(self.record_test('legacy'), output='markdown')
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertIn('Regressão confirmada no cenário testado', run.stdout)
        self.assertIn('resultado-edição.json', run.stdout)
        self.assertIn('SHA-256', run.stdout)
        self.assertIn('Alcance da conclusão', run.stdout)


if __name__ == '__main__':
    unittest.main()
