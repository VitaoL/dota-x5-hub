# Como funciona o X5 da Galera

Guia para quem vai mexer no front. Explica de onde vêm os dados, onde fica cada coisa e o que dá para mudar sem quebrar nada.

Site: https://vitaol.github.io/dota-x5-hub/

## Começando

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes (rodam também no deploy)
npm run build    # confere se compila
```

- **Sem `.env`**, o site roda em **modo local**: você é o organizador e tudo fica salvo só no seu navegador. É o melhor jeito de mexer no visual sem medo de estragar os dados de verdade.
- **Com `.env`**, o site usa o banco de verdade (Supabase). Peça as duas variáveis (`VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`) pra quem cuida do projeto. O `.env` não vai pro git.

**Deploy:** todo push no `main` roda os testes e publica no GitHub Pages sozinho (`.github/workflows/deploy-pages.yml`). Se um teste falhar, o site não é atualizado. Leva uns 2 minutos.

## Stack

| Coisa | Para quê |
|---|---|
| React 19 + Vite 6 + TypeScript | base do site |
| Tailwind v4 | estilo (tema em `src/styles.css`) |
| TanStack Query | busca e cache dos dados |
| Supabase | banco, login e permissões |
| OpenDota API | estatísticas do Dota (grátis, sem chave, limite de ~60 requisições por minuto) |
| recharts | gráficos |
| lucide-react | ícones |
| sonner | avisos (toast) |
| Vitest | testes |

## Mapa das pastas

```
src/
  main.tsx            ponto de entrada (React Query + toaster)
  App.tsx             header, menu e "roteador" (troca de página)
  config.ts           nome da temporada
  styles.css          cores, fontes e classes do tema
  pages/              uma página por arquivo
    Home.tsx            início: banner, patrocinador, campeões, destaques, top 3 da zoeira, ranking, mural
    Players.tsx         lista de jogadores + formulário de cadastro
    PlayerProfile.tsx   perfil: números do X5, OpenDota, ficha da zoeira, parças e rivais
    Matches.tsx         importar partida pelo Match ID + mural com "remover"
    Login.tsx           entrar com o login da galera
  components/
    bits.tsx            peças pequenas: foto do jogador, ícone de herói, card de partida, estado vazio
    zoeira.tsx          gráfico de partidas por dia, ficha da zoeira e top 3 da página inicial
    product-tour.tsx    tour do botão "Dúvida"
    ui/                 botão, input e badge (estilo shadcn)
  lib/                  lógica, sem tela
    store.ts            lê e grava jogadores e partidas (Supabase ou navegador)
    supabase.ts         cliente do Supabase (só existe se o .env estiver preenchido)
    hooks.ts            hooks que as páginas usam para pegar dados
    opendota.ts         chamadas à OpenDota
    ranking.ts          ranking, campeões e parça/freguês/pai
    link.ts             liga jogador da partida ao jogador cadastrado
    zoeira.ts           calcula a ficha da zoeira
    frases.ts           banco de piadas (edite à vontade)
    images.ts           imagens dos jogadores (pasta public/Img)
  test/                 testes
public/Img/           fotos dos jogadores e do patrocinador
supabase/migrations/  SQL que cria o banco
```

## Páginas e rotas

O site usa **rotas com `#`** (funciona no GitHub Pages sem configuração de servidor). Quem decide a página é o `App.tsx`, lendo `location.hash`:

| Endereço | Página |
|---|---|
| `#/` | `Home` |
| `#/jogadores` | `Players` |
| `#/jogador/<id>` | `PlayerProfile` |
| `#/partidas` | `Matches` |
| `#/entrar` | `Login` |

**Para criar uma página nova:** crie o arquivo em `src/pages/`, acrescente um `else if` no `App.tsx` e, se quiser no menu, um item na lista `NAV`. Link é só `<a href="#/minha-pagina">`.

O `App.tsx` carrega os dados do X5 uma vez (`useX5Data`) e passa `data` (jogadores, partidas, stats) para as páginas. As páginas não buscam no banco sozinhas.

