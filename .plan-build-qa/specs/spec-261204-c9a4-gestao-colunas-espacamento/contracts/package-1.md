# Contract: Package 1

Estado: concluido

## Package

1 — Tabelas de Gestão e espaçamento comum.

## Objetivo

Exibir os lançamentos de Gestão em colunas alinhadas e reduzir a distância entre o cabeçalho e o conteúdo.

## Arquivos Permitidos

- `react-app/src/App.css` e `react-app/src/App.jsx`.
- `react-app/src/components/FinanceView.jsx` e `react-app/src/components/FinanceView.css`.
- `react-app/e2e/finance.spec.js`.

## Arquivos Proibidos

API, banco, scripts de importação, planilhas, configurações e integração de investimentos.

## Mudancas Permitidas

Transformar cada painel de lançamentos em tabela de quatro colunas e ajustar espaçamento global e em Gestão. Reusar o modal da conta e o formulário de edição existentes.

## Mudancas Proibidas

Alterar cálculos, remover dados do formulário ou do histórico, modificar endpoints ou impor a tabela de Gestão aos demais menus.

## Criterios de Aceite

1. Créditos e Débitos têm tabelas com cabeçalhos acessíveis `Conta`, `Desc.`, `Previsto` e `Realizado`, nessa ordem e sem coluna extra. Valores monetários ficam alinhados à direita e preservam a formatação atual. A descrição quebra linha quando necessário.
2. A célula Conta mostra somente o código contábil e abre o histórico existente. Sem conta, exibe travessão com indicação acessível de que falta classificar. A descrição permanece visível e permite abrir a edição por teclado e clique. O formulário e o histórico preservam data e indicação de fatura.
3. As tabelas ficam lado a lado a 1440, 768 e 640 px e empilham a 390 px. Descrições extensas e valores largos não provocam rolagem horizontal da página. Se necessário, a rolagem fica limitada à própria tabela.
4. A 1440 e 390 px, o primeiro elemento visível e em fluxo do conteúdo começa a até 12 px da borda inferior do cabeçalho, medido no topo da página, para Resumo, Gestão, Posições, Proventos, Patrimônio, Rentabilidade, Lançamentos e Configuração.
5. Em Gestão, sem formulário aberto, há até 8 px entre blocos consecutivos antes dos painéis e entre os controles de visão e o início dos painéis. O acesso à Visão contábil, os totais, os filtros e os estados de carregamento e erro continuam disponíveis.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar as alterações de interface. |
| finance-navigation-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Verificar tabelas, ações, responsividade e espaçamento com dados simulados. |

## Testes Planejados

- Atualizar `react-app/e2e/finance.spec.js` para verificar cabeçalhos, conta codificada, histórico, caso sem conta, edição pela descrição e Visão contábil.
- Verificar geometria das tabelas em 1440, 768, 640 e 390 px e ausência de rolagem horizontal na página com descrições e valores longos.
- Percorrer todos os destinos em 1440 e 390 px e medir o primeiro bloco visível. Verificar também a distância dos controles de Gestão aos painéis.

## Riscos

Margens dos componentes podem somar ao espaçamento global. Validar o primeiro bloco renderizado de cada destino.

## Rollback

Reverter as alterações de interface e E2E deste pacote. Nenhuma reversão de dados é necessária.

## Observabilidade

Reutilizar as mensagens de interface existentes.

## Duvidas Abertas

Nenhuma. O espaçamento se aplica a todos os destinos e as quatro colunas se aplicam a Gestão.
