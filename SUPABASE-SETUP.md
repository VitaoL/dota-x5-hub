# Instalando o "Importar por print" no Supabase

Guia pra quem é dono do projeto Supabase (ref `ypfyaumwwglyehmiqeuc`). O código do site já está pronto; falta instalar a parte do servidor. Leva uns 15 minutos.

**Sem essa instalação nada quebra:** o site continua igual, a importação por Match ID funciona como sempre, e a aba "Por print" só mostra "O servidor de importação ainda não foi instalado".

## O que a funcionalidade precisa e por quê

| Peça | Pra quê |
|---|---|
| 1 migration (`supabase/migrations/20261206000001_print_import.sql`) | cria `player_aliases` (nomes da Steam e nomes confirmados, só o organizador lê e grava), `players.aliases_synced_at`, e as colunas `matches.source` / `matches.print_fingerprint` (anti-duplicata de partida sem Match ID). Pode rodar com o site no ar, não muda nada do que existe. |
| Edge Function `scoreboard-extract` | recebe os prints, chama o Claude (chave fica só no servidor) e devolve o placar lido. |
| Edge Function `steam-names` | busca o nome atual e os nomes antigos de cada jogador na Steam pra ligar o nome do print ao jogador cadastrado. |
| Secrets | `ANTHROPIC_API_KEY` (obrigatório) e alguns opcionais, abaixo. |

As duas funções conferem no código se quem chamou está logado como organizador. Por isso `supabase/config.toml` tem `verify_jwt = false` nas duas. **Não mude isso**: com a verificação do gateway ligada, as chaves `sb_publishable_...` são recusadas.

## Passo a passo

Rode tudo na raiz do repositório (depois do merge, na branch `main`).

### 1. Migration

Escolha uma das duas formas.

- **Mais segura (a que o repo usa hoje): SQL Editor.** No painel do Supabase, "SQL Editor" → "New query", cole o conteúdo de `supabase/migrations/20261206000001_print_import.sql` e clique em "Run".
- **Pela CLI:** `npx supabase db push`. Só use se o projeto já estiver ligado (passo 2) **e** a migration inicial (`20261202000001_init_x5_opendota.sql`) já estiver registrada no histórico do Supabase. O init foi rodado colando no SQL Editor, então provavelmente **não** está registrada: o `db push` tentaria rodar o init de novo e falharia ou duplicaria coisas. Na dúvida, use o SQL Editor.

Depois de rodar a migration no SQL Editor, recarregue o cache de schema da API pra a tabela e as colunas novas aparecerem na hora. Rode numa nova query:

```sql
notify pgrst, 'reload schema';
```

### 2. Entrar e ligar o projeto

```bash
npx supabase login
npx supabase link --project-ref ypfyaumwwglyehmiqeuc
```

(O `link` pode pedir a senha do banco; ela não é guardada no repo.)

O `supabase/config.toml` vem com `project_id = ""`; o `link` faz a ligação com o projeto. Ele gera arquivos em `supabase/.temp/`: não faça commit deles (já estão no `.gitignore`).

### 3. Secrets