## Os dados

### Do banco (Supabase), cadastrados pela galera

Tipos em `src/lib/store.ts`:

- **`Player`**: `id`, `nickname`, `dotaAccountId` (Friend ID do Dota), `photo` (nome do arquivo em `public/Img`), `hero`, `description`.
- **`Match`**: uma partida do X5. Guarda `externalMatchId` (Match ID do Dota), `playedAt`, `durationSec`, `winner` (`radiant`/`dire`) e o placar.
- **`MatchStat`**: uma linha por jogador por partida, com time, herói, K/D/A, GPM, XPM, dano e patrimônio.

Para ler, use `useX5Data()`. Para gravar, use `useX5Mutation(store.algumaCoisa)`. Ele grava e recarrega os dados sozinho:

```tsx
const remove = useX5Mutation(store.deleteMatch);
remove.mutate(match.id);
```

O `store` tem duas versões com a mesma interface (`X5Store`):

- `supabaseStore()` grava no banco;
- `localStore()` grava no `localStorage` (modo local, já vem com alguns jogadores de exemplo).

A tela não sabe qual está usando. **Ranking, mural e campeões são calculados só a partir das partidas cadastradas** (`ranking.ts`). Não existe tabela de ranking no banco.

### Da OpenDota, ao vivo e nunca gravados

`src/lib/opendota.ts`, usado pelos hooks:

- `usePlayerSummary(id)`: medalha, vitórias/derrotas, top 3 heróis, últimas 5 partidas, lanes e abandonos. Usado no perfil.
- `useZoeira(id)` e `useGangZoeira(players)`: partidas dos últimos 30 dias, transformadas na ficha da zoeira.
- `useHeroes()`: nomes e imagens dos heróis.
- `fetchMatch(matchId)`: dados de uma partida, usado na importação.

A OpenDota às vezes cai (erro 500) ou bloqueia por excesso de requisições. Por isso alguns campos vêm `null` e a tela mostra um aviso em vez de zeros falsos. **Não troque `null` por `0`.** Os hooks guardam cache (10 a 30 minutos) pra não estourar o limite.

## Fluxos principais

**Cadastrar jogador** (`Players.tsx`)
1. Apelido, ID do Dota (aceita o Friend ID ou o Steam64; `parseAccountId` converte) e uma imagem da lista.
2. O botão "Testar ID" consulta a OpenDota para ver se o perfil existe e é público.

**Importar partida** (`Matches.tsx`)
1. Cola o Match ID ou o link da OpenDota (`parseMatchId`).
2. `fetchMatch` traz os 10 jogadores.
3. `autoLinkPlayers` (`link.ts`) liga cada um ao jogador cadastrado com o mesmo ID do Dota. Quem tem perfil privado aparece sem ID, e o organizador escolhe na lista.
4. `linkProblem` impede salvar se alguém ficou sem vínculo ou repetido.
5. Salva a partida e as stats. Partida errada? "Remover partida".

**Zoeira** (`zoeira.ts` + `frases.ts`)
1. Pega as partidas dos últimos 30 dias de cada jogador na OpenDota.
2. Conta tudo no **horário de Brasília**: partidas por dia, dia recorde, jogos de hoje, madrugada (1h às 5h), sequência de derrotas, horas, winrate e média de mortes.
3. Cada gatilho que bater gera uma frase: **fato com número + piada sorteada** da categoria. Exemplo: "Jogou 13 partidas numa quinta (26/11) e perdeu 7. O chefe acha que a VPN caiu de novo 🫣".
4. O sorteio usa o ID do jogador e o dia como semente. A piada é a mesma o dia todo e muda no dia seguinte.
5. Na home, `GangZoeira` mostra o top 3 de quem mais jogou num dia só, com um título sorteado do dia.

## Mudanças comuns

