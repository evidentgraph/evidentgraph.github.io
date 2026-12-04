// Generated from preserved fixtures by contract-case/build_workspace.py.
window.EGReviewData = {
  "stripe": {
    "id": "stripe",
    "name": "Faturas · Stripe",
    "operation": "Consulta de fatura",
    "contractOrigin": "Público",
    "impact": {
      "status": "Desconhecido",
      "detail": "Falta verificar quais integrações usam o campo e se preservam a associação ao atualizar a versão."
    },
    "versions": [
      {
        "id": "2025-02-24.acacia",
        "label": "24/02/2025 · Acacia",
        "tag": "2025-02-24.acacia",
        "field": "subscription",
        "fieldName": "Assinatura da fatura",
        "source": "https://raw.githubusercontent.com/stripe/openapi/5a411d0d1e527229cdb4d6633197ab8009899ce6/openapi/spec3.json",
        "execution": {
          "origin": "Simulação",
          "scenario": "Fatura vinculada a uma assinatura",
          "expectation": "Assinatura associada · sub_demo_001",
          "runs": [
            {
              "name": "Leitor antigo",
              "actual": "Assinatura associada · sub_demo_001",
              "matches": true
            }
          ]
        }
      },
      {
        "id": "2025-03-31.basil",
        "label": "31/03/2025 · Basil",
        "tag": "2025-03-31.basil",
        "field": "parent.subscription_details.subscription",
        "fieldName": "Assinatura da fatura",
        "source": "https://raw.githubusercontent.com/stripe/openapi/072fe51d85959b0ca71c1296b32725c14a78f4a8/openapi/spec3.json",
        "execution": {
          "origin": "Simulação",
          "scenario": "Fatura vinculada a uma assinatura",
          "expectation": "Assinatura associada · sub_demo_001",
          "runs": [
            {
              "name": "Leitor antigo",
              "actual": "Sem assinatura",
              "matches": false
            },
            {
              "name": "Leitor adaptado",
              "actual": "Assinatura associada · sub_demo_001",
              "matches": true
            }
          ]
        },
        "changeNote": "A documentação orienta verificar se parent existe e se parent.type é subscription_details antes de acessar parent.subscription_details.subscription. O efeito na integração depende da versão da API adotada. O caminho foi indicado pela documentação, não inferido automaticamente."
      }
    ]
  },
  "orders": {
    "synthetic": true,
    "dataset_version": "contract-case-v1-3972df309b3eb423",
    "clock": null,
    "provenance": {
      "kind": "synthetic_contract_case",
      "adapter_version": "1",
      "facts": {
        "method": "GET",
        "endpoint": "/orders/{id}",
        "response_status": "200",
        "field": [
          "customer_id"
        ],
        "title": "Associação do pedido ao cliente",
        "captured_at": null,
        "sources": [
          {
            "id": "before",
            "file": "/evidence-graph/contract-case/examples/orders/before.json",
            "url": "/evidence-graph/contract-case/examples/orders/before.json",
            "sha256": "f82dd4a68fb4025bc1b43437d9f06e7baf931e4d9c23a7bd5b1c69a8dbff5639",
            "version": "1.0"
          },
          {
            "id": "after",
            "file": "/evidence-graph/contract-case/examples/orders/after.json",
            "url": "/evidence-graph/contract-case/examples/orders/after.json",
            "sha256": "61f62bd9eab50c161bacaadf5423dea9b1ce2a559a28d79cdacc4d98a1bf9429",
            "version": "2.0"
          }
        ],
        "replacement_field": [
          "buyer_id"
        ],
        "consumer_coverage": "UNKNOWN",
        "consumer_runtime_result": "NOT_VERIFIED",
        "documentation_url": "/evidence-graph/contract-case/examples/orders/after.json",
        "migration_note": "A versão 2.0 remove customer_id e declara buyer_id. A associação ao cliente foi conferida no importador sintético.",
        "previous": {
          "present": true,
          "pointer": "#/paths/~1orders~1{id}/get/responses/200/content/application~1json/schema/properties/customer_id",
          "required": true,
          "schema": {
            "type": "string"
          }
        },
        "current": {
          "present": false,
          "pointer": "#/paths/~1orders~1{id}/get/responses/200/content/application~1json/schema",
          "required": false
        },
        "replacement": {
          "present": true,
          "pointer": "#/paths/~1orders~1{id}/get/responses/200/content/application~1json/schema/properties/buyer_id",
          "required": true,
          "schema": {
            "type": "string"
          }
        }
      },
      "api_id": "orders",
      "review": {
        "id": "orders",
        "name": "Pedidos · Exemplo sintético",
        "operation": "Consulta de pedido",
        "contractOrigin": "Sintético",
        "versions": [
          {
            "id": "1.0",
            "label": "1.0",
            "tag": "1.0",
            "field": "customer_id",
            "fieldName": "Identificador do cliente",
            "source": "/evidence-graph/contract-case/examples/orders/before.json",
            "execution": {
              "origin": "Simulação",
              "scenario": "synthetic-order-importer",
              "expectation": "O pedido continua associado a customer-01",
              "runs": [
                {
                  "name": "Revisão legacy",
                  "matches": true,
                  "actual": "Conforme o esperado"
                },
                {
                  "name": "Revisão adapted",
                  "matches": true,
                  "actual": "Conforme o esperado"
                }
              ]
            }
          },
          {
            "id": "2.0",
            "label": "2.0",
            "tag": "2.0",
            "field": "buyer_id",
            "fieldName": "Identificador do comprador",
            "source": "/evidence-graph/contract-case/examples/orders/after.json",
            "execution": {
              "origin": "Simulação",
              "scenario": "synthetic-order-importer",
              "expectation": "O pedido continua associado a customer-01",
              "runs": [
                {
                  "name": "Revisão legacy",
                  "matches": false,
                  "actual": "Diverge da expectativa"
                },
                {
                  "name": "Revisão adapted",
                  "matches": true,
                  "actual": "Conforme o esperado"
                }
              ]
            },
            "changeNote": "A versão 2.0 remove customer_id e declara buyer_id. A associação ao cliente foi conferida no importador sintético."
          }
        ],
        "impact": {
          "status": "Desconhecido",
          "detail": "Os contratos e o importador são sintéticos. Falta verificar como uma integração em produção se comporta."
        }
      }
    },
    "teams": [
      {
        "id": "unknown",
        "name": "Responsável não identificado"
      }
    ],
    "domains": [
      {
        "id": "documentos",
        "name": "Contratos documentados"
      }
    ],
    "processes": [],
    "sources": [
      {
        "id": "before",
        "file": "/evidence-graph/contract-case/examples/orders/before.json",
        "url": "/evidence-graph/contract-case/examples/orders/before.json",
        "sha256": "f82dd4a68fb4025bc1b43437d9f06e7baf931e4d9c23a7bd5b1c69a8dbff5639",
        "version": "1.0"
      },
      {
        "id": "after",
        "file": "/evidence-graph/contract-case/examples/orders/after.json",
        "url": "/evidence-graph/contract-case/examples/orders/after.json",
        "sha256": "61f62bd9eab50c161bacaadf5423dea9b1ce2a559a28d79cdacc4d98a1bf9429",
        "version": "2.0"
      }
    ],
    "assets": [
      {
        "id": "response-before",
        "name": "Antes · 1.0",
        "kind": "api",
        "domain": "documentos",
        "owner": "unknown",
        "environment": "documentation",
        "version": "1.0",
        "processes": [],
        "evidence_ids": [
          "contract-before"
        ]
      },
      {
        "id": "field-before",
        "name": "customer_id",
        "kind": "column",
        "domain": "documentos",
        "owner": "unknown",
        "environment": "documentation",
        "version": "1.0",
        "processes": [],
        "evidence_ids": [
          "contract-before"
        ]
      },
      {
        "id": "response-after",
        "name": "Depois · 2.0",
        "kind": "api",
        "domain": "documentos",
        "owner": "unknown",
        "environment": "documentation",
        "version": "2.0",
        "processes": [],
        "evidence_ids": [
          "contract-after"
        ]
      },
      {
        "id": "field-after",
        "name": "buyer_id",
        "kind": "column",
        "domain": "documentos",
        "owner": "unknown",
        "environment": "documentation",
        "version": "2.0",
        "processes": [],
        "evidence_ids": [
          "contract-after"
        ]
      }
    ],
    "relations": [
      {
        "id": "contains-before",
        "source": "response-before",
        "target": "field-before",
        "kind": "CONTAINS",
        "environment": "documentation",
        "evidence_ids": [
          "contract-before"
        ]
      },
      {
        "id": "contains-after",
        "source": "response-after",
        "target": "field-after",
        "kind": "CONTAINS",
        "environment": "documentation",
        "evidence_ids": [
          "contract-after"
        ]
      }
    ],
    "evidence": [
      {
        "id": "contract-before",
        "family": "code",
        "claim": "documented_response_field",
        "reference": "/evidence-graph/contract-case/examples/orders/before.json",
        "local_copy": "/evidence-graph/contract-case/examples/orders/before.json",
        "sha256": "f82dd4a68fb4025bc1b43437d9f06e7baf931e4d9c23a7bd5b1c69a8dbff5639",
        "collected_at": null,
        "environment": "documentation",
        "version": "1.0",
        "details": {
          "present": true,
          "pointer": "#/paths/~1orders~1{id}/get/responses/200/content/application~1json/schema/properties/customer_id",
          "required": true,
          "schema": {
            "type": "string"
          }
        },
        "limitation": "Contrato documental; execução e consumidores não observados."
      },
      {
        "id": "contract-after",
        "family": "code",
        "claim": "documented_response_field",
        "reference": "/evidence-graph/contract-case/examples/orders/after.json",
        "local_copy": "/evidence-graph/contract-case/examples/orders/after.json",
        "sha256": "61f62bd9eab50c161bacaadf5423dea9b1ce2a559a28d79cdacc4d98a1bf9429",
        "collected_at": null,
        "environment": "documentation",
        "version": "2.0",
        "details": {
          "present": false,
          "pointer": "#/paths/~1orders~1{id}/get/responses/200/content/application~1json/schema",
          "required": false
        },
        "limitation": "Contrato documental; execução e consumidores não observados.",
        "replacement": {
          "present": true,
          "pointer": "#/paths/~1orders~1{id}/get/responses/200/content/application~1json/schema/properties/buyer_id",
          "required": true,
          "schema": {
            "type": "string"
          }
        },
        "replacement_note": "A versão 2.0 remove customer_id e declara buyer_id. A associação ao cliente foi conferida no importador sintético."
      }
    ],
    "coverage": [],
    "results": [
      {
        "change": {
          "id": "ORD-001",
          "target": "response-before",
          "operation": "remove_field",
          "field": "customer_id",
          "before_version": "1.0",
          "after_version": "2.0",
          "environment": "documentation",
          "window_start": null,
          "window_end": null
        },
        "consumers": [],
        "truncated": false,
        "scope_note": "Campo removido do contrato documentado. Consumidores e impacto operacional desconhecidos."
      }
    ]
  }
};
