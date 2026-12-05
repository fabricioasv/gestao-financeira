# Contract: Package 2

Estado: concluido

## Package

2 — Criar ou clonar competência.

## Objetivo

Adicionar Nova competência junto ao seletor e gravar a competência zerada ou clonada numa transação. Separar a vinculação a papéis das regras mensais dos identificadores de importação quando o mês for clonado.

## Arquivos Permitidos

`react-app/src/components/FinanceView.jsx`, `react-app/src/components/FinanceMonthDialog.jsx`, `react-app/src/components/FinanceView.css`, `react-app/finance/api.js`, `react-app/finance/monthRules.js`, `react-app/finance/monthRules.test.js`, `react-app/finance/monthRules.integration.test.js`, `react-app/finance/migrations.js`, `react-app/finance/migrations/002-month-template.sql` e `react-app/e2e/finance.spec.js`.

## Mudancas Permitidas

Adicionar Nova competência junto ao seletor e gravar a competência zerada ou clonada numa transação. Separar a vinculação a papéis das regras mensais dos identificadores de importação quando o mês for clonado.

## Mudancas Proibidas

Alterar dados de outras telas, sobrescrever competências existentes ou editar a planilha original.

## Criterios de Aceite

1. O modal permite escolher o mês de destino e os modos Zerada e Clonar. O seletor de origem, no modo Clonar, oferece as competências existentes e vem preenchido com a mais recente pela data, mesmo que Gestão esteja exibindo outra. Em uma base sem meses, Nova competência continua acessível e somente Zerada está disponível.
2. Zerada cria saldo e ajuste em zero, sem lançamentos e com parâmetros editáveis. Percentuais e campos de ajuste opcionais começam vazios, com efeito neutro nos cálculos. Ao gravar, o mês novo é selecionado e pode receber lançamentos sem uma importação do Excel.
3. Clonar cria um planejamento independente, copiando descrições, tipos, contas, valores previstos, marcação de fatura e parâmetros configuráveis. Zera o saldo inicial e o ajuste, limpa valores realizados e referências de fechamento realizadas, e preserva o índice de parcelas sem avançá-lo. Datas de lançamentos são deslocadas em meses pela diferença entre origem e destino e limitadas ao último dia do mês quando necessário. As regras copiadas se vinculam aos novos lançamentos e usam as referências da competência de destino. Valores importados específicos do mês de origem e chaves de importação não são reaproveitados. A origem conserva seu estado.
4. A API rejeita mês inválido, duplicado e origem ausente. Uma falha durante a clonagem reverte toda a criação. Submissões concorrentes com o mesmo destino criam uma única competência. O E2E verifica cancelamento, defaults, ambos os modos e seleção do novo mês. Unitários cobrem ajuste de datas e regras. Integração SQL cobre persistência, concorrência e rollback.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| vite-build | local | fast | `npm --prefix react-app run build` | Compilar a aplicação. |
| finance-month-rules | local | fast | `npm --prefix react-app run test:finance:rules` | Verificar regras mensais e clonagem. |
| finance-month-integration | local | medium | `npm --prefix react-app run test:finance:rules:integration` | Verificar API e persistência em SQL isolado. |
| finance-e2e | local | slow | `npm --prefix react-app run test:finance:e2e` | Validar a navegação e os fluxos no navegador. |

## Testes Planejados

Unitários em `monthRules.test.js` para datas, referências e parcelas. Integração em `monthRules.integration.test.js` para os dois modos, independência da origem, integridade e conflitos. E2E em `finance.spec.js` com lista vazia e mês de origem selecionável.

## Rollback

Reverter a interface e a API. Preservar competências já criadas. Caso a migração de esquema seja necessária, conservar os novos campos na reversão inicial e validar restauração isolada antes de qualquer rollback de dados.

