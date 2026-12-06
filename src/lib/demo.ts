import { hashSeed, mulberry32 } from "@/lib/rng";
import { SEED_PLAYERS } from "@/lib/seed";
import type { Match, MatchStat, Player, X5Data } from "@/lib/store";
import { todayKeyBR } from "@/lib/zoeira";

const DAY_MS = 86_400_000;

/** IDs e nomes reais da OpenDota (suficiente para as imagens de herói e os prêmios). */
const HEROES: [number, string][] = [
  [1, "Anti-Mage"], [2, "Axe"], [5, "Crystal Maiden"], [6, "Drow Ranger"], [7, "Earthshaker"],
  [8, "Juggernaut"], [9, "Mirana"], [11, "Shadow Fiend"], [13, "Puck"], [14, "Pudge"],
  [17, "Storm Spirit"], [18, "Sven"], [21, "Windranger"], [22, "Zeus"], [23, "Kunkka"],
  [25, "Lina"], [26, "Lion"], [35, "Sniper"], [41, "Faceless Void"], [42, "Wraith King"],
  [44, "Phantom Assassin"], [48, "Luna"], [50, "Dazzle"], [64, "Jakiro"], [67, "Spectre"],
  [74, "Invoker"], [76, "Outworld Destroyer"], [84, "Ogre Magi"], [86, "Rubick"], [93, "Slark"],
  [94, "Medusa"], [96, "Centaur Warrunner"], [99, "Bristleback"], [104, "Legion Commander"], [105, "Techies"],
  [106, "Ember Spirit"], [107, "Earth Spirit"], [111, "Oracle"], [120, "Pangolier"], [129, "Mars"],
];
const HERO_BY_NAME = new Map(HEROES.map(([id, name]) => [name, id]));

/** Heróis de assinatura extras só para a demonstração (o cadastro real fica como está). */
const DEMO_SIGNATURE: Record<string, string> = {
  Gashowza: "Juggernaut",
  Godao: "Axe",
  "Kn Danz": "Phantom Assassin",
  "Kylian Dictador": "Legion Commander",
};

/** Índices em SEED_PLAYERS (Purganja, 15, nunca joga). Ordem de cada time: carry, mid, off, sup 4, sup 5. */
type Lineup = [number, number, number, number, number];
interface Script {
  radiant: Lineup;
  dire: Lineup;
  winner: "radiant" | "dire";
  score: [number, number];
  durationSec: number;
  /** Quem "só passou pela partida": time e posição. */
  tree?: ["radiant" | "dire", number];
  /** Quem alimentou o time inimigo: sempre no time que perdeu. */
  feeder: number;
}

// Da mais antiga (m-01) para a mais nova (m-10). Giandonha (7) vence as 4 últimas; os dois lados vencem 5 vezes.
const SCRIPTS: Script[] = [
  { radiant: [0, 1, 2, 3, 4], dire: [5, 6, 8, 9, 10], winner: "radiant", score: [38, 31], durationSec: 2480, tree: ["dire", 3], feeder: 1 },
  { radiant: [5, 0, 11, 12, 13], dire: [1, 2, 14, 6, 3], winner: "dire", score: [24, 36], durationSec: 2210, feeder: 2 },
  { radiant: [0, 5, 9, 10, 11], dire: [13, 12, 14, 4, 2], winner: "radiant", score: [42, 17], durationSec: 1620, tree: ["radiant", 4], feeder: 1 },
  { radiant: [1, 6, 8, 2, 3], dire: [0, 7, 13, 5, 12], winner: "dire", score: [27, 33], durationSec: 2790, feeder: 3 },
  { radiant: [7, 9, 10, 14, 4], dire: [0, 1, 5, 13, 11], winner: "dire", score: [29, 41], durationSec: 3010, tree: ["dire", 2], feeder: 0 },
  { radiant: [0, 2, 12, 6, 14], dire: [1, 3, 8, 10, 13], winner: "radiant", score: [31, 29], durationSec: 3290, feeder: 4 },
  { radiant: [0, 3, 4, 9, 13], dire: [7, 5, 1, 8, 14], winner: "dire", score: [26, 35], durationSec: 2350, tree: ["radiant", 3], feeder: 2 },
  { radiant: [7, 6, 10, 12, 2], dire: [0, 5, 11, 13, 3], winner: "radiant", score: [40, 28], durationSec: 2560, feeder: 0 },
  { radiant: [7, 0, 1, 4, 9], dire: [5, 8, 13, 14, 12], winner: "radiant", score: [36, 30], durationSec: 2700, tree: ["dire", 4], feeder: 1 },
  { radiant: [1, 2, 5, 10, 12], dire: [7, 0, 6, 3, 11], winner: "dire", score: [29, 37], durationSec: 2420, feeder: 3 },
];

