# Pluto

Site e aplicativo web do Pluto: todas as contas num lugar só, gastos categorizados automaticamente, divisões de orçamento e metas com valor mensal calculado.

- **`/`**: página de apresentação do produto.
- **`/inicio`, `/gastos`, `/orcamento`, `/metas`, `/contas`**: o aplicativo.

O app começa vazio. Os dados ficam num arquivo SQLite local (`data/pluto.db`), criado na primeira vez que o servidor sobe.

## Rodando

Requer Node.js 22.13 ou mais novo (usa o SQLite embutido do Node, `node:sqlite`).

```bash
npm install
npm run dev
```

Abra http://localhost:3000.

## Conectando bancos com a Pluggy (Open Finance)

Sem configuração, o app funciona só com contas e lançamentos manuais. Para ativar a conexão com bancos:

1. Crie uma conta em [dashboard.pluggy.ai](https://dashboard.pluggy.ai) e gere um **Client ID** e um **Client Secret**.
2. Copie `.env.example` para `.env.local` e preencha as duas variáveis.
3. Reinicie o `npm run dev`.

Na aba **Contas** aparece o botão **Conectar banco**. Com `PLUGGY_INCLUDE_SANDBOX=true`, o widget mostra os bancos de teste da Pluggy. A documentação da Pluggy informa as credenciais de teste de cada um.

### Como funciona

```
navegador                         servidor Next.js                      Pluggy
─────────                         ────────────────                      ──────
Conectar banco ──POST /api/pluggy/connect-token──▶ createConnectToken ──▶ token curto
widget Pluggy Connect  ◀────────── accessToken
(usuário autoriza no banco)
onSuccess(item) ──POST /api/pluggy/items──▶ syncItem(item.id) ──▶ contas + 90 dias de transações
                                            grava no SQLite
```

- O Client Secret nunca sai do servidor. O navegador só recebe um token de conexão de curta duração.
- A sincronização busca os últimos 90 dias. Transações já importadas são atualizadas, mas a categoria que você escolheu (ou que uma regra definiu) é mantida.
- As categorias da Pluggy são convertidas para as do Pluto em `src/lib/categories.ts`. Quando a conversão é incerta (um Pix para outra pessoa, por exemplo), o gasto aparece como "confirmar".
- Transferências entre contas suas e pagamento de fatura ficam na categoria **Entre contas** e não contam como gasto, para não somar a mesma compra duas vezes.
- A sincronização acontece ao conectar e quando você toca em **Sincronizar**. Webhooks (atualização automática) ainda não estão configurados.

## Estrutura

```
src/
  app/
    page.tsx              página de apresentação
    (app)/                páginas do aplicativo (client components)
    api/                  rotas REST que leem e gravam no SQLite
  components/
    Store.tsx             estado do app no navegador (carrega /api/state)
    Shell.tsx             navegação lateral (desktop) e barra inferior (celular)
    sheets.tsx            formulários e detalhes em painéis
    ConnectBank.tsx       botão + widget Pluggy Connect
  lib/
    db.ts                 conexão SQLite e migrações do esquema
    repo.ts               leitura e escrita, com validação
    pluggy.ts             cliente Pluggy e sincronização
    categories.ts         categorias do Pluto e conversão das categorias da Pluggy
    finance.ts            cálculos (gasto do mês, ritmo, valor mensal da meta)
    i18n.tsx              todos os textos da interface em português e inglês
```

## Contas e login

Cada pessoa cria a própria conta em `/entrar` (nome, e-mail e senha de pelo menos 8 caracteres) e só vê os próprios dados.

- Senhas são guardadas com scrypt (`src/lib/auth.ts`). A sessão é um token aleatório num cookie `httpOnly`, válido por 30 dias; no banco fica só o hash do token. Sair apaga a sessão no servidor.
- `src/proxy.ts` manda quem não tem sessão para `/entrar`. Toda rota da API confere a sessão de novo e responde 401 se ela não for válida.
- Dados criados antes do login existir (sem dono) passam para a **primeira conta criada**.
- Cada usuário tem a própria identidade na Pluggy (`pluto-user-<id>`), e um usuário não consegue sincronizar ou desconectar o banco de outro.

## Idiomas

O botão **PT / EN** (no topo do app e da página inicial) troca o idioma. A escolha fica salva no navegador. Todos os textos estão em `src/lib/i18n.tsx`: o objeto `en` tem o mesmo formato do `pt`, então o TypeScript avisa se faltar alguma tradução. As mensagens de erro do servidor vêm nos dois idiomas (`error` e `errorEn`). Valores continuam em reais nos dois idiomas.

Os valores são guardados em centavos (inteiros) para evitar erros de arredondamento.

Para mudar o esquema do banco, adicione um item novo em `MIGRATIONS` em `src/lib/db.ts`. Não edite os que já existem.

## Publicando (Railway)

O app guarda os dados num arquivo SQLite, então precisa de um servidor com disco persistente (a Vercel não serve).

1. Crie um projeto no [Railway](https://railway.com) a partir deste repositório. Ele detecta o Next.js e roda `npm run build` e `npm start`.
2. Adicione um **Volume** montado em `/data`.
3. Em **Variables**, defina `PLUTO_DB_PATH=/data/pluto.db`, `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET` e `PLUGGY_INCLUDE_SANDBOX=true`.
4. Em **Settings → Networking**, clique em **Generate Domain** para ter a URL pública.

### Números do MVP

`npm run metrics` mostra quantas pessoas se cadastraram e quantas conectaram um banco, criaram uma meta ou um orçamento. No Railway, rode pelo terminal do serviço (`railway ssh`, depois `npm run metrics`).

## Limitações atuais

- **Sem recuperação de senha.** Não há envio de e-mail, então quem esquecer a senha precisa de uma conta nova (ou de alguém que apague o usuário no banco). Também não há limite de tentativas de login; antes de colocar no ar, adicione um.
- **SQLite local.** Funciona bem num computador ou servidor próprio. Plataformas serverless (como a Vercel) não mantêm o arquivo entre requisições; nesse caso, troque por um banco hospedado (Turso, que é compatível com SQLite, ou Postgres).
- **Pluggy em produção** exige contrato com a Pluggy. O sandbox é gratuito e suficiente para testes e demonstrações.
