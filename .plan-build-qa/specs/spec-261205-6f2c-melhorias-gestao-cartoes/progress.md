# Progress

## Estado Atual

concluido — quatro pacotes com Score 1. A spec de largura do sistema também tem aceite.

| Etapa | Status |
| --- | --- |
| 1. spec | ok |
| 2. contract (validacao) | ok |
| 3. implement | ok |
| 4. test/qa | ok |
| 5. roadmap | ok |

## Packages Concluidos

- [Package 1](evaluations/package-1.md) — modais de criação e edição, retorno de foco, reenvio após erro e cards dos totalizadores em uma linha.
- [Package 2](evaluations/package-2.md) — 43 pares de nome e grupo ativos, vínculos e regras mensais preservados, crédito e débito na mesma conta e saldo de R$ 70 no cenário de aceite. A migração foi executada e repetida em banco SQL isolado.
- [Package 3](evaluations/package-3.md) — menu Cartões ao lado de Gestão, leitura BTG com fatura, grupos e classificação. A reconciliação conferiu 2.749 lançamentos, 206 classificações e 840 células do resumo.
- [Package 4](evaluations/package-4.md) — parcelas opcionais persistidas em Gestão e reconhecimento de registros legados e de compras BTG. A edição mantém a descrição original e os totais.
- [Largura do sistema](../spec-261205-a6e3-largura-total/evaluations/package-1.md) — layout fluido e rolagem restrita às tabelas ou faixas que excedem a página.

## Decisoes Tecnicas

- Cartões consulta a planilha local e preserva a separação entre as compras BTG e o pagamento da fatura em Gestão. A reconciliação inclui a fórmula suplementar que a aba BTG referencia em outra aba.
- O tipo fica no lançamento. Contas antigas sem par exato saem do catálogo ativo e continuam disponíveis nos vínculos históricos.
- O parcelamento registra posição e quantidade restante. Cada gravação altera um lançamento.

## Evidencia de Validacao

A skill test executou `pbq contract check` nos quatro contratos e `pbq package close` nos pacotes com os sensores exigidos. O primeiro teste de largura encontrou a grade fixa de Lançamentos. O teste histórico de contas passou após limitar a comparação aos campos preexistentes e verificar separadamente o valor nulo dos novos campos de parcela.

Os sensores .NET concluíram com aviso NU1903 preexistente para `Microsoft.Extensions.Caching.Memory` 8.0.0.

## Ambiente Local

A validação SQL foi executada com bases e logins descartáveis. Em 2026-12-05, com autorização, foi criado e verificado um backup COPY_ONLY local de `gestao-financeira-db-dev` antes da migração. A primeira conexão da API aplica a versão pendente em transação e registra a versão em `dbo.finance_schema_migration`. Duas conexões concorrentes registraram apenas uma versão. A API de Gestão no Vite respondeu HTTP 200 com 43 lançamentos e 43 contas ativas. O build Vite passou. O rollback da operação pode usar o backup verificado `gestao-financeira-db-dev-pre-migration-20261205-101611.bak`.

## Esforço registrado

Medições disponíveis em `pbq dashboard . --json`. Os tokens incluem leituras de cache.

| Spec | Pacote | Horas ativas | Tokens | Origem |
| --- | --- | --- | --- | --- |
| spec-261205-a6e3-largura-total | 1 | 0,186 | 2039349 | codex via PBQ |
| spec-261205-6f2c-melhorias-gestao-cartoes | 1 | 0,002 | 107981 | codex via PBQ |
| spec-261205-6f2c-melhorias-gestao-cartoes | 2 | 0,044 | 544068 | codex via PBQ |
| spec-261205-6f2c-melhorias-gestao-cartoes | 3 | 0,025 | 504022 | codex via PBQ |
| spec-261205-6f2c-melhorias-gestao-cartoes | 4 | 0,048 | 643872 | codex via PBQ |
