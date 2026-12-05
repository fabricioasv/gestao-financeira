# Contract: Package 1

Estado: concluido

## Package

1 — Disponível, Load Factory e meta do cartão.

## Objetivo

Materializar na Gestão as regras C4:C17 ligadas aos totais e às linhas Investimento e Meta cartão.

## Arquivos Permitidos

- `react-app/finance/schema.sql`, `react-app/finance/import.js`, `react-app/finance/api.js`.
- `react-app/finance/monthRules.js`, `react-app/finance/monthRules.test.js`, `react-app/finance/monthRules.integration.test.js`.
- `react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinanceView.css`, `react-app/e2e/finance.spec.js`, `react-app/package.json`.

## Mudancas Permitidas

Adicionar parâmetros e referências mensais às estruturas existentes de finanças, armazenar entradas manuais e referências importadas, expor os parâmetros e os resultados pela API local e incluir edição mensal em Gestão. Calcular no servidor com função pura e data de referência injetável.

## Mudancas Proibidas

Duplicar lançamentos gerados, sobrescrever valores efetivos, reclassificar contas, executar migração no banco de desenvolvimento sem autorização ou substituir a integração Google Sheets.

## Criterios de Aceite

1. C5 é o crédito previsto menos efetivo. C6 é o débito previsto menos efetivo, excluindo linhas com N=`S`. C7 é C4 + C5 − C6 + C14 e C8 é C7 × 7 / 31. Aplicar a mesma regra aos valores das linhas após cálculo, uma única vez. Preservar ajustes independentes de rodapé que existam na fonte, sem reaplicar C14.
2. O previsto de Investimento (O4) usa C17 quando preenchido, incluindo zero, e usa C16 × salário previsto (H4) quando o bypass está em branco. Persistir o fator como percentual e informar a base na tela. Reassociar a mesma linha por chave estável de importação ou vínculo explícito da competência, preservando id, conta, data e efetivo.
3. O cartão atual (C12) soma os valores previstos das linhas de débito com marcador literal `[Banco]` na descrição, sem reaplicar o filtro N=`S`. A meta (C10) usa a base da aba Cartão, linha 27, localizada por competência enquanto o mês está aberto. A partir do primeiro dia do mês seguinte, usa C12. Somar C11 em ambos os casos. A virada usa a data civil em America/Sao_Paulo. Uma fonte conferida sem correspondência equivale a zero como no SUMIFS. Uma fonte ainda não disponível fica explicitamente indisponível.
4. O previsto de Meta cartão (O17) é máximo entre zero e C10 − C12 enquanto a data do débito de referência K16 estiver vazia; com data preenchida, é zero. Usar referência estável ao débito de fechamento, não um nome fixo de banco para todas as competências. A linha conserva id, conta, data e efetivo.
5. Gestão exibe disponível mensal, previsão semanal, fator Load Factory e bypass em reais, meta, ajuste e cartão atual. Parâmetros salvos são isolados por competência e mantêm zero distinto de nulo. Dados existentes sem configuração conservam a previsão importada, sinalizando campos ainda sem referência.
6. Para 26-11, verificar paridade monetária com C5, C6, C7, C8, C10, C12, O4 e O17 nos cenários equivalentes à planilha, com tolerância de R$ 0,01 e data de referência fixada de acordo com o ramo da fórmula. Uma comparação suplementar com valores reais será somente leitura; testes automatizados usam dados sintéticos e banco de teste isolado. Nenhuma reimportação duplica o conjunto de 43 registros.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| finance-rules-unit | local | fast | `npm --prefix react-app run test:finance:rules` | Verificar precedência, datas, fórmulas, paridade e valores-limite. |
| finance-rules-integration | local | medium | `npm --prefix react-app run test:finance:rules:integration` | Verificar persistência, retrocompatibilidade e idempotência com SQL Server de teste. |
| finance-navigation-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Verificar edição e reflexo nos lançamentos em Gestão. |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar o aplicativo. |

## Testes Planejados

- Unitário em `react-app/finance/monthRules.test.js`. Precedência do bypass com zero e sem valor, mês aberto e fechado, fechamento do débito por data, meta residual com piso zero, soma de faturas previstas, sinais, referência ausente e disponível mensal/semanal.
- Integração em `react-app/finance/monthRules.integration.test.js`. Salvar e reler parâmetros, competência legada, reimportação idempotente e conservação de identificadores e efetivos. Aplicar esquema somente em SQL Server isolado autorizado.
- E2E em `react-app/e2e/finance.spec.js`. Alternar competência, editar e recarregar parâmetros, refletir previsto e totais, mostrar ausência de referência e preservar o fluxo atual de Gestão.

## Rollback

Reverter o cálculo e a exposição dos parâmetros. Preservar valores importados e dados adicionados. Remoção física de estrutura requer plano e autorização específicos.

## Observabilidade

Exibir erro no salvamento e estado de referência ausente na Gestão. Evidência de teste informa paridade sem publicar valores financeiros individuais.

## Duvidas Abertas

A definição de Luz Bypass fica fora deste package porque C23 não tem consumidor na aba de referência. Os demais bypasses fazem parte do package 2.