| Nome | Obrigatório? | O que é |
|---|---|---|
| `ANTHROPIC_API_KEY` | sim | Chave da API do Claude. Crie em Claude Console → API keys (https://console.anthropic.com), com crédito/cobrança ativa. Custa em torno de **US$ 0,10 a 0,25 por importação** (1 a 3 prints). |
| `STEAM_API_KEY` | não | Chave da Steam Web API (https://steamcommunity.com/dev/apikey; a conta Steam precisa ter feito alguma compra). Sem ela o nome atual vem da OpenDota; o histórico de nomes antigos vem da Steam de qualquer jeito. |
| `ALLOWED_ORIGINS` | não | Sites autorizados a chamar as funções (lista separada por vírgula, aceita `https://*.exemplo.com`). Se você não definir, vale o padrão de `supabase/functions/_shared/cors.ts`: `https://vitaol.github.io`, `https://x5-galera-real.pages.dev`, `https://x5-galera-teste.pages.dev`, `http://localhost:5173`, `http://localhost:5174`. **Se definir, a lista substitui o padrão**: inclua todos. Qualquer outro domínio que sirva o site precisa estar aqui. |
| `SCOREBOARD_MODEL` | não | Troca o modelo do Claude (padrão `claude-opus-5-5`, definido em `supabase/functions/scoreboard-extract/handler.ts`). |
| `SB_SECRET_KEY` | só se precisar | Chave `sb_secret_...` do projeto. Só use se o projeto desativou a chave legada `service_role`. `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` já vêm sozinhos no Supabase. |

Exemplo (troque pelos valores reais; nunca cole chave em arquivo do repo nem em chat público):

```bash
npx supabase secrets set ANTHROPIC_API_KEY=<sua-chave-anthropic>
npx supabase secrets set STEAM_API_KEY=<sua-chave-steam>
npx supabase secrets set ALLOWED_ORIGINS=https://vitaol.github.io,https://x5-galera-real.pages.dev,https://x5-galera-teste.pages.dev,http://localhost:5173
```

Pra conferir quais existem (só mostra os nomes): `npx supabase secrets list`.

### 4. Publicar as funções

```bash
npx supabase functions deploy scoreboard-extract
npx supabase functions deploy steam-names
```

O `verify_jwt = false` vem do `supabase/config.toml`; não precisa de flag.

### 5. Conferir

1. Preflight de CORS (troque a origem pela do seu site; deve responder `204`):

   ```bash
   curl -i -X OPTIONS "https://ypfyaumwwglyehmiqeuc.supabase.co/functions/v1/steam-names" \
     -H "Origin: https://vitaol.github.io" \
     -H "Access-Control-Request-Method: POST"
   ```

   Uma origem fora da lista responde `403`.
2. No site, entre como organizador → "Partidas" → "Por print". A tela já chama o `steam-names` ao abrir.
3. Envie um print do placar (veja a dica dos dois prints no README), confira a revisão e salve uma partida.
4. Se algo falhar: painel do Supabase → Edge Functions → escolha a função → "Logs".

## Problemas comuns

| O que aparece | Causa | Conserto |
|---|---|---|
| "O servidor de importação ainda não foi instalado" (404) | função não publicada | passo 4 |
| 401 / 403 | não está logado, ou a conta não é a do organizador | entre com a conta do organizador |
| erro de CORS no console | a origem do site não está em `ALLOWED_ORIGINS` | refaça o `secrets set ALLOWED_ORIGINS` incluindo o domínio (se não pegar, publique as funções de novo) |
| 500 `missing_secret` | falta `ANTHROPIC_API_KEY` | passo 3 |
| 413 | prints grandes demais | o site já reduz; tente prints menores ou menos imagens (máx. 3) |
| 422 `not_scoreboard` | a imagem não é o placar | mande o print da aba SCOREBOARD |
| 502 (recusa / resposta ruim / falha do provedor) | o Claude recusou ou ficou fora do ar | tente de novo; veja os logs |
| Nomes Steam "desatualizados" (`stale`) | a Steam bloqueou o histórico por um tempo | espere; os nomes já guardados continuam valendo |
| Erro de tabela/coluna ao salvar | migration não rodou | passo 1 |

## Privacidade

- Os prints **não são guardados**: vão pro Claude só pra leitura e somem. Nada de imagem em log ou banco.
- A tabela `player_aliases` só pode ser lida e alterada pelo organizador (RLS).
- A chave da Anthropic existe só como secret do Supabase; nunca vai pro navegador nem pro repo.

## Prompt pronto pro Claude Code

Abra o Claude Code na raiz do repositório e cole:

```text
Quero instalar o "Importar por print" no meu projeto Supabase (ref ypfyaumwwglyehmiqeuc). Siga o arquivo SUPABASE-SETUP.md.

1. Leia o SUPABASE-SETUP.md inteiro, depois confira o estado do repositório com `git status` e `gh pr list`, e veja se estou na branch certa (a feature já deve estar mergeada na main).
2. Migration: mostre o que vai rodar de supabase/migrations/20261206000001_print_import.sql e PERGUNTE antes de executar qualquer SQL no banco remoto. Prefira o SQL Editor; só use `npx supabase db push` se o init já estiver registrado no histórico. Depois da migration no SQL Editor, rode `notify pgrst, 'reload schema';` pra recarregar o cache da API.
3. Rode `npx supabase login` (se precisar, me avise pra eu autorizar) e `npx supabase link --project-ref ypfyaumwwglyehmiqeuc` (o `supabase/config.toml` tem `project_id = ""`; o link faz a ligação). Não faça commit de nada em `supabase/.temp/` (está no `.gitignore`).
4. Secrets: peça pra mim cada valor (ANTHROPIC_API_KEY obrigatório; STEAM_API_KEY, ALLOWED_ORIGINS, SCOREBOARD_MODEL e SB_SECRET_KEY opcionais) e rode `npx supabase secrets set`. Nunca mostre, repita ou grave os valores em arquivo, log ou commit.
5. Publique as duas funções: `npx supabase functions deploy scoreboard-extract` e `npx supabase functions deploy steam-names`. Não mude o verify_jwt = false do supabase/config.toml.
6. Rode a verificação do passo 5 do guia (curl OPTIONS) e me diga o que eu devo testar no site (Partidas → "Por print"). Se algo der errado, consulte a tabela de problemas comuns.
7. No fim, me dê um relatório: o que foi feito, o que foi pulado e o que ainda falta eu fazer.
```
