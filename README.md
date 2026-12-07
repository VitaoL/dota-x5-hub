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

## Importar por print

Em "Partidas" (organizador), a aba **"Por print"** lê o placar de uma captura de tela do Dota e monta a partida, sem precisar do Match ID. Funciona só com o Supabase; no modo local e no demo use o Match ID.

- **Mande dois prints** pra vir tudo: a aba **SCOREBOARD** e a mesma tela **rolada pra direita** (XPM, dano em heróis, dano em torre e cura ficam do lado de fora da primeira). Dá pra enviar até 3 imagens, também do celular; cole com Ctrl+V ou arraste.
- **A revisão é obrigatória.** O que a leitura não tem certeza fica marcado; valor ilegível fica vazio (nunca vira 0). Só salva com vencedor, placar, duração e herói + todos os números de cada jogador ligado.
- Os nomes do print são ligados aos jogadores cadastrados pelo **nome atual e pelos nomes antigos na Steam** e pelos **nomes que você já confirmou** em outras importações. Nome "parecido" pede confirmação.

Precisa de uma instalação única no Supabase (2 funções, 1 migration e as chaves): veja o **[SUPABASE-SETUP.md](SUPABASE-SETUP.md)**.

### Importar por print com o Gemini (grátis, sem servidor)

Alternativa que **não precisa do Supabase instalado**: em "Partidas" (organizador), o bloco do Gemini lê o print direto do navegador.

1. Gere uma chave grátis em <https://aistudio.google.com/apikey> (conta Google).
2. Cole a chave no campo do Gemini em "Partidas". Ela fica só no seu navegador (`localStorage`), nunca no repositório nem no `.env`; em outro aparelho, cole de novo.
3. Envie o print da aba **SCOREBOARD** do fim da partida. A leitura tenta **Gemini 3.5 Flash Lite → Gemini 3 Flash → Gemini 4 Hydrogen**: se um responde "high demand" (ou estourou a cota), passa pro de baixo, e repete esse ciclo até 3 vezes. A lista fica em `MODELOS_GEMINI` (`src/lib/placar.ts`).
4. Os nomes do print são ligados aos jogadores pelo **nome atual na Steam** (via OpenDota, de quem tem ID do Dota no cadastro), pelos **nomes que você já confirmou** em importações anteriores e pelo apelido do site. Cada linha mostra se foi "Nome exato" ou "Parecido — confira".
5. Confira nomes, heróis e números e salve. Esse print não mostra XPM nem dano: ficam em 0. Ao salvar, o nome lido de cada jogador vira "nome confirmado" e na próxima liga sozinho (fica neste navegador; com a migration do print no Supabase, vai também pro banco).

Nunca cole a chave em chat, issue ou commit. Se vazar, revogue na mesma página e gere outra.

Detalhes (para onde vai a chamada, se paga, cotas, rodízio de modelos): **[GEMINI-PRINT.md](GEMINI-PRINT.md)**.

## Imagem nova de jogador

1. Coloque o arquivo (`.png`, `.jpg` ou `.webp`) em `public/Img/`, de preferência no formato `apelido-heroi.png`.
2. Faça commit e push. A imagem aparece sozinha na lista do cadastro.

O nome da temporada fica em `src/config.ts`.

## Supabase (pra valer pra galera toda)

1. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Rode o SQL de `supabase/migrations/20261202000001_init_x5_opendota.sql` no seu projeto.
3. Pra "Importar por print", rode também a migration `20261206000001_print_import.sql` e publique as Edge Functions (SUPABASE-SETUP.md).
4. Em "Entrar", crie a conta do organizador. Só a primeira conta é aceita; depois disso o cadastro fecha. No site publicado essa conta já existe: peça o login da galera pra quem organiza.

## MCP `x5-opendota`

`npm run mcp:opendota` sobe o MCP em `./mcp/x5-opendota-mcp.mjs` (análise de jogador, resumo de partida e balanceamento de times).
