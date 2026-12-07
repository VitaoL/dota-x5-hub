import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { fetchAllPages, store } from "@/lib/store";
import type { PlayerAlias, Scoreboard, SteamNamesResponse } from "./types";

export type ImportErrorCode =
  | "unauthorized"
  | "forbidden"
  | "too_large"
  | "not_scoreboard"
  | "refusal"
  | "bad_output"
  | "upstream"
  | "missing_secret"
  | "bad_input"
  | "not_deployed"
  | "network"
  | "unknown";

const MESSAGES: Record<ImportErrorCode, string> = {
  unauthorized: "Sua sessão expirou. Entra de novo como organizador e tenta outra vez.",
  forbidden: "Só o organizador pode importar por print.",
  too_large: "As imagens estão pesadas demais. Manda menos prints ou prints menores.",
  not_scoreboard: "Não achei um placar de Dota nessas imagens. Manda o print da tela de fim de partida.",
  refusal: "A leitura do print foi recusada. Tenta com outro print.",
  bad_output: "Não consegui entender a resposta da leitura. Tenta de novo.",
  upstream: "O serviço de leitura de imagens está fora do ar agora. Tenta de novo em instantes.",
  missing_secret: "O servidor de importação está sem configuração. Fala com o organizador.",
  bad_input: "Essas imagens não servem. Manda prints em JPG, PNG ou WebP.",
  not_deployed: "O servidor de importação ainda não foi instalado. Fala com o organizador.",
  network: "Sem conexão com o servidor. Confere a internet e tenta de novo.",
  unknown: "Algo deu errado na importação. Tenta de novo.",
};

export class ImportError extends Error {
  readonly code: ImportErrorCode;
  constructor(code: ImportErrorCode, message?: string) {
    super(message ?? MESSAGES[code]);
    this.name = "ImportError";
    this.code = code;
  }
}

const KNOWN = new Set<string>(Object.keys(MESSAGES));

/** Converte o erro do `functions.invoke` (ou qualquer outro) em um ImportError em português. */
export async function toImportError(err: unknown): Promise<ImportError> {
  if (err instanceof ImportError) return err;
  if (err instanceof FunctionsHttpError) {
    const res = err.context as Response | undefined;
    const status = res?.status;
    let code: string | undefined;
    let message: string | undefined;
    try {
      const body = await res?.clone().json();
      if (body && typeof body.error === "string") code = body.error;
      if (body && typeof body.message === "string") message = body.message;
    } catch {
      /* corpo que não é JSON */
    }
    if (code && KNOWN.has(code)) return new ImportError(code as ImportErrorCode, message);
    if (status === 404) return new ImportError("not_deployed");
    if (status === 401) return new ImportError("unauthorized");
    if (status === 403) return new ImportError("forbidden");
    if (status === 413) return new ImportError("too_large");
    if (status === 502 || status === 503 || status === 504) return new ImportError("upstream");
    return new ImportError("unknown", message);
  }
  if (err instanceof FunctionsFetchError) return new ImportError("network");
  if (err instanceof FunctionsRelayError) return new ImportError("upstream");
  if (err instanceof TypeError) return new ImportError("network");
  return new ImportError("unknown");
}

export function printImportAvailable(): boolean {
  return store.mode === "supabase" && supabase != null;
}

function client() {
  if (!supabase) throw new ImportError("unknown", "Importar por print precisa do servidor do site.");
  return supabase;
}

async function invoke<T>(name: string, body: unknown): Promise<T> {
  const { data, error } = await client().functions.invoke(name, { body: body as Record<string, unknown> });
  if (error) throw await toImportError(error);
  if (data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string") {
    throw await toImportError(new FunctionsHttpError(new Response(JSON.stringify(data), { status: 500 })));
  }
  return data as T;
}

export interface ExtractResult {
  extraction: Scoreboard;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
}

export function extractScoreboard(images: { mediaType: string; data: string }[]): Promise<ExtractResult> {
  return invoke<ExtractResult>("scoreboard-extract", { images });
}

export function refreshSteamNames(opts: { force?: boolean } = {}): Promise<SteamNamesResponse> {
  return invoke<SteamNamesResponse>("steam-names", opts.force ? { force: true } : {});
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function loadAliases(): Promise<PlayerAlias[]> {
  const db = client();
  const rows = await fetchAllPages<any>((from, to) =>
    db.from("player_aliases").select("*").order("id").range(from, to),
  );
  return rows.map((r) => ({
    playerId: r.player_id,
    alias: r.alias,
    source: r.source,
    seenAt: r.seen_at,
  }));
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function saveConfirmedAliases(pairs: { playerId: string; alias: string }[]): Promise<void> {
  const seen = new Set<string>();
  const now = new Date().toISOString();
  const rows: { player_id: string; source: "confirmed"; alias: string; seen_at: string }[] = [];
  for (const p of pairs) {
    const alias = Array.from(p.alias.trim()).slice(0, 64).join("").trim();
    if (!alias) continue;
    const key = `${p.playerId}\u0000${alias}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ player_id: p.playerId, source: "confirmed", alias, seen_at: now });
  }
  if (!rows.length) return;
  const { error } = await client().from("player_aliases").upsert(rows, { onConflict: "player_id,source,alias" });
  if (error) throw new Error(error.message);
}
