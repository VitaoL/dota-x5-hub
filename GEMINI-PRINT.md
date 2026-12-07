# Importar por print com o Gemini: como funciona

Resumo: o **navegador do organizador** chama a API do Gemini direto, com a **chave grátis do Google AI Studio** que ele colou na tela. Não passa por nenhum servidor nosso. Enquanto o projeto no AI Studio estiver sem faturamento, **não custa nada**.

## O caminho de uma importação

1. **Partidas → "Subir por print"**: só aparece para o organizador (`isAdmin`).
2. O organizador cola a chave e envia o print da aba SCOREBOARD.
3. O navegador manda a imagem para o Google:
   `POST https://generativelanguage.googleapis.com/v1beta/models/<modelo>:generateContent`
   A chave vai no cabeçalho `x-goog-api-key`, nunca na URL.
4. O Gemini devolve o placar em JSON: times, nomes, heróis, K/D/A, patrimônio, GPM e vencedor.
5. Os nomes lidos são ligados aos jogadores cadastrados (veja "Ligação dos nomes").
6. O organizador confere a tabela, digita o Match ID e salva. A partida vai para o Supabase como qualquer outra, pelas regras de admin que já existem. XPM e dano ficam 0, porque o print não mostra.

Quem só visita o site nunca chama o Gemini.

## Chave: onde fica

| | |
|---|---|
| Onde gerar | https://aistudio.google.com/apikey (conta Google) |
| Onde fica salva | só no `localStorage` do navegador onde foi colada (`x5-gemini-key`) |
| Onde **não** fica | repositório, `.env`, Supabase, site publicado |
| Outro aparelho | precisa colar de novo |
| Vazou? | revogue na mesma página e gere outra |

## Paga ou não?

- **Grátis no plano gratuito do AI Studio.** Só passa a cobrar se alguém ativar o faturamento no projeto do Google Cloud ligado à chave. Sem isso, quando a cota acaba a API só responde "limite" (429), sem cobrar.
- Cotas grátis de hoje, conforme o painel do AI Studio:

  | Modelo (ID) | Por minuto | Tokens/min | Por dia |
  |---|---|---|---|
  | Gemini 3.5 Flash Lite (`gemini-3.5-flash-lite`) | 15 | 250 mil | 500 |
  | Gemini 3 Flash (`gemini-3-flash-preview`) | 5 | 250 mil | 20 |
  | Gemini 4 Hydrogen (`gemini-4-hydrogen`) | 5 | 250 mil | 20 |

  O consumo aparece no próprio painel do AI Studio.
- **Privacidade:** pelos termos do plano grátis, o Google pode usar o que é enviado (o print) para melhorar os produtos dele. Para um placar de Dota isso não costuma importar, mas é bom saber.
- Comparando: a leitura do PR #3, pelo Claude, roda num servidor (Edge Function no Supabase) e custa de US$ 0,10 a 0,25 por importação. Hoje ela está escondida (`PRINT_COM_SERVIDOR = false` em `src/pages/Matches.tsx`).

## Rodízio de modelos

Os modelos são tentados na ordem de `MODELOS_GEMINI`: Flash Lite primeiro, porque tem mais cota, depois 3 Flash, depois Hydrogen.

| Resposta do Google | O que o site faz |
|---|---|
| deu certo | usa a leitura e para |
| `503` high demand, `429` cota, outros `5xx`, `404`, sem internet | tenta o modelo de baixo |
| `400` por algum campo que o modelo não aceita | tenta o **mesmo** modelo de novo, sem os campos extras |
| `400` chave inválida, `401`, `403` | para na hora: trocar de modelo não resolve |
| respondeu, mas não veio um placar | tenta o de baixo; se nenhum achar placar no ciclo, para |

Depois do último modelo, recomeça do primeiro, até `VOLTAS = 3` ciclos, com uma pausa curta entre eles. No pior caso são 9 chamadas. Cada chamada conta 1 na cota do modelo usado.

Cada chamada pede:
- `temperature: 0`;
- raciocínio `thinkingLevel: "low"`, porque ler um placar é simples e o padrão HIGH só deixa lento;
- resposta em JSON no formato de `RESPONSE_SCHEMA`.

## Ligação dos nomes

Para saber quem é quem, o print é comparado com os jogadores cadastrados pelo `nickmatch.ts` do PR #3. O código está em `src/lib/placar-nomes.ts`. Os nomes conhecidos de cada jogador vêm de:

| Fonte | De onde vem | Custo |
|---|---|---|
| Nome atual na Steam | OpenDota `GET /players/<id>` (só quem tem ID do Dota no cadastro), guardado 6 h em `x5-placar-nomes-steam` | grátis, sem chave |
| Nomes confirmados | ao salvar, o nome lido de cada linha fica guardado em `x5-placar-nomes-confirmados` | grátis |
| Apelido do site | o cadastro | grátis |
| Nomes antigos da Steam | só com a Edge Function `steam-names` instalada (SUPABASE-SETUP.md), porque a Steam bloqueia essa busca no navegador | grátis |

Se a migration do print existir no Supabase, os nomes confirmados também vão para a tabela `player_aliases` e passam a valer em qualquer aparelho.

## Onde mexer

| Quero… | Onde |
|---|---|
| Trocar ou reordenar modelos | `MODELOS_GEMINI` em `src/lib/placar.ts` |
| Mudar o número de ciclos | `VOLTAS` em `src/lib/placar.ts` |
| Mudar o que é lido do print | `PROMPT` e `RESPONSE_SCHEMA` em `src/lib/placar.ts` (e `placarLidoSchema`) |
| Mexer na tela | `src/components/placar/ImportPrint.tsx` |
| Mexer na ligação de nomes | `src/lib/placar-nomes.ts` e `src/lib/scoreboard/nickmatch.ts` |
| Testes | `src/test/placar.test.ts` e `src/test/placar-nomes.test.ts` (sem rede, com `fetch` falso) |
