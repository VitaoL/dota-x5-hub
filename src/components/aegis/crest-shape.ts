/**
 * Silhueta do brasão, compartilhada pelo fallback em SVG e pela cena 3D.
 * Dados puros (sem three), então pode ficar no chunk principal sem custo.
 * Coordenadas com y para cima; largura ~2.1 x altura ~2.7, centro perto de (0, 0).
 */

export type Seg =
  | readonly ["M", number, number]
  | readonly ["L", number, number]
  | readonly ["C", number, number, number, number, number, number]
  | readonly ["Z"];

export const CREST_OUTLINE: readonly Seg[] = [
  ["M", 0, 1.2],
  ["C", 0.22, 1.3, 0.46, 1.34, 0.72, 1.3],
  ["L", 1.02, 1.0],
  ["C", 1.06, 0.2, 0.92, -0.45, 0.55, -0.85],
  ["C", 0.35, -1.08, 0.15, -1.22, 0, -1.4],
  ["C", -0.15, -1.22, -0.35, -1.08, -0.55, -0.85],
  ["C", -0.92, -0.45, -1.06, 0.2, -1.02, 1.0],
  ["L", -0.72, 1.3],
  ["C", -0.46, 1.34, -0.22, 1.3, 0, 1.2],
  ["Z"],
];

/** Aplica escala e deslocamento a cada ponto do contorno. */
export function transformOutline(
  segs: readonly Seg[],
  scale: number,
  dx = 0,
  dy = 0,
  scaleY = scale,
): Seg[] {
  const X = (x: number) => x * scale + dx;
  const Y = (y: number) => y * scaleY + dy;
  return segs.map((s): Seg => {
    switch (s[0]) {
      case "M":
        return ["M", X(s[1]), Y(s[2])];
      case "L":
        return ["L", X(s[1]), Y(s[2])];
      case "C":
        return ["C", X(s[1]), Y(s[2]), X(s[3]), Y(s[4]), X(s[5]), Y(s[6])];
      default:
        return ["Z"];
    }
  });
}

/** Converte o contorno em `d` de SVG (y invertido, centrado em (cx, cy)). */
export function outlineToSvgPath(
  segs: readonly Seg[],
  unit: number,
  cx: number,
  cy: number,
): string {
  const X = (x: number) => +(cx + x * unit).toFixed(2);
  const Y = (y: number) => +(cy - y * unit).toFixed(2);
  return segs
    .map((s) => {
      switch (s[0]) {
        case "M":
          return `M${X(s[1])} ${Y(s[2])}`;
        case "L":
          return `L${X(s[1])} ${Y(s[2])}`;
        case "C":
          return `C${X(s[1])} ${Y(s[2])} ${X(s[3])} ${Y(s[4])} ${X(s[5])} ${Y(s[6])}`;
        default:
          return "Z";
      }
    })
    .join("");
}

/** Pena/folha pontuda ao longo de +x, com comprimento `len` e largura `w`. */
export function leafSegments(len: number, w: number): Seg[] {
  return [
    ["M", 0, 0],
    ["C", len * 0.25, w * 0.9, len * 0.7, w * 0.75, len, 0],
    ["C", len * 0.7, -w * 0.75, len * 0.25, -w * 0.9, 0, 0],
    ["Z"],
  ];
}

/** Penas da asa: ângulo (graus, 0 = horizontal para fora), comprimento e largura. */
export const WING_FEATHERS: ReadonlyArray<{ angle: number; len: number; w: number }> = [
  { angle: 64, len: 0.5, w: 0.1 },
  { angle: 46, len: 0.6, w: 0.115 },
  { angle: 28, len: 0.66, w: 0.12 },
  { angle: 10, len: 0.62, w: 0.115 },
  { angle: -8, len: 0.54, w: 0.105 },
  { angle: -26, len: 0.44, w: 0.095 },
];

/** Posição do boss/centro do emblema e da origem das asas. */
export const EMBLEM_CENTER = { x: 0, y: 0.14 } as const;
export const WING_ORIGIN = { x: 0.3, y: 0.16 } as const;

/** Louros embaixo do boss: raio, ângulo inicial/passo (graus) e tamanho da folha. */
export const LAUREL = { radius: 0.7, start: -90, step: 9.5, count: 5, len: 0.3, w: 0.068, tilt: 32 } as const;
