import { linkProblem } from "@/lib/link";
import { parseMatchId, type HeroInfo } from "@/lib/opendota";
import type { MatchInput, MatchStatInput } from "@/lib/store";
import { todayKeyBR } from "@/lib/zoeira";
import { matchHero } from "@/lib/scoreboard/heroes";
import type { Scoreboard } from "@/lib/scoreboard/types";

// Estado de revisão do print: o que a IA leu, já saneado, editável e com marcas de "leitura incerta".
// Módulo puro: sem React, sem rede. Valor desconhecido é sempre null, nunca 0.

export type Team = "radiant" | "dire";

export const STAT_KEYS = [
  "level",
  "kills",
  "deaths",
  "assists",
  "netWorth",
  "lastHits",
  "denies",
  "gpm",
  "xpm",
  "heroDamage",
  "towerDamage",
  "healing",
] as const;
export type StatKey = (typeof STAT_KEYS)[number];

/** Estatísticas obrigatórias para salvar uma linha ligada a um jogador do hub. */
const REQUIRED: { key: StatKey; label: string }[] = [
  { key: "kills", label: "abates" },
  { key: "deaths", label: "mortes" },
  { key: "assists", label: "assistências" },
  { key: "gpm", label: "GPM" },
  { key: "xpm", label: "XPM" },
  { key: "heroDamage", label: "dano em heróis" },
  { key: "towerDamage", label: "dano em torres" },
  { key: "netWorth", label: "patrimônio" },
];

const RANGES: Record<StatKey, [number, number]> = {
  level: [1, 30],
  kills: [0, 99],
  deaths: [0, 99],
  assists: [0, 99],
  netWorth: [0, 150_000],
  lastHits: [0, 5_000],
  denies: [0, 5_000],
  gpm: [0, 3_000],
  xpm: [0, 3_000],
  heroDamage: [0, 300_000],
  towerDamage: [0, 300_000],
  healing: [0, 300_000],
};
export const DURATION_RANGE: [number, number] = [60, 14_400];
export const SCORE_RANGE: [number, number] = [0, 199];

export type HeaderField = "matchId" | "durationSec" | "radiantScore" | "direScore" | "winner";

export interface ReviewRow {
  /** Radiant 0–4, Dire 128–132, pela posição no placar. */
  slot: number;
  team: Team;
  position: number;
  name: string;
  nameTruncated: boolean;
  nameConfidence: "high" | "medium" | "low";
  /** Nome em inglês lido no print (pode ser null). */
  heroRead: string | null;
  /** Id do herói casado; 0 = não identificado. */
  heroId: number;
  level: number | null;
  kills: number | null;
  deaths: number | null;
  assists: number | null;
  netWorth: number | null;
  lastHits: number | null;
  denies: number | null;
  gpm: number | null;
  xpm: number | null;
  heroDamage: number | null;
  towerDamage: number | null;
  healing: number | null;
  /** Campos com leitura incerta: StatKey, "heroId" ou "name". */
  uncertain: string[];
}

export interface ReviewState {
  /** Texto editável; "" quando o print não mostra o ID. */
  matchId: string;
  durationSec: number | null;
  radiantScore: number | null;
  direScore: number | null;
  winner: Team | null;
  headerUncertain: HeaderField[];
  notes: string | null;
  rows: ReviewRow[];
}

export function slotOf(team: Team, position: number): number {
  return (team === "radiant" ? 0 : 128) + (position - 1);
}

/** Valor inteiro dentro da faixa, ou null. */
function inRange(v: number | null | undefined, [lo, hi]: [number, number]): number | null {
  if (v == null || !Number.isFinite(v)) return null;
  const n = Math.round(v);
  return n >= lo && n <= hi ? n : null;
}

/** Saneia uma estatística. `bad` = veio algo, mas fora da faixa (vira null + incerto). */
export function sanitizeStat(key: StatKey, v: number | null | undefined): { value: number | null; bad: boolean } {
  const value = inRange(v, RANGES[key]);
  return { value, bad: value === null && v != null };
}

export function sanitizeDuration(v: number | null | undefined): { value: number | null; bad: boolean } {
  const value = inRange(v, DURATION_RANGE);
  return { value, bad: value === null && v != null };
}

export function sanitizeScore(v: number | null | undefined): { value: number | null; bad: boolean } {
  const value = inRange(v, SCORE_RANGE);
  return { value, bad: value === null && v != null };
}

function teamRows(rows: ReviewRow[], team: Team): ReviewRow[] {
  return rows.filter((r) => r.team === team);
}

