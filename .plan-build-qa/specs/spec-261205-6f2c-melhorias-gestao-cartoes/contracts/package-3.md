# Contract: Package 3

Estado: concluido

## Package

3 — Menu Cartões com a aba BTG.

## Objetivo

Menu Cartões com a aba BTG.

## Arquivos Permitidos

`react-app/src/App.jsx`, `react-app/src/App.css`, `react-app/src/components/FinanceCardsView.jsx`, `react-app/src/components/FinanceView.css`, `react-app/finance/api.js`, `react-app/finance/cardsWorkbook.js`, `react-app/finance/cardsWorkbook.test.js`, `react-app/finance/cardsWorkbook.integration.test.js`, `react-app/finance/cardsWorkbook.reconciliation.test.js` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

BTG é a primeira fonte de Cartões e consulta a planilha fornecida em acesso local autorizado no servidor. Manter a planilha original intacta, fora dos arquivos públicos e de fixtures versionadas. O módulo é de consulta. Os dados de Cartões não geram lançamentos em Gestão automaticamente.

## Mudancas Proibidas

Alterações fora do objetivo do pacote e mudanças no arquivo original `Contas.xlsx`.

## Criterios de Aceite

1. Cartões aparece imediatamente após Gestão e usa o mesmo contêiner fluido. Ao abrir, a aba BTG mostra os lançamentos A:I e o resumo por grupo e fatura de N:AH, com seleção de competência. A tabela K:L alimenta a classificação e pode ser consultada na tela.
2. Para a cópia atual de `Contas.xlsx`, a conferência local identifica 2.749 lançamentos e 206 pares de apoio. O leitor separa as três regiões, preserva o valor e sinal de cada linha e a competência da fatura, usa a data da compra separadamente e ignora células vazias preenchidas apenas por fórmulas auxiliares. Dados calculados conferem com os valores armazenados na planilha, com tolerância de R$ 0,01 por célula do resumo.
3. Integração com planilha sintética cobre aba ausente, data inválida e importação/leitura repetida, que rende o mesmo conjunto. Exibir indisponibilidade da fonte quando aplicável. E2E verifica navegação, fatura, classificação e total com dados sintéticos.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar o frontend. |
| finance-btg-tests | local | medium | `node --test react-app/finance/cardsWorkbook.test.js react-app/finance/cardsWorkbook.integration.test.js` | Validar leitura, agrupamento e respostas da API com fixture sintética. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Verificar os fluxos no navegador. |
| finance-btg-reconciliation | local | medium | `node --test react-app/finance/cardsWorkbook.reconciliation.test.js` | Conferir lançamentos, pares e totais por célula contra Contas.xlsx na raiz. A falta da fonte falha com mensagem explícita. O teste publica somente contagens e resultado agregado. |

## Testes Planejados

Unitário e integração nos testes `cardsWorkbook*.test.js` para leitura, faixas, datas e totais, com conferência local da cópia fornecida. E2E de navegação e filtros em `finance.spec.js`.

## Rollback

Reverter a rota, a navegação e a leitura da planilha. A fonte e os lançamentos de Gestão não exigem restauração.

