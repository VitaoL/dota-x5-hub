import { FRASES, sortear, type Categoria } from "@/lib/frases";
import type { RecentMatch } from "@/lib/opendota";

export function todayKeyBR(nowMs = Date.now()): string {
  return partsOf(nowMs / 1000).key;
}

/** A galera é do Brasil: dia e hora sempre no horário de Brasília, independente do navegador. */
const TZ = "America/Sao_Paulo";
const DAY_MS = 86_400_000;
const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function partsOf(epochSec: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(new Date(epochSec * 1000));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return {
    key: `${get("year")}-${get("month")}-${get("day")}`,
    label: `${get("day")}/${get("month")}`,
    hour: Number(get("hour")),
    weekday,
  };
}

export interface DayCount {
  key: string;
  label: string;
  weekday: number;
  games: number;
  wins: number;
  losses: number;
}

export interface Zoeira {
  days: number;
  games: number;
  wins: number;
  losses: number;
  winrate: number;
  hours: number;
  today: number;
  lateNight: number;
  maxLossStreak: number;
  avgDeaths: number;
  busiest: DayCount | null;
  /** Últimos 14 dias, do mais antigo para hoje. */
  chart: DayCount[];
  /** Frases da zoeira, da mais forte para a mais fraca. A primeira é a manchete. */
  roasts: string[];
}

export function weekdayName(d: number) {
  return WEEKDAYS[d] ?? "";
}

/**
 * Monta a ficha da zoeira a partir das partidas do período (ex.: últimos 30 dias).
 * `seed` (ex.: o ID do Dota) faz cada jogador ter piadas diferentes no mesmo dia.
 */
export function buildZoeira(matches: RecentMatch[], days = 30, nowMs = Date.now(), seed = ""): Zoeira {
  const sorted = [...matches].sort((a, b) => a.startedAt - b.startedAt);
  const games = sorted.length;
  const wins = sorted.filter((m) => m.won).length;
  const losses = games - wins;
  const winrate = games ? Math.round((wins / games) * 100) : 0;
  const hours = Math.round(sorted.reduce((s, m) => s + (m.durationSec || 0), 0) / 3600);
  const avgDeaths = games ? sorted.reduce((s, m) => s + m.deaths, 0) / games : 0;

  const byDay = new Map<string, DayCount>();
  let lateNight = 0;
  let streak = 0;
  let maxLossStreak = 0;
  for (const m of sorted) {
    const p = partsOf(m.startedAt);
    const d = byDay.get(p.key) ?? { key: p.key, label: p.label, weekday: p.weekday, games: 0, wins: 0, losses: 0 };
    d.games += 1;
    if (m.won) d.wins += 1;
    else d.losses += 1;
    byDay.set(p.key, d);
    if (p.hour >= 1 && p.hour <= 5) lateNight += 1;
    streak = m.won ? 0 : streak + 1;
    maxLossStreak = Math.max(maxLossStreak, streak);
  }

  const busiest =
    [...byDay.values()].sort((a, b) => b.games - a.games || b.key.localeCompare(a.key))[0] ?? null;

  const nowSec = nowMs / 1000;
  const todayKey = partsOf(nowSec).key;
  const today = byDay.get(todayKey)?.games ?? 0;

  const chart: DayCount[] = [];
  for (let i = 13; i >= 0; i--) {
    const p = partsOf(nowSec - (i * DAY_MS) / 1000);
    chart.push(byDay.get(p.key) ?? { key: p.key, label: p.label, weekday: p.weekday, games: 0, wins: 0, losses: 0 });
  }

  // Fato (com os números) + piada sorteada da categoria. Muda por jogador e por dia.
  const roasts: string[] = [];
  const add = (cat: Categoria, fato: string) => roasts.push(`${fato}. ${sortear(FRASES[cat], `${seed}|${todayKey}|${cat}`)}`);

  if (busiest && busiest.games >= 8) {
    const workday = busiest.weekday >= 1 && busiest.weekday <= 5;
    const lost = busiest.losses > busiest.wins ? ` e perdeu ${busiest.losses}` : "";
    if (workday) add("diaUtil", `Jogou ${busiest.games} partidas numa ${weekdayName(busiest.weekday)} (${busiest.label})${lost}`);
    else add("fimDeSemana", `${busiest.games} partidas num ${weekdayName(busiest.weekday)} (${busiest.label})${lost}`);
  }
  if (today >= 5) add("hoje", `Hoje já foram ${today} partidas`);
  if (maxLossStreak >= 4) add("derrotas", `${maxLossStreak} derrotas seguidas`);
  if (lateNight >= 3) add("madrugada", `${lateNight} partidas entre 1h e 5h da manhã`);
  if (hours >= 30) add("horas", `${hours}h de Dota em ${days} dias`);
  if (games >= 10 && winrate >= 65) add("winrate", `${winrate}% de vitória no mês`);
  if (games >= 5 && avgDeaths >= 9) add("mortes", `Média de ${avgDeaths.toFixed(1)} mortes por jogo`);
  if (games === 0) add("sumiu", `Nenhuma partida em ${days} dias`);
  else if (games <= 3) add("casual", `Só ${games} ${games === 1 ? "partidinha" : "partidinhas"} em ${days} dias`);
  if (roasts.length === 0) add("normal", `${games} partidas em ${days} dias, ${wins}V ${losses}D`);

  return { days, games, wins, losses, winrate, hours, today, lateNight, maxLossStreak, avgDeaths, busiest, chart, roasts };
}
