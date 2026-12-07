# Como funciona o X5 da Galera

Guia para quem vai mexer no front. Explica de onde vêm os dados, onde fica cada coisa e o que dá para mudar sem quebrar nada.

Site: https://vitaol.github.io/dota-x5-hub/

## Começando

```bash
npm install
npm run dev         # abre em http://localhost:5173
npm run dev:demo    # idem, com dados de demonstração (veja "Modo demonstração")
npm test            # testes (rodam também no deploy)
npm run build       # confere se compila
npm run build:demo  # build em modo demo
```

- **Sem `.env`**, o site roda em **modo local**: você é o organizador e tudo fica salvo só no seu navegador. É o melhor jeito de mexer no visual sem medo de estragar os dados de verdade.
- **Com `.env`**, o site usa o banco de verdade (Supabase). Peça as duas variáveis (`VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`) pra quem cuida do projeto. O `.env` não vai pro git.
- **Modo demo**: pra ver o site cheio, sem banco e sem dados reais. Detalhes mais abaixo.

**Deploy:** todo push no `main` roda os testes e publica no GitHub Pages sozinho (`.github/workflows/deploy-pages.yml`). Se um teste falhar, o site não é atualizado. Leva uns 2 minutos.

## Stack

| Coisa | Para quê |
|---|---|
| React 19 + Vite 6 + TypeScript | base do site |
| Tailwind v4 | estilo (tema em `src/styles.css`) |
| TanStack Query | busca e cache dos dados |
| Supabase | banco, login e permissões |
| OpenDota API | estatísticas do Dota (grátis; sem chave são ~60 requisições por minuto e 2.000 por dia) |
| `motion` (`motion/react`) | animações |
| three.js | só a Aegis 3D do início (carregada sob demanda, junto com o modelo `.glb`) |
| recharts | gráficos |
| lucide-react | ícones |
| sonner | avisos (toast) |
| Vitest | testes |

## Mapa das pastas

```
src/
  main.tsx            ponto de entrada (React Query)
  App.tsx             roteador por hash, LazyMotion, toaster, header, rodapé e tab bar
  config.ts           nome da temporada
  styles.css          tokens (cores, fontes) e utilitários do tema
  pages/              uma página por arquivo (só Home é carregada de cara; o resto é lazy)
    Home.tsx            início: Aegis, pódio, ranking, destaques da zoeira, patrocinador ("Oferecimento"), mural
    Players.tsx         lista de jogadores + formulário de cadastro
    PlayerProfile.tsx   perfil: números do X5, atributos, OpenDota, parças e rivais
    Matches.tsx         importar partida pelo Match ID + mural com "remover"
    MatchView.tsx       uma partida: placar, times e prêmios
    StartMatch.tsx      Jogar: aceitar partida e abrir o lobby
    Teams.tsx           Montar times: sorteio equilibrado
    Login.tsx           entrar (e, em modo local/demo, zerar os dados)
  components/
    broadcast/          peças de "transmissão" reaproveitáveis (veja abaixo)
    aegis/              Aegis 3D (AegisScene, AegisFallback, aegis-three.ts)
    shell/              SiteHeader, MobileTabBar, ModeBanner, SiteFooter, nav.ts (itens do menu)
    home/               AegisHero, Podium, RankingTable
    match/              AwardCard, TeamColumn, format.ts (páginas de partida)
    profile/            ProfileHero, Attributes, OpenDotaPanel, Relations, RosterCard, PlayerForm, PlayerPortrait
    teams/              PlayerPick, TeamColumn (Montar times)
    import/             "Por print": PrintImport (fluxo), ImageDrop, ReviewTable, PlayerSlotSelect, ConfidenceBadge
    bits.tsx            peças pequenas: foto do jogador, ícone de herói, card de partida
    zoeira.tsx          ficha da zoeira e top 3 da página inicial
    zoeira-chart.tsx    gráfico de partidas por dia (recharts, carregado sob demanda)
    product-tour.tsx    tour do botão "Dúvida"
    ui/                 botão, input e badge (estilo shadcn)
  lib/                  lógica, sem tela
    store.ts            lê e grava jogadores e partidas (Supabase, navegador ou demo)
    supabase.ts         cliente do Supabase (só existe se o .env estiver preenchido)
    hooks.ts            hooks que as páginas usam para pegar dados
    opendota.ts         chamadas à OpenDota
    ranking.ts          ranking, campeões, parça/freguês/pai e forma recente
    times.ts            Força e sorteio dos times
    partida.ts          relatório e prêmios da partida
    link.ts             liga jogador da partida ao jogador cadastrado
    zoeira.ts           calcula a ficha da zoeira
    frases.ts           banco de piadas (edite à vontade)
    images.ts           imagens dos jogadores (pasta public/Img)
    seed.ts             jogadores de exemplo do modo local
    demo.ts             gerador dos dados de demonstração
    rng.ts              números aleatórios com semente (mulberry32, hashSeed)
    fx.ts               hooks de efeito: movimento reduzido, ponteiro, aba visível, "na tela"
    scoreboard/         importar por print (sem tela): api, image, nickmatch, review, heroes, types
  test/                 testes
public/Img/           fotos dos jogadores
public/recortes/      recortes (PNG transparente) dos jogadores
public/fundos-herois/ artes de fundo dos heróis
supabase/migrations/  SQL que cria o banco
supabase/config.toml  config da CLI (verify_jwt = false nas duas funções)
supabase/functions/   Edge Functions (Deno): scoreboard-extract, steam-names e _shared
SUPABASE-SETUP.md     instalação das funções e dos secrets (pra quem é dono do Supabase)
```

