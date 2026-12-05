# Evaluation: Package 3

Score: 1

## Resumo De Sensores

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| dotnet-build | - | sim | passou | `dotnet build azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | ...1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj     2 Aviso(s)     0 Erro(s)  Tempo Decorrido 00:00:04.42 |
| dotnet-test | - | sim | passou | `dotnet test azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | Determinando os projetos a serem restaurados... C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj   Todos os projetos estão atualizados para restauração. |
| vite-build | fast | sim | passou | `npm --prefix react-app run build` | 0 | vite v7.2.7 building client environment for production... transforming... ✓ 63 modules transformed. rendering chunks... computing gzip size... dist/index.html                   0.46 kB │ gzip:   0.29 kB dist/assets/index-DQUS8_m_.css   10.73 kB │ gzip:   3.04 kB dist/assets/index-Dshxye8o.js   475.64 kB │ gzip: 151.23 kB ✓ built in 2.44s npm notice run react-app@0.0.0 build npm notice run vite build |
| finance-btg-reconciliation | medium | sim | passou | `node --test react-app/finance/cardsWorkbook.reconciliation.test.js` | 0 | 2749 lançamentos, 206 classificações e 840 células conferidos. ✔ confere lançamentos, classificação e resumo com a aba BTG de Contas.xlsx (2891.1798ms) ℹ tests 1 ℹ suites 0 ℹ pass 1 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 3221.1314 |
| finance-e2e | slow | sim | passou | `npm --prefix react-app run test:finance:e2e` | 0 | ... Cartões e as aplica à fatura e ao gráfico (2.0s)    5 passed (20.3s) npm notice run react-app@0.0.0 test:finance:e2e npm notice run playwright test [WebServer] (node:24700) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. [WebServer] (Use `node --trace-warnings ...` to show where the warning was created) (node:41136) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. (Use `node --trace-warnings ...` to show where the warning was created) |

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

- Executado em: 2026-12-05T13:45:18.642Z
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
