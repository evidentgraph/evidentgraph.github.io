# Índice técnico do EvidentGraph

## Começar

O [README da raiz](../../../README.md) descreve as demonstrações e traz os comandos para abrir o site e testar o adaptador. O [Core](../README.md) explica o problema, as hipóteses, a arquitetura implementada e como interpretar as evidências.

A `main` publica o site. Para desenvolver, use a [branch de continuidade][continuidadesource]. Confira o Git e leia as instruções do repositório e os documentos da área antes de alterar arquivos. Em caso de divergência, priorize a orientação atual do responsável, o estado verificável do código e os checkpoints datados.

| Tarefa | Fonte |
| --- | --- |
| Rever a direção do produto | [Visão de produto e UX](12_PRODUCT_UX_VISION.md) · [Roadmap](07_MVP_ROADMAP.md) · [Decisões](08_DECISION_LOG.md) |
| Entender a hipótese de pesquisa | [Contexto canônico](01_CANONICAL_CONTEXT.md) · [Registro de pesquisa](09_RESEARCH_LOG.md) |
| Usar o adaptador com contratos locais | [Adaptador de contratos][contractsource] |
| Conferir interface e laboratório | [Interface M3](../demo-ui/README.md) · [Laboratório][labsource] · [Checkpoint L7][l7source] |

## Estado do site e da validação

