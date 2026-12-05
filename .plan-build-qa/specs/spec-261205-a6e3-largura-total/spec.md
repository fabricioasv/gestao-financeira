# Spec: Largura disponível em todo o sistema

Spec ID: 261205-a6e3

## Objetivo

Aproveitar a largura útil da janela em todas as telas do aplicativo.

## Escopo

Cabeçalho, área principal e painéis de Resumo, Gestão, Posições, Proventos, Patrimônio, Rentabilidade, Lançamentos e Configuração. O cabeçalho e o conteúdo compartilham margens laterais. Os diálogos preservam a largura adequada à leitura.

## Contexto

O conteúdo e Gestão têm teto de 1120 px, enquanto o cabeçalho tem teto de 1240 px.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Largura fluida e verificação responsiva | concluido | vite-build, finance-navigation-e2e |

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | nao | A alteração é de CSS e depende do layout renderizado. | — | — |
| Integracao | nao | A mudança não toca API ou persistência. | — | — |
| E2E | sim | O navegador mede largura e alinhamento em cada tela. | Oito destinos, janelas de desktop e celular, duas colunas em Gestão e rolagem de tabelas. | react-app/e2e/finance.spec.js |

## Criterios de Conclusao

Package 1 aceito no PBQ e registrado no roadmap.
