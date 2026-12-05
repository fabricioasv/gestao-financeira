# Evaluation: Package 4

Score: 1

## Resumo De Sensores

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| dotnet-build | - | sim | passou | `dotnet build azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | ...1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj     2 Aviso(s)     0 Erro(s)  Tempo Decorrido 00:00:03.39 |
| dotnet-test | - | sim | passou | `dotnet test azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | Determinando os projetos a serem restaurados... C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj   Todos os projetos estão atualizados para restauração. |
| vite-build | fast | sim | passou | `npm --prefix react-app run build` | 0 | vite v7.2.7 building client environment for production... transforming... ✓ 60 modules transformed. rendering chunks... computing gzip size... dist/index.html                   0.46 kB │ gzip:   0.29 kB dist/assets/index-DmGxz38q.css   10.35 kB │ gzip:   2.95 kB dist/assets/index-UVrqi8k2.js   467.28 kB │ gzip: 149.23 kB ✓ built in 2.73s npm notice run react-app@0.0.0 build npm notice run vite build |
| finance-installments-tests | medium | sim | passou | `node --test react-app/finance/installments.test.js react-app/finance/installments.integration.test.js react-app/finance/cardsWorkbook.test.js` | 0 | ...giões de BTG e preserva fatura, data, valor e precedência do grupo (8.7491ms) ✔ rejeita aba ausente, fatura inválida e datas locais impossíveis (2.2001ms) ✔ persiste, edita e consulta parcelas e mantém a descrição legada (820.7618ms) ✔ identifica a parcela legada, conserva pontuação da descrição e indica o restante (2.9189ms) ✔ trata sufixos fora dos limites e parênteses comuns como texto (0.4908ms) ℹ tests 5 ℹ suites 0 ℹ pass 5 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 2290.2675 |
| finance-e2e | slow | sim | passou | `npm --prefix react-app run test:finance:e2e` | 0 | ...s do BTG, resumo de grupos e classificação (1.1s)    3 passed (18.4s) npm notice run react-app@0.0.0 test:finance:e2e npm notice run playwright test [WebServer] (node:41932) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. [WebServer] (Use `node --trace-warnings ...` to show where the warning was created) (node:10500) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. (Use `node --trace-warnings ...` to show where the warning was created) |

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

- Executado em: 2026-12-05T13:03:52.042Z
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