## Páginas e rotas

O site usa **rotas com `#`** (funciona no GitHub Pages sem configuração de servidor). Quem decide a página é o `App.tsx`, lendo `location.hash`:

| Endereço | Página |
|---|---|
| `#/` | `Home` |
| `#/jogar` | `StartMatch` |
| `#/times` | `Teams` |
| `#/partidas` | `Matches` |
| `#/partida/<id>` | `MatchView` |
| `#/jogadores` | `Players` |
| `#/jogador/<id>` | `PlayerProfile` |
| `#/entrar` | `Login` |

**Para criar uma página nova:** crie o arquivo em `src/pages/`, importe com `React.lazy` no `App.tsx` (como as outras), acrescente um `else if` e, se quiser no menu, um item em `NAV` (`src/components/shell/nav.ts`). Link é só `<a href="#/minha-pagina">`. O menu aparece no header (desktop) e na `MobileTabBar` (celular).

O `App.tsx` carrega os dados do X5 uma vez (`useX5Data`) e passa `data` (jogadores, partidas, stats) para as páginas. As páginas não buscam no banco sozinhas. `Login`, `StartMatch` e `Teams` rodam fora desse carregamento.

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

O `store` tem versões com a mesma interface (`X5Store`):

- `supabaseStore()` grava no banco;
- `localStore()` grava no `localStorage` na chave `x5-hub:v1` (modo local, já vem com os jogadores de `seed.ts`);
- o mesmo `localStore` com outra chave e outros dados, no modo demo.

A tela não sabe qual está usando; `useAuth` informa o `mode` (`"supabase" | "local" | "demo"`). Fora do Supabase, todo mundo é organizador. **Ranking, mural e campeões são calculados só a partir das partidas cadastradas** (`ranking.ts`). Não existe tabela de ranking no banco.

### Da OpenDota, ao vivo e nunca gravados

`src/lib/opendota.ts`, usado pelos hooks:

- `usePlayerSummary(id)`: medalha, vitórias/derrotas, top 3 heróis, últimas 5 partidas, lanes e abandonos. Usado no perfil.
- `useZoeira(id)` e `useGangZoeira(players)`: partidas dos últimos 30 dias, transformadas na ficha da zoeira.
- `useHeroes()`: nomes e imagens dos heróis.
- `fetchMatch(matchId)`: dados de uma partida, usado na importação.

A OpenDota às vezes cai (erro 500) ou bloqueia por excesso de requisições (sem chave: ~60 por minuto e 2.000 por dia, o mesmo que diz o `.env.example`). Por isso alguns campos vêm `null` e a tela mostra um aviso em vez de zeros falsos. **Não troque `null` por `0`.** Os hooks guardam cache (10 a 30 minutos) pra não estourar o limite.

## Modo demonstração

Dados inventados pra ver (e mexer no) visual com tudo preenchido, sem banco e sem estragar nada.

