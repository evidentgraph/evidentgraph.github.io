"""Review a documented field removal against an optional, recorded consumer test."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import sys

from build_case import field_at, https_url, load_json, sha, validate_openapi


TEST_FORMAT = 'eg-consumer-test/v1'
METHODS = ('GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'TRACE')
OUTCOMES = ('passed', 'failed', 'not_run')
ASSESSMENTS = {
    'REGRESSION_CONFIRMED': 'Regressão confirmada no cenário testado',
    'NO_REGRESSION_OBSERVED': 'Sem regressão observada no cenário testado',
    'INSUFFICIENT_EVIDENCE': 'Evidência insuficiente para avaliar a integração',
}


def load_test(path):
    raw, test = load_json(path, 64 * 1024)
    if not isinstance(test, dict) or test.get('schema_version') != TEST_FORMAT:
        raise ValueError('Formato do teste esperado: ' + TEST_FORMAT)
    fields = ('id', 'integration', 'revision', 'expectation')
    if any(not isinstance(test.get(key), str) or not test[key].strip() for key in fields):
        raise ValueError('Informe id, integration, revision e expectation no teste')
    if not isinstance(test.get('scope'), dict):
        raise ValueError('Informe o escopo do teste')
    runs = {}
    for stage in ('before', 'after'):
        run = test.get(stage)
        if not isinstance(run, dict) or run.get('outcome') not in OUTCOMES:
            raise ValueError('Resultado inválido no teste: ' + stage)
        digest = run.get('contract_sha256')
        if not isinstance(digest, str) or re.fullmatch(r'[a-f0-9]{64}', digest) is None:
            raise ValueError('SHA-256 inválido no teste: ' + stage)
        runs[stage] = {'outcome': run['outcome'], 'contract_sha256': digest}
    source = {'file': path.name, 'sha256': sha(raw)}
    if 'run_url' in test:
        run_url = test['run_url']
        if (not isinstance(run_url, str) or re.fullmatch(r'[!-~]+', run_url) is None
                or any(character in run_url for character in '<>"`\\?#')):
            raise ValueError('Informe em run_url um endereço HTTPS sem parâmetros ou fragmento')
        source['run_url'] = https_url(run_url)
    return {
        **{key: test[key] for key in fields},
        'scope': {key: test['scope'].get(key) for key in ('method', 'endpoint', 'response_status', 'field')},
        'source': source,
        **runs,
    }


def assess_test(test, scope, contracts):
    if test is None:
        return 'INSUFFICIENT_EVIDENCE', 'Nenhum teste de integração foi fornecido.'
    if test['scope'] != scope:
        return 'INSUFFICIENT_EVIDENCE', 'O teste aponta para outra operação, resposta ou campo.'
    if any(test[stage]['contract_sha256'] != contracts[stage]['sha256'] for stage in ('before', 'after')):
        return 'INSUFFICIENT_EVIDENCE', 'Os hashes das versões no teste divergem dos contratos analisados.'
    if test['before']['outcome'] != 'passed':
        return 'INSUFFICIENT_EVIDENCE', 'O cenário precisa passar antes da mudança para estabelecer uma regressão.'
    if test['after']['outcome'] == 'failed':
        return 'REGRESSION_CONFIRMED', 'A expectativa passou antes e falhou depois, na revisão de integração informada.'
    if test['after']['outcome'] == 'passed':
        return 'NO_REGRESSION_OBSERVED', 'A expectativa passou nas duas versões, na revisão de integração informada.'
    return 'INSUFFICIENT_EVIDENCE', 'Falta a execução do cenário com o contrato posterior.'


def review(before, after, scope, evidence=None):
    contracts = {}
    for stage, path in [('before', before), ('after', after)]:
        raw, spec = load_json(path)
        validate_openapi(spec)
        selected = field_at(spec, scope, scope['field'])
        contracts[stage] = {
            'file': path.name, 'sha256': sha(raw), 'version': spec['info']['version'],
            'field_declared': selected['present'], 'pointer': selected['pointer'],
        }
    if not contracts['before']['field_declared'] or contracts['after']['field_declared']:
        raise ValueError('Selecione um campo declarado antes e ausente no objeto posterior')

    test = load_test(evidence) if evidence is not None else None
    assessment, reason = assess_test(test, scope, contracts)
    return {
        'schema_version': 'eg-change-review/v1',
        'change': 'RESPONSE_FIELD_REMOVED',
        'scope': scope,
        'contracts': contracts,
        'consumer_assessment': assessment,
        'reason': reason,
        'recorded_test': test,
        'limitations': [
            'A remoção se refere à declaração no objeto da resposta JSON selecionada.',
            'O revisor analisa resultados informados. A execução, a autoria e a cobertura do teste dependem da fonte.',
            'O resultado de um cenário não determina a causa isolada nem cobre outros consumidores.',
        ],
    }


def inline_code(value):
    value = ' '.join(value.splitlines())
    delimiters = re.findall(r'`+', value)
    fence = '`' * (max(map(len, delimiters), default=0) + 1)
    return f'{fence} {value} {fence}' if delimiters else f'{fence}{value}{fence}'


def markdown(report):
    scope = report['scope']
    operation = f"{scope['method']} {scope['endpoint']}"
    field = '.'.join(scope['field'])
    lines = [
        '# Revisão de mudança de API', '',
        f'Campo {inline_code(field)} removido da declaração de {inline_code(operation)}'
        f" na resposta {inline_code(scope['response_status'])}.", '',
        f"**{ASSESSMENTS[report['consumer_assessment']]}**", '',
        report['reason'], '', '## Contratos', '',
    ]
    for stage, label in [('before', 'Antes'), ('after', 'Depois')]:
        source = report['contracts'][stage]
        lines.append(f"- {label} · {inline_code(source['version'])} · {inline_code(source['file'])}"
                     f" · SHA-256 {inline_code(source['sha256'])} · {inline_code(source['pointer'])}")
    if report['recorded_test'] is not None:
        test = report['recorded_test']
        lines.extend([
            '', '## Resultado de teste fornecido', '',
            f"- Integração {inline_code(test['integration'])} · revisão {inline_code(test['revision'])}",
            f"- Cenário {inline_code(test['id'])} · expectativa {inline_code(test['expectation'])}",
            f"- Antes {inline_code(test['before']['outcome'])} · depois {inline_code(test['after']['outcome'])}",
            f"- Fonte {inline_code(test['source']['file'])} · SHA-256 {inline_code(test['source']['sha256'])}",
        ])
        if run_url := test['source'].get('run_url'):
            lines.append(f'- Execução informada: <{run_url}>')
    lines.extend(['', '## Alcance da conclusão', '', *[f'- {note}' for note in report['limitations']]])
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description='Revisa a remoção de um campo de resposta em dois OpenAPI 3 JSON.')
    parser.add_argument('--before', required=True, type=Path, help='contrato anterior')
    parser.add_argument('--after', required=True, type=Path, help='contrato posterior')
    parser.add_argument('--method', required=True, type=str.upper, choices=METHODS)
    parser.add_argument('--endpoint', required=True, help='caminho no OpenAPI, por exemplo /orders/{id}')
    parser.add_argument('--status', default='200', help='código da resposta, padrão 200')
    parser.add_argument('--field', required=True, action='append', help='propriedade; repita para um caminho aninhado')
    parser.add_argument('--evidence', type=Path, help='resultado comparável de um teste de integração em JSON')
    parser.add_argument('--format', choices=('markdown', 'json'), default='markdown')
    args = parser.parse_args()
    if len(args.field) > 16 or any(not part or len(part) > 120 for part in args.field):
        parser.error('Informe um caminho de até 16 propriedades válidas')
    scope = {
        'method': args.method, 'endpoint': args.endpoint, 'response_status': args.status, 'field': args.field,
    }
    try:
        report = review(args.before, args.after, scope, args.evidence)
    except (KeyError, IndexError, TypeError, RecursionError) as error:
        parser.error(f'Operação ou estrutura do contrato inválida ou fora do recorte: {error}')
    except (ValueError, OSError) as error:
        parser.error(str(error))
    print(json.dumps(report, ensure_ascii=False, indent=2) if args.format == 'json' else markdown(report))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    main()