| Quero… | Onde |
|---|---|
| Mudar ou acrescentar piadas | `src/lib/frases.ts`. Cada categoria precisa de **exatamente 15 frases, sem números e sem repetir** (o teste confere). O número vem do fato, não da piada. |
| Mudar quando uma piada aparece (ex.: 8 partidas num dia) | `buildZoeira` em `src/lib/zoeira.ts` |
| Mudar cores e fontes | variáveis em `src/styles.css` (`--background`, `--primary`, `--gold`, `--radiant`, `--dire`…). Use as classes do Tailwind ligadas a elas (`bg-card`, `text-gold`, `border-border`) em vez de cor fixa. |
| Imagem nova de jogador | coloque o arquivo em `public/Img/` e faça push. Ela aparece sozinha na lista do cadastro (plugin `playerImages` no `vite.config.ts`). Formato sugerido: `apelido-heroi.png`. |
| Trocar o patrocinador | `SPONSOR_IMAGE` em `src/lib/images.ts` e o bloco "Patrocinador" em `Home.tsx` |
| Nome da temporada | `src/config.ts` |
| Nova estatística no ranking | `buildStandings` em `src/lib/ranking.ts` e a aba em `Home.tsx` |
| Novo dado da OpenDota | uma função em `opendota.ts`, um hook em `hooks.ts` (com `staleTime`) e uso na página |

Imagens de arquivos em `public/` sempre passam por `imageUrl()`, porque o site roda numa subpasta (`/dota-x5-hub/`).

## Login e permissões

- **Ver** o site não precisa de login.
- **Cadastrar ou remover** jogadores e partidas exige estar logado com a conta da galera. Peça o login e a senha pra quem organiza; eles não ficam no repositório.
- O login é um nome simples. O `Login.tsx` transforma em e-mail interno (`<login>@x5galera.app`), porque o Supabase exige e-mail.
- Quem garante as permissões é o **banco** (políticas RLS no SQL de `supabase/migrations/`), não a tela. Esconder um botão é só visual.
- Existe uma conta só. O cadastro de contas novas está fechado.

## Banco (Supabase)

- O SQL que cria tudo é `supabase/migrations/20261202000001_init_x5_opendota.sql`. Tabelas: `players`, `matches`, `match_stats`, `seasons`, `user_roles`, `profiles`, `player_opendota_snapshots` (essa ainda não é usada).
- A chave do `.env` é a **publishable**: ela é pública, vai pro navegador e está no workflow de deploy. **Nunca** coloque no código a chave `secret`/`service_role` nem a senha do banco.
- Mudou o banco? Crie um SQL novo em `supabase/migrations/` (não edite o antigo), rode no SQL Editor do Supabase e ajuste o mapeamento de colunas em `supabaseStore()` (`store.ts`).

## Testes

`npm test` roda os testes de `src/test/`:

- `ranking.test.ts`: ranking, vínculo da partida com os cadastrados, funções da OpenDota e modo local;
- `zoeira.test.ts`: zoeira, horário de Brasília, sorteio, banco de frases e parça/freguês/pai.

Mexeu em lógica de `lib/`? Rode antes do push. Se falhar, o deploy não sai.

## Cards com herói (recorte + fundo)

Na página da partida e nos "Últimos campeões", cada jogador aparece recortado por cima do herói que jogou.

- **Recorte do jogador:** `public/recortes/`, com o mesmo nome da foto em `public/Img` (`Duda.jpg` usa `recortes/Duda.png`). PNG com fundo transparente.
- **Fundo do herói:** `public/fundos-herois/`. Pode usar o nome do jogo (`Faceless Void.png`, `Nature's Prophet.jpg`) ou o nome interno (`faceless_void.jpg`, `furion.jpg`). Maiúsculas, espaços, hífens e acentos não importam.
- Herói sem fundo próprio usa a arte oficial da Valve, borrada. Jogador sem recorte usa a foto normal.
- `npm run fundos` mostra quais heróis já têm fundo, quais faltam e quais arquivos estão com nome errado.
