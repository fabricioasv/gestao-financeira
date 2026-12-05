# Contract: Package 1

Estado: concluido

## Package

1 — Menu Pendências e grid contábil.

## Objetivo

Listar em um grid os créditos e débitos ainda sem conta contábil em todas as competências de Gestão.

## Arquivos Permitidos

`react-app/src/App.jsx`, `react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinancePendingView.jsx`, `react-app/src/components/FinanceView.css` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Adicionar o item de menu junto de Gestão com a mesma disponibilidade. Consultar a API financeira existente e montar o grid no frontend. Reutilizar o formulário, a gravação e o modal de edição de Gestão.

## Mudancas Proibidas

Alterar API, persistência, cálculos de Gestão e classificação automática ou adicionar edição inline ao grid.

## Criterios de Aceite

1. Pendências aparece imediatamente após Configuração, abre pelo menu e indica a seção ativa.
2. Um conjunto com dois meses exibe somente lançamentos sem vínculo contábil, incluindo crédito, débito e débito marcado como já incluído na fatura. Lançamentos com conta ativa ou legada ficam fora. O saldo do mês anterior fica fora por ser uma referência de Gestão.
3. As colunas são Competência, Tipo, Data, Descrição, Previsto e Realizado. O mês aparece como MM/AAAA a partir de period mesmo com data ausente ou em mês diferente. Previsto e Realizado usam os valores efetivos de Gestão, com as substituições de month.rules.overrides, formatação BRL, sinal definido pelo tipo e traço para valor ausente. O teste inclui uma substituição de valor previsto. Ordenar competência decrescente, data decrescente com ausentes no fim e ID decrescente para empates.
4. Uma lista sem ocorrências mostra “Nenhum lançamento sem conta contábil.” Falha na API mostra mensagem de erro. Em 390 px, o grid mantém a rolagem horizontal interna quando necessário.
5. O E2E verifica navegação, filtro, valores, ordenação, competência, estado vazio, erro e contenção da rolagem.

6. Clicar na descrição abre o modal de Gestão com os dados do lançamento. Cancelar devolve o foco. Ao salvar, a API recebe a competência original, conserva os valores armazenados quando houver cálculo e a linha sai do grid caso tenha recebido uma conta. Em caso de erro, manter modal e preenchimento. O E2E cobre edição, cancelamento, falha e gravação com conta.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar a navegação e o componente. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Validar o grid, estados de carregamento e navegação em navegador. |

## Testes Planejados

Adicionar cenário em `react-app/e2e/finance.spec.js` com dados de duas competências, contas legadas, saldo anterior, data ausente, lista vazia e falha da API. Atualizar a regressão do menu. Verificar edição pelo modal, cancelamento com restauração de foco e retirada da linha ao vincular uma conta.

## Rollback

Reverter a entrada de menu, os componentes, o CSS acrescentado e os testes do pacote. O banco mantém os dados existentes.

