import type { OpenDotaMatchPlayer } from "@/lib/opendota";
import type { Player } from "@/lib/store";

/**
 * Liga cada slot da partida ao jogador cadastrado com o mesmo ID do Dota.
 * Slot sem ID (perfil privado) ou com ID desconhecido fica "" para o organizador escolher.
 */
export function autoLinkPlayers(matchPlayers: OpenDotaMatchPlayer[], players: Player[]): Record<number, string> {
  const byAccount = new Map(players.filter((p) => p.dotaAccountId).map((p) => [p.dotaAccountId!, p.id]));
  const out: Record<number, string> = {};
  for (const mp of matchPlayers) {
    out[mp.slot] = (mp.accountId && byAccount.get(mp.accountId)) || "";
  }
  return out;
}

/** Erro de validação do vínculo, ou null se dá pra salvar. */
export function linkProblem(links: Record<number, string>): string | null {
  const chosen = Object.values(links).filter(Boolean);
  if (chosen.length === 0) return "Ninguém da galera foi ligado a essa partida.";
  const dup = chosen.find((id, i) => chosen.indexOf(id) !== i);
  if (dup) return "Tem a mesma pessoa em dois slots.";
  return null;
}
