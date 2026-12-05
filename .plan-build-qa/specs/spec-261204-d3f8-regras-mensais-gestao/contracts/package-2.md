# Contract: Package 2

Estado: concluido

## Package

2 — Demais bypasses, resgate e fechamento.

## Objetivo

Completar os parâmetros com consumidor identificado em 26-11 e os dois indicadores complementares.

## Arquivos Permitidos

- `react-app/finance/import.js`, `react-app/finance/api.js`, `react-app/finance/monthRules.js`, `react-app/finance/monthRules.test.js`, `react-app/finance/monthRules.integration.test.js`.
- `react-app/src/components/FinanceView.jsx`, `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Acrescentar referências e bypasses ao registro mensal do pacote 1. Importar referências de leitura de Contas.xlsx. Calcular os efeitos nas linhas já importadas e exibir indicadores em Gestão.

## Criterios de Aceite

1. Mês Ant. usa bypass, inclusive zero, ou disponível da competência anterior. A virada de dezembro para janeiro usa ano e mês corretos. Sem mês anterior no banco, usar o disponível importado de referência ou conservar a previsão existente com indicação de ausência.
2. Impostos usa bypass ou linha 40 de Desp. Anuais para a competência. [CK] Royalties usa bypass tanto no previsto quanto no realizado ou os respectivos valores do débito homônimo. Apto. 7L usa bypass ou soma Util (AD como data e AH como valor) no previsto. Seu realizado continua o valor gravado, correspondente à coluna S da importação.
3. Resgate pendente é o total previsto dos débitos marcados Invest.=S na origem menos créditos previstos descritos como Resgate Invest. A marcação é independente de cartão, e o cálculo pode ser negativo. Fechamento é a maior data válida em créditos e débitos da competência, ou vazio se não houver datas.
4. As linhas calculadas participam dos totais do pacote 1 uma única vez. Os bypasses não regravam valores importados, e a reimportação atualiza referências sem apagar ajustes manuais ou duplicar linhas. Luz Bypass não tem efeito sem vínculo comprovado.
5. Testar cenário sintético com os quatro bypasses, valores zero e nulo, resgate e data. Conferir paridade de 26-11 para H6, O19, H20, I20, O21, C29 e C35 em condições equivalentes às referências de origem, interpretando texto em I20 como ausência de valor monetário.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| finance-rules-unit | local | fast | `npm --prefix react-app run test:finance:rules` | Fórmulas, origem e precedência. |
| finance-rules-integration | local | medium | `npm --prefix react-app run test:finance:rules:integration` | Persistência mensal e reimportação isoladas. |
| finance-navigation-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Alteração de parâmetros e reflexo em Gestão. |

## Testes Planejados

- Unitário em `react-app/finance/monthRules.test.js` cobre virada do ano, casos com e sem bypass, fontes ausentes, resgate e fechamento.
- Integração em `react-app/finance/monthRules.integration.test.js` cobre persistência dos campos, referências e reimportação sem duplicidade.
- E2E em `react-app/e2e/finance.spec.js` cobre parâmetros por competência, indicadores e aplicação a linhas existentes.

## Rollback

Reverter a leitura e a exibição das regras complementares. Preservar os dados importados e as configurações mensais.
