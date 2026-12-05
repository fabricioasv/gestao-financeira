# Contract: Package 2

Estado: concluido

## Package

2 — Plano de contas sem natureza.

## Objetivo

Plano de contas sem natureza.

## Arquivos Permitidos

`react-app/finance/schema.sql`, `react-app/finance/db.js`, `react-app/finance/api.js`, `react-app/finance/import.js`, `react-app/finance/accounts.integration.test.js`, `react-app/finance/preservation.test.js`, `react-app/src/components/FinanceAccountsView.jsx`, `react-app/src/components/FinanceView.jsx` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Retirar a dependência da natureza da conta na API e no vínculo SQL. Preservar o tipo no lançamento e aplicar o sinal uma vez na apresentação e na consolidação. A migração é testada em base isolada com dados sintéticos. A execução em base real requer aprovação operacional.

## Mudancas Proibidas

Alterações fora do objetivo do pacote e mudanças no arquivo original `Contas.xlsx`.

## Criterios de Aceite

1. O catálogo ativo inicial tem exatamente os 43 pares Nome e Grupo do Anexo A. A dupla identifica a conta no catálogo e o código interno continua estável. Nomes iguais de grupos diferentes aparecem como escolhas distintas. Grid e cadastro de contas dispensam Natureza.
2. A mesma conta aceita Crédito e Débito na criação e edição. Em um mês sem realizados, um crédito previsto de R$ 100 e um débito previsto de R$ 30 na mesma conta contribuem respectivamente +100 e -30 para o saldo, resultando em R$ 70 quando os demais componentes são zero. Com valores positivos de entrada, débitos são exibidos com sinal negativo e créditos com positivo. Os totais preservam as regras de exclusão de itens já incluídos na fatura.
3. A migração em SQL preserva identificadores, datas, valores, competência, tipo de movimento, vínculos de origem e regras mensais. Reutiliza código para par já existente quando inequívoco. Contas antigas com histórico e sem par exato ficam disponíveis para leitura histórica e saem da lista ativa. Qualquer remapeamento ambíguo exige uma decisão explícita. Executar a migração duas vezes produz o mesmo catálogo e a mesma quantidade de lançamentos.
4. Integração valida instalação limpa, atualização com legado, reexecução e gravação dos dois tipos para o mesmo código. A suíte de preservação valida os mesmos lançamentos e vínculos antes e depois em base isolada e confere totais. A expectativa histórica de 106 contas é substituída pela checagem dos 43 pares ativos e da disponibilidade dos vínculos antigos. O E2E verifica cadastro, grid e os dois tipos em Gestão.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar o frontend. |
| finance-accounts-integration | local | medium | `npm --prefix react-app run test:finance:integration` | Validar API e migração em SQL de teste. |
| finance-preservation | local | fast | `npm --prefix react-app run test:finance:preservation` | Conferir importação e reimportação da planilha piloto em transação revertida no banco isolado indicado por FINANCE_TEST_SQL_CONFIG. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Verificar os fluxos no navegador. |

## Testes Planejados

Integração em `accounts.integration.test.js`, regressão em `preservation.test.js` e E2E em `finance.spec.js`, nos cenários de aceite.

## Rollback

Antes da execução em base real, registrar backup consistente e validar restauração. Reverter código e restaurar o esquema e mapeamento anteriores em base isolada. Se houver movimentos gravados no formato novo, preservar esses movimentos e reconciliar os vínculos antes da troca.

