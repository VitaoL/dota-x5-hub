import { z } from "zod";
import type { HeroInfo } from "@/lib/opendota";
import { matchNicknames, type NickMatch, type PlayerAlias } from "@/lib/scoreboard/nickmatch";
import type { MatchInput, MatchStatInput, Player } from "@/lib/store";

/**
 * Lê o print do placar do Dota (aba SCOREBOARD) com a API grátis do Gemini e transforma em partida.
 * Só o placar aparece no print: XPM e dano ficam em 0 (a tela não mostra) — o resto vem da imagem.
 */

/**
 * Modelos de saída de texto com cota grátis, tentados em ordem: Gemini 3.5 Flash Lite (mais cota:
 * 15/min, 500/dia), Gemini 3 Flash e Gemini 4 Hydrogen (5/min, 20/dia cada). Se um responde
 * "high demand" (ou limite, ou erro do lado do Google), passa pro de baixo; depois do último volta
 * pro primeiro, até VOLTAS ciclos.
 */
export const MODELOS_GEMINI = ["gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-4-hydrogen"] as const;
export const VOLTAS = 3;
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

// ---------------------------------------------------------------- Formato lido do print

const num = z.coerce.number().finite().catch(0).transform((n) => Math.max(0, Math.round(n)));

export const jogadorLidoSchema = z.object({
  team: z.enum(["radiant", "dire"]),
  nickname: z.string().catch("").transform((s) => s.trim()),
  heroName: z.string().catch("").transform((s) => s.trim()),
  kills: num,
  deaths: num,
  assists: num,
  netWorth: num,
  gpm: num,
});

export const placarLidoSchema = z.object({
  radiantScore: num,
  direScore: num,
  winner: z.enum(["radiant", "dire"]).nullable().catch(null),
  players: z.array(jogadorLidoSchema).min(1).max(12),
});

export type JogadorLido = z.infer<typeof jogadorLidoSchema>;
export type PlacarLido = z.infer<typeof placarLidoSchema>;

// ---------------------------------------------------------------- Chamada ao Gemini

