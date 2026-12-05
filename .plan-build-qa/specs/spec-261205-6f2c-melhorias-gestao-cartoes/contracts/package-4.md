# Contract: Package 4

Estado: concluido

## Package

4 — Controle de parcelas.

## Objetivo

Controle de parcelas.

## Arquivos Permitidos

`react-app/finance/schema.sql`, `react-app/finance/api.js`, `react-app/finance/installments.js`, `react-app/finance/installments.test.js`, `react-app/finance/installments.integration.test.js`, `react-app/finance/cardsWorkbook.js`, `react-app/finance/cardsWorkbook.test.js`, `react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinanceCardsView.jsx` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Depende dos pacotes de contas e Cartões. O controle indica a posição da parcela e quantas vêm depois. A geração automática de despesas futuras está fora deste pacote.

## Mudancas Proibidas

Alterações fora do objetivo do pacote e mudanças no arquivo original `Contas.xlsx`.

## Criterios de Aceite

1. Na criação e edição em Gestão há campos opcionais para parcela atual e total. Os dois campos são exigidos quando houver parcelamento e aceitam inteiros com 1 ≤ atual ≤ total. A descrição e os campos persistem e reaparecem ao reabrir o lançamento.
2. Em Gestão, registros antigos com sufixo válido e em Cartões, compras BTG com o mesmo padrão apresentam o indicador de parcela. `Geladeira Pai. (2/10)` é exibida com descrição base `Geladeira Pai.`, indicador `2/10` e 8 parcelas posteriores. `10/10` tem 0 posteriores. `0/10`, `11/10` e parênteses comuns permanecem texto sem interpretação automática. Dados explícitos prevalecem sobre sufixo textual.
3. A criação e a edição preservam os totais, criam ou atualizam somente o lançamento selecionado e mantêm a descrição original para auditoria dos registros antigos. As parcelas posteriores são calculadas por total menos atual.
4. Unitários verificam limites, sufixo e cálculo. Integração cobre persistência e leitura de registros legados. E2E cria, edita e reabre uma parcela em Gestão e verifica um parcelamento importado em Cartões.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar o frontend. |
| finance-installments-tests | local | medium | `node --test react-app/finance/installments.test.js react-app/finance/installments.integration.test.js react-app/finance/cardsWorkbook.test.js` | Verificar validação, persistência e leitura de parcelas. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Verificar os fluxos no navegador. |

## Testes Planejados

Unitário e integração em `installments*.test.js` e cobertura BTG em `cardsWorkbook.test.js`. E2E em `finance.spec.js` para os casos dos critérios de aceite.

## Rollback

Reverter interface e API. Preservar as colunas opcionais em rollback inicial. Antes de removê-las, exportar os dados e materializar o sufixo quando necessário para manter a informação no formato anterior.