/** Dias atrás de cada partida (a mais nova é de hoje). Cobre ~24 dias. */
const DAYS_AGO = [23, 20, 18, 15, 12, 10, 7, 4, 2, 0];

/** Peso de abates, fração de assistências e GPM-base por posição. */
const KILL_WEIGHT = [3, 3, 2, 1.2, 0.8];
const ASSIST_SHARE = [0.35, 0.45, 0.5, 0.75, 0.8];
const GPM_BASE = [610, 560, 480, 360, 320];

/** Reparte `total` em inteiros proporcionais aos pesos (maior resto), somando exatamente `total`. */
function distribute(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/**
 * Dados de demonstração: 16 jogadores (Purganja nunca joga) e 10 partidas inventadas, determinísticas para um
 * mesmo `nowMs`. Sem ID de verdade, sem rede: só para testar o visual.
 */
export function buildDemoData(nowMs: number): X5Data {
  const players: Player[] = SEED_PLAYERS.map((p, i) => ({
    ...p,
    hero: p.hero ?? DEMO_SIGNATURE[p.nickname] ?? null,
    id: `demo-p-${String(i + 1).padStart(2, "0")}`,
  }));

  const rand = mulberry32(hashSeed("x5-demo"));
  const between = (lo: number, hi: number) => lo + rand() * (hi - lo);
  const matches: Match[] = [];
  const stats: MatchStat[] = [];

  SCRIPTS.forEach((sc, mi) => {
    const n = String(mi + 1).padStart(2, "0");
    const matchId = `demo-m-${n}`;
    const at = nowMs - DAYS_AGO[mi] * DAY_MS;
    matches.push({
      id: matchId,
      externalMatchId: String(9900000000 + mi + 1),
      title: `Partida demo ${n}`,
      playedAt: todayKeyBR(at),
      durationSec: sc.durationSec,
      winner: sc.winner,
      radiantScore: sc.score[0],
      direScore: sc.score[1],
      createdAt: new Date(at).toISOString(),
    });

    const usedHeroes = new Set<number>();
    const loser = sc.winner === "radiant" ? "dire" : "radiant";
    const teams = [
      { team: "radiant" as const, lineup: sc.radiant, kills: sc.score[0], enemy: sc.score[1] },
      { team: "dire" as const, lineup: sc.dire, kills: sc.score[1], enemy: sc.score[0] },
    ];

    for (const t of teams) {
      const won = t.team === sc.winner;
      const treeSlot = sc.tree && sc.tree[0] === t.team ? sc.tree[1] : -1;
      const feederSlot = t.team === loser ? sc.feeder : -1;

      const killW = KILL_WEIGHT.map((w, s) => (s === treeSlot ? 0.12 : w * between(0.6, 1.4)));
      const kills = distribute(t.kills, killW);
      // Mortes do time = abates do inimigo (+0 a 2 por morte sem herói); o feeder concentra boa parte.
      const teamDeaths = t.enemy + Math.floor(rand() * 3);
      const deathW = [1, 1, 1, 1, 1].map((w, s) => (s === feederSlot ? 2.4 : w * between(0.7, 1.3)));
      const deaths = distribute(teamDeaths, deathW);

      t.lineup.forEach((pi, slot) => {
        const player = players[pi];
        const assists =
          slot === treeSlot
            ? Math.floor(rand() * 3)
            : Math.round(t.kills * ASSIST_SHARE[slot] * between(0.7, 1.2));

        // Herói: quem tem assinatura joga com ele ~metade das vezes; o resto sorteia um livre.
        const sig = player.hero ? HERO_BY_NAME.get(player.hero) : undefined;
        let heroId: number | undefined = sig && !usedHeroes.has(sig) && rand() < 0.5 ? sig : undefined;
        while (heroId === undefined) {
          const cand = HEROES[Math.floor(rand() * HEROES.length)][0];
          if (!usedHeroes.has(cand)) heroId = cand;
        }
        usedHeroes.add(heroId);

        const gpm = Math.round(GPM_BASE[slot] * between(0.85, 1.15) * (won ? 1.08 : 0.94));
        const xpm = Math.round(gpm * between(0.85, 1.05));
        const k = kills[slot];
        const d = deaths[slot];
        stats.push({
          matchId,
          playerId: player.id,
          team: t.team,
          heroId,
          heroName: HEROES.find(([id]) => id === heroId)![1],
          kills: k,
          deaths: d,
          assists,
          gpm,
          xpm,
          heroDamage: Math.round(2500 + k * 1050 + assists * 380 + between(0, 4000)),
          towerDamage: Math.round(slot <= 2 ? between(1500, 9500) : between(0, 1800)),
          netWorth: Math.round(((gpm * sc.durationSec) / 60) * between(0.9, 1.12)),
        });
      });
    }
  });

  return { players, matches, stats };
}
