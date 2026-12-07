import { ImportError } from "./api";

export const MAX_LONG_SIDE = 2576;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGES = 3;

/** Reduz mantendo a proporção para o lado maior caber em `max`; nunca amplia. */
export function fitSize(w: number, h: number, max = MAX_LONG_SIDE): { width: number; height: number } {
  const long = Math.max(w, h);
  if (long <= max) return { width: w, height: h };
  const k = max / long;
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

/** Limite por imagem no servidor é 3,5 MB; fica uma folga para o base64 decodificado. */
export const TARGET_IMAGE_BYTES = 3.3 * 1024 * 1024;
const FALLBACK_QUALITIES = [0.8, 0.7, 0.6];
const FALLBACK_LONG_SIDE = 2048;

/** Tamanho em bytes de um base64 (sem prefixo data:), contando o padding "=". */
export function decodedBytes(base64: string): number {
  const len = base64.length;
  if (len === 0) return 0;
  let pad = 0;
  if (base64.endsWith("==")) pad = 2;
  else if (base64.endsWith("=")) pad = 1;
  return Math.floor((len * 3) / 4) - pad;
}

export interface PreparedImage {
  mediaType: "image/jpeg";
  data: string;
  width: number;
  height: number;
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* cai para o HTMLImageElement */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
  } catch {
    throw new ImportError("bad_input", "Não consegui abrir essa imagem.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new ImportError("bad_input", "Não consegui ler essa imagem."));
    r.onload = () => {
      const s = String(r.result);
      resolve(s.slice(s.indexOf(",") + 1));
    };
    r.readAsDataURL(blob);
  });
}

export async function prepareImage(file: File | Blob): Promise<PreparedImage> {
  if (!file.type.startsWith("image/")) throw new ImportError("bad_input", "Esse arquivo não é uma imagem.");
  if (file.size > MAX_FILE_BYTES) throw new ImportError("bad_input", "Essa imagem passa de 20 MB.");
  const img = await decode(file);
  try {
    if (!img.width || !img.height) throw new ImportError("bad_input", "Não consegui abrir essa imagem.");
    const encode = async (max: number, quality: number) => {
      const { width, height } = fitSize(img.width, img.height, max);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new ImportError("bad_input", "Seu navegador não conseguiu preparar a imagem.");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img.source, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
      if (!blob) throw new ImportError("bad_input", "Não consegui preparar a imagem.");
      return { mediaType: "image/jpeg" as const, data: await blobToBase64(blob), width, height };
    };
    // Foto de celular com ruído pode passar do limite do servidor: baixa a qualidade e, por fim, a resolução.
    const attempts: [number, number][] = [
      [MAX_LONG_SIDE, 0.9],
      ...FALLBACK_QUALITIES.map((q): [number, number] => [MAX_LONG_SIDE, q]),
      [FALLBACK_LONG_SIDE, 0.7],
    ];
    for (const [max, quality] of attempts) {
      const out = await encode(max, quality);
      if (decodedBytes(out.data) <= TARGET_IMAGE_BYTES) return out;
    }
    throw new ImportError("too_large", "Essa imagem ficou grande demais mesmo reduzida. Tenta um print em vez de foto.");
  } finally {
    img.close();
  }
}

/** Prepara até 3 imagens (as demais são ignoradas). */
export function prepareImages(files: (File | Blob)[]): Promise<PreparedImage[]> {
  return Promise.all(files.slice(0, MAX_IMAGES).map(prepareImage));
}