- **Como liga:** `npm run dev:demo` / `npm run build:demo` (usam `--mode demo`) ou `VITE_DEMO=1` no `.env`. O teste é `IS_DEMO` (`import.meta.env.MODE === "demo" || VITE_DEMO === "1"`). Não crie um `.env.demo`: o `.gitignore` ignora `.env*`.
- **Prioridade:** demo vence até com Supabase configurado.
- **Dados:** `buildDemoData(nowMs)` em `src/lib/demo.ts` gera 10 partidas, determinísticas pra um mesmo `nowMs` (ids `demo-p-NN` / `demo-m-NN`), espalhadas pelos últimos ~24 dias, com goleada, jogo apertado, sequência de vitórias, gente que morreu demais e prêmio de árvore. A Purganja nunca joga (serve pra testar perfil sem partidas). Usa `rng.ts` pra sortear com semente.
- **Armazenamento:** chave `x5-hub:demo:v1`. O demo nunca lê nem grava `x5-hub:v1`. "Recriar dados de demonstração" (em `#/entrar`) apaga só a chave do demo.
- **Aviso:** `ModeBanner` mostra a faixa "Dados de demonstração" sob o cabeçalho. No modo local, a faixa é a do "Modo local".
- Mudou o gerador? Rode `npm test`: `demo.test.ts` confere as regras (times distintos, placar = soma dos abates, patrimônio coerente, goleada, sequência etc.).

## Design system ("Transmissão")

Visual de broadcast de campeonato: fundo azul-petróleo escuro, ouro como cor de destaque, cantos chanfrados. Tudo vem de `src/styles.css`.

### Cores (tokens)

Use as classes do Tailwind ligadas aos tokens (`bg-card`, `text-gold`, `border-border`), nunca cor fixa (`#...`) fora do `styles.css`.

| Token | Significado |
|---|---|
| `background` `#0A0F17`, `card` `#111A26`, `secondary`/`muted` `#1A2534` | fundos, do mais fundo ao mais alto |
| `foreground` `#E9EEF5`, `muted-foreground` `#9AA8BC` | texto normal e texto de apoio |
| `gold` `#E9B949` (= `primary`), `gold-foreground` `#140E02`, `gold-deep` | destaque, ação principal, o que é "do campeão". `gold-deep` só pra linha fina, nunca texto |
| `radiant` `#45D483`, `radiant-foreground`, `radiant-deep` | time Radiant (verde). `-deep` é o fundo do time |
| `dire` `#FF6B5E`, `dire-strong` `#B3261E`, `dire-deep` | time Dire (vermelho) e erro. Texto vermelho usa `dire`; **bloco vermelho cheio com texto branco usa `dire-strong`** (branco sobre `dire` não passa no contraste) |
| `border`, `line-strong`, `input` | linhas decorativas, linhas fortes e borda de campo de formulário |
| `silver`, `bronze` | 2º e 3º lugares |

Radiant e Dire significam sempre os times; gold significa destaque. Não use verde ou vermelho pra outra coisa.

### Fontes

- **Barlow Condensed** (`font-display`): títulos, números, tags, botões. Sempre maiúscula e com `tracking`.
- **Cinzel** (`font-ceremonial`): só marca, "VITÓRIA", nome do campeão e temporada.
- **Inter** (`font-sans`): texto corrido.

### Utilitários

| Classe | O que faz |
|---|---|
| `chamfer`, `chamfer-sm`, `chamfer-lg`, `chamfer-all` | recorta cantos (canto superior esquerdo e inferior direito; `-all` os quatro) |
| `panel`, `panel-gold`/`-radiant`/`-dire` | superfície chanfrada com moldura de 1px e fundo levemente tingido |
| `pointer-light` | brilho que segue o ponteiro (só com `usePointerLight`, ponteiro fino e sem movimento reduzido) |
| `rule-gold` | filete dourado que some nas pontas |
| `tag`, `tag-gold`/`-radiant`/`-dire`/`-neutral`/`-live` | etiqueta paralelogramo de transmissão (`-live` tem bolinha pulsando) |
| `label-caps` | rótulo condensado em maiúsculas |
| `num` | números tabulares e alinhados (use em placar, KDA, Força) |
| `text-glow`, `-radiant`, `-dire` | brilho no texto |
| `bg-lava`, `bg-arena`, `bg-team-radiant`, `bg-team-dire` | fundos de seção |
| `tap` | alvo de toque mínimo de 44px |
| `shell` | largura máxima e margens laterais da página |
| `pb-tabbar` | espaço embaixo pra não ficar atrás da tab bar do celular (some a partir de `md`) |
| `scrollbar-none` | esconde a barra de rolagem |

