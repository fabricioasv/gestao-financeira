# Contract: Package 1

Estado: concluido

## Package

1 — Ajustes de interface de Gestão e Cartões.

## Objetivo

Expor os parâmetros mensais em card aberto e reorganizar os cabeçalhos e as colunas do conteúdo.

## Arquivos Permitidos

`react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinanceCardsView.jsx`, `react-app/src/components/FinanceView.css` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Expor os parâmetros mensais em card aberto e reorganizar os cabeçalhos e as colunas do conteúdo.

## Mudancas Proibidas

Alterar dados de outras telas, sobrescrever competências existentes ou editar a planilha original.

## Criterios de Aceite

1. Em uma competência com parâmetros editáveis, os campos e a ação de salvar aparecem em um card assim que Gestão carrega, sem controle de expansão. Alterar e salvar um parâmetro atualiza os totalizadores e exibe confirmação.
2. O conteúdo de Gestão e Cartões começa nos controles existentes, sem os títulos “Gestão” e “Cartões · BTG”. O cabeçalho do aplicativo, os itens do menu e a indicação da seção ativa permanecem acessíveis.
3. Os grids de Créditos e Débitos exibem Conta e Conta Desc. como as duas primeiras colunas. Conta mostra código e mantém o acesso ao histórico. Conta Desc. mostra o nome do catálogo, inclusive para conta legada. Sem vínculo, as duas células mostram um traço. O cabeçalho, as linhas vazias e a rolagem interna continuam alinhados a 390 e 1440 px.
4. O E2E verifica card, gravação, títulos, ordem das colunas, nome legado e layout nos dois tamanhos.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar a aplicação. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Validar a navegação e os fluxos no navegador. |

## Testes Planejados

Atualizar `react-app/e2e/finance.spec.js` nos cenários de interface, modal de histórico e salvamento dos critérios de aceite.

## Rollback

Reverter os ajustes de interface e seus testes. Os dados mantêm o mesmo formato.

