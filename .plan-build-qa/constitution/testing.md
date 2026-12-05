# Constitution: Testing

## Estrategia

> **Regra de bloqueio**
> **NUNCA** declare uma mudanca concluida sem evidencia dos sensores obrigatorios.

- Sensores computacionais valem mais que julgamento subjetivo do agente.
- Todo package deve listar sensores obrigatorios antes da implementacao.
- Se um sensor nao puder rodar, registre motivo, evidencia e risco residual em `progress.md` e na evaluation.
- `.plan-build-qa/sensors.json` e o registry de sensores globais reutilizaveis.

## Escopo local/global

- Sensor global: fica em `.plan-build-qa/sensors.json`, pode ser reutilizado por qualquer contrato e deve ser adicionado com `pbq sensor add --scope global` ou edicao equivalente.
- Sensor local: vive no `contracts/package-N.md` e na `evaluations/package-N.md` do package, com `Scope: local` ou `Scope: package`, comando preenchido e motivo objetivo.
- Sensor local obrigatorio tambem passa pelo gate: ele deve aparecer na evaluation e precisa ter status `passou` para `Score: 1`.
- Promocao local -> global e decisao explicita. Nao promova checks historicos, temporarios ou especificos de um package para o registry global sem novo motivo reutilizavel.

## Modelo de Gatilho-por-Evento (campo `on`)

Cada sensor declara **quando** deve rodar via o campo `on`:

- **`edit`** — hook PostToolUse (early-warning, advisory)
- **`commit`** — hook pre-commit (early-warning, advisory por default)
- **`close`** — gate de aceite `pbq package close` (bloqueante)
- **`manual`** — so sob invocacao explicita

## Hooks Advisory vs Gate Bloqueante

Hooks (`pbq guard`) sao **early-warning nao-bloqueantes por default**.
O gate bloqueante autoritativo e `pbq package close` (event `close`).
A flag `Enforcement: blocking` em `spec.md` torna hooks bloqueantes para aquela spec.

## Sensores Detectados

Fast:

- Placeholder: nenhum comando rapido detectado.

Medium:

- `dotnet build` - Projeto .NET detectado
- `dotnet test` - Projeto .NET detectado

Slow:

- Placeholder: nenhum comando lento detectado.

## Avaliacao de Testes Automatizados

- Toda spec e todo bug preenchem `Estrategia de Testes`, avaliando testes unitarios, de integracao e e2e nivel a nivel: `sim` com cenario e local, ou `nao` com justificativa objetiva.
- Todo bug recomenda ao menos um teste de regressao que reproduza o erro e falhe antes da correcao. Dispensa exige justificativa explicita no `bug.md`.
- Testes marcados como `sim` entram em `Testes Planejados` e `Criterios de Aceite` do contrato e sao executados por um sensor obrigatorio.

## Verificacao Independente

Pipeline de 5 etapas:

1. **spec** - `spec.md` criada/atualizada.
2. **contract (validacao)** - contrato criado e validado pela skill `test` em modo `contract-check`.
3. **implement** - codigo escrito contra o contrato. `implement` **nao** roda sensores.
4. **test/qa** - skill `test` em modo `acceptance-check` valida o contrato e roda sensores obrigatorios.
5. **roadmap** - status/evidencia atualizados.

Regras:
- A skill `test` e o **unico ponto de verificacao** do harness.
- A verificacao e **bloqueante**: nenhuma etapa avanca com sensor obrigatorio `falhou` ou `pendente`.
- O bypass manual (`skip test`) e raro, deve ser documentado em `progress.md`.

## Quando Rodar

- Hooks (early-warning): `pbq guard --event commit` no pre-commit, `pbq guard --event edit` no PostToolUse.
- Gate de package: `pbq package close . --spec <spec> --package <N>`.
- Runners diretos (deprecated): `.plan-build-qa/harness/scripts/run-commit.ps1` ou `.sh`.

## Criterio Minimo de Validacao

- Todos os sensores obrigatorios do contrato passaram.
- Falhas conhecidas foram registradas com evidencia.
- Nenhum teste foi removido, ignorado ou relaxado sem justificativa no contrato.
- A evaluation do package recebeu Score 1 apenas se nao houver violacao critica e nenhum sensor obrigatorio pendente.

## Testes Pendentes ou Impossiveis

- Nao declare sucesso pleno com sensor pendente.
- Marque Score 0 quando um sensor obrigatorio nao executou.
- Transforme pendencias recorrentes em sensores computacionais ou regras do harness.
