# React + Vite

## Fonte de dados

A base de dados do sistema é a planilha Google Sheets chamada **Consolidado**.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
## Controle diário local

A v0 usa o SQL Server local em `127.0.0.1:1433`, banco e usuário `gestao-financeira-db-dev`. Use Node.js 20.19+ ou 22.12+ com suporte a `process.loadEnvFile`. Dentro de `react-app`:

1. Execute `npm install`.
2. Defina `FINANCE_DB_PASSWORD` no ambiente ou em `finance/.env.finance.local`. Para outra porta local, defina `FINANCE_DB_PORT`.
3. Execute `node finance/import.js` com `Contas.xlsx` na raiz do repositório. O comando também aceita o caminho da planilha como argumento.
4. Execute `npm run dev`, abra a URL indicada pelo Vite e acesse **Controle diário**.

O importador cria as tabelas `finance_*` e carrega somente a competência 26-11. Rodar a importação novamente mantém os lançamentos editados e importa apenas as linhas de origem que faltarem. Os arquivos Excel e as credenciais ficam locais. A aba de controle diário integra o servidor de desenvolvimento. As telas de carteira e investimentos continuam usando a integração existente.

Gestão aplica as migrações pendentes na primeira conexão com o SQL Server local. O banco registra as versões aplicadas em `dbo.finance_schema_migration`. Para evoluir o esquema, adicione um novo script SQL à lista ordenada em `finance/migrations.js` com uma versão inédita. Preserve os scripts de versões já publicadas.

### Análise de novembro de 2026

A aba **26-11** tem 16 créditos e 27 débitos. A competência segue a aba, inclusive para linhas com datas de outubro ou dezembro e para as linhas sem data. Valores em branco ficam em branco e valores explícitos de zero são preservados. A precisão de seis casas do Excel é preservada no banco, com exibição em centavos.

| Indicador | Previsto | Realizado |
| --- | ---: | ---: |
| Créditos | R$ 40.490,67 | R$ 42.632,83 |
| Débitos | R$ 46.872,85 | R$ 45.816,22 |

O saldo projetado de **−R$ 3.198,79** segue a fórmula da planilha. Ele usa o saldo de referência da conta corrente mais os créditos pendentes, menos os débitos pendentes, mais o ajuste da aba. Saldo de referência e ajuste são importados. Débitos marcados como já incluídos na fatura ficam fora dos totais para evitar duplicidade.

Os códigos vieram do cadastro da aba **Contabil**. A visão contábil é gerencial e agrega previsto e realizado por grupo e conta. Salário, 13º e Casa Groelândia têm classificação própria. O 13º está disponível no cadastro para novos lançamentos. Treze linhas ficaram **A classificar**, incluindo descrições como “Apto. 7L”. O formulário permite revisar a conta e registrar o valor realizado. Aportes e resgates identificados na aba mensal entram no fluxo de caixa em Movimentações patrimoniais.