Também existem as animações `marquee`, `ember-rise`, `pulse-gold` e `ring-countdown`, e uma granulação/vinheta no `body` (a granulação some em tela de toque). Sob `prefers-reduced-motion` todas as durações caem pra quase zero.

### Componentes de transmissão (`src/components/broadcast/`)

Importe de `@/components/broadcast`.

| Componente | Quando usar |
|---|---|
| `Panel` | qualquer bloco de conteúdo (no lugar de card arredondado). `tone` e `edge` dão a cor de time/ouro |
| `SectionHeading` | título de seção (condensado, com filete dourado). `level` 1 ou 2 |
| `Tag` | etiqueta curta: estado, modo, time, "ao vivo" |
| `Reveal` | fazer um bloco aparecer ao entrar na tela. Sem movimento ou sem `IntersectionObserver`, fica visível direto |
| `CountUp` | número que sobe até o valor (placar, vitórias). Leitores de tela leem o valor final |
| `TeamBar` / `StatBar` | `TeamBar`: cabo de guerra Radiant x Dire (abates, Força). `StatBar`: barra fina de 0 até um máximo |
| `ResultPips` / `Streak` | últimos resultados em V/D e sequência (chama em 2+ vitórias, caveira em 3+ derrotas) |
| `AwardBadge` | selo de prêmio da zoeira (ícone do lucide por prêmio; `partida.ts` ainda tem o campo `emoji`, a tela ignora) |
| `Ticker` | faixa de notícias que corre. Pausa no hover/foco e com a aba escondida; com movimento reduzido vira lista parada |
| `EmptyState` | tela vazia: ícone, título, explicação e ação |

### Animações (regras)

- O app está em `LazyMotion` no modo **`strict`**: use **`m.div`** (`import { m } from "motion/react"`), **nunca `motion.div`**, senão quebra na hora.
- Sem a prop `layout`.
- Respeite movimento reduzido: `MotionConfig reducedMotion="user"` já cobre o `motion`; pra o resto use `usePrefersReducedMotion()` (`src/lib/fx.ts`). Com movimento reduzido, tudo tem que aparecer **parado e visível**.
- Efeitos pesados só com ponteiro fino (`useFinePointer`) e aba visível (`usePageVisible`). Pra "entrou na tela", `useInView` (um único `IntersectionObserver` compartilhado).

### Aegis 3D (`src/components/aegis/`)

Aegis dourada do início, em three.js. A única Aegis exibida é o modelo real (`.glb`); não existe brasão provisório.

- **Tem que continuar lazy.** `AegisScene` mostra primeiro só a atmosfera (`AegisFallback`: brilho dourado + brasas CSS, **sem nenhum brasão**) e, assim que o bloco está perto da tela (sem esperar idle: o hero é o topo da Home), faz o `fetch` do `.glb` **em paralelo** com o `import("./aegis-three")`. **Nunca importe `aegis-three.ts` de forma estática**, senão o three.js entra no bundle inicial. O build tem que mostrar `WebGLRenderer`/`GLTFLoader` só fora do chunk `index-*`.
- **O modelo é a única Aegis.** Fica em `public/models/` (`aegis.glb` no desktop, `aegis-lite.glb` em celular/ponteiro grosso/4 núcleos ou menos; a escolha é do `AegisScene`). O arquivo é baixado uma única vez (com `AbortController`, cancelado ao desmontar) e o `ArrayBuffer` vai para `createAegis`, que decodifica com `GLTFLoader.parse` + `MeshoptDecoder`. O canvas só aparece no primeiro frame, que já contém o modelo; ele "se materializa" (fade + leve escala/subida, ~0,7 s; instantâneo com movimento reduzido) sobre o brilho, no mesmo enquadramento de antes (`computeFit`/`modelFit`). Nada de HDRIs externos.
- **Como os `.glb` foram gerados** (origem: o GLB de 27 MB do Sketchfab, texturas 1k, que não fica no repositório):
  - `npx @gltf-transform/cli optimize in.glb public/models/aegis.glb --compress meshopt --texture-compress webp --texture-size 1024`
  - lite: `npx @gltf-transform/cli optimize in.glb public/models/aegis-lite.glb --compress meshopt --texture-compress webp --texture-size 512 --simplify-ratio 0.5 --simplify-error 0.001`
