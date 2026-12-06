# Spec: Ações dos lançamentos financeiros

Spec ID: 261205-d7b4
Data: 2026-12-05

## Objetivo

Disponibilizar ações explícitas de edição e exclusão nos grids de lançamentos de Gestão e Pendências.

## Contexto

Nos dois destinos, clicar na descrição abre o mesmo formulário de edição. A API usa a revisão do registro para evitar conflitos. A reimportação identifica lançamentos do Excel pela competência e pela linha de origem.

## Escopo

Adicionar Ações depois de Realizado, com lápis para o modal existente e lixeira para uma confirmação identificando o lançamento. A descrição passa a ser texto. A exclusão é lógica e tira o lançamento das consultas e dos cálculos usuais.

## Fora de Escopo

Exclusão em massa, exclusão de contas, tela de restauração, alterações à planilha e botões de edição ou exclusão na aba BTG ou no histórico contábil de consulta.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Ações e exclusão confirmada | concluido | vite-build, finance-entry-actions-integration, finance-e2e |

## Riscos

Uma exclusão física pode permitir que a reimportação do Excel recrie a linha. A exclusão lógica preserva a chave de origem e permite recuperação operacional. A revisão protege contra excluir uma edição concorrente.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | nao | O comportamento novo está na API SQL e nas ações de tela. | — | — |
| Integracao | sim | Verificar versão de esquema, durabilidade, conflitos e omissão em leituras. | Migração, exclusão, concorrência com edição, totais, clonagem e reimportação. | react-app/finance/entryActions.integration.test.js |
| E2E | sim | Exercitar os controles e o diálogo nos dois destinos. | Ordem das colunas, descrição inerte, lápis, confirmação da lixeira, cancelamento, erro e remoção. | react-app/e2e/finance.spec.js |

## Criterios de Conclusao

O pacote tem avaliação Score 1 e evidência no roadmap.