/** Soma de abates do time, ou null se faltam linhas ou algum valor. */
export function teamKills(rows: ReviewRow[], team: Team): number | null {
  const t = teamRows(rows, team);
  if (t.length !== 5 || t.some((r) => r.kills === null)) return null;
  return t.reduce((s, r) => s + (r.kills ?? 0), 0);
}

/** Time cujo placar não bate com a soma de abates dos 5 jogadores. */
export function killSumMismatch(state: ReviewState): Record<Team, boolean> {
  const check = (team: Team, score: number | null) => {
    const sum = teamKills(state.rows, team);
    return score !== null && sum !== null && sum !== score;
  };
  return { radiant: check("radiant", state.radiantScore), dire: check("dire", state.direScore) };
}

export function buildReviewState(sb: Scoreboard, heroes: Record<number, HeroInfo> | undefined): ReviewState {
  const headerUncertain = new Set<HeaderField>();
  for (const f of sb.headerUncertain) {
    if (f === "matchId" || f === "durationSec" || f === "radiantScore" || f === "direScore" || f === "winner") {
      headerUncertain.add(f);
    }
  }

  const taken = new Set<number>();
  const rows: ReviewRow[] = [];
  for (const p of sb.players) {
    let slot = slotOf(p.team, p.position);
    if (taken.has(slot)) {
      const base = p.team === "radiant" ? 0 : 128;
      const free = [0, 1, 2, 3, 4].map((i) => base + i).find((s) => !taken.has(s));
      if (free === undefined) continue;
      slot = free;
    }
    taken.add(slot);

    const uncertain = new Set<string>(p.uncertain);
    const stat = (key: StatKey): number | null => {
      const { value, bad } = sanitizeStat(key, p[key]);
      if (bad) uncertain.add(key);
      return value;
    };
    const heroId = matchHero(p.hero, heroes);
    if (heroId === 0) uncertain.add("heroId");
    if (p.nameConfidence === "low" || p.nameTruncated) uncertain.add("name");

    rows.push({
      slot,
      team: p.team,
      position: p.position,
      name: p.name,
      nameTruncated: p.nameTruncated,
      nameConfidence: p.nameConfidence,
      heroRead: p.hero,
      heroId,
      level: stat("level"),
      kills: stat("kills"),
      deaths: stat("deaths"),
      assists: stat("assists"),
      netWorth: stat("netWorth"),
      lastHits: stat("lastHits"),
      denies: stat("denies"),
      gpm: stat("gpm"),
      xpm: stat("xpm"),
      heroDamage: stat("heroDamage"),
      towerDamage: stat("towerDamage"),
      healing: stat("healing"),
      uncertain: [...uncertain],
    });
  }
  rows.sort((a, b) => a.slot - b.slot);

  const dur = sanitizeDuration(sb.durationSec);
  if (dur.bad) headerUncertain.add("durationSec");
  const rad = sanitizeScore(sb.radiantScore);
  const dir = sanitizeScore(sb.direScore);
  if (rad.bad) headerUncertain.add("radiantScore");
  if (dir.bad) headerUncertain.add("direScore");

  // Placar ausente: usa a soma dos abates do time, marcada como incerta.
  let radiantScore = rad.value;
  let direScore = dir.value;
  if (radiantScore === null) {
    radiantScore = teamKills(rows, "radiant");
    if (radiantScore !== null) headerUncertain.add("radiantScore");
  }
  if (direScore === null) {
    direScore = teamKills(rows, "dire");
    if (direScore !== null) headerUncertain.add("direScore");
  }

  const state: ReviewState = {
    matchId: sb.matchId && /^\d+$/.test(sb.matchId) ? sb.matchId : "",
    durationSec: dur.value,
    radiantScore,
    direScore,
    winner: sb.winner,
    headerUncertain: [...headerUncertain],
    notes: sb.notes,
    rows,
  };
  if (sb.matchId && !state.matchId) state.headerUncertain.push("matchId");

  const mismatch = killSumMismatch(state);
  if (mismatch.radiant && !headerUncertain.has("radiantScore")) state.headerUncertain.push("radiantScore");
  if (mismatch.dire && !headerUncertain.has("direScore")) state.headerUncertain.push("direScore");
  return state;
}

/** Edita um campo do cabeçalho; o campo deixa de ser "incerto". */
export function updateHeader<K extends Exclude<keyof ReviewState, "rows" | "headerUncertain">>(
  state: ReviewState,
  key: K,
  value: ReviewState[K],
): ReviewState {
  return { ...state, [key]: value, headerUncertain: state.headerUncertain.filter((f) => f !== key) };
}

/** Edita uma linha (por slot); os campos alterados deixam de ser "incertos". */
export function updateRow(state: ReviewState, slot: number, patch: Partial<Omit<ReviewRow, "slot" | "uncertain">>): ReviewState {
  const touched = Object.keys(patch);
  return {
    ...state,
    rows: state.rows.map((r) =>
      r.slot === slot ? { ...r, ...patch, uncertain: r.uncertain.filter((f) => !touched.includes(f)) } : r,
    ),
  };
}

