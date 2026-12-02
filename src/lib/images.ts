import files from "virtual:player-images";
import cutouts from "virtual:player-cutouts";
import backgrounds from "virtual:hero-backgrounds";

export const PLAYER_IMAGES: string[] = files;

const base = (file: string) => file.replace(/\.[a-z0-9]+$/i, "");
const publicUrl = (folder: string, file: string) =>
  `${import.meta.env.BASE_URL}${folder}/${encodeURIComponent(file)}`;

export function imageUrl(file: string | null | undefined): string | null {
  if (!file) return null;
  if (/^https?:\/\//.test(file) || file.startsWith("/")) return file;
  return publicUrl("Img", file);
}

/** "jao-geraldo-jakiro-v2.png" → "jao geraldo jakiro v2" (pra ajudar a achar na lista). */
export function imageLabel(file: string): string {
  return base(file).replace(/[-_]+/g, " ");
}

const cutoutByBase = new Map(cutouts.map((f) => [base(f).toLowerCase(), f]));

/** Recorte sem fundo do jogador: mesmo nome da foto, em public/recortes ("Duda.jpg" → "recortes/Duda.png"). */
export function cutoutUrl(photo: string | null | undefined): string | null {
  if (!photo || /^https?:\/\//.test(photo) || photo.startsWith("/")) return null;
  const file = cutoutByBase.get(base(photo).toLowerCase());
  return file ? publicUrl("recortes", file) : null;
}

/** "Nature's Prophet" / "natures-prophet" / "NATURES_PROPHET" → "naturesprophet". */
export function heroKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const backgroundByKey = new Map(backgrounds.map((f) => [heroKey(base(f)), f]));

/**
 * Fundo do herói em public/fundos-herois. O arquivo pode ter o nome do jogo ("Faceless Void.png",
 * "nature's prophet.jpg") ou o nome interno ("faceless_void.jpg", "furion.jpg"): os dois funcionam.
 */
export function heroBackgroundUrl(hero: { slug: string | null; name: string }): string | null {
  const file =
    (hero.slug && backgroundByKey.get(heroKey(hero.slug))) || backgroundByKey.get(heroKey(hero.name));
  return file ? publicUrl("fundos-herois", file) : null;
}
