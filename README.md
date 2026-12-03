# X5 da Galera — Dota X5 Hub

Ranking do X5 de Dota 2 entre amigos, com cara de transmissão de campeonato: escuro, dourado, cantos chanfrados e uma Aegis 3D no início (modelo `.glb` em `public/models/`, carregado sob demanda; detalhes em COMO-FUNCIONA.md). React 19 + Vite + Tailwind v4 + OpenDota API + Supabase.

Vai mexer no código? Leia o **[COMO-FUNCIONA.md](COMO-FUNCIONA.md)**: lá estão a lógica, o mapa das pastas, o design system e onde mudar cada coisa.

## Rodar local

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # testes
npm run build      # build de produção
```

Sem `.env` o site roda em **modo local**: você é o organizador e os dados ficam só no seu navegador (pra zerar, clique em "Local" no topo e use "Zerar dados locais").

## Modo demonstração

Pra ver o site cheio (10 partidas inventadas, ranking, prêmios, sequências) sem cadastrar nada:

```bash
npm run dev:demo     # servidor de desenvolvimento em modo demo
npm run build:demo   # build de produção em modo demo
```

- Também liga com `VITE_DEMO=1` no `.env`.
- Os dados inventados ficam só neste navegador, na chave `x5-hub:demo:v1`. O modo demo **nunca lê nem grava** os dados reais (`x5-hub:v1`) e vale mesmo com o Supabase configurado.
- Uma faixa avisa "Dados de demonstração". Você é o organizador, então dá pra mexer em tudo; "Recriar dados de demonstração" (em "Demo" no topo) volta ao começo.

## Como funciona

- **Jogadores**: apelido + **ID do Dota (Friend ID)** + uma imagem da pasta `public/Img`. O perfil do jogador puxa da OpenDota a medalha, os **3 heróis que mais joga** e as **últimas 5 partidas**.
- **Partidas**: o organizador cola o **Match ID** do X5. Cada jogador da partida é ligado automaticamente ao cadastrado com o mesmo ID do Dota (perfil privado = escolher na lista). Subiu errado? "Remover partida".
- **Ranking e mural** vêm só das partidas cadastradas: abates, mortes, KDA, vitórias, últimos campeões, MVP, matador, garçom e rei do feed.
- **Jogar** (`#/jogar`): aceita a partida, copia o convite do lobby no Challengermode e abre o lobby.
- **Montar times** (`#/times`): marque quem vai jogar hoje (4 a 10, em número par) e o site sorteia dois times equilibrados, com opção de sortear de novo e copiar pro WhatsApp. O equilíbrio usa a **Força** de cada jogador, de 0 a 100: **70% vitórias, 30% KDA; quem jogou pouco fica perto de 50**. Sem nenhuma partida cadastrada todo mundo é 50, então o sorteio é puro.

## Imagem nova de jogador

1. Coloque o arquivo (`.png`, `.jpg` ou `.webp`) em `public/Img/`, de preferência no formato `apelido-heroi.png`.
2. Faça commit e push. A imagem aparece sozinha na lista do cadastro.

O nome da temporada fica em `src/config.ts`.

## Supabase (pra valer pra galera toda)

1. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Rode o SQL de `supabase/migrations/20261202000001_init_x5_opendota.sql` no seu projeto.
3. Em "Entrar", crie a conta do organizador. Só a primeira conta é aceita; depois disso o cadastro fecha. No site publicado essa conta já existe: peça o login da galera pra quem organiza.

## MCP `x5-opendota`

`npm run mcp:opendota` sobe o MCP em `./mcp/x5-opendota-mcp.mjs` (análise de jogador, resumo de partida e balanceamento de times).
