# Contract: Package 3

Estado: concluido

## Package

3 — Gráfico mensal de Cartões.

## Objetivo

Usar Chart.js para visualizar a evolução do BTG por grupo e mês de fatura com base em N:AH.

## Arquivos Permitidos

`react-app/src/components/FinanceCardsView.jsx`, `react-app/src/components/FinanceCardsChart.jsx`, `react-app/src/components/FinanceView.css`, `react-app/finance/cardsWorkbook.reconciliation.test.js` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Usar Chart.js para visualizar a evolução do BTG por grupo e mês de fatura com base em N:AH.

## Mudancas Proibidas

Alterar dados de outras telas, sobrescrever competências existentes ou editar a planilha original.

## Criterios de Aceite

1. O gráfico mostra competências em ordem cronológica e valores por grupo em reais. A linha Total serve como referência mensal separada, entrando uma única vez. A participação fica disponível na leitura do gráfico conforme o segundo bloco da aba, e meses sem total exibem participação indisponível.
2. O gráfico usa a mesma série do resumo N:AH, inclusive valores negativos e valores suplementares com origem em fórmulas da planilha. O seletor de fatura continua filtrando os lançamentos e o resumo, enquanto o gráfico mantém a série histórica.
3. Cada categoria e mês exibe valores e participação também em uma tabela textual acessível. O E2E verifica rótulos, ordem, valores de um conjunto sintético e série durante a troca de fatura. A reconciliação verifica a origem das séries no arquivo real.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar a aplicação. |
| finance-btg-reconciliation | local | medium | `node --test react-app/finance/cardsWorkbook.reconciliation.test.js` | Conferir valores e participações da aba BTG. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Validar a navegação e os fluxos no navegador. |

## Testes Planejados

E2E em `finance.spec.js` com meses fora de ordem, estorno e fatura sem total. Reutilizar a reconciliação do resumo da planilha como referência dos dados.

## Rollback

Reverter o gráfico, a tabela textual correspondente e os testes. O leitor BTG permanece disponível.