- O [site](https://evidentgraph.github.io/) abre no caso Stripe. A entrada `/evidence-graph/` também encaminha para Stripe. Aurora tem atalho no seletor e [entrada direta](https://evidentgraph.github.io/evidence-graph/preview-m2/). O Git conserva a antiga demonstração Acme no [registro histórico](https://github.com/evidentgraph/evidentgraph.github.io/tree/756002f14f6d3c704f371247a965cfc431781830/evidence-graph).
- Em 10/11, o [PR #4](https://github.com/evidentgraph/evidentgraph.github.io/pull/4) publicou o marcador do item ativo. No Edge foram conferidas as duas entradas, a navegação e Tab/Enter, com cinco arquivos conferidos por SHA-256. O [PR #5](https://github.com/evidentgraph/evidentgraph.github.io/pull/5) organizou a entrada documental, retirou oito arquivos obsoletos e encaminhou a entrada para Stripe. O Edge conferiu redirecionamento, Inventário, troca de fonte, mapa e acesso direto. Em 13/11, o [site foi transferido para a organização EvidentGraph](https://github.com/evidentgraph/evidentgraph.github.io/commit/b24b356e014ea6b441eac441b754035bef50c30d).
- Em 24/11, o gerador passou a abrir e gravar texto em UTF-8 explicitamente. A [nova geração Stripe](https://github.com/evidentgraph/evidentgraph.github.io/commit/ef285a67aef8d265ec449c64519628971d972cfb) conservou as entradas e saídas dos 23 registros simulados. O [GitHub Pages](https://github.com/evidentgraph/evidentgraph.github.io/actions/runs/45525031013) publicou cinco arquivos. A conferência incluiu 47 arquivos por SHA-256, redirecionamentos e troca Stripe/Aurora no Edge. A branch de continuidade espelhou os cinco arquivos em [26/11](https://github.com/evidentgraph/evidentgraph.github.io/commit/5b99fdc80e7d705bb772685b6ffe371c3c42f03b).
- A L7 está integrada na continuidade. O fechamento histórico em `41b2826` registrou 249 testes Python e 36 casos HTTP distintos, com três repetições do cenário de inicialização. Os resultados de UX, marca e publicação têm recortes próprios. O [PR #3](https://github.com/evidentgraph/evidentgraph.github.io/pull/3) fica separado, e seu estado remoto deve ser conferido antes de uma decisão de merge. Use o [checkpoint L7][l7source] para reproduzir aquele teste no ambiente documentado.

O próximo passo de produto está no [roadmap](07_MVP_ROADMAP.md). Validação funcional, avaliação experimental, compreensão por usuários e validação comercial exigem evidências próprias.

[continuidadesource]: https://github.com/evidentgraph/evidentgraph.github.io/tree/codex/continuidade-20261109
[contractsource]: https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/contract-case/README.md
[labsource]: https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/lab-runtime/README.md
[l7source]: https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/docs/30_L7_EVIDENCE_REVIEW.md

## Documentação histórica preservada

As seções abaixo registram seus respectivos momentos. Afirmações antigas de trabalho pendente, somente local ou de demo preservada não substituem o estado atual acima.

Em 20/10/2026, o Core, o contexto da CTE-IA e as evidências finais da L7 foram reconciliados com o repositório. Em 09/11/2026, a branch de continuidade consolidou código e testes que antes estavam locais e incorporou a publicação Fenda `83b3936`. O [registro da CTE-IA](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/opportunities/cte-ia-2026/README.md) e as decisões D-013 e D-014 no [registro de decisões](08_DECISION_LOG.md) documentam o recorte da oportunidade à época.

## Checkpoint histórico — L7, 2026-10-19

**Consolidated UI corrections, 2026-10-23:** seven issues from the two automated
reviews are implemented: mobile consumer details, comparison navigation, a return
from contract/reader details, keyboard focus, accessible names, selected-example
sharing and fictional-data labels inside shared details. Twenty-three scoped
local browser scenarios passed. Commit `de1cab2` updates the existing public
preview and Stripe case; Pages built that commit, 34 public resources matched
their prepared bytes and 19 applicable scenarios passed again over HTTPS. See
[36_M3_CONSOLIDATED_UX_FIXES.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/36_M3_CONSOLIDATED_UX_FIXES.md).
The earlier seven-item correction queue is superseded by this implementation;
participant retesting remains pending. Feature checkout/index, PR #3 and L7
remain preserved. Adapter, tests and complementary docs are still local.

**M3 and simulated Stripe case published, 2026-10-22:** the owner explicitly
authorized updating the public site. Commit
[`64fa503`](https://github.com/evidentgraph/evidentgraph.github.io/commit/64fa50388e9255d8c0d8bd9f78402c8553b88f71)
updates five UI files and adds the separate static case, including public sources,
license and explicitly synthetic consumer results. Pages built that commit;
34 public resources matched their prepared bytes and eleven focused scenarios
passed over HTTPS. The existing preview URL remains valid, with a link to
`/evidence-graph/caso-stripe/`. See
[35_PUBLIC_UI_AND_STRIPE_CASE.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/35_PUBLIC_UI_AND_STRIPE_CASE.md).
This supersedes the unpublished status of the viewer increments below, while
the adapter, tests and complementary docs remain locally modified. PR #3 and
historical L7 are unmerged and unchanged; the authorization is for this release.

**Local simulated consumer, 2026-10-22:** the owner authorized the next bounded
demonstration. An optional extension runs two owned invoice readers against
synthetic excerpts of the preserved Stripe contract versions. It records the
loss of a subscription association without an exception and a limited migrated
reader, including review requests for insufficient input. Nine authored scenarios
produce 23 execution records, shown in the existing review, graph/list, details
and exports. Real consumers remain UNKNOWN; this is not Stripe runtime or
customer validation. See [34_SIMULATED_CONSUMER.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/34_SIMULATED_CONSUMER.md).
The documentary-only mode and Aurora 240/512 remain available. This increment
is local and unpublished; it does not modify L7.

**Local M3 continuation and public contract case, 2026-10-22:** after receiving
the automated re-review, the owner authorized further adjustments and technical
progress while participant retesting is deferred. The local UI adds map
orientation, a narrow-screen list and links to specific details/evidence, and
clears stale history notifications. A bounded OpenAPI adapter renders a public
contract change in an isolated copy of the same experience, with consumers
UNKNOWN and execution NOT_VERIFIED. See
[33_M3_REVIEW_AND_PUBLIC_CASE.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/33_M3_REVIEW_AND_PUBLIC_CASE.md) and
[the adapter](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/contract-case/README.md). This work is local; the public release
remains a147eaf. It does not reopen L7 or establish customer validation.

**M3 review round 2, 2026-10-22 — published and checked:** the owner authorized
corrections after the internal reports and an AI interface review. The graph now
opens on the selected change's paths at a readable scale; map controls, text
contrast, field names and view labels were improved. URL/history restore section,
change, selection and filters without sharing local notes. Read
[32_M3_REVIEW_ROUND_2.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/32_M3_REVIEW_ROUND_2.md) for the scoped checks and limits.
The owner then authorized publication. Five UI files were published on `main` in
[`a147eaf`](https://github.com/evidentgraph/evidentgraph.github.io/commit/a147eaf8a0f89758fce84760c1a6495214bd9f77).
Pages built that commit, ten public resources matched the tested sources, and the
same 16 focused scenarios passed over public HTTPS with no page/resource errors.
These repeat the local cases. The later AI re-review is recorded in document 33;
participant retesting remains pending. Documentation and tests remain local.
The previously checked PR #3 stays open as a draft; no merge was performed here.

**M3 follow-up, 2026-10-20:** the owner authorized a bounded usability pass
after two internal guided feedback reports, then explicitly authorized publication.
Five evaluation UI files were published on `main` in
[`f29ac5d`](https://github.com/evidentgraph/evidentgraph.github.io/commit/f29ac5d536cac612d1f1f8605e00d356f266c230).
Pages completed that build; ten public resources matched the release and the
eight focused browser scenarios passed over public HTTPS. Documentation and the
new DOM test remain local on the feature checkout. Read
[31_M3_USABILITY_ADJUSTMENTS.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/31_M3_USABILITY_ADJUSTMENTS.md) for navigation,
explanations and checks. The local browser dependency failure was resolved without
privileged installation; actual captures were inspected. A new participant retest
remains pending. This does not
reopen L7 or replace its historical validation below.

Read [30_L7_EVIDENCE_REVIEW.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/30_L7_EVIDENCE_REVIEW.md) and [review-ui/README.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/review-ui/README.md). PR [#3](https://github.com/evidentgraph/evidentgraph.github.io/pull/3) remains a draft on `feat/core-runtime-lab-20261015`. **L7 pronta para revisão de merge; publicação não autorizada.** No merge, deploy or push to `main` is authorized.

L7 presents indication, bounded inference and recorded test outcomes separately in the existing graph/list and operational review. Aurora Revisão (13 assets/12 relations) and Aurora Validação (9/8) are separate from the preserved Grupo Aurora (240/512). Showing historical results does not execute tests; UNKNOWN remains inconclusive. Notes do not change evidence or outcomes.

Last fully validated head, including its checkpoint documentation: `41b282601c25d6f3e0f9ec574dec9d4049782e62`. All three final runs checked out temporary PR merge `3d73a58c9df3fea9323e51bc52e73b43de742c10`, with that head and `main` as parents; its tree was verified equal to the head. The earlier code/workflow validation at `1a1324c56694474dcf76a16466c0c22693d808a9` remains historical. Transfer commits after `41b2826` modify Markdown only; no new functional-test result is claimed for them.

| Run | Confirmed result |
| --- | --- |
| [39336262728 — evaluation](https://github.com/evidentgraph/evidentgraph.github.io/actions/runs/39336262728) | 124 lab + 43 L6-A + 62 L6-B Python tests passed |
| [39336262737 — runtime](https://github.com/evidentgraph/evidentgraph.github.io/actions/runs/39336262737) | Capability check passed; 124 repeated Python tests; 12 navigation + 10 authorization HTTP cases passed |
| [39336262753 — review](https://github.com/evidentgraph/evidentgraph.github.io/actions/runs/39336262753) | Capability check passed; 20 L7 Python + 14 HTTP cases passed; three additional corrected-startup repetitions passed |

Totals: **249 distinct Python tests and 36 distinct HTTP cases**, zero failures/errors/skips in these runs. The repeated 124 tests, three startup repetitions and two capability checks do not increase those totals. Twelve actual HTTP screenshots were opened and inspected; see checkpoint 30 for observations and capture limits. Only the two browser jobs moved to Ubuntu 22.04, retaining Python 3.12, Playwright 1.57.0, Chromium 143.0.7499.4/revision 1200 and `chromium_sandbox=True`, as non-root UID 1001. No protection policy was disabled. This is an environment capability check, not a full security audit.

The historical L7 installer pinned to Playwright 1.57.0 remains unsupported on local WSL Ubuntu 26.04. The subsequent M3 follow-up uses a separate Playwright 1.63.0/Chromium 153 runtime; it does not change that pin or revalidate L7. Earlier Ubuntu 24.04 CI attempts failed at sandbox launch before executing HTTP cases; those failures remain recorded. The isolated legacy fixture now demonstrates a missed late listener; the corrected bootstrap and three repeats passed. The earlier L6-B timeout's cause remains unproven.

The original `41b2826` documentation commit changed this file, checkpoint 30 and `review-ui/README.md`, and then passed the final runs above. This integral transfer makes further documentation-only changes. No application, harness, dependency or workflow changed. Necessary final logs and PNGs were reverified in durable private local copies, independently of the seven-day GitHub retention. No viewer was uploaded as an artifact or published.

## Previous checkpoint — L6-B, 2026-10-16

Read [29_L6B_INFERENCE_AND_SEMANTICS.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/29_L6B_INFERENCE_AND_SEMANTICS.md) and [refinement/PROTOCOL.md](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/evaluation/refinement/PROTOCOL.md). Work is in PR #3, branch `feat/core-runtime-lab-20261015`; no automatic merge or deploy.

L6-B separates declared requirements, observed field access, potential impact, bounded exception inference, execution confirmation and semantic correctness. It adds source evidence S through a deliberately limited AST analyzer, under exact local response assumptions. Unsupported syntax and invalid scope/hash/validity produce UNKNOWN.

Old 12 cases: unchanged A_CRA = 7 correct, 2 FP, 3 unknown; B+S = 11 correct, 0 observed binary errors, 1 unknown. This is **extra information**, not superior fusion at equal information. S alone produces the same exception predictions. Without S, B abstains in all 12 cases; zero errors through abstention is not success.

Eight new cases: 3 correct exception predictions, 5 unknown. Three tasks violate business expectations without exceptions. The evaluator discovers them; the predictor does not claim semantic correctness. Old cases were known; new cases are also same-author, not an external holdout. No statistical significance, independent validation or product promotion is claimed.

229 local tests passed: 124 previous lab regressions, 43 L6-A, 62 L6-B. The workflow includes all three groups; consult the actual commit/run for CI status. No new UI/Pages/browser claim. The five new Python blobs match the locally tested files.

## Orientação histórica após L7

1. Review PR #3, checkpoint 30 and the exact successful runs above; keep the PR a draft until the owner decides otherwise.
2. Read checkpoint 29 and `evaluation/refinement/README.md` for the unchanged experimental limits.
3. Preserve L6-A and L6-B results, abstentions, additional-information caveats and previous CI failures.
4. Remaining technical decisions: independent task/case review and an explicit owner decision about merge/publication. Next strategic work: CTE-IA problem, audience, differentiation, honest AI role, team, targets and Annex I gaps, in its separate workspace. No automatic product expansion follows.

Two internal guided feedback reports informed the local M3 adjustment described
above. Independent research review, customer validation and measured benefits
remain pending. Do not turn these reports into external validation or a completed
retest of the changed UI. L7 closed the agreed technical cycle; CTE-IA preparation
can continue here without waiting for deployment. Keep the opportunity separate
from Core and Campus Mobile.

## Source-of-truth hierarchy

1. `01_CANONICAL_CONTEXT.md` — research thesis/boundaries; implementation checkpoints provide newer status.
2. `08_DECISION_LOG.md` — append-only decisions.
3. `09_RESEARCH_LOG.md` — research notes; experimental results are in checkpoints 28 and 29.
4. `12_PRODUCT_UX_VISION.md` — product/UX; graph-first was restored in checkpoint 17.
5. `30_L7_EVIDENCE_REVIEW.md` — current integration and confirmed browser validation; `29_L6B_INFERENCE_AND_SEMANTICS.md` — unchanged experiment and limitations.
6. Detailed architecture, roadmap and opportunity documents.

## Checkpoint history

- [M1: data/reference model](./15_M1_VALIDATION.md).
- [M2: review](./16_M2_PREVIEW.md), [graph/list restoration](./17_M2_GRAPH_REVIEW.md).
- [M3: asset investigation](./18_ASSET_INVESTIGATION.md). Evaluation at `/evidence-graph/preview-m2/`; older `/evidence-graph/` preserved.
- [L1: real local HTTP/SQLite/OTel](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/21_RETOMADA_CORE_E_LABORATORIO.md).
- [L2: capture adapter](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/23_LAB_EVIDENCE_UI.md).
- [L3: source, notes and HTTP tests](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/25_L3_BROWSER_VALIDATION.md).
- [L4: capture history](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/26_L4_CAPTURE_HISTORY.md), limited to L1 schema.
- [L5: local endpoint authorization](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/27_L5_LOCAL_AUTHORIZATION.md), separate schema/viewer.
- [L6-A: baseline source evaluation](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/28_L6_EVIDENCE_EXPERIMENT.md), unchanged.
- [L6-B: bounded inference and semantics](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/29_L6B_INFERENCE_AND_SEMANTICS.md), unchanged.
- [L7: review by evidence level and HTTP validation](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/30_L7_EVIDENCE_REVIEW.md).
- [Roadmap](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/24_CORE_NEXT_STEPS.md), [user evaluation script](https://github.com/evidentgraph/evidentgraph.github.io/blob/5b99fdc80e7d705bb772685b6ffe371c3c42f03b/evidence-graph/core/docs/22_ROTEIRO_AVALIACAO_M3.md).

## Rules

- Separate fact, hypothesis, decision and idea; repetition does not turn a hypothesis into fact.
- No novelty claim merely because a feature is new here.
- Preserve graph/lineage and operational analysis as complementary views.
- Do not sum overlapping test runs or equate passing implementation tests with correct predictions, market validation or production security.
- Keep Core independent from edital/course requirements. Adaptations belong in `opportunities/`.
- No fabricated interviews, adoption, commercial outcomes or safety guarantees.
- Preserve public site, team records and personal-material removals unless expressly authorized.
- Sites remains abandoned. MCP, LLM agents, corporate connectors and production IAM have not been implemented by these milestones.

## Working name

**EvidentGraph — Dependency Intelligence for Data, Software & AI.** Working name, not trademark/domain clearance. Agents are one use case in a broader Core.