- **Créditos/licença do modelo:** ver rodapé (a preencher).
- **Falhas:** sem WebGL, GLB com erro de rede/404, falha ao decodificar, erro no import ou `webglcontextlost`: continua só o brilho + brasas CSS (um `console.warn`), nunca uma Aegis "genérica".
- **Movimento reduzido:** desenha um único frame, sem loop e sem paralaxe.
- **Desempenho:** DPR limitado (1,5 em tela estreita, 2 no resto); versão "lite" (menos brasas, sem antialias) em ponteiro grosso ou 4 núcleos ou menos; pausa fora da tela e com a aba escondida; `dispose` limpa tudo.
- **Ajuste:** o objeto `TUNING` no topo de `aegis-three.ts` (exposição, luzes, quantidade e velocidade das brasas, rotação, paralaxe, deslocamento à direita, campo de visão, tamanho/giro do modelo).

### Qualidade e acessibilidade (vale pra todo mundo)

- Texto só com os pares de cor dos tokens (todos AA). **Sem opacidade de texto abaixo de `/90`** (confira com `grep -E "text-[a-z-]+/[1-8]0" src`).
- Alvos de toque de pelo menos 44px (`tap`, botões `h-11`).
- Sem rolagem horizontal em 320px: filhos de flex com `min-w-0`, tabelas viram lista de cards no celular. Teste também em 1440px.
- Foco sempre visível (elementos chanfrados usam `outline-offset: -3px`).
- Sem emoji como marcador de seção ou de prêmio: use ícone do lucide.
- Valor sem dado (`null`) aparece como "—" ou estado vazio, nunca como zero.
- Mantenha os 3 `data-tour` (`ranking-section`, `players-header`, `matches-section`) e os bloqueios de organizador (cadastro/edição/remoção de jogador, importar partida, remover partida).

## Montar times (`#/times`)

Lógica em `src/lib/times.ts` (com teste em `src/test/times.test.ts`); tela em `Teams.tsx` e `components/teams/`.

- **Força (0 a 100):** `round(70·vitórias + 0,3·KDA)`, em que os dois são puxados pra média com 5 jogos "fantasma": `wr = (vitórias + 2,5) / (jogos + 5)` e o KDA entra em relação à média da galera. Quem jogou pouco fica perto de 50; sem nenhuma partida, é exatamente 50.
- **Divisão:** de 4 a 10 jogadores, em número par. Testa **todas** as divisões possíveis (252 no caso de 10) e fica com o menor `|soma Radiant − soma Dire|`.
- **Sorteio:** escolhe, com semente (`mulberry32`), entre as divisões quase ótimas (custo até melhor + 2, no máximo 12). Não é sempre o mesmo par de times, mas nunca é desequilibrado.
- **Sortear de novo:** semente + 1, excluindo a divisão atual.
- **Tela:** marca quem joga (até 10, guardado em `x5-hub:times:v1`), revela os jogadores alternando os lados, mostra a Força com `TeamBar` e a diferença, e copia o texto pro WhatsApp (`teamsWhatsAppText`).
- Sem partidas ainda, todo mundo é 50 e a tela avisa que o sorteio é puro.

## Fluxos principais

**Cadastrar jogador** (`Players.tsx` + `profile/PlayerForm.tsx`)
1. Apelido, ID do Dota (aceita o Friend ID ou o Steam64; `parseAccountId` converte) e uma imagem da lista.
2. O botão "Testar ID" consulta a OpenDota para ver se o perfil existe e é público.

**Importar partida** (`Matches.tsx`)
1. Cola o Match ID ou o link da OpenDota (`parseMatchId`).
2. `fetchMatch` traz os 10 jogadores.
3. `autoLinkPlayers` (`link.ts`) liga cada um ao jogador cadastrado com o mesmo ID do Dota. Quem tem perfil privado aparece sem ID, e o organizador escolhe na lista.
4. `linkProblem` impede salvar se alguém ficou sem vínculo ou repetido.
5. Salva a partida e as stats. Partida errada? "Remover partida".

