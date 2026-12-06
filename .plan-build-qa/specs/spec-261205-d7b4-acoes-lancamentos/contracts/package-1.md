# Contract: Package 1

Estado: concluido

## Package

1 — Ações e exclusão confirmada.

## Objetivo

Mover a edição para o lápis e exigir confirmação antes de excluir um lançamento.

## Arquivos Permitidos

`react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinancePendingView.jsx`, `react-app/src/components/FinanceEntryActions.jsx`, `react-app/src/components/FinanceDialog.jsx`, `react-app/src/components/FinanceView.css`, `react-app/finance/api.js`, `react-app/finance/migrations.js`, `react-app/finance/migrations/004-entry-deletion.sql`, `react-app/finance/entryActions.integration.test.js`, `react-app/finance/accounts.integration.test.js`, `react-app/finance/cardCategories.integration.test.js`, `react-app/finance/installments.integration.test.js`, `react-app/finance/monthRules.integration.test.js` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Adicionar controles acessíveis nas tabelas, reutilizar o modal de edição, acrescentar diálogo de confirmação e operação DELETE com revisão. Usar migração nova para persistir a exclusão e atualizar as consultas de lançamentos. Ajustar as fixtures que montam diretamente um esquema de teste.

## Mudancas Proibidas

Excluir fisicamente linhas, editar o arquivo Excel, mudar regras contábeis além da retirada do registro excluído ou alterar scripts SQL de migração publicados.

## Criterios de Aceite

1. Em Gestão (Créditos e Débitos) e Pendências, Ações é a coluna imediatamente após Realizado. A descrição é texto sem controle de edição. O lápis é um botão com nome acessível “Editar [descrição]” e abre o modal existente com a competência, valores, conta e demais campos do registro escolhido. A lixeira tem nome acessível “Excluir [descrição]”. Os dois botões ficam na mesma linha e a tabela mantém a rolagem interna a 390 px.
2. A lixeira abre diálogo de alerta com descrição, competência e as ações Cancelar e Excluir. O foco inicial fica em Cancelar. Cancelar ou pressionar Escape fecha, mantém a linha, devolve foco à lixeira e não envia DELETE. Confirmar envia uma única requisição durante o processamento. Se falhar, a linha permanece e o diálogo mostra o erro.
3. DELETE valida identificador, competência e revisão, marca somente o registro ativo e retorna conflito para revisão desatualizada ou registro já excluído. PUT em registro excluído também retorna conflito. Em caso de sucesso, o registro sai dos grids, do histórico contábil, dos cálculos e de clones posteriores. Gestão recalcula os totalizadores aplicáveis e a linha continua ausente ao recarregar. O foco volta a um controle existente na tela.
4. A migração nova mantém os registros existentes ativos e é executada pela rotina versionada. A exclusão preserva a linha e sua identidade de importação, de modo que reimportar o Excel não recria o lançamento. A integração SQL cobre migração, exclusão, revisão desatualizada, totais, clonagem e reimportação. O E2E cobre os fluxos da coluna Ações nos dois destinos, incluindo erro e remoção após confirmação.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar as telas e os diálogos. |
| finance-entry-actions-integration | local | medium | `node --test react-app/finance/entryActions.integration.test.js` | Exercitar a API, migração e reimportação em SQL isolado. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Verificar os grids, teclado, confirmação, conflito e remoção. |

## Testes Planejados

Integração em `entryActions.integration.test.js` com banco isolado por `FINANCE_TEST_SQL_CONFIG`, inclusive falha com revisão desatualizada e importação repetida. E2E em `finance.spec.js` com os casos de interface em Gestão e Pendências. Atualizar as fixtures SQL existentes para aplicarem a migração antes de acessar a API quando necessário.

## Rollback

Se for necessário reverter a interface, retirar as ações e conservar a marca de exclusão e os filtros da API para manter as exclusões já feitas. Uma reversão de dados usa backup verificado ou restauração dirigida do registro em base isolada, com aprovação operacional antes de qualquer alteração na base em uso.

