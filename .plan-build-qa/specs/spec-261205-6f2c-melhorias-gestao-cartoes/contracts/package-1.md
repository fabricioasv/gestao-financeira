# Contract: Package 1

Estado: concluido

## Package

1 — Modais e totalizadores em Gestão.

## Objetivo

Modais e totalizadores em Gestão.

## Arquivos Permitidos

`react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinanceView.css`, `react-app/src/components/FinanceDialog.jsx` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Reutilizar o componente de diálogo e manter as regras mensais e de cálculo. Depende do contrato de largura global referenciado na spec.

## Mudancas Proibidas

Alterações fora do objetivo do pacote e mudanças no arquivo original `Contas.xlsx`.

## Criterios de Aceite

1. Clicar em uma descrição editável abre o modal com os valores atuais. Acionar Novo abre o mesmo formulário vazio no modal. Salvar cria ou atualiza uma vez e fecha. Cancelar ou Escape descarta alterações locais e devolve foco ao acionador. Erro de API mantém o formulário aberto com os valores digitados.
2. Os totalizadores existentes aparecem em cards com os mesmos rótulos e valores para um mês fixado em teste. Cada conjunto de cards fica em uma única linha, inclusive a 390 px. Valores e rótulos ficam em uma linha dentro de cada card, com rolagem horizontal restrita ao conjunto quando necessário.
3. O E2E cobre criação, edição, cancelamento, erro, retorno de foco e geometria dos cards a 390 e 1440 px.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar o frontend. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Verificar os fluxos no navegador. |

## Testes Planejados

E2E em `react-app/e2e/finance.spec.js` para os dois fluxos de modal, falha de gravação e cards em desktop e celular.

## Rollback

Reverter os ajustes de interface e testes. O formato dos dados continua compatível.

