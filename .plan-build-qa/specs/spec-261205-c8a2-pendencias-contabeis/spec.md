# Spec: Pendências contábeis

Spec ID: 261205-c8a2
Data: 2026-12-05

## Objetivo

Consultar em um só lugar os créditos e débitos de Gestão que ainda precisam de uma conta contábil.

## Contexto

A API financeira já entrega lançamentos de todas as competências com código de conta opcional e competência própria. A linha de saldo anterior é uma referência de Gestão.

## Escopo

Adicionar Pendências ao menu logo após Configuração. Exibir um grid com edição pelo mesmo modal de Gestão com Competência no formato MM/AAAA, Tipo, Data, Descrição, Previsto e Realizado. Ordenar da competência mais recente para a mais antiga e usar data e ID decrescentes como desempate, com datas ausentes por último dentro de cada competência.

## Fora de Escopo

Cadastrar contas, sugerir classificação, incluir dados exclusivos de Cartões ou alterar API, esquema e cálculos.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Menu e grid de lançamentos sem conta | concluido | vite-build, finance-e2e |

## Riscos

A data do lançamento pode pertencer a outro mês. A coluna Competência deve refletir o campo period para manter a referência correta. Contas legadas vinculadas continuam fora da lista.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | nao | Seleção e ordenação simples observáveis na navegação. | — | — |
| Integracao | nao | O contrato da API e o esquema permanecem iguais. | — | — |
| E2E | sim | Validar o menu e o grid com dados controlados. | Duas competências, ambos os tipos, ordem, datas ausentes, contas vinculadas, saldo anterior, lista vazia, erro de carregamento e edição com classificação. | react-app/e2e/finance.spec.js |

## Criterios de Conclusao

Pacote 1 aceito com Score 1 e evidência no roadmap.

