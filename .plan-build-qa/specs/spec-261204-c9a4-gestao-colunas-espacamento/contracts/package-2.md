# Contract: Package 2

Estado: concluido

## Package

2 — Data na tabela e tipografia compacta.

## Objetivo

Mostrar a data de cada lançamento nas duas tabelas de Gestão.

## Arquivos Permitidos

- `react-app/src/components/FinanceView.jsx` e `react-app/src/components/FinanceView.css`.
- `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Adicionar a coluna Data, compactar a fonte e o espaçamento entre células e atualizar a cobertura E2E. Reutilizar a resposta existente de `/api/finance`.

## Criterios de Aceite

1. Os cabeçalhos de Créditos e Débitos são Conta, Data, Desc., Previsto e Realizado, nessa ordem. A data vem de `entryDate`, é exibida em DD/MM/AAAA sem deslocamento de fuso e tem indicação acessível quando ausente. O estado vazio ocupa as cinco colunas.
2. O texto das linhas das duas tabelas usa 12 px, preservando os links de conta e edição, a leitura de valores e o espaçamento das demais telas.
3. As tabelas ficam lado a lado a 1440, 768 e 640 px e empilham a 390 px, sem rolagem horizontal da página. Em casos de conteúdo largo, a rolagem fica na própria tabela.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar a alteração de interface. |
| finance-navigation-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Verificar data preenchida e ausente, cabeçalhos, tipografia, estado vazio e regressões de layout. |

## Testes Planejados

- Atualizar `react-app/e2e/finance.spec.js` para verificar os cinco cabeçalhos, formato da data, travessão acessível, estado vazio e fonte de 12 px nas linhas. Reutilizar a verificação das quatro larguras e dos cliques em conta e descrição.

## Rollback

Reverter apenas as mudanças de renderização, CSS e E2E deste pacote. A data já existe na API e no banco.
