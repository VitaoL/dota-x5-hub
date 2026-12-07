import { z } from "zod";
import type { HeroInfo } from "@/lib/opendota";
import type { MatchInput, MatchStatInput, Player } from "@/lib/store";

/**
 * Lê o print do placar do Dota (aba SCOREBOARD) com a API grátis do Gemini e transforma em partida.
 * Só o placar aparece no print: XPM e dano ficam em 0 (a tela não mostra) — o resto vem da imagem.
 */

export const GEMINI_MODEL_PADRAO = "gemini-2.5-flash";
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
Order: the 5 Radiant players first, then the 5 Dire players. Use 0 for a number you cannot read. Never invent a player.`;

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

/** Mensagem útil para os erros mais comuns da API (chave errada, limite grátis, imagem recusada). */
function erroGemini(status: number, message: string | undefined): Error {
  if (status === 400 && /api key/i.test(message ?? "")) return new Error("Chave do Gemini inválida. Confira se copiou inteira.");
  if (status === 401 || status === 403) return new Error("O Gemini recusou a chave. Gere outra em aistudio.google.com/apikey.");
  if (status === 404) return new Error("Esse modelo do Gemini não existe (ou saiu do plano grátis). Troque o nome do modelo.");
  if (status === 429) return new Error("Acabou o limite grátis do Gemini por agora. Espere um pouco e tente de novo.");
  return new Error(`O Gemini respondeu ${status}${message ? `: ${message}` : "."}`);
}

export async function lerPlacar(image: Blob, apiKey: string, model = GEMINI_MODEL_PADRAO): Promise<PlacarLido> {
  const key = apiKey.trim();
  if (!key) throw new Error("Cole a chave do Gemini antes de ler o print.");
  const data = await fileToBase64(image);

  const res = await fetch(`${GEMINI_BASE}/${encodeURIComponent(model.trim() || GEMINI_MODEL_PADRAO)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: image.type || "image/png", data } }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: RESPONSE_SCHEMA },
    }),
  });

  const body = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  if (!res.ok) throw erroGemini(res.status, body.error?.message);

  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) throw new Error("O Gemini não devolveu nada para esse print. Tente cortar só o placar e enviar de novo.");

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("O Gemini devolveu uma resposta que não deu para entender. Tente de novo.");
  }
  const parsed = placarLidoSchema.safeParse(json);
  if (!parsed.success) throw new Error("O Gemini não achou um placar nesse print. Envie o print da aba SCOREBOARD.");
  return parsed.data;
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

/** Sugere o jogador cadastrado para cada nome do print (igual, ou um contido no outro). "" = escolher à mão. */
export function sugerirJogadores(lidos: JogadorLido[], players: Player[]): string[] {
  const used = new Set<string>();
  return lidos.map((l) => {
    // tira "[tag]" do clã antes de comparar
    const n = norm(l.nickname.replace(/\[[^\]]*\]/g, ""));
    if (n.length < 2) return "";
    const hit =
      players.find((p) => !used.has(p.id) && norm(p.nickname) === n) ??
      players.find((p) => {
        const pn = norm(p.nickname);
        return !used.has(p.id) && pn.length >= 3 && (n.includes(pn) || pn.includes(n));
      });
    if (!hit) return "";
    used.add(hit.id);
    return hit.id;
  });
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
