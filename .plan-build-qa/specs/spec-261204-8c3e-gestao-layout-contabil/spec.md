# Spec: Layout compacto de Gestão e cadastro contábil

Spec ID: 261204-8c3e

## Objetivo

Organizar o acesso à Gestão e permitir cadastrar as contas usadas na classificação dos lançamentos.

## Contexto

A v0 usa React/Vite, a API local `/api/finance` e SQL Server. A competência 2026-11 tem 43 lançamentos importados. A tabela `dbo.finance_account` já guarda código, nome, grupo e natureza. A navegação atual é horizontal.

## Escopo

- Navegação lateral com Resumo, Gestão, Posições, Proventos, Patrimônio, Rentabilidade, Lançamentos e Configuração, nessa ordem. Contábil fica em Configuração.
- Interface compacta, com tipografia menor e Créditos e Débitos lado a lado em Gestão no desktop.
- Menu lateral em toda a altura no desktop, cabeçalho integrado à área de conteúdo e retirada dos cards superiores.
- Cadastro e consulta de contas em Configuração → Contábil. Reutilizar o plano de contas nos seletores de lançamento.

## Fora de Escopo

Edição ou exclusão de contas, reclassificação em massa, mudanças nas regras de saldo, publicação da API local e mudanças na integração dos investimentos com Google Sheets.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Layout, navegação e cadastro contábil | concluido | vite-build, finance-accounts-api, finance-navigation-e2e, finance-data-preservation |

## Riscos

Tabelas lado a lado podem gerar rolagem horizontal. Códigos duplicados e associação a contas de natureza incompatível precisam de tratamento na API.

## Sensores Esperados

Build do Vite, integração HTTP com SQL Server descartável, fluxo no navegador e comparação de dados reais por leitura.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | nao | A validação de cadastro é exercitada pela API e o layout exige navegador. | — | — |
| Integracao | sim | Confirma a persistência e as restrições reais do SQL Server. | Criação, recarga, duplicidade, dados inválidos e natureza incompatível. | react-app/finance/accounts.integration.test.js |
| E2E | sim | Confirma navegação, geometria e associação de uma conta recém-criada. | Desktop e viewport estreito, cadastro e seleção por natureza, edição dos lançamentos e visão contábil. | react-app/e2e/finance.spec.js |

## Criterios de Conclusao

Package 1 com todos os sensores aprovados e evidência registrada no progresso e no roadmap.