const PROMPT = `This is a Dota 2 post-game SCOREBOARD screenshot (the "Scoreboard" tab). It has two teams: "The Radiant" and "The Dire", 5 players each. The team with the "WINNER" badge won.
Read every player row and return JSON only.
- team: "radiant" or "dire".
- nickname: the player name exactly as shown (keep clan tags like [Oni]); do NOT include the hero name or level.
- heroName: the hero shown under the nickname, as the OFFICIAL ENGLISH hero name (e.g. "Queen of Pain", "Outworld Destroyer", "Anti-Mage"), even if the client is in another language.
- kills, deaths, assists: the K, D, A columns.
- netWorth: the NET column as an integer (15,583 -> 15583).
- gpm: the GPM column.
- radiantScore / direScore: the SCORE number next to each team name.
- winner: "radiant" or "dire" from the WINNER badge, or null if there is none.
Order: the 5 Radiant players first, then the 5 Dire players. Use 0 for a number you cannot read. Never invent a player.
Answer with ONLY this JSON object, no markdown and no comments:
{"radiantScore":0,"direScore":0,"winner":"radiant","players":[{"team":"radiant","nickname":"","heroName":"","kills":0,"deaths":0,"assists":0,"netWorth":0,"gpm":0}]}`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    radiantScore: { type: "INTEGER" },
    direScore: { type: "INTEGER" },
    winner: { type: "STRING", enum: ["radiant", "dire"], nullable: true },
    players: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          team: { type: "STRING", enum: ["radiant", "dire"] },
          nickname: { type: "STRING" },
          heroName: { type: "STRING" },
          kills: { type: "INTEGER" },
          deaths: { type: "INTEGER" },
          assists: { type: "INTEGER" },
          netWorth: { type: "INTEGER" },
          gpm: { type: "INTEGER" },
        },
        required: ["team", "nickname", "heroName", "kills", "deaths", "assists", "netWorth", "gpm"],
      },
    },
  },
  required: ["radiantScore", "direScore", "players"],
};

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não consegui abrir a imagem."));
    reader.onload = () => {
      const url = String(reader.result ?? "");
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Erro de uma tentativa. `tipo` decide o que o rodízio faz:
 * - "chave": para tudo (chave errada não melhora trocando de modelo);
 * - "cheio": high demand, limite, erro do Google ou rede: tenta o modelo de baixo;
 * - "leitura": o modelo respondeu mas não deu um placar: tenta o de baixo, sem repetir o ciclo à toa.
 */
export class ErroGemini extends Error {
  constructor(
    message: string,
    readonly tipo: "chave" | "cheio" | "leitura",
  ) {
    super(message);
    this.name = "ErroGemini";
  }
}

const MSG_CHEIO = "O Gemini está com muita procura agora (high demand). Espere uns minutos e tente de novo.";

/** Mensagem útil para os erros mais comuns da API (chave errada, limite grátis, servidor cheio). */
function erroGemini(status: number, message: string | undefined): ErroGemini {
  if (status === 400 && /api key/i.test(message ?? "")) return new ErroGemini("Chave do Gemini inválida. Confira se copiou inteira.", "chave");
  if (status === 401 || status === 403) return new ErroGemini("O Gemini recusou a chave. Gere outra em aistudio.google.com/apikey.", "chave");
  if (status === 429) return new ErroGemini("Acabou o limite grátis do Gemini por agora. Espere um pouco e tente de novo.", "cheio");
  if (status >= 500) return new ErroGemini(MSG_CHEIO, "cheio");
  // 404 (modelo saiu do ar) ou 400 (modelo não aceita algum campo): o de baixo pode funcionar.
  return new ErroGemini(`O Gemini respondeu ${status}${message ? `: ${message}` : "."}`, "cheio");
}

/** Tira o JSON de uma resposta que pode vir com ```json ... ``` ou texto em volta (modelo sem saída estruturada). */
function extrairJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("sem json");
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * Uma tentativa com um modelo só. Pede saída estruturada (JSON no formato do placar) e raciocínio
 * LOW (ler um placar é simples; o padrão HIGH só deixa lento e gasta cota). Se o modelo recusa
 * algum desses campos (400), tenta o mesmo modelo de novo só com o formato descrito no prompt.
 */
export async function lerPlacarComModelo(
  data: string,
  mimeType: string,
  key: string,
  model: string,
  estruturado = true,
): Promise<PlacarLido> {
  let res: Response;
  try {
    res = await fetch(`${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data } }] }],
        generationConfig: estruturado
          ? {
              temperature: 0,
              thinkingConfig: { thinkingLevel: "low" },
              responseMimeType: "application/json",
              responseSchema: RESPONSE_SCHEMA,
            }
          : { temperature: 0 },
      }),
    });
  } catch {
    throw new ErroGemini("Sem conexão com o Gemini. Confere a internet e tenta de novo.", "cheio");
  }

  const body = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  if (!res.ok) {
    const erro = erroGemini(res.status, body.error?.message);
    if (res.status === 400 && estruturado && erro.tipo !== "chave") return lerPlacarComModelo(data, mimeType, key, model, false);
    throw erro;
  }

  const text =
    body.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text ?? "")
      .join("") ?? "";
  if (!text) throw new ErroGemini("O Gemini não devolveu nada para esse print. Tente cortar só o placar e enviar de novo.", "leitura");

  let json: unknown;
  try {
    json = extrairJson(text);
  } catch {
    throw new ErroGemini("O Gemini devolveu uma resposta que não deu para entender. Tente de novo.", "leitura");
  }
  const parsed = placarLidoSchema.safeParse(json);
  if (!parsed.success) throw new ErroGemini("O Gemini não achou um placar nesse print. Envie o print da aba SCOREBOARD.", "leitura");
  return parsed.data;
}

export interface Tentativa {
  modelo: string;
  /** 1, 2, 3… contando todas as chamadas. */
  numero: number;
  total: number;
}

export interface OpcoesLeitura {
  modelos?: readonly string[];
  voltas?: number;
  /** Espera entre um ciclo e outro (ms), multiplicada pelo número do ciclo. */
  esperaMs?: number;
  onTentativa?: (t: Tentativa) => void;
}

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Lê o print tentando os modelos em rodízio: se um está cheio, vai pro de baixo; depois do último,
 * recomeça (até `voltas` ciclos). Chave errada para na hora. Se num ciclo inteiro nenhum modelo
 * estava cheio (todos responderam e nenhum achou placar), não adianta repetir.
 */
export async function lerPlacar(
  image: Blob,
  apiKey: string,
  { modelos = MODELOS_GEMINI, voltas = VOLTAS, esperaMs = 2000, onTentativa }: OpcoesLeitura = {},
): Promise<{ placar: PlacarLido; modelo: string }> {
  const key = apiKey.trim();
  if (!key) throw new Error("Cole a chave do Gemini antes de ler o print.");
  const data = await fileToBase64(image);
  const mimeType = image.type || "image/png";

  const total = modelos.length * voltas;
  let numero = 0;
  let ultimo: Error = new ErroGemini(MSG_CHEIO, "cheio");
  for (let volta = 0; volta < voltas; volta++) {
    if (volta > 0 && esperaMs > 0) await dormir(esperaMs * volta);
    let algumCheio = false;
    for (const modelo of modelos) {
      onTentativa?.({ modelo, numero: ++numero, total });
      try {
        return { placar: await lerPlacarComModelo(data, mimeType, key, modelo), modelo };
      } catch (err) {
        if (!(err instanceof ErroGemini)) throw err;
        if (err.tipo === "chave") throw err;
        if (err.tipo === "cheio") algumCheio = true;
        ultimo = err;
      }
    }
    if (!algumCheio) break;
  }
  throw ultimo;
}

// ---------------------------------------------------------------- Heróis, jogadores, duração

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Acha o heroId pelo nome em inglês (aceita acento, maiúscula e pontuação diferentes). 0 = não achou. */
export function heroIdByName(heroes: Record<number, HeroInfo> | undefined, name: string): number {
  const target = norm(name);
  if (!heroes || !target) return 0;
  const list = Object.values(heroes);
  return (
    list.find((h) => norm(h.name) === target)?.id ??
    list.find((h) => h.slug && norm(h.slug) === target)?.id ??
    0
  );
}

/**
 * Liga cada nome do print a um jogador cadastrado com o casamento de nomes de `scoreboard/nickmatch`
 * (nome da Steam, nomes já confirmados e apelido do site; ninguém é usado duas vezes).
 */
export function ligarJogadores(lidos: JogadorLido[], players: Player[], aliases: PlayerAlias[] = []): NickMatch[] {
  return matchNicknames(
    lidos.map((l) => ({ name: l.nickname })),
    players.map((p) => ({ id: p.id, nickname: p.nickname })),
    aliases,
  );
}

/** "35:39" ou "1:05:10" → segundos. Vazio ou inválido → null. */
export function parseDuration(raw: string): number | null {
  const parts = raw.trim().split(":");
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d{1,2}$/.test(p))) return null;
  const n = parts.map(Number);
  if (n.slice(1).some((x) => x > 59)) return null;
  return n.reduce((acc, x) => acc * 60 + x, 0);
}

// ---------------------------------------------------------------- Conferência

/** Avisos para o organizador olhar antes de salvar (a leitura de imagem pode errar um número). */
export function conferirPlacar(p: PlacarLido): string[] {
  const avisos: string[] = [];
  const sum = (team: "radiant" | "dire", k: "kills" | "deaths") =>
    p.players.filter((x) => x.team === team).reduce((a, x) => a + x[k], 0);
  const count = (team: "radiant" | "dire") => p.players.filter((x) => x.team === team).length;

  if (count("radiant") !== 5 || count("dire") !== 5) {
    avisos.push(`Li ${count("radiant")} no Radiant e ${count("dire")} no Dire (o normal é 5 de cada).`);
  }
  if (sum("radiant", "kills") !== p.radiantScore) {
    avisos.push(`Abates do Radiant somam ${sum("radiant", "kills")}, mas o placar diz ${p.radiantScore}.`);
  }
  if (sum("dire", "kills") !== p.direScore) {
    avisos.push(`Abates do Dire somam ${sum("dire", "kills")}, mas o placar diz ${p.direScore}.`);
  }
  if (sum("radiant", "deaths") !== sum("dire", "kills")) {
    avisos.push("As mortes do Radiant não batem com os abates do Dire. Algum número foi lido errado.");
  }
  if (sum("dire", "deaths") !== sum("radiant", "kills")) {
    avisos.push("As mortes do Dire não batem com os abates do Radiant. Algum número foi lido errado.");
  }
  return avisos;
}

// ---------------------------------------------------------------- Montagem da partida

export interface PartidaDoPrint {
  matchId: string;
  playedAt: string;
  durationSec: number;
  winner: "radiant" | "dire";
  radiantScore: number;
  direScore: number;
  /** Uma linha por jogador do print, na mesma ordem; playerId "" = não é da galera. */
  rows: (JogadorLido & { playerId: string; heroId: number })[];
}

export function montarPartida(p: PartidaDoPrint): { match: MatchInput; stats: MatchStatInput[] } {
  return {
    match: {
      externalMatchId: p.matchId,
      title: `X5 #${p.matchId}`,
      playedAt: p.playedAt,
      durationSec: p.durationSec,
      winner: p.winner,
      radiantScore: p.radiantScore,
      direScore: p.direScore,
    },
    stats: p.rows
      .filter((r) => r.playerId)
      .map((r) => ({
        playerId: r.playerId,
        team: r.team,
        heroId: r.heroId,
        heroName: r.heroName,
        kills: r.kills,
        deaths: r.deaths,
        assists: r.assists,
        gpm: r.gpm,
        xpm: 0,
        heroDamage: 0,
        towerDamage: 0,
        netWorth: r.netWorth,
      })),
  };
}
