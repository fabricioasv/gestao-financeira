# Spec: Regras mensais da planilha na Gestão

Spec ID: 261204-d3f8

## Objetivo

Reproduzir na Gestão os totais, parâmetros e vínculos de lançamentos das colunas B e C de Contas.xlsx.

## Contexto

Referência validada por leitura da aba 26-11, competência já importada com 43 lançamentos. As abas 26-10 e 26-12 confirmam que a posição e a presença de alguns parâmetros variam. A aplicação já importa C4 e C14 e calcula o saldo projetado. As células calculadas das linhas são importadas como valores.

## Escopo

- Package 1. Disponível mensal e semanal, Load Factory e bypass, meta, ajuste e valor atual do cartão. Refletir os valores calculados nas linhas de Investimento e Meta cartão.
- Package 2. Demais parâmetros B/C com efeito comprovado, incluindo Mês Ant., Impostos, [CK] Royalties e Apto. 7L. Expor resgate pendente e data de fechamento. A aba 26-11 não usa C23 (Luz Bypass) em nenhuma fórmula, portanto manter esse campo sem efeito sobre lançamentos até identificar uma regra.

## Mapeamento complementar para o package 2

| Referência em 26-11 | Regra |
| --- | --- |
| C19 → H6 | Previsto de Mês Ant. usa o bypass se preenchido, inclusive zero, ou o disponível da competência imediatamente anterior. Resolver pelo mês e ano, incluindo janeiro, com referência importada quando o mês anterior não estiver disponível no banco. |
| C21 → O19 | Previsto de Impostos usa o bypass ou soma da linha 40 de Desp. Anuais para a competência. A associação identifica a regra, evitando assumir que o bypass está sempre na mesma célula. |
| C25 → H20 e I20 | Bypass de [CK] Royalties substitui previsto e efetivo no crédito. Em branco, usar os valores correspondente ao débito homônimo, preservando a diferença entre zero e ausência. |
| C27 → O21 | Previsto de Apto. 7L usa o bypass ou soma dos débitos de Util no mês. O efetivo segue a fonte existente, sem substituição pelo bypass. |
| C29 | Resgate Invest. pendente é a soma dos débitos previstos marcados `Invest.=S` menos a soma dos créditos previstos com descrição contendo “Resgate Invest.”. Manter o marcador de investimento separado do marcador de fatura. |
| C35 | Data de fechamento é a maior data entre créditos e débitos da competência, com estado sem data quando ambas as listas estiverem sem datas. |

## Fora de Escopo

Reimplementar o Excel inteiro, importar todas as abas históricas, publicar a API, alterar integrações existentes de investimentos ou executar migrações no banco compartilhado sem autorização.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Disponível, Load Factory e meta do cartão | concluido | finance-rules-unit, finance-rules-integration, finance-navigation-e2e, vite-build |
| 2 | Demais bypasses, resgate e data de fechamento | concluido | finance-rules-unit, finance-rules-integration, finance-navigation-e2e |

## Riscos

Confundir valor em branco com bypass de zero, somar linhas geradas duas vezes, usar o marcador de fatura errado na meta ou misturar valores vigentes e históricos. Dependências da planilha devem ter origem identificável antes de substituir valores importados.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | sim | Proteger precedência, fórmulas e arredondamento. | Bypass nulo, zero e preenchido, mês fechado e aberto, meta residual, inclusão em fatura, valores negativos e referências ausentes. | react-app/finance/monthRules.test.js |
| Integracao | sim | Verificar persistência mensal e efeito real nas linhas, com SQL Server isolado. | Leitura retrocompatível, save/reload, reimportação idempotente, preservação de valores efetivos e dos identificadores importados. | react-app/finance/monthRules.integration.test.js |
| E2E | sim | Verificar o fluxo em Gestão. | Trocar competência, editar parâmetros, refletir totais e valores em linhas existentes e exibir estado sem configuração. | react-app/e2e/finance.spec.js |

## Criterios de Conclusao

Aceitar cada package pelo seu contrato, com comparação de paridade para 26-11 e cenários sintéticos para os demais ramos das fórmulas.