function sortedHeroIds(rows: ReviewRow[], team: Team): string {
  return teamRows(rows, team)
    .map((r) => r.heroId)
    .sort((a, b) => a - b)
    .join(",");
}

/** Impressão digital da partida (independe da ordem das linhas). Campo desconhecido vira "?". */
export function printFingerprint(state: ReviewState): string {
  const v = (n: number | null) => (n === null ? "?" : String(n));
  return `p:${v(state.durationSec)}:${v(state.radiantScore)}-${v(state.direScore)}:${sortedHeroIds(state.rows, "radiant")}:${sortedHeroIds(state.rows, "dire")}`;
}

/** Mensagem em português do que falta para salvar, ou null se está tudo certo. */
export function reviewProblem(state: ReviewState, links: Record<number, string>): string | null {
  if (!state.winner) return "Escolha quem venceu a partida.";
  if (state.radiantScore === null || state.direScore === null) return "Faltou o placar de abates dos dois times.";
  if (state.durationSec === null) return "Faltou a duração da partida.";
  if (state.durationSec < DURATION_RANGE[0] || state.durationSec > DURATION_RANGE[1]) {
    return `Duração fora do normal (${Math.ceil(DURATION_RANGE[0] / 60)}–${Math.floor(DURATION_RANGE[1] / 60)} minutos).`;
  }
  for (const s of [state.radiantScore, state.direScore]) {
    if (s < SCORE_RANGE[0] || s > SCORE_RANGE[1]) {
      return `Placar de abates fora do normal (${SCORE_RANGE[0]}–${SCORE_RANGE[1]}).`;
    }
  }
  if (state.matchId.trim() && parseMatchId(state.matchId) === null) {
    return "Match ID inválido — deixa em branco se não souber.";
  }
  const link = linkProblem(links);
  if (link) return link;

  for (const [slotKey, playerId] of Object.entries(links)) {
    if (!playerId) continue;
    const row = state.rows.find((r) => r.slot === Number(slotKey));
    if (!row) return "Um jogador foi ligado a um slot que não existe no print.";
    const who = row.name || `slot ${row.slot}`;
    if (row.heroId === 0) return `Escolha o herói de ${who}.`;
    const missing = REQUIRED.filter((f) => row[f.key] === null).map((f) => f.label);
    if (missing.length) return `Faltam números de ${who}: ${missing.join(", ")}.`;
    for (const f of REQUIRED) {
      const v = row[f.key];
      const [lo, hi] = RANGES[f.key];
      if (v !== null && (v < lo || v > hi)) {
        return `${f.label[0].toUpperCase()}${f.label.slice(1)} de ${who} fora do normal (${lo}–${hi}).`;
      }
    }
  }
  return null;
}

export interface BuildOptions {
  /** Data da partida (AAAA-MM-DD). Padrão: hoje no horário de Brasília. */
  date?: string;
  now?: number;
}

export function buildPrintMatch(
  state: ReviewState,
  links: Record<number, string>,
  heroes: Record<number, HeroInfo> | undefined,
  opts: BuildOptions = {},
): { match: MatchInput; stats: MatchStatInput[] } {
  const problem = reviewProblem(state, links);
  if (problem) throw new Error(problem);

  const playedAt = opts.date || todayKeyBR(opts.now);
  const externalMatchId = parseMatchId(state.matchId) ?? "";
  const [, mm, dd] = /^\d{4}-(\d{2})-(\d{2})/.exec(playedAt) ?? [];
  const title = externalMatchId ? `X5 #${externalMatchId}` : `X5 ${dd}/${mm}`;

  const match: MatchInput = {
    externalMatchId,
    title,
    playedAt,
    durationSec: state.durationSec!,
    winner: state.winner!,
    radiantScore: state.radiantScore!,
    direScore: state.direScore!,
    source: "print",
    printFingerprint: printFingerprint(state),
  };

  const stats: MatchStatInput[] = [];
  for (const row of state.rows) {
    const playerId = links[row.slot];
    if (!playerId) continue;
    stats.push({
      playerId,
      team: row.team,
      heroId: row.heroId,
      heroName: heroes?.[row.heroId]?.name ?? "",
      kills: row.kills!,
      deaths: row.deaths!,
      assists: row.assists!,
      gpm: row.gpm!,
      xpm: row.xpm!,
      heroDamage: row.heroDamage!,
      towerDamage: row.towerDamage!,
      netWorth: row.netWorth!,
    });
  }
  return { match, stats };
}
