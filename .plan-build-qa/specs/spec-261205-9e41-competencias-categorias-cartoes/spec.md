# Spec: Competências, Gestão e categorias de Cartões

Spec ID: 261205-9e41
Data: 2026-12-05

## Objetivo

Facilitar o planejamento por competência em Gestão e dar visibilidade à evolução mensal e à classificação dos lançamentos BTG.

## Contexto

Gestão exibe os parâmetros mensais em um acordeão e lista as competências existentes. As tabelas usam o código da conta. Cartões já lê os lançamentos, os vínculos de estabelecimento de K:L e o resumo mensal de valores e participação de N:AH em `Contas.xlsx`. Configuração oferece o modal Contábil. O esquema de desenvolvimento aplica migrações versionadas na primeira conexão.

## Escopo

- Card permanente de parâmetros mensais e remoção dos títulos internos Gestão e Cartões · BTG.
- Nova competência ao lado do seletor com as opções Zerada e Clonar. Origem padrão é a competência mais recente.
- Coluna Conta Desc. após Conta nos grids de Gestão.
- Gráfico histórico mensal de Cartões a partir do resumo BTG.
- Configuração de Categoria Cartões com cadastro de vínculos de estabelecimento e grupo e aplicação local na classificação.

## Fora de Escopo

Geração automática de competências ou parcelas, sobrescrita de um mês existente, alteração da planilha original e suporte a novos emissores.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Ajustes de interface de Gestão e Cartões | concluido | vite-build, finance-e2e |
| 2 | Criar ou clonar competência | concluido | vite-build, finance-month-rules, finance-month-integration, finance-e2e |
| 3 | Gráfico mensal de Cartões | concluido | vite-build, finance-btg-reconciliation, finance-e2e |
| 4 | Configuração de Categoria Cartões | concluido | vite-build, finance-card-categories, finance-btg-reconciliation, finance-e2e |

## Riscos

Clonar lançamentos realizados criaria duplicação no mês novo. As regras mensais precisam apontar para os lançamentos clonados sem reutilizar a identidade de importação. O resumo BTG inclui valores suplementares que precisam ser preservados ao reclassificar compras.

## Sensores Esperados

Build, Playwright, integração SQL isolada, testes unitários de regras e classificação e reconciliação com BTG, conforme o pacote.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | sim | Verificar regras determinísticas. | Datas e referências ao clonar, precedência de grupos, valores e participação após reclassificar. | `react-app/finance/monthRules.test.js`, `react-app/finance/cardsWorkbook.test.js` |
| Integracao | sim | Verificar persistência e consistência com a planilha. | Mês zerado e clonado, rollback e concorrência, cadastro de categorias, reconciliação de valores e participações BTG. | `react-app/finance/monthRules.integration.test.js`, `react-app/finance/cardCategories.integration.test.js`, `react-app/finance/cardsWorkbook.integration.test.js`, `react-app/finance/cardsWorkbook.reconciliation.test.js` |
| E2E | sim | Exercitar a navegação e verificar o resultado visível. | Card, títulos e colunas, criação e clonagem, evolução mensal, configuração de categoria e efeito em Cartões. | `react-app/e2e/finance.spec.js` |

## Criterios de Conclusao

Os quatro pacotes têm avaliação Score 1 e evidência no roadmap.

