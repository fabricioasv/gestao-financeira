# Evaluation: Package 1

Score: 1

## Resumo De Sensores

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| dotnet-build | - | sim | passou | `dotnet build azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | ...1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj     2 Aviso(s)     0 Erro(s)  Tempo Decorrido 00:00:03.42 |
| dotnet-test | - | sim | passou | `dotnet test azure-functions/GestaoFinanceira.Functions/GestaoFinanceira.Functions.csproj` | 0 | Determinando os projetos a serem restaurados... C:\dti\gestao-financeira\azure-functions\GestaoFinanceira.Functions\GestaoFinanceira.Functions.csproj : warning NU1903: O pacote 'Microsoft.Extensions.Caching.Memory' 8.0.0 tem uma alta vulnerabilidade de gravidade conhecida, https://github.com/advisories/GHSA-qj66-m88j-hmgj   Todos os projetos estão atualizados para restauração. |
| finance-rules-unit | fast | sim | passou | `npm --prefix react-app run test:finance:rules` | 0 | ✔ totais, rodapé, fatura e precedência dos parâmetros mensais (6.7357ms) ✔ bypasses complementares, virada do ano, resgate e data de fechamento (1.9461ms) ✔ paridade com 26-11 de Contas.xlsx, somente leitura (3930.2179ms) ℹ tests 3 ℹ suites 0 ℹ pass 3 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 5169.4674 npm notice run react-app@0.0.0 test:finance:rules npm notice run node --test finance/monthRules.test.js |
| finance-rules-integration | medium | sim | passou | `npm --prefix react-app run test:finance:rules:integration` | 0 | ✔ migra esquema legado, persiste parâmetros e reimporta referências sem duplicar (855.4669ms) ℹ tests 1 ℹ suites 0 ℹ pass 1 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 2217.9899 npm notice run react-app@0.0.0 test:finance:rules:integration npm notice run node --test finance/monthRules.integration.test.js |
| finance-navigation-e2e | slow | sim | passou | `npm --prefix react-app run test:finance:e2e` | 0 | ...s e reflete valores sem duplicar as linhas (1.9s)    2 passed (13.5s) npm notice run react-app@0.0.0 test:finance:e2e npm notice run playwright test [WebServer] (node:38432) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. [WebServer] (Use `node --trace-warnings ...` to show where the warning was created) (node:37604) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set. (Use `node --trace-warnings ...` to show where the warning was created) |
| vite-build | fast | sim | passou | `npm --prefix react-app run build` | 0 | vite v7.2.7 building client environment for production... transforming... ✓ 58 modules transformed. rendering chunks... computing gzip size... dist/index.html                   0.46 kB │ gzip:   0.29 kB dist/assets/index-CJkfHm4y.css   10.17 kB │ gzip:   2.93 kB dist/assets/index-Cyu9Xq2Y.js   461.64 kB │ gzip: 147.58 kB ✓ built in 2.12s npm notice run react-app@0.0.0 build npm notice run vite build |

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

- Executado em: 2026-12-05T03:06:46.517Z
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
