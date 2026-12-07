import type { HeroInfo } from "@/lib/opendota";
import { jaroWinkler } from "@/lib/scoreboard/nickmatch";

// Casa o nome de herói lido no print com o id do Dota. Módulo puro.
// Ordem: nome oficial → nome interno (slug) → apelidos de heróis renomeados → Jaro-Winkler ≥ 0.9 → 0.

const FUZZY_MIN = 0.9;
/** Abaixo disso o Jaro-Winkler casa nomes curtos demais ("Io" ~ "Lo"). */
const FUZZY_MIN_LEN = 4;

/** Nome alternativo (já normalizado) → nomes oficiais candidatos, em ordem. */
const ALIASES: Record<string, string[]> = {
  "Outworld Devourer": ["Outworld Destroyer"],
  "Outworld Destroyer": ["Outworld Devourer"],
  "Obsidian Destroyer": ["Outworld Destroyer", "Outworld Devourer"],
  Furion: ["Nature's Prophet"],
  "Nature Prophet": ["Nature's Prophet"],
  "Skeleton King": ["Wraith King"],
  Rattletrap: ["Clockwerk"],
  Necrolyte: ["Necrophos"],
  Wisp: ["Io"],
  Magnataur: ["Magnus"],
  Treant: ["Treant Protector"],
  Zuus: ["Zeus"],
  Windrunner: ["Windranger"],
  Nevermore: ["Shadow Fiend"],
  "Doom Bringer": ["Doom"],
  Shredder: ["Timbersaw"],
  "Centaur Warchief": ["Centaur Warrunner"],
  Underlord: ["Abyssal Underlord"],
  "Life Stealer": ["Lifestealer"],
  "Queen of Pain": ["Queen Of Pain"],
  Lycanthrope: ["Lycan"],
};

/** Sem acento, minúsculo, só letras e dígitos: "Nature's Prophet" ≈ "natures_prophet". */
function norm(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

const ALIAS_INDEX: Map<string, string[]> = new Map(
  Object.entries(ALIASES).map(([k, v]) => [norm(k), v]),
);

export function matchHero(name: string | null, heroes: Record<number, HeroInfo> | undefined): number {
  if (!name || !heroes) return 0;
  const key = norm(name);
  if (!key) return 0;

  const byName = new Map<string, number>();
  const bySlug = new Map<string, number>();
  for (const h of Object.values(heroes)) {
    byName.set(norm(h.name), h.id);
    if (h.slug) bySlug.set(norm(h.slug), h.id);
  }

  const direct = byName.get(key) ?? bySlug.get(key);
  if (direct !== undefined) return direct;

  for (const cand of ALIAS_INDEX.get(key) ?? []) {
    const id = byName.get(norm(cand)) ?? bySlug.get(norm(cand));
    if (id !== undefined) return id;
  }

  if (key.length < FUZZY_MIN_LEN) return 0;
  let best = 0;
  let bestId = 0;
  for (const [k, id] of [...byName, ...bySlug]) {
    const score = jaroWinkler(key, k);
    if (score > best) {
      best = score;
      bestId = id;
    }
  }
  return best >= FUZZY_MIN ? bestId : 0;
}
