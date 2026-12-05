# Contract: Package 4

Estado: concluido

## Package

4 — Configuração de Categoria Cartões.

## Objetivo

Adicionar Categoria Cartões em Configuração com modal semelhante ao Contábil. Exibir os pares de estabelecimento e grupo de K:L como base e persistir novos vínculos e ajustes localmente.

## Arquivos Permitidos

`react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinanceCardCategoriesView.jsx`, `react-app/src/components/FinanceCardsView.jsx`, `react-app/src/components/FinanceView.css`, `react-app/finance/cardsWorkbook.js`, `react-app/finance/cardsWorkbook.test.js`, `react-app/finance/cardsWorkbook.integration.test.js`, `react-app/finance/cardCategories.integration.test.js`, `react-app/finance/api.js`, `react-app/finance/migrations.js`, `react-app/finance/migrations/003-card-categories.sql` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Adicionar Categoria Cartões em Configuração com modal semelhante ao Contábil. Exibir os pares de estabelecimento e grupo de K:L como base e persistir novos vínculos e ajustes localmente.

Este pacote depende do gráfico entregue pelo pacote 3. As migrações mantêm a ordem das versões já registradas.

## Mudancas Proibidas

Alterar dados de outras telas, sobrescrever competências existentes ou editar a planilha original.

## Criterios de Aceite

1. Configuração oferece Contábil e Categoria Cartões. Categoria Cartões abre modal com o cadastro de estabelecimento e grupo, a lista vigente e opção de editar o grupo de um estabelecimento. Fechar devolve foco ao acionador.
2. Ao abrir pela primeira vez, aparecem as classificações disponíveis em K:L. Salvar um vínculo novo ou editar o grupo de um existente mantém a mudança após recarregar a aplicação. A comparação por estabelecimento ignora espaços externos e diferenças de maiúsculas. A API valida campos vazios e evita duplicidade sob concorrência.
3. As preferências locais substituem a regra de estabelecimento de K:L. Grupo especial e Bypass mantêm sua precedência existente. Cartões atualiza a classificação, o resumo e o gráfico em conjunto. Para cada fatura, mover um lançamento de grupo preserva o total monetário e os valores suplementares do resumo de origem. Sem preferências locais, o resultado continua conferindo com a planilha.
4. Unitários cobrem precedência, total e participação após reclassificar. Integração SQL cobre as alterações persistidas, validação e concorrência. E2E verifica abertura, criação, edição e efeito em Cartões.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar a aplicação. |
| finance-card-categories | local | medium | `node --test react-app/finance/cardsWorkbook.test.js react-app/finance/cardsWorkbook.integration.test.js react-app/finance/cardCategories.integration.test.js` | Validar classificação, persistência e agregação. |
| finance-btg-reconciliation | local | medium | `node --test react-app/finance/cardsWorkbook.reconciliation.test.js` | Conferir valores e participações da aba BTG. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Validar a navegação e os fluxos no navegador. |

## Testes Planejados

Unitários em `cardsWorkbook.test.js`, integração de leitura em `cardsWorkbook.integration.test.js` e persistência em `cardCategories.integration.test.js`. E2E em `finance.spec.js`. Reconciliação exige igualdade do resumo sem preferências locais.

## Rollback

Reverter menu, API e aplicação das preferências no leitor. Preservar os ajustes persistidos na tabela local para reaplicação ou exportação. A planilha não é modificada.

