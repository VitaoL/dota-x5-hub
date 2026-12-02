# ⚔️ X5 da Galera — Dota X5 Hub

Ranking do X5 de Dota 2 entre amigos. React 19 + Vite + Tailwind v4 + OpenDota API + Supabase.

Vai mexer no código? Leia o **[COMO-FUNCIONA.md](COMO-FUNCIONA.md)**: lá estão a lógica, o mapa das pastas e onde mudar cada coisa.

## Rodar local

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # testes
npm run build    # build de produção
```

Sem `.env` o site roda em **modo local**: você é o organizador e os dados ficam só no seu navegador (dá pra zerar em "Local" no topo).

## Como funciona

- **Jogadores**: apelido + **ID do Dota (Friend ID)** + uma imagem da pasta `public/Img`. O perfil do jogador puxa da OpenDota a medalha, os **3 heróis que mais joga** e as **últimas 5 partidas**.
- **Partidas**: o organizador cola o **Match ID** do X5. Cada jogador da partida é ligado automaticamente ao cadastrado com o mesmo ID do Dota (perfil privado = escolher na lista). Subiu errado? "Remover partida".
- **Ranking e mural** vêm só das partidas cadastradas: abates, mortes, KDA, vitórias, últimos campeões, MVP, matador, garçom e rei do feed.

## Imagem nova de jogador

1. Coloque o arquivo (`.png`, `.jpg` ou `.webp`) em `public/Img/`, de preferência no formato `apelido-heroi.png`.
2. Faça commit e push. A imagem aparece sozinha na lista do cadastro.

A imagem do patrocinador é `public/Img/lanchester-hamburguer-vaz.png` (fica fora da lista de jogadores, veja `src/lib/images.ts`). O nome da temporada fica em `src/config.ts`.

## Supabase (pra valer pra galera toda)

1. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Rode o SQL de `supabase/migrations/20261202000001_init_x5_opendota.sql` no seu projeto.
3. Em "Entrar", crie a conta do organizador. Só a primeira conta é aceita; depois disso o cadastro fecha. No site publicado essa conta já existe: peça o login da galera pra quem organiza.

## MCP `x5-opendota`

`npm run mcp:opendota` sobe o MCP em `./mcp/x5-opendota-mcp.mjs` (análise de jogador, resumo de partida e balanceamento de times).
