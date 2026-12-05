# Evaluation: Package 4

Score: 1

## Resumo De Sensores

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| dotnet-build | - | sim | passou | `dotnet build azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | ...1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj     2 Aviso(s)     0 Erro(s)  Tempo Decorrido 00:00:03.09 |
| dotnet-test | - | sim | passou | `dotnet test azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | Determinando os projetos a serem restaurados... C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj   Todos os projetos estão atualizados para restauração. |
| vite-build | fast | sim | passou | `npm --prefix react-app run build` | 0 | vite v7.2.7 building client environment for production... transforming... ✓ 63 modules transformed. rendering chunks... computing gzip size... dist/index.html                   0.46 kB │ gzip:   0.29 kB dist/assets/index-DQUS8_m_.css   10.73 kB │ gzip:   3.04 kB dist/assets/index-Dshxye8o.js   475.64 kB │ gzip: 151.23 kB ✓ built in 2.94s npm notice run react-app@0.0.0 build npm notice run vite build |
| finance-card-categories | medium | sim | passou | `node --test react-app/finance/cardsWorkbook.test.js react-app/finance/cardsWorkbook.integration.test.js react-app/finance/cardCategories.integration.test.js` | 0 | ...a duplicidade concorrente (784.7123ms) ✔ entrega dados BTG da planilha local e informa fonte indisponível ou inválida (205.4911ms) ✔ interpreta as regiões de BTG e preserva fatura, data, valor e precedência do grupo (6.9207ms) ✔ rejeita aba ausente, fatura inválida e datas locais impossíveis (1.7232ms) ✔ reclassifica compras com preferência local e conserva suplementos, total e precedência (0.8011ms) ℹ tests 5 ℹ suites 0 ℹ pass 5 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 2564.386 |
| finance-btg-reconciliation | medium | sim | passou | `node --test react-app/finance/cardsWorkbook.reconciliation.test.js` | 0 | 2749 lançamentos, 206 classificações e 840 células conferidos. ✔ confere lançamentos, classificação e resumo com a aba BTG de Contas.xlsx (3009.7586ms) ℹ tests 1 ℹ suites 0 ℹ pass 1 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 3357.5809 |
| finance-e2e | slow | sim | passou | `npm --prefix react-app run test:finance:e2e` | 0 | ... Cartões e as aplica à fatura e ao gráfico (1.8s)    5 passed (21.1s) npm notice run react-app@0.0.0 test:finance:e2e npm notice run playwright test [WebServer] (node:34808) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. [WebServer] (Use `node --trace-warnings ...` to show where the warning was created) (node:22684) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. (Use `node --trace-warnings ...` to show where the warning was created) |

Status permitidos:

- `passou`
- `falhou`
- `pendente`
- `nao-aplicavel`

Regra:

- Todo sensor obrigatorio do contrato deve aparecer nesta tabela.
- `Score: 1` exige todos os sensores obrigatorios com status `passou`.
- Se algum sensor obrigatorio estiver `falhou`, `pendente` ou ausente, o Score deve ser `0`.

## Log De Execucao Dos Sensores

- Executado em: 2026-12-05T13:43:56.172Z
- Tiers: fast, medium, slow

## Resultado

Todos os sensores executados passaram.

## Evidencias

Ver tabela de sensores.

## Violacoes Encontradas

Nenhuma violacao critica encontrada pelos sensores executados.

## Riscos Residuais

Registrar manualmente riscos que os sensores nao cobrem.

## Proxima Acao Recomendada

Atualizar progress.md e roadmap.md se a spec foi concluida.