**Importar por print** (`Matches.tsx` → `components/import/PrintImport.tsx`) — veja a seção "Importar por print" mais abaixo.

**Jogar** (`StartMatch.tsx`)
1. "Partida encontrada" com o botão grande ACEITAR e uma contagem regressiva.
2. O clique copia o convite do lobby e abre o Challengermode (o `window.open` acontece direto no clique; se copiar falhar, abre assim mesmo).

**Zoeira** (`zoeira.ts` + `frases.ts`)
1. Pega as partidas dos últimos 30 dias de cada jogador na OpenDota.
2. Conta tudo no **horário de Brasília**: partidas por dia, dia recorde, jogos de hoje, madrugada (1h às 5h), sequência de derrotas, horas, winrate e média de mortes.
3. Cada gatilho que bater gera uma frase: **fato com número + piada sorteada** da categoria. Exemplo: "Jogou 13 partidas numa quinta (26/11) e perdeu 7. O chefe acha que a VPN caiu de novo".
4. O sorteio usa o ID do jogador e o dia como semente. A piada é a mesma o dia todo e muda no dia seguinte.
5. Na home, `GangZoeira` mostra o top 3 de quem mais jogou num dia só, com um título sorteado do dia.

## Importar por print

Aba "Por print" em `Matches.tsx` (só com Supabase; `printImportAvailable()` em `lib/scoreboard/api.ts`). A instalação do servidor está em `SUPABASE-SETUP.md`; sem ela o site funciona e a aba mostra "servidor ainda não foi instalado".

### Arquitetura

1. `image.ts` reduz cada print (lado maior até 2576 px, JPEG 0,9, base64; até 3 imagens).
2. `extractScoreboard` chama a Edge Function **`scoreboard-extract`** (`supabase/functions/scoreboard-extract/`). Ela confere se quem chamou é organizador (`_shared/auth.ts`), manda as imagens pro Claude com saída estruturada e devolve `{extraction, model, usage}`. Imagens nunca são gravadas nem logadas.
3. Ao abrir a aba, `refreshSteamNames` chama **`steam-names`**: nome atual (Steam com `STEAM_API_KEY`, senão OpenDota) e histórico (`ajaxaliases` da Steam) de cada jogador cadastrado com ID do Dota, gravados em `player_aliases` (pula quem foi sincronizado há menos de 6 h).
4. `review.ts` + `heroes.ts` transformam a leitura num rascunho editável; `nickmatch.ts` liga cada nome a um jogador; a tela de revisão (`ReviewTable`) deixa o organizador conferir tudo.
5. `buildPrintMatch` monta a `Match` (source `print`) e `store.addMatch` salva; depois `saveConfirmedAliases` guarda os nomes confirmados.

Estrutura das funções: em cada uma, `index.ts` é o **único** arquivo que toca `Deno`, o SDK da Anthropic e o supabase-js; `handler.ts` exporta `createHandler(deps)` com env, auth, cliente do Claude, `fetch` e banco injetados. Tipos compartilhados: `_shared/scoreboard-schema.ts` (zod, fonte única; o front importa só o tipo via `lib/scoreboard/types.ts`). Nada de `*.test.ts` dentro de `supabase/`.

### Ligação nome → jogador (`nickmatch.ts`)

- **Normalizar:** NFKC → NFD → tira marcas → minúsculas → remove pontuação, símbolos, espaços e controles (e "…"/"..." no fim). Se sobrar vazio (nome só de símbolos), usa NFKC + minúsculas. Compara por code points. Tag de guilda `[ABC]` é removida antes (`stripGuildTag`).
- **Nomes conhecidos** de cada jogador: `steam_current`, `steam_history` e `confirmed`; o apelido do hub também conta, mas no máximo "parecido".
- **Nota:** igual = 1,0; nome lido é **prefixo** (5 ou mais code points) de um nome conhecido = 0,95 (Steam corta em 32 caracteres, o jogo também); senão Jaro-Winkler (p 0,1).
- **Níveis:** `exact` (1,0 contra nome atual ou confirmado), `alias` (1,0 contra histórico, ou prefixo), `fuzzy` (≥ 0,85), `none`.
- **Atribuição global:** Hungarian (Kuhn-Munkres) com custo 1 − nota; cada linha tem uma coluna extra "ninguém" (custo 0,15) e pares abaixo de 0,85 são proibidos. Se o segundo melhor candidato está a menos de 0,05 do melhor, cai pra `fuzzy`. Assim dois nomes parecidos não disputam o mesmo jogador.
- **Aprendizado:** ao salvar, o nome lido de cada linha ligada vira alias `confirmed` do jogador (`saveConfirmedAliases`); na próxima vez ele dá `exact`.

