# Contract: Package 1

Estado: concluido

## Package

1 — Layout compacto de Gestão e cadastro contábil.

## Objetivo

Entregar o menu lateral, a visualização simultânea de Créditos e Débitos e o cadastro persistente de contas.

## Arquivos Permitidos

- `react-app/src/App.jsx`, `react-app/src/App.css`, `react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinanceView.css`, `react-app/src/components/FinanceAccountsView.jsx`.
- `react-app/finance/api.js`, `react-app/finance/accounts.integration.test.js`, `react-app/finance/preservation.test.js`.
- `react-app/e2e/finance.spec.js`, `react-app/playwright.config.js`, `react-app/package.json` e `react-app/package-lock.json` para executar os testes previstos.
- `.plan-build-qa/sensors.json` para corrigir o caminho do projeto nos comandos globais .NET.

## Arquivos Proibidos

Planilhas, arquivos de configuração local, código da Azure Function e serviço Google Sheets.

## Mudancas Permitidas

Adicionar a página Contábil e a criação de conta em `POST /api/finance/accounts`. Usar tabela existente, validação alinhada ao cadastro atual, SQL parametrizado e tratamento de conflito de código. Reutilizar o catálogo atual para listar e vincular contas.

Integrar o cabeçalho à coluna de conteúdo e estender o fundo do menu lateral da borda superior à inferior da página no desktop. Remover os cards do topo geral e dos topos de Resumo e Gestão; preservar os gráficos e suas tabelas associadas. Corrigir os dois sensores globais para apontar para o projeto .NET real, com as mesmas operações de compilação e teste.

## Mudancas Proibidas

Migração de esquema, importação no banco de desenvolvimento, alteração de valores existentes e ampliação da API local para produção.

## Criterios de Aceite

1. Em desenvolvimento o menu lateral apresenta Resumo, Gestão, Posições, Proventos, Patrimônio, Rentabilidade, Lançamentos e Configuração nessa ordem. Contábil abre a partir de Configuração.
2. A 1440 px, o conteúdo de Gestão tem largura máxima de 1120 px, texto das tabelas de até 13 px e Créditos e Débitos na mesma linha. A 390 px os painéis empilham, com rolagem confinada às próprias tabelas.
3. Contábil lista as contas e permite salvar código, nome, grupo e natureza (Crédito ou Débito). A conta aparece após recarregar. Dados inválidos recebem HTTP 400 e código duplicado recebe HTTP 409 sem sobrescrever a conta existente.
4. A conta nova aparece apenas no seletor da sua natureza. A API rejeita relação incompatível. Criar e editar lançamento e consultar a visão contábil continuam funcionando.
5. Comparar respostas de leitura de GET `/api/finance` antes e depois da implementação no banco de desenvolvimento, registrando a igualdade dos 43 registros importados de 2026-11 e das 106 contas existentes. A integração de Resumo e investimentos continua usando os endpoints existentes da Azure Function.
6. A 1440 px o menu lateral começa no topo da página e cobre pelo menos toda a altura da janela; o cabeçalho e o conteúdo começam à direita do menu. Em 390 px o cabeçalho e a navegação aparecem antes do conteúdo, com os controles acessíveis e sem rolagem horizontal da página. Resumo e Gestão abrem sem os cards superiores.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilação do frontend. |
| finance-accounts-api | local | medium | `npm --prefix react-app run test:finance:integration` | Cobrir os critérios 3 e 4 com SQL Server de teste e dados descartáveis. |
| finance-navigation-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Cobrir navegação, cadastro e critérios de layout no navegador isolado. |
| finance-data-preservation | local | medium | `npm --prefix react-app run test:finance:preservation` | Comparar os registros e contas reais do critério 5 com um snapshot privado capturado via GET antes da implementação. |

## Testes Planejados

- Integração em `react-app/finance/accounts.integration.test.js` verifica criação, recarga, duplicidade, dados inválidos e natureza incompatível.
- E2E em `react-app/e2e/finance.spec.js` verifica ordem e altura do menu, posição do cabeçalho, ausência dos cards superiores, layout nas duas resoluções, cadastro e seleção por natureza, fluxo de edição, visão contábil e consulta ao Resumo.
- A integração e o E2E devem falhar explicitamente quando faltar a configuração isolada de teste. O banco de desenvolvimento fica reservado à verificação de leitura.
- A verificação de preservação usa `react-app/finance/preservation.test.js` e um snapshot fora do repositório. Registrar apenas o resultado e as contagens.

## Riscos

Conflitos de código devem preservar a conta existente. Tabelas extensas precisam de rolagem própria em cada painel.

## Rollback

Reverter apenas as alterações deste package. As contas criadas continuam legíveis pela v0 porque usam o esquema atual. Qualquer remoção de dados exige aprovação específica e verificação prévia dos vínculos.

## Observabilidade

Exibir mensagens de sucesso, código duplicado e erro de validação na tela, sem incluir valores sensíveis em logs.

## Duvidas Abertas

Nenhuma para o escopo delimitado.
