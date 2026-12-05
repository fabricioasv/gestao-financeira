# Contract: Package 1

Estado: concluido

## Package

1 — Navegação no cabeçalho, modais e listas de Gestão.

## Objetivo

Apresentar uma navegação discreta, reunir configurações em uma página e permitir consultar os lançamentos por conta em Gestão.

## Arquivos Permitidos

- `react-app/src/App.jsx`, `react-app/src/App.css`.
- `react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinanceAccountsView.jsx`, `react-app/src/components/FinanceView.css`, `react-app/src/components/FinanceDialog.jsx`.
- `react-app/e2e/finance.spec.js`.

## Arquivos Proibidos

API, scripts SQL, planilhas, configurações locais, serviços de investimentos e código da Azure Function.

## Mudancas Permitidas

Mover o menu para o cabeçalho, substituir o submenu por uma página, reutilizar o catálogo e o formulário no modal e agrupar lançamentos por código para a consulta. Ajustar CSS dos controles, listas e diálogos.

## Mudancas Proibidas

Adicionar dependências, fazer migração, mudar valores ou regras de saldo, alterar endpoints ou reproduzir elementos de marca da referência visual.

## Criterios de Aceite

1. A 1440 px, o cabeçalho contém Resumo, Gestão, Posições, Proventos, Patrimônio, Rentabilidade, Lançamentos e Configuração na ordem atual, em uma linha. A seção ativa é anunciada e distinguível. A 390 px, todos os destinos são alcançáveis por teclado e toque, sem rolagem horizontal da página.
2. Configuração abre uma página sem submenu. O acesso Contábil abre um modal identificado com as contas existentes e o formulário atual. Uma conta cadastrada aparece na lista e fica disponível em Gestão para a sua natureza.
3. Gestão apresenta listas de Créditos e Débitos lado a lado a 1440 px e empilhadas a 390 px. As linhas mantêm data, descrição, valores e ação de edição. Quando houver conta, mostram código e nome; quando não houver, mostram “A classificar” sem ação de modal.
4. O acionamento da conta abre modal de leitura com código e nome, exibindo todos os lançamentos carregados com aquele código, inclusive de outras competências e incluídos em fatura. Cada registro informa competência, data quando disponível, descrição, previsto e realizado. Ordenar por competência e data decrescentes, usar ID para desempate e manter a competência selecionada na lista principal.
5. Os modais têm título acessível, botão Fechar, foco contido, fechamento com Escape e retorno de foco ao acionador. O modal de histórico não oferece escrita.
6. Menu e botões da aplicação usam peso de fonte entre 400 e 500. Navegação e ações secundárias são textuais, com contraste e foco visível. O teste também verifica que a Visão contábil e a edição continuam acessíveis e que o Resumo consulta o endpoint existente.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar a interface com as novas interações. |
| finance-navigation-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Cobrir os critérios 1 a 6 sem escrita no banco de desenvolvimento. |

## Testes Planejados

- Atualizar `react-app/e2e/finance.spec.js` para verificar menu no cabeçalho e ordem, modal de cadastro e disponibilidade da conta, layout a 1440 e 390 px, peso dos controles e foco/Escape.
- Simular lançamentos em duas competências, um item incluído em fatura e contas com o mesmo nome e códigos distintos; verificar que o modal exibe todos e apenas os vínculos da conta selecionada. Verificar estado de item sem conta, edição, Visão contábil e chamadas existentes de Resumo.
- Testes unitários e de integração dispensados conforme a estratégia da spec.

## Riscos

Históricos longos podem transbordar. Permitir rolagem no corpo do modal e testar o fechamento por teclado.

## Rollback

Reverter os arquivos da interface e do E2E deste pacote. Os dados e endpoints existentes não exigem reversão.

## Observabilidade

Reutilizar as mensagens de carregamento, erro e confirmação do catálogo. Nenhum registro financeiro deve entrar em telemetria nova.

## Duvidas Abertas

Nenhuma. Código refere-se ao identificador da conta contábil e o histórico abrange todas as competências carregadas.
