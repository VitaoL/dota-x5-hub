import { createClient } from "@supabase/supabase-js";
import { createHandler, type SteamNamesDb } from "./handler.ts";

declare const Deno: {
  env: { get(name: string): string | undefined; toObject(): Record<string, string> };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const url = Deno.env.get("SUPABASE_URL") ?? "";
const key = Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

function must<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

const db: SteamNamesDb = {
  async listPlayers(accountIds) {
    let q = admin.from("players").select("id, dota_account_id, aliases_synced_at").not("dota_account_id", "is", null);
    if (accountIds) q = q.in("dota_account_id", accountIds);
    return must(await q) as never;
  },
  async replaceCurrent(playerId, name) {
    // Grava o novo primeiro: se algo falhar, o jogador nunca fica sem nome atual.
    must(
      await admin
        .from("player_aliases")
        .upsert(
          { player_id: playerId, alias: name, source: "steam_current", seen_at: new Date().toISOString() },
          { onConflict: "player_id,source,alias" },
        ),
    );
    must(
      await admin
        .from("player_aliases")
        .delete()
        .eq("player_id", playerId)
        .eq("source", "steam_current")
        .neq("alias", name),
    );
  },
  async upsertHistory(playerId, entries) {
    must(
      await admin.from("player_aliases").upsert(
        entries.map((e) => ({ player_id: playerId, alias: e.alias, source: "steam_history", seen_at: e.seenAt })),
        { onConflict: "player_id,source,alias" },
      ),
    );
  },
  async markSynced(playerId, at) {
    must(await admin.from("players").update({ aliases_synced_at: at }).eq("id", playerId));
  },
  async storedSummary(playerId) {
    const rows =
      (must(await admin.from("player_aliases").select("alias, source").eq("player_id", playerId)) as
        | { alias: string; source: string }[]
        | null) ?? [];
    return {
      current: rows.find((r) => r.source === "steam_current")?.alias ?? null,
      historyCount: rows.filter((r) => r.source === "steam_history").length,
    };
  },
};

Deno.serve(
  createHandler({
    env: Deno.env.toObject(),
    admin: admin as never,
    db,
    fetch,
    now: () => new Date(),
  }),
);