### Revisão e salvamento (`review.ts`)

- **Nunca 0 pra valor desconhecido:** `null` fica `null` e vira campo vazio. Fora da faixa (K/D/A > 99, patrimônio > 150k, GPM/XPM > 3000, dano > 300k, nível fora de 1 a 30, duração fora de 60 s a 4 h) vira `null` e marcado incerto. Placar do time diferente da soma de abates: placar marcado incerto. Placar ausente: soma dos abates das 5 linhas.
- **Slots:** Radiant 0 a 4, Dire 128 a 132 (mesma regra de `linkProblem`; ninguém sem vínculo nem repetido).
- `reviewProblem` exige vencedor, os dois placares, duração, e herói + todos os 8 números em toda linha ligada. Só linhas ligadas geram `MatchStat`.
- **Duplicata:** com Match ID visível, `externalMatchId` recebe o ID (colide com uma importação por ID). Sem ID, `external_match_id` vai `null` no banco e a partida leva `print_fingerprint` (`printFingerprint()`: duração, placar e heróis ordenados de cada time), que é `unique`. `matches.source` é `opendota` ou `print`; o front só manda `source`/`print_fingerprint` quando é print, então importar por ID continua funcionando mesmo antes da migration.
- MatchCard/MatchView mostram o link da OpenDota só pra partida não-print com ID.

### Onde mudar

| Quero… | Onde |
|---|---|
| Mudar as instruções de leitura do placar | `supabase/functions/scoreboard-extract/prompt.ts` |
| Mudar o modelo | `DEFAULT_MODEL` em `scoreboard-extract/handler.ts`, ou o secret `SCOREBOARD_MODEL` (sem mexer no código) |
| Mudar os campos lidos | `supabase/functions/_shared/scoreboard-schema.ts` (e `review.ts`) |
| Mudar origens liberadas (CORS) | secret `ALLOWED_ORIGINS` ou `_shared/cors.ts` |
| Ajustar limiares da ligação de nomes | constantes no topo de `lib/scoreboard/nickmatch.ts` |

Depois de mexer numa função: `npx supabase functions deploy <nome>`.

### Como os testes simulam as funções

- Funções: `edge-scoreboard-extract.test.ts`, `edge-steam-names.test.ts` e `edge-shared.test.ts` usam `// @vitest-environment node` e chamam `createHandler` com env, auth, Claude, `fetch` e banco **falsos** (nada de rede, Deno ou chave real).
- Front: `print-import.test.tsx` faz `vi.mock("@/lib/scoreboard/api")` (e `image`, `hooks`, `sonner`, `fetchMatch`), então a tela roda sem servidor. `nickmatch.test.ts`, `scoreboard-review.test.ts`, `scoreboard-api.test.ts` e `scoreboard-sample.test.ts` cobrem a lógica pura.

## Mudanças comuns

| Quero… | Onde |
|---|---|
| Mudar ou acrescentar piadas | `src/lib/frases.ts`. Cada categoria precisa de **exatamente 15 frases, sem números e sem repetir** (o teste confere). O número vem do fato, não da piada. |
| Mudar quando uma piada aparece (ex.: 8 partidas num dia) | `buildZoeira` em `src/lib/zoeira.ts` |
| Mudar cores e fontes | variáveis em `src/styles.css` (`--background`, `--primary`, `--gold`, `--radiant`, `--dire`…). Mantenha os pares de contraste (veja "Design system"). |
| Criar um bloco novo com o visual do site | `Panel`, `SectionHeading`, `Tag` etc. de `src/components/broadcast/` |
| Deixar a Aegis mais ou menos dramática | `TUNING` em `src/components/aegis/aegis-three.ts` |
| Mudar itens do menu / tab bar | `NAV` em `src/components/shell/nav.ts` |
| Mudar as regras da Força ou do sorteio | `forca` e `balanceTeams` em `src/lib/times.ts` (e o teste) |
| Mudar os dados de demonstração | `buildDemoData` em `src/lib/demo.ts` (e `demo.test.ts`) |
| Mudar os jogadores de exemplo do modo local | `src/lib/seed.ts` |
| Imagem nova de jogador | coloque o arquivo em `public/Img/` e faça push. Ela aparece sozinha na lista do cadastro (plugin `folderImages` no `vite.config.ts`, que também lista `recortes` e `fundos-herois`). Formato sugerido: `apelido-heroi.png`. |
| Trocar o patrocinador | o bloco "Bumper do patrocinador" em `src/pages/Home.tsx` (tag "Oferecimento"). O nome e a frase estão escritos direto ali, não há arquivo de config |
| Nome da temporada | `src/config.ts` |
| Nova estatística no ranking | `buildStandings` em `src/lib/ranking.ts` e a tabela em `components/home/RankingTable.tsx` |
| Novo dado da OpenDota | uma função em `opendota.ts`, um hook em `hooks.ts` (com `staleTime`) e uso na página |

