import type { RecentMatch } from "@/lib/opendota";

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

/** Monta a ficha da zoeira a partir das partidas do período (ex.: últimos 30 dias). */
export function buildZoeira(matches: RecentMatch[], days = 30, nowMs = Date.now()): Zoeira {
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

  const roasts: string[] = [];
  if (busiest && busiest.games >= 8) {
    const workday = busiest.weekday >= 1 && busiest.weekday <= 5;
    const lost = busiest.losses > busiest.wins ? ` e perdeu ${busiest.losses}` : "";
    roasts.push(
      workday
        ? `Jogou ${busiest.games} partidas numa ${weekdayName(busiest.weekday)} (${busiest.label})${lost}. Tá trabalhando bem, hein KKKK 💼`
        : `${busiest.games} partidas num ${weekdayName(busiest.weekday)} (${busiest.label})${lost}. A família ainda lembra de você? 👀`,
    );
  }
  if (today >= 5) roasts.push(`Hoje já foram ${today} partidas. O chefe tá sabendo? 🫣`);
  if (maxLossStreak >= 4) roasts.push(`${maxLossStreak} derrotas seguidas. Chegou a desinstalar ou só chorou? 📉`);
  if (lateNight >= 3) roasts.push(`${lateNight} partidas entre 1h e 5h da manhã. Dormir é pra fraco 🦉`);
  if (hours >= 30) roasts.push(`${hours}h de Dota em ${days} dias. Isso já é emprego de meio período ⏰`);
  if (games >= 10 && winrate >= 65) roasts.push(`${winrate}% de vitória no mês. Comprou a conta ou achou um carregador? 🤨`);
  if (games >= 5 && avgDeaths >= 9) roasts.push(`Média de ${avgDeaths.toFixed(1)} mortes por jogo. Turista da fonte 🪦`);
  if (games === 0) roasts.push(`Sumiu: nenhuma partida em ${days} dias. Virou CLT exemplar? 👻`);
  else if (games <= 3) roasts.push(`Só ${games} ${games === 1 ? "partidinha" : "partidinhas"} em ${days} dias. Jogador de fim de ano ☕`);
  if (roasts.length === 0) {
    roasts.push(`${games} partidas em ${days} dias, ${wins}V ${losses}D. Normal demais, sem graça nenhuma 😐`);
  }

  return { days, games, wins, losses, winrate, hours, today, lateNight, maxLossStreak, avgDeaths, busiest, chart, roasts };
}
