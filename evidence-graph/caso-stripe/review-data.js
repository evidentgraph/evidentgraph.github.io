// Generated from preserved fixtures by contract-case/build_workspace.py.
window.EGReviewData = {
  "stripe": {
    "id": "stripe",
    "name": "Faturas · Stripe",
    "operation": "Consulta de fatura",
    "contractOrigin": "Público",
    "impact": {
      "status": "Sem execução registrada",
      "detail": "As fontes deste caso cobrem contratos públicos e execuções com faturas fictícias. Para verificar uma integração em produção, identifique quem usa o campo e confira a associação em uma execução autorizada."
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
          "id": "subscription-id",
          "scenario": "Fatura vinculada a uma assinatura",
          "finding": "O leitor antigo preservou a associação com a assinatura.",
          "expectation": "Assinatura associada · sub_demo_001",
          "runs": [
            {
              "name": "Leitor antigo",
              "actual": "Assinatura associada · sub_demo_001",
              "matches": true
            }
          ],
          "origin": "Simulação",
          "byImplementation": [
            {
              "name": "Leitor antigo",
              "total": 5,
              "diverged": 1
            }
          ],
          "otherExamples": [
            {
              "id": "expanded-subscription",
              "scenario": "Referência da assinatura como objeto expandido",
              "finding": "O leitor antigo preservou a associação com a assinatura.",
              "expectation": "Assinatura associada · sub_demo_002",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Assinatura associada · sub_demo_002",
                  "matches": true
                }
              ]
            },
            {
              "id": "explicit-null",
              "scenario": "Ausência explícita de assinatura",
              "finding": "O leitor antigo devolveu “Sem assinatura”.",
              "expectation": "Sem assinatura",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": true
                }
              ]
            },
            {
              "id": "optional-omitted",
              "scenario": "Campo opcional ausente: pedir revisão",
              "finding": "O leitor antigo devolveu “Sem assinatura”.",
              "expectation": "Pedir revisão",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": false
                }
              ]
            },
            {
              "id": "quote-origin",
              "scenario": "Fatura originada de orçamento",
              "finding": "O leitor antigo devolveu “Sem assinatura”.",
              "expectation": "Sem assinatura",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": true
                }
              ]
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
          "id": "subscription-id",
          "scenario": "Fatura vinculada a uma assinatura",
          "finding": "O leitor antigo perdeu a associação com a assinatura. O leitor adaptado preservou a associação com a assinatura.",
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
          ],
          "origin": "Simulação",
          "byImplementation": [
            {
              "name": "Leitor antigo",
              "total": 9,
              "diverged": 7
            },
            {
              "name": "Leitor adaptado",
              "total": 9,
              "diverged": 0
            }
          ],
          "otherExamples": [
            {
              "id": "expanded-subscription",
              "scenario": "Referência da assinatura como objeto expandido",
              "finding": "O leitor antigo perdeu a associação com a assinatura. O leitor adaptado preservou a associação com a assinatura.",
              "expectation": "Assinatura associada · sub_demo_002",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": false
                },
                {
                  "name": "Leitor adaptado",
                  "actual": "Assinatura associada · sub_demo_002",
                  "matches": true
                }
              ]
            },
            {
              "id": "explicit-null",
              "scenario": "Ausência explícita de assinatura",
              "finding": "O leitor antigo devolveu “Sem assinatura”. O leitor adaptado devolveu “Sem assinatura”.",
              "expectation": "Sem assinatura",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": true
                },
                {
                  "name": "Leitor adaptado",
                  "actual": "Sem assinatura",
                  "matches": true
                }
              ]
            },
            {
              "id": "optional-omitted",
              "scenario": "Campo opcional ausente: pedir revisão",
              "finding": "O leitor antigo devolveu “Sem assinatura”. O leitor adaptado devolveu “Pedir revisão”.",
              "expectation": "Pedir revisão",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": false
                },
                {
                  "name": "Leitor adaptado",
                  "actual": "Pedir revisão",
                  "matches": true
                }
              ]
            },
            {
              "id": "quote-origin",
              "scenario": "Fatura originada de orçamento",
              "finding": "O leitor antigo devolveu “Sem assinatura”. O leitor adaptado devolveu “Sem assinatura”.",
              "expectation": "Sem assinatura",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": true
                },
                {
                  "name": "Leitor adaptado",
                  "actual": "Sem assinatura",
                  "matches": true
                }
              ]
            },
            {
              "id": "null-details",
              "scenario": "Tipo de assinatura com detalhes nulos",
              "finding": "O leitor antigo devolveu “Sem assinatura”. O leitor adaptado devolveu “Pedir revisão”.",
              "expectation": "Pedir revisão",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": false
                },
                {
                  "name": "Leitor adaptado",
                  "actual": "Pedir revisão",
                  "matches": true
                }
              ]
            },
            {
              "id": "missing-required-reference",
              "scenario": "Detalhes sem a referência obrigatória",
              "finding": "O leitor antigo devolveu “Sem assinatura”. O leitor adaptado devolveu “Pedir revisão”.",
              "expectation": "Pedir revisão",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": false
                },
                {
                  "name": "Leitor adaptado",
                  "actual": "Pedir revisão",
                  "matches": true
                }
              ]
            },
            {
              "id": "unknown-parent-type",
              "scenario": "Tipo de origem fora do escopo conhecido",
              "finding": "O leitor antigo devolveu “Sem assinatura”. O leitor adaptado devolveu “Pedir revisão”.",
              "expectation": "Pedir revisão",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": false
                },
                {
                  "name": "Leitor adaptado",
                  "actual": "Pedir revisão",
                  "matches": true
                }
              ]
            },
            {
              "id": "malformed-reference",
              "scenario": "Referência em formato inválido",
              "finding": "O leitor antigo devolveu “Sem assinatura”. O leitor adaptado devolveu “Pedir revisão”.",
              "expectation": "Pedir revisão",
              "runs": [
                {
                  "name": "Leitor antigo",
                  "actual": "Sem assinatura",
                  "matches": false
                },
                {
                  "name": "Leitor adaptado",
                  "actual": "Pedir revisão",
                  "matches": true
                }
              ]
            }
          ]
        },
        "changeNote": "A documentação orienta verificar se “parent” existe e se “parent.type” é “subscription_details” antes de acessar “parent.subscription_details.subscription”. O efeito na integração depende da versão da API adotada. O caminho foi indicado pela documentação, não inferido automaticamente."
      }
    ]
  },
  "orders": {
    "synthetic": true,
    "dataset_version": "contract-case-v1-a0339e9054465a8b",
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
        "migration_note": "A versão 2.0 remove “customer_id” e declara “buyer_id”. A associação ao cliente foi conferida no importador sintético.",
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
            "fieldName": "Revisão “adapted”",
            "source": "/evidence-graph/contract-case/examples/orders/before.json",
            "execution": {
              "id": "order-customer-association",
              "scenario": "synthetic-order-importer",
              "finding": "A revisão “legacy” preservou a associação com o cliente. A revisão “adapted” preservou a associação com o cliente.",
              "expectation": "O pedido continua associado a customer-01",
              "runs": [
                {
                  "name": "Revisão “legacy”",
                  "matches": true,
                  "actual": "Conforme o esperado"
                },
                {
                  "name": "Revisão “adapted”",
                  "matches": true,
                  "actual": "Conforme o esperado"
                }
              ],
              "origin": "Simulação",
              "byImplementation": [
                {
                  "name": "Revisão “legacy”",
                  "total": 1,
                  "diverged": 0
                },
                {
                  "name": "Revisão “adapted”",
                  "total": 1,
                  "diverged": 0
                }
              ],
              "otherExamples": []
            }
          },
          {
            "id": "2.0",
            "label": "2.0",
            "tag": "2.0",
            "field": "buyer_id",
            "fieldName": "Revisão “adapted”",
            "source": "/evidence-graph/contract-case/examples/orders/after.json",
            "execution": {
              "id": "order-customer-association",
              "scenario": "synthetic-order-importer",
              "finding": "A revisão “legacy” perdeu a associação com o cliente. A revisão “adapted” preservou a associação com o cliente.",
              "expectation": "O pedido continua associado a customer-01",
              "runs": [
                {
                  "name": "Revisão “legacy”",
                  "matches": false,
                  "actual": "Diverge da expectativa"
                },
                {
                  "name": "Revisão “adapted”",
                  "matches": true,
                  "actual": "Conforme o esperado"
                }
              ],
              "origin": "Simulação",
              "byImplementation": [
                {
                  "name": "Revisão “legacy”",
                  "total": 1,
                  "diverged": 1
                },
                {
                  "name": "Revisão “adapted”",
                  "total": 1,
                  "diverged": 0
                }
              ],
              "otherExamples": []
            },
            "changeNote": "A versão 2.0 remove “customer_id” e declara “buyer_id”. A associação ao cliente foi conferida no importador sintético."
          }
        ],
        "impact": {
          "status": "Sem execução registrada",
          "detail": "Os registros são do importador sintético. Para verificar uma integração em produção, confira a associação ao cliente em uma execução autorizada."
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
        "replacement_note": "A versão 2.0 remove “customer_id” e declara “buyer_id”. A associação ao cliente foi conferida no importador sintético."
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