Imagens de arquivos em `public/` sempre passam por `imageUrl()`, porque o site roda numa subpasta (`/dota-x5-hub/`).

## Login e permissões

- **Ver** o site não precisa de login.
- **Cadastrar ou remover** jogadores e partidas exige estar logado com a conta da galera. Peça o login e a senha pra quem organiza; eles não ficam no repositório. Nos modos local e demo você já é o organizador.
- O login é um nome simples. O `Login.tsx` transforma em e-mail interno (`<login>@x5galera.app`), porque o Supabase exige e-mail.
- Quem garante as permissões é o **banco** (políticas RLS no SQL de `supabase/migrations/`), não a tela. Esconder um botão é só visual.
- Existe uma conta só. O cadastro de contas novas está fechado.

## Banco (Supabase)

- O SQL que cria tudo é `supabase/migrations/20261202000001_init_x5_opendota.sql`. Tabelas: `players`, `matches`, `match_stats`, `seasons`, `user_roles`, `profiles`, `player_opendota_snapshots` (essa ainda não é usada).
- A chave do `.env` é a **publishable**: ela é pública, vai pro navegador e está no workflow de deploy. **Nunca** coloque no código a chave `secret`/`service_role` nem a senha do banco.
- Mudou o banco? Crie um SQL novo em `supabase/migrations/` (não edite o antigo), rode no SQL Editor do Supabase e ajuste o mapeamento de colunas em `supabaseStore()` (`store.ts`).

## Testes

`npm test` roda os testes de `src/test/`:

- `ranking.test.ts`, `form.test.ts`: ranking, forma recente (últimos 5 resultados e sequência), vínculo da partida com os cadastrados e modo local;
- `times.test.ts`: Força e sorteio dos times;
- `demo.test.ts`, `store.test.ts`: dados de demonstração e as chaves de armazenamento;
- `opendota.test.ts`, `partida.test.ts`, `zoeira.test.ts`: funções da OpenDota, relatório/prêmios da partida, zoeira, horário de Brasília, sorteio e banco de frases;
- `broadcast.test.tsx`, `aegis.test.tsx`: componentes de transmissão e o fallback da Aegis;
- `nickmatch`, `scoreboard-*`, `edge-*` e `print-import`: importar por print (veja a seção própria).

Mexeu em lógica de `lib/`? Rode antes do push. Se falhar, o deploy não sai.

## Cards com herói (recorte + fundo)

Na página da partida e nos "Últimos campeões", cada jogador aparece recortado por cima do herói que jogou.

- **Recorte do jogador:** `public/recortes/`, com o mesmo nome da foto em `public/Img` (`Duda.jpg` usa `recortes/Duda.png`). PNG com fundo transparente. São pesados (~550 KB): só o do campeão carrega de cara, os outros são preguiçosos.
- **Fundo do herói:** `public/fundos-herois/`. Pode usar o nome do jogo (`Faceless Void.png`, `Nature's Prophet.jpg`) ou o nome interno (`faceless_void.jpg`, `furion.jpg`). Maiúsculas, espaços, hífens e acentos não importam.
- Herói sem fundo próprio usa a arte oficial da Valve, borrada. Jogador sem recorte usa a foto normal; sem foto, aparecem as iniciais.
- `npm run fundos` mostra quais heróis já têm fundo, quais faltam e quais arquivos estão com nome errado.
