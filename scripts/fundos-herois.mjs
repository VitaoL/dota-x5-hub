// Confere os fundos em public/fundos-herois contra a lista oficial de heróis da OpenDota.
// Uso: npm run fundos
// Mostra quais heróis já têm fundo, quais faltam e quais arquivos não casaram com nenhum herói
// (nome errado). A regra de nome é a mesma do site (src/lib/images.ts → heroKey).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/fundos-herois");
const IMG_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;

const heroKey = (text) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const res = await fetch("https://api.opendota.com/api/constants/heroes");
if (!res.ok) {
  console.error(`OpenDota respondeu ${res.status}. Tente de novo daqui a pouco.`);
  process.exit(1);
}
const heroes = Object.values(await res.json())
  .map((h) => ({ name: h.localized_name, slug: h.name.replace(/^npc_dota_hero_/, "") }))
  .sort((a, b) => a.name.localeCompare(b.name));

const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => IMG_EXT.test(f)) : [];
const byKey = new Map(files.map((f) => [heroKey(f.replace(/\.[a-z0-9]+$/i, "")), f]));
const used = new Set();

const done = [];
const missing = [];
for (const h of heroes) {
  const file = byKey.get(heroKey(h.slug)) ?? byKey.get(heroKey(h.name));
  if (file) {
    used.add(file);
    done.push(`  ✓ ${h.name.padEnd(22)} ${file}`);
  } else {
    missing.push(`  · ${h.name.padEnd(22)} ${h.slug}.jpg`);
  }
}
const orphans = files.filter((f) => !used.has(f));

console.log(`\nFundos de herói: ${done.length} de ${heroes.length}\n`);
if (done.length) console.log(`Prontos:\n${done.join("\n")}\n`);
if (missing.length) console.log(`Faltando (nome sugerido; o nome do jogo também serve):\n${missing.join("\n")}\n`);
if (orphans.length) {
  console.log(`⚠ Não casaram com nenhum herói (confira o nome):\n${orphans.map((f) => `  ✗ ${f}`).join("\n")}\n`);
  process.exitCode = 1;
}
