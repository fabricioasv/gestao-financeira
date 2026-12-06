# Progress

## Estado Atual

concluido, pacote 1 com Score 1.

| Etapa | Status |
| --- | --- |
| 1. spec | ok |
| 2. contract (validacao) | ok |
| 3. implement | ok |
| 4. test/qa | ok |
| 5. roadmap | ok |

## Package Concluido

Pacote 1 — coluna Ações, lápis e lixeira com confirmação.

## Decisoes Tecnicas

O escopo abrange os grids editáveis em Gestão e Pendências. A exclusão lógica preserva a identidade de origem para que a linha não volte ao reimportar o Excel.

## Contexto Para Retomada

Branch local `MAX/feature/261205-acoes-lancamentos`, criada a partir de `MAX/feature/261205-pendencias-contabeis` no commit a50fa40, alinhado ao origin. A nova branch é local. Sem configuração Azure Boards.


## Validacao do Contrato

Em 2026-12-05, pbq contract check retornou código 0 com três sensores declarados. A revisão contextual confirmou critérios objetivos, cobertura de integração e navegador e rollback.

## Aceite e esforço

O aceite de 2026-12-06 obteve Score 1 após corrigir um seletor do teste de parcela no navegador. A integração SQL descartável confirmou a exclusão lógica com revisão, o recálculo, a clonagem e a reimportação sem recriar a linha. A API local de consulta respondeu HTTP 200 com 43 lançamentos ativos e a migração registrada. [Avaliação](evaluations/package-1.md)

O PBQ registrou 0.023 h ativas e 401778 tokens, incluindo cache. Origem codex.
