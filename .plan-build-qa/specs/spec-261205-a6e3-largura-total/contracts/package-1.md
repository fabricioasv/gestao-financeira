# Contract: Package 1

Estado: concluido

## Package

1 — Largura fluida em todas as telas.

## Objetivo

Usar a largura disponível com margens comuns ao cabeçalho e à área principal.

## Arquivos Permitidos

- CSS em `react-app/src/App.css` e `react-app/src/components/FinanceView.css`.
- Ajuste da largura mínima da grade de gráficos em `react-app/src/components/MesAtualView.jsx`.
- Testes em `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Remover tetos de largura dos contêineres principais e ajustar a contenção de overflow em CSS. Atualizar as verificações de geometria no E2E.

A largura dos diálogos permanece conforme as regras de CSS existentes.

## Criterios de Aceite

1. Em todos os oito destinos, a caixa do cabeçalho interno e a área principal têm as mesmas bordas laterais, a 16 px de cada lado em larguras de 1440 e 1920 px e a 10 px em 390 px. As medidas toleram 1 px de arredondamento.
2. O primeiro painel de cada destino, e o conjunto de Créditos e Débitos em Gestão, usam a largura interna disponível. Os dois painéis continuam lado a lado a 640 px e acima, e empilham a 390 px.
3. A página não tem rolagem horizontal nas larguras verificadas. Tabelas que excedem o espaço disponível continuam rolando dentro da própria área. As interações e o espaçamento vertical atual permanecem cobertos pelo E2E.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar o frontend. |
| finance-navigation-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Medir layout e verificar navegação e Gestão. |

## Testes Planejados

Atualizar o E2E para percorrer os oito destinos a 1920, 1440 e 390 px, medir margens e largura dos painéis e verificar ausência de overflow na página. Manter os testes de geometria de Gestão em 640 e 768 px.

A 390 px, verificar também que uma tabela mais larga que o contêiner permite rolar internamente.

## Rollback

Reverter apenas os ajustes de CSS, grade de gráficos e E2E deste package.
