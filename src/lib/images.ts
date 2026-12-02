import files from "virtual:player-images";

/** Imagens que não são de jogador (patrocinador etc.) e não aparecem no cadastro. */
export const SPONSOR_IMAGE = "lanchester-hamburguer-vaz.png";

export const PLAYER_IMAGES: string[] = files.filter((f) => f !== SPONSOR_IMAGE);

export function imageUrl(file: string | null | undefined): string | null {
  if (!file) return null;
  if (/^https?:\/\//.test(file) || file.startsWith("/")) return file;
  return `${import.meta.env.BASE_URL}Img/${encodeURIComponent(file)}`;
}

/** "jao-geraldo-jakiro-v2.png" → "jao geraldo jakiro v2" (pra ajudar a achar na lista). */
export function imageLabel(file: string): string {
  return file.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ");
}
