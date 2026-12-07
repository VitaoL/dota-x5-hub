import { fetchPersonaName } from "@/lib/opendota";
import { loadAliases, printImportAvailable, saveConfirmedAliases } from "@/lib/scoreboard/api";
import type { PlayerAlias } from "@/lib/scoreboard/nickmatch";
import type { Player } from "@/lib/store";

/**
 * Nomes conhecidos de cada jogador para ligar o nome do print (sem servidor):
 * - nome atual na Steam, pela OpenDota (guardado 6 h neste navegador);
 * - nomes que o organizador já confirmou em importações anteriores (neste navegador);
 * - se a migration do print existir no Supabase, também os de `player_aliases`
 *   (inclusive os nomes antigos da Steam, que só a Edge Function `steam-names` consegue buscar).
 */

const STEAM_KEY = "x5-placar-nomes-steam";
const CONFIRMADOS_KEY = "x5-placar-nomes-confirmados";
const STEAM_TTL_MS = 6 * 60 * 60 * 1000;

type CacheSteam = Record<string, { name: string; at: number }>;

function ler<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function gravar(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* navegador sem storage: vale só até fechar a aba */
  }
}

/** Nome atual na Steam de quem tem ID do Dota; perfil privado ou OpenDota fora = sem nome. */
export async function nomesSteam(players: Player[], agora = Date.now()): Promise<PlayerAlias[]> {
  const cache = ler<CacheSteam>(STEAM_KEY, {});
  const comId = players.filter((p) => p.dotaAccountId);
  await Promise.all(
    comId.map(async (p) => {
      const id = String(p.dotaAccountId);
      if (cache[id] && agora - cache[id].at < STEAM_TTL_MS) return;
      const name = await fetchPersonaName(p.dotaAccountId as number);
      // Sem nome (perfil privado ou OpenDota fora) não vai pro cache: tenta de novo na próxima,
      // e um nome antigo já guardado continua valendo.
      if (name) cache[id] = { name, at: agora };
    }),
  );
  gravar(STEAM_KEY, cache);
  return comId.flatMap((p) => {
    const name = cache[String(p.dotaAccountId)]?.name;
    return name ? [{ playerId: p.id, alias: name, source: "steam_current" as const }] : [];
  });
}

export function nomesConfirmados(): PlayerAlias[] {
  return ler<{ playerId: string; alias: string }[]>(CONFIRMADOS_KEY, []).map((c) => ({ ...c, source: "confirmed" as const }));
}

/** Junta tudo; cada fonte que falhar só fica de fora. */
export async function carregarNomes(players: Player[]): Promise<PlayerAlias[]> {
  const ids = new Set(players.map((p) => p.id));
  const [steam, banco] = await Promise.all([
    nomesSteam(players).catch(() => []),
    printImportAvailable() ? loadAliases().catch(() => []) : Promise.resolve([]),
  ]);
  return [...steam, ...banco, ...nomesConfirmados()].filter((a) => ids.has(a.playerId));
}

/** Guarda o nome lido de cada linha ligada: na próxima importação ele liga como "Nome exato". */
export async function guardarConfirmados(pares: { playerId: string; alias: string }[]): Promise<void> {
  const limpos = pares.map((p) => ({ playerId: p.playerId, alias: p.alias.trim().slice(0, 64) })).filter((p) => p.playerId && p.alias);
  if (!limpos.length) return;
  const atuais = ler<{ playerId: string; alias: string }[]>(CONFIRMADOS_KEY, []);
  const chave = (p: { playerId: string; alias: string }) => `${p.playerId}\u0000${p.alias}`;
  const vistos = new Set(atuais.map(chave));
  const novos = limpos.filter((p) => !vistos.has(chave(p)) && vistos.add(chave(p)));
  gravar(CONFIRMADOS_KEY, [...atuais, ...novos]);
  // Com a migration do print no Supabase, também vai pro banco (vale em qualquer aparelho).
  if (printImportAvailable()) await saveConfirmedAliases(limpos).catch(() => undefined);
}
