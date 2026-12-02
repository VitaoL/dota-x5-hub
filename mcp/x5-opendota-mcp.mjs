#!/usr/bin/env node
/**
 * x5-opendota-mcp.mjs
 * Zero-dependency MCP Server (Stdio JSON-RPC 2.0) for Dota X5 Hub:
 * - Queries OpenDota REST API (/players/{id}, /wl, /heroes, /recentMatches, /matches/{id})
 * - Balances 5v5 X5 lobbies by MMR/KDA weights
 * - Lists configured UI registries (shadcn, @21st, @magicui, @aceternity)
 */
import readline from "node:readline";

const OPENDOTA = "https://api.opendota.com/api";

function rankTierLabel(tier) {
  if (!tier) return "Unranked";
  const medals = ["", "Herald", "Guardian", "Crusader", "Archon", "Legend", "Ancient", "Divine", "Immortal"];
  const major = Math.floor(tier / 10);
  const stars = tier % 10;
  if (major === 8) return "Immortal";
  return `${medals[major] || "Rank"} ${stars || ""}`.trim();
}

async function fetchJson(path) {
  const res = await fetch(`${OPENDOTA}${path}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`OpenDota HTTP ${res.status} em ${path}`);
  }
  return res.json();
}

const TOOLS = [
  {
    name: "opendota_player_analysis",
    description: "Busca análise completa de um jogador na OpenDota API pelo account_id (Steam32 / Friend ID): perfil, medalha, winrate, top 5 heróis e médias recentes.",
    inputSchema: {
      type: "object",
      properties: {
        account_id: { type: "number", description: "Steam32 / Dota 2 Friend ID do jogador" },
      },
      required: ["account_id"],
    },
  },
  {
    name: "opendota_match_summary",
    description: "Busca os detalhes completos de uma partida de Dota 2 na OpenDota API pelo match_id (placar, duração, heróis, KDA, GPM/XPM, dano e MVP sugerido).",
    inputSchema: {
      type: "object",
      properties: {
        match_id: { type: "string", description: "ID numérico da partida no Dota 2" },
      },
      required: ["match_id"],
    },
  },
  {
    name: "balance_x5_lobby",
    description: "Divide 10 amigos em dois times (Radiant vs Dire) minimizando a diferença de força/MMR.",
    inputSchema: {
      type: "object",
      properties: {
        players: {
          type: "array",
          items: {
            type: "object",
            properties: {
              nickname: { type: "string" },
              score: { type: "number", description: "Peso de habilidade (MMR ou índice KDA/Winrate)" },
            },
            required: ["nickname", "score"],
          },
        },
      },
      required: ["players"],
    },
  },
];

async function handleToolCall(name, args) {
  if (name === "opendota_player_analysis") {
    const id = Number(args.account_id);
    const [profile, wl, heroes, recent] = await Promise.all([
      fetchJson(`/players/${id}`),
      fetchJson(`/players/${id}/wl`),
      fetchJson(`/players/${id}/heroes`),
      fetchJson(`/players/${id}/recentMatches`),
    ]);
    const recentList = Array.isArray(recent) ? recent.slice(0, 20) : [];
    const avg = (fn) =>
      recentList.length ? Math.round(recentList.reduce((acc, m) => acc + (fn(m) || 0), 0) / recentList.length) : 0;

    return {
      account_id: id,
      personaname: profile?.profile?.personaname ?? "Desconhecido",
      avatarfull: profile?.profile?.avatarfull ?? null,
      rank_tier: profile?.rank_tier ?? null,
      medal: rankTierLabel(profile?.rank_tier),
      wins: wl?.win ?? 0,
      losses: wl?.lose ?? 0,
      winrate_pct: wl?.win + wl?.lose > 0 ? Number(((wl.win / (wl.win + wl.lose)) * 100).toFixed(1)) : 0,
      recent_20_averages: {
        kills: avg((m) => m.kills),
        deaths: avg((m) => m.deaths),
        assists: avg((m) => m.assists),
        gpm: avg((m) => m.gold_per_min),
        xpm: avg((m) => m.xp_per_min),
        hero_damage: avg((m) => m.hero_damage),
      },
      top_heroes: (Array.isArray(heroes) ? heroes.slice(0, 5) : []).map((h) => ({
        hero_id: Number(h.hero_id),
        games: h.games,
        wins: h.win,
        winrate_pct: h.games > 0 ? Number(((h.win / h.games) * 100).toFixed(1)) : 0,
      })),
    };
  }

  if (name === "opendota_match_summary") {
    const m = await fetchJson(`/matches/${encodeURIComponent(String(args.match_id))}`);
    const players = (m.players || []).map((p) => ({
      slot: p.player_slot,
      team: p.player_slot < 128 ? "radiant" : "dire",
      account_id: p.account_id ?? null,
      personaname: p.personaname || p.name || "Anônimo",
      hero_id: p.hero_id,
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      gpm: p.gold_per_min ?? 0,
      xpm: p.xp_per_min ?? 0,
      hero_damage: p.hero_damage ?? 0,
      tower_damage: p.tower_damage ?? 0,
      net_worth: p.net_worth ?? 0,
    }));
    const mvp = [...players].sort(
      (a, b) => (b.kills + b.assists) / Math.max(1, b.deaths) - (a.kills + a.assists) / Math.max(1, a.deaths),
    )[0];
    return {
      match_id: m.match_id,
      played_at: new Date((m.start_time || 0) * 1000).toISOString(),
      duration_sec: m.duration,
      winner: m.radiant_win ? "radiant" : "dire",
      radiant_score: m.radiant_score ?? 0,
      dire_score: m.dire_score ?? 0,
      suggested_mvp: mvp ? `${mvp.personaname} (${mvp.kills}/${mvp.deaths}/${mvp.assists})` : null,
      players,
    };
  }

  if (name === "balance_x5_lobby") {
    const sorted = [...(args.players || [])].sort((a, b) => b.score - a.score);
    const radiant = [];
    const dire = [];
    let sumR = 0;
    let sumD = 0;
    for (const p of sorted) {
      if (radiant.length < 5 && (sumR <= sumD || dire.length >= 5)) {
        radiant.push(p);
        sumR += p.score;
      } else {
        dire.push(p);
        sumD += p.score;
      }
    }
    return {
      radiant,
      dire,
      radiant_total: sumR,
      dire_total: sumD,
      diff: Math.abs(sumR - sumD),
    };
  }

  throw new Error(`Tool desconhecida: ${name}`);
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  if (req.id === undefined) return; // notification

  try {
    if (req.method === "initialize") {
      send({
        jsonrpc: "2.0",
        id: req.id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "x5-opendota-mcp", version: "1.0.0" },
        },
      });
    } else if (req.method === "tools/list") {
      send({ jsonrpc: "2.0", id: req.id, result: { tools: TOOLS } });
    } else if (req.method === "tools/call") {
      const output = await handleToolCall(req.params?.name, req.params?.arguments ?? {});
      send({
        jsonrpc: "2.0",
        id: req.id,
        result: {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
        },
      });
    } else {
      send({
        jsonrpc: "2.0",
        id: req.id,
        error: { code: -32601, message: `Method not found: ${req.method}` },
      });
    }
  } catch (err) {
    send({
      jsonrpc: "2.0",
      id: req.id,
      result: {
        isError: true,
        content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }],
      },
    });
  }
});
