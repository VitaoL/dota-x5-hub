import { z } from "zod";

// Fonte única do formato extraído do print do placar. Usado pela Edge Function
// (structured outputs) e pelo app (tipo). Sem transforms/refinements para
// sobreviver à conversão em JSON Schema; campos ausentes são `null`.
const int = z.number().int().nullable();

export const ScoreboardPlayerSchema = z.object({
  team: z.enum(["radiant", "dire"]),
  position: z.number().int().min(1).max(5),
  name: z.string(),
  nameTruncated: z.boolean(),
  nameConfidence: z.enum(["high", "medium", "low"]),
  hero: z.string().nullable(),
  level: int,
  kills: int,
  deaths: int,
  assists: int,
  netWorth: int,
  lastHits: int,
  denies: int,
  gpm: int,
  xpm: int,
  heroDamage: int,
  towerDamage: int,
  healing: int,
  uncertain: z.array(z.string()),
});

export const ScoreboardSchema = z.object({
  matchId: z.string().nullable(),
  durationSec: int,
  radiantScore: int,
  direScore: int,
  winner: z.enum(["radiant", "dire"]).nullable(),
  headerUncertain: z.array(z.string()),
  notes: z.string().nullable(),
  players: z.array(ScoreboardPlayerSchema).max(10),
});

export type ScoreboardPlayer = z.infer<typeof ScoreboardPlayerSchema>;
export type Scoreboard = z.infer<typeof ScoreboardSchema>;
