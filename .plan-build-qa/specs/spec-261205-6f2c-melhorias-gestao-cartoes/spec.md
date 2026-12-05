# Spec: Melhorias em Gestão, Cartões e contas contábeis

Spec ID: 261205-6f2c
Data: 2026-12-05

## Objetivo

Usar a largura disponível como padrão do sistema, simplificar a operação em Gestão e incorporar a visão BTG e o controle de parcelas.

## Contexto

Gestão edita lançamentos em formulário inline. O catálogo e a referência SQL vinculam conta a uma natureza. A aba BTG de `Contas.xlsx` tem detalhe de compras em A:I, classificação em K:L e resumo por fatura e grupo em N:AH.

## Escopo

- Largura fluida para o sistema pelo [contrato já planejado](../spec-261205-a6e3-largura-total/contracts/package-1.md), estendida a Cartões neste trabalho.
- Criar e editar lançamentos em modal. Mostrar os totalizadores existentes em cards sem quebra de linha.
- Adicionar Cartões junto de Gestão, com dados da aba BTG.
- Registrar número e total de parcelas e reaproveitar sufixos legados válidos.
- Substituir o catálogo ativo pelo Anexo A e atribuir crédito ou débito ao lançamento.

## Fora de Escopo

Automação de faturas de outros emissores, geração de despesas futuras por parcelamento, importação automática de Cartões para Gestão e edição de `Contas.xlsx`.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Modais e totalizadores em Gestão | concluido | vite-build, finance-e2e |
| 2 | Plano de contas sem natureza | concluido | vite-build, finance-accounts-integration, finance-preservation, finance-e2e |
| 3 | Menu Cartões com a aba BTG | concluido | vite-build, finance-btg-tests, finance-e2e, finance-btg-reconciliation |
| 4 | Controle de parcelas | concluido | vite-build, finance-installments-tests, finance-e2e |

## Riscos

Os lançamentos históricos dependem dos códigos antigos. As fórmulas da aba BTG misturam resultados armazenados e expressões específicas do exportador. Os contratos exigem preservação de vínculos e conferência de valores na fonte.

## Sensores Esperados

Build Vite, integração de API/SQL, testes do leitor BTG, testes de parcelas e Playwright conforme o pacote.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | sim | Validar interpretação de dados sem navegador ou SQL. | BTG: regiões, datas, valores e resumo. Parcelas: limites, sufixos e restantes. | `react-app/finance/cardsWorkbook.test.js` e `installments.test.js` |
| Integracao | sim | Verificar fronteiras de persistência e de leitura. | Instalação limpa e migração idempotente de contas, histórico, crédito e débito na mesma conta, leitor/API BTG com fonte controlada, reconciliação da aba BTG e persistência de parcelas. | `react-app/finance/accounts.integration.test.js`, `preservation.test.js`, `cardsWorkbook.integration.test.js`, `cardsWorkbook.reconciliation.test.js` e `installments.integration.test.js` |
| E2E | sim | Verificar o comportamento pela navegação normal. | Modais e cards, configuração contábil e sinais, menu e filtros de Cartões, criação e edição de parcelas e leitura legada. A spec de largura cobre as telas já existentes. | `react-app/e2e/finance.spec.js` |

## Criterios de Conclusao

Os quatro pacotes e o contrato de largura referenciado têm aceite e evidência registrados. O roadmap aponta para essas evidências.

## Anexo A — Catálogo ativo

| Nome | Grupo |
| --- | --- |
| Salário | Fabrício |
| 13º | Fabrício |
| Antecipação de Férias | Fabrício |
| Projeto | Netview |
| IRPF | Netview |
| ISS | Netview |
| Colorado | Voryn |
| Colorado | Albino |
| Compras | Albino |
| Bradesco | dti |
| Reembolso | dti |
| Royalties | clubkids |
| Reembolso | clubkids |
| Compras | Madalena |
| Notebook | Hammer |
| Investimento | Investimento |
| DARF | Investimento |
| Financiamento | Groelandia |
| Condomínio | Groelandia |
| Luz | Groelandia |
| Internet | Groelandia |
| Melhorias | Groelandia |
| Manutenção | Groelandia |
| Mercado Pago | Cartão |
| Itaú | Cartão |
| BTG | Cartão |
| Nubank | Cartão |
| Bradesco Amz | Cartão |
| Inter | Cartão |
| Inglês | Carla |
| Faxineira | Lucia |
| Escola | Bianca |
| Aquisição | Tiggo 7 |
| Seguro | Tiggo 7 |
| Manutenção | Tiggo 7 |
| Aquisição | Ford Ka |
| Seguro | Ford Ka |
| Manutenção | Ford Ka |
| Compras | Fabrício |
| Vendas | Fabrício |
| Compras | Amanda |
| Vendas | Amanda |
| Reserva | Impostos |

