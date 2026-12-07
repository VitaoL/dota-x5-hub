import type { Scoreboard } from "../../../supabase/functions/_shared/scoreboard-schema";

export type { Scoreboard };

export interface PlayerAlias {
  playerId: string;
  alias: string;
  source: "steam_current" | "steam_history" | "confirmed";
  seenAt: string;
}

export type MatchLevel = "exact" | "alias" | "fuzzy" | "none";

export interface NickMatch {
  playerId: string | null;
  level: MatchLevel;
  score: number;
  matchedAlias: string | null;
  source: PlayerAlias["source"] | "nickname" | null;
}

export interface SteamNamesPlayer {
  playerId: string;
  accountId: number;
  current: string | null;
  currentSource: "steam_api" | "opendota" | null;
  historyCount: number;
  syncedAt: string | null;
  stale: boolean;
  error: null | "steam_unavailable" | "opendota_unavailable";
}

export interface SteamNamesResponse {
  players: SteamNamesPlayer[];
}
