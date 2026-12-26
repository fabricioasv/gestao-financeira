# Gestão Financeira

O Azure Static Web Apps serve o React e publica a API em TypeScript, compilada
para Node.js 22, em rotas `/api` no mesmo domínio. A API consulta a planilha
**Consolidado** por meio do Google Apps Script.

## Desenvolvimento local

Use Node.js 22 e Azure Functions Core Tools 4.

1. Copie `api/local.settings.example.json` para `api/local.settings.json` e
   configure `PLUGGY_SHEETS_READ_URL` com a URL do Apps Script. Inicie o Azurite
   se usar `UseDevelopmentStorage=true`.
   Se já tem um arquivo local, preserve os valores e use
   `FUNCTIONS_WORKER_RUNTIME=node`.
2. Em `api/`, execute `npm ci` e `npm start`. O script compila a API
   TypeScript e inicia o Functions Core Tools na porta 7071.
3. Em `react-app/`, execute `npm ci` e `npm run dev`. O Vite encaminha
   as chamadas `/api` para a API local.

Para abrir o Open Finance diretamente no Vite, defina
`LOCAL_FINANCE_OWNER_BYPASS` no bloco `Values` de
`api/local.settings.json` com uma chave aleatória de 32 a 128 caracteres
ASCII e reinicie os dois processos. O proxy do Vite envia a chave somente
à API local. No Azure, o acesso continua exigindo a função `finance_owner`.

## Publicação

1. Crie um Azure Static Web App com a API gerenciada. Na configuração de
   produção do recurso, defina `PLUGGY_SHEETS_READ_URL` com a URL do
   Google Apps Script de leitura.
2. Configure o secret `AZURE_STATIC_WEB_APPS_API_TOKEN_BRAVE_ISLAND_01C8CDF0F`
   com o token de implantação do Static Web App no GitHub. O
   [workflow do Azure](../.github/workflows/azure-static-web-apps-brave-island-01c8cdf0f.yml)
   publica front e API em produção a partir da `main` e cria um preview para
   pull requests. Configure `PLUGGY_SHEETS_READ_URL` também no preview para ler
   a planilha nesse ambiente.
3. No domínio do Static Web App, entre com uma conta com a função
   `finance_owner` e valide `/api/health`,
   `/api/sheets/proventos` e o carregamento da tela de Proventos.

## Pluggy Passport

No Passport, marque as conexões que o aplicativo pode consultar em
**Conexões na API**. Configure `CLIENT_ID`, `CLIENT_SECRET` e
`PLUGGY_ITEM_IDS` no ambiente **Production** do Static Web App. Use um ID
por conexão, separado por vírgula quando houver mais de um. Cada conexão
pode disponibilizar várias contas ou cartões. `PLUGGY_ITEM_ID` continua
aceito quando `PLUGGY_ITEM_IDS` está vazio.

Para usar o Passport localmente, configure as mesmas chaves no bloco
`Values` de `api/local.settings.json` e reinicie a API. Para habilitar
também **Sincronizar com a planilha**, configure `PLUGGY_SHEETS_WRITE_URL`
e `PLUGGY_SHEETS_WRITE_SECRET` nesse arquivo. Use a configuração de
leitura e o bypass local descritos acima.

O menu **Open Finance** mostra os saldos, a distribuição mensal por status
e o histórico por conta. O servidor reúne os lançamentos sincronizados na
planilha com os recentes do Passport. O botão **Atualizar do Passport**
relê os dados no servidor. O Passport continua responsável por atualizar
os dados no banco.

### Sincronizar com a Consolidado

1. Crie um projeto separado no Google Apps Script com uma conta que possa
   editar a Consolidado. Copie [open-finance.gs](../integrations/google-apps-script/open-finance.gs)
   e adicione o serviço avançado **Google Sheets API** com identificador `Sheets`.
2. Defina nas propriedades do script `CONSOLIDADO_SPREADSHEET_ID` com o ID
   da planilha e `PLUGGY_SHEETS_WRITE_SECRET` com um segredo aleatório de pelo
   menos 32 caracteres. Implante como **Aplicativo da Web**, escolha **Eu**
   em **Executar como** e **Qualquer pessoa** em **Quem pode acessar**.
   O segredo autentica cada chamada.
3. No Azure Static Web App, configure `PLUGGY_SHEETS_WRITE_URL` com a URL
   `/exec` do script e `PLUGGY_SHEETS_WRITE_SECRET` com o mesmo segredo.
   Guarde ambos no ambiente do servidor, fora do navegador e do Git.
4. Em **Open Finance**, clique em **Sincronizar com a planilha**.
   O servidor percorre o histórico disponível e grava na aba **Open Finance**
   da Consolidado. O resultado conta registros novos, atualizados e iguais.

A tela exibe a data e hora da última sincronização concluída, armazenada
na aba Open Finance. Se o script já estiver implantado, publique uma nova
versão na mesma implantação para preservar a URL `/exec`.

A chave de uma linha é o par **ID da conta + ID da transação**. Se o Passport
deixar de retornar um lançamento, a linha já registrada continua no histórico.

As colunas **Apelido da conta** e **Bypass** são preenchidas manualmente e
preservadas pela sincronização. O Open Finance usa o primeiro apelido
preenchido, na ordem da planilha, entre as linhas incluídas da conta.
Preencha **Bypass** com `TRUE` para excluir a linha das leituras e dos totais
calculados pelo Gestão Financeira. Limpe a célula ou use `FALSE` para incluir
a linha novamente. O saldo informado pelo banco continua vindo do Passport.

### Webhook do Passport

1. Gere um token aleatório de 32 bytes, por exemplo com
   `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
   Salve-o como `PLUGGY_PASSPORT_WEBHOOK_TOKEN` no ambiente do backend.
2. Em **Acesso via API → Webhooks**, use a URL
   `https://<domínio-do-app>/api/webhooks/passport/<token>` e selecione
   `item/updated`. Trate a URL completa como um segredo.
3. Para manter uma cópia compartilhada entre instâncias da API, configure
   opcionalmente `PLUGGY_SNAPSHOT_BLOB_URL` com a URL HTTPS de um único blob
   privado, incluindo um SAS restrito a leitura, criação e escrita. O webhook
   invalida essa cópia; a próxima consulta autenticada recarrega os dados.
   Sem essa configuração, a API consulta o Passport a cada leitura do painel.

## Acesso ao painel

O painel publicado abre uma tela **Entrar com GitHub**. No gerenciamento de
funções do Static Web App, convide a conta do GitHub com a função
`finance_owner` para liberar o painel e as rotas de leitura.

Para testar o login localmente, use o emulador do Azure Static Web Apps e
atribua `finance_owner` na tela de login simulada. O Vite sozinho serve o
frontend para desenvolvimento e encaminha as chamadas à API local.
