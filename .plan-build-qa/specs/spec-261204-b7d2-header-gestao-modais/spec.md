# Spec: Menu no cabeçalho e consulta por conta em Gestão

Spec ID: 261204-b7d2

## Objetivo

Simplificar a navegação e consultar os lançamentos de uma conta sem sair de Gestão.

## Contexto

A versão atual tem menu lateral, cadastro de contas contábeis em Configuração e listas de lançamentos por natureza em Gestão. A API local já fornece contas e lançamentos de todas as competências.

## Escopo

- Menu textual no cabeçalho, com a ordem atual das seções e Configuração como página de destino.
- Página Configuração com acesso Contábil que abre um modal com o plano de contas e o cadastro existentes.
- Listas de Créditos e Débitos lado a lado no desktop. Cada linha exibe código e nome da conta contábil. O item de conta abre um modal com todos os lançamentos vinculados.
- Tipografia de peso regular ou médio, separadores discretos, superfícies claras e foco visível. A [Apple Brasil](https://www.apple.com/br/) serve de referência para a simplicidade da navegação textual.

## Fora de Escopo

Novos tipos de configuração, edição ou exclusão de contas, alterações na API ou no banco, retorno dos cards superiores e mudanças nas integrações de investimentos.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Navegação no cabeçalho, modais e listas de Gestão | concluido | vite-build, finance-navigation-e2e |

## Riscos

Os vínculos devem usar código, pois duas contas podem ter o mesmo nome. O modal precisa acomodar o histórico inteiro e manter a navegação por teclado.

## Sensores Esperados

Compilação Vite e teste Playwright com dados simulados.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | nao | A filtragem e a interação são observáveis no fluxo de navegador com contas e competências distintas. | — | — |
| Integracao | nao | O pacote reutiliza os contratos HTTP e a persistência já validados. | — | — |
| E2E | sim | Navegação, responsividade e foco dependem da interface renderizada. | Menu, Configuração, modais, cadastro, listas e filtragem entre competências, edição e visão contábil. | react-app/e2e/finance.spec.js |

## Criterios de Conclusao

Package 1 com todos os sensores obrigatórios aprovados e evidência registrada no progresso e no roadmap.
