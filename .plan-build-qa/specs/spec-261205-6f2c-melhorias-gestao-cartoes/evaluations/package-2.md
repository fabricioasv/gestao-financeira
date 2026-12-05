# Evaluation: Package 2

Score: 1

## Resumo De Sensores

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| dotnet-build | - | sim | passou | `dotnet build azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | ...1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj     2 Aviso(s)     0 Erro(s)  Tempo Decorrido 00:00:04.19 |
| dotnet-test | - | sim | passou | `dotnet test azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | Determinando os projetos a serem restaurados... C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj   Todos os projetos estão atualizados para restauração. |
| vite-build | fast | sim | passou | `npm --prefix react-app run build` | 0 | vite v7.2.7 building client environment for production... transforming... ✓ 60 modules transformed. rendering chunks... computing gzip size... dist/index.html                   0.46 kB │ gzip:   0.29 kB dist/assets/index-DmGxz38q.css   10.35 kB │ gzip:   2.95 kB dist/assets/index-UVrqi8k2.js   467.28 kB │ gzip: 149.23 kB ✓ built in 2.97s npm notice run react-app@0.0.0 build npm notice run vite build |
| finance-accounts-integration | medium | sim | passou | `npm --prefix react-app run test:finance:integration` | 0 | ✔ instala o catálogo e grava crédito e débito para a mesma conta (756.8762ms) ✔ migra o vínculo composto sem alterar a origem e mantém o catálogo na reexecução (284.949ms) ℹ tests 2 ℹ suites 0 ℹ pass 2 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 2155.5228 npm notice run react-app@0.0.0 test:finance:integration npm notice run node --test finance/accounts.integration.test.js |
| finance-preservation | fast | sim | passou | `npm --prefix react-app run test:finance:preservation` | 0 | ✔ preserva lançamentos, vínculos e parâmetros ao reimportar a planilha piloto (4583.3113ms) ℹ tests 1 ℹ suites 0 ℹ pass 1 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 5414.1598 npm notice run react-app@0.0.0 test:finance:preservation npm notice run node --test finance/preservation.test.js |
| finance-e2e | slow | sim | passou | `npm --prefix react-app run test:finance:e2e` | 0 | ...s do BTG, resumo de grupos e classificação (1.2s)    3 passed (25.2s) npm notice run react-app@0.0.0 test:finance:e2e npm notice run playwright test [WebServer] (node:42916) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. [WebServer] (Use `node --trace-warnings ...` to show where the warning was created) (node:10236) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. (Use `node --trace-warnings ...` to show where the warning was created) |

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

- Executado em: 2026-12-05T13:06:14.326Z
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
