# Spec: Gestão em formato de planilha e espaçamento compacto

Spec ID: 261204-c9a4

## Objetivo

Facilitar a leitura vertical dos lançamentos e aproximar o conteúdo do cabeçalho em todas as telas.

## Contexto

Gestão apresenta Créditos e Débitos lado a lado acima de 600 px. A conta abre o histórico em modal e cada lançamento pode ser editado. O cabeçalho e a área principal são compartilhados pelas telas.

## Escopo

- Cada painel de Gestão apresenta Conta, Data, Desc., Previsto e Realizado. Conta mostra somente o código contábil e abre o histórico. Desc. mostra a descrição e dá acesso à edição.
- Reduzir o espaço vertical entre o cabeçalho global e o começo do conteúdo em Resumo, Gestão, Posições, Proventos, Patrimônio, Rentabilidade, Lançamentos e Configuração.
- Aproximar os painéis de Créditos e Débitos dos controles de Gestão. Preservar as duas colunas acima de 600 px e o empilhamento em larguras menores.

## Fora de Escopo

Transformar as demais telas em tabelas, mudar a navegação, importar planilhas e alterar cálculos, banco ou API.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Tabelas de Gestão e espaçamento comum | concluido | vite-build, finance-navigation-e2e |
| 2 | Data na tabela e tipografia compacta | concluido | vite-build, finance-navigation-e2e |

## Riscos

Descrições e valores longos podem comprimir as colunas. A solução deve manter a largura da página e preservar a edição por teclado.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | nao | Mudança de estrutura visual sem regra de cálculo nova. | — | — |
| Integracao | nao | API e persistência são reutilizadas. | — | — |
| E2E | sim | Cabeçalhos, geometria e ações são verificáveis no navegador. | Colunas e formato de data, histórico pelo código, edição pela descrição, largura responsiva e espaçamento em todos os destinos. | react-app/e2e/finance.spec.js |

## Criterios de Conclusao

Packages 1 e 2 aprovados no gate PBQ e registrados no roadmap.
