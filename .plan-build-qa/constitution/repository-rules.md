# Constitution: Repository Rules

Este arquivo consolida regras existentes detectadas no repositorio durante o bootstrap. Ele nao substitui os arquivos originais.

## Fontes Lidas

- .github/workflows/main_fa-gestao-financeira.yml
- .github/workflows/main_wa-gestao-financeira.yml
- react-app/README.md

## Trechos Operacionais Extraidos

### .github/workflows/main_fa-gestao-financeira.yml

  - # Docs for the Azure Web Apps Deploy action: https://github.com/azure/functions-action
  - name: Build and deploy dotnet core project to Azure Function App - fa-gestao-financeira
  - DOTNET_VERSION: '8.0.x' # set this to the dotnet version to use
  - build-and-deploy:
  - - name: Setup DotNet ${{ env.DOTNET_VERSION }} Environment
  - uses: actions/setup-dotnet@v1
  - dotnet-version: ${{ env.DOTNET_VERSION }}
  - - name: 'Resolve Project Dependencies Using Dotnet'
  - dotnet build --configuration Release --output ./output
  - - name: Cleanup build output
  - echo "Cleaning build output: ${{ env.AZURE_FUNCTIONAPP_PACKAGE_PATH }}/output"

### .github/workflows/main_wa-gestao-financeira.yml

  - # Docs for the Azure Web Apps Deploy action: https://github.com/Azure/webapps-deploy
  - name: Build and deploy Node.js app to Azure Web App - wa-gestao-financeira
  - build:
  - - name: npm install, build, and test
  - npm install
  - npm run build --if-present
  - npm run test --if-present
  - npm install --production
  - deploy:
  - needs: build
  - - name: Download artifact from build job
  - - name: 'Deploy to Azure Web App'

### react-app/README.md

  - The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).
  - 1. Execute `npm install`.
  - 4. Execute `npm run dev`, abra a URL indicada pelo Vite e acesse **Controle diário**.

## Regras de Preservacao

- Regras existentes do repositorio tem prioridade sobre este harness.
- Se este arquivo divergir de `AGENTS.md`, `CLAUDE.md`, README, CI ou documentacao local, siga a regra mais especifica e atualize esta consolidacao.
- Nao invente convencoes: derive regras de codigo, testes, scripts e documentos existentes.
