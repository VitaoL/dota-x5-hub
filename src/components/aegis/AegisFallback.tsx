import { useId } from "react";
import {
  CREST_OUTLINE,
  EMBLEM_CENTER,
  WING_FEATHERS,
  WING_ORIGIN,
  LAUREL,
  leafSegments,
  outlineToSvgPath,
  transformOutline,
} from "./crest-shape";

/**
 * Brasão estático em SVG + brilho dourado + brasas em CSS.
 * É o que aparece primeiro (e para sempre em celular fraco / sem WebGL),
 * então precisa ficar bonito sozinho. Não importa three.
 */

const U = 100; // unidades do viewBox por unidade do brasão
const CX = 150;
const CY = 150;
const P = (x: number, y: number) => `${+(CX + x * U).toFixed(2)} ${+(CY - y * U).toFixed(2)}`;

function leafPath(len: number, w: number, ox: number, oy: number, angleDeg: number, mirror: boolean) {
  const a = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const m = mirror ? -1 : 1;
  const place = (x: number, y: number) => {
    const rx = x * cos - y * sin + ox;
    const ry = x * sin + y * cos + oy;
    return P(rx * m, ry);
  };
  const [, ...rest] = leafSegments(len, w);
  const [c1, c2] = rest as Array<readonly ["C", number, number, number, number, number, number]>;
  return `M${place(0, 0)}C${place(c1[1], c1[2])} ${place(c1[3], c1[4])} ${place(c1[5], c1[6])}C${place(c2[1], c2[2])} ${place(c2[3], c2[4])} ${place(c2[5], c2[6])}Z`;
}

const EMBERS = [
  { x: 8, d: 7.2, delay: -1.2, s: 4, o: 0.9, dx: 14 },
  { x: 17, d: 9.4, delay: -6.1, s: 3, o: 0.7, dx: -10 },
  { x: 26, d: 6.6, delay: -3.4, s: 5, o: 0.95, dx: 18 },
  { x: 35, d: 8.8, delay: -0.4, s: 3, o: 0.6, dx: -16 },
  { x: 44, d: 7.8, delay: -5.2, s: 4, o: 0.85, dx: 8 },
  { x: 53, d: 10.2, delay: -2.8, s: 3, o: 0.65, dx: -12 },
  { x: 61, d: 6.9, delay: -4.6, s: 5, o: 0.9, dx: 16 },
  { x: 70, d: 9.1, delay: -7.3, s: 3, o: 0.7, dx: -18 },
  { x: 78, d: 7.5, delay: -1.9, s: 4, o: 0.85, dx: 10 },
  { x: 86, d: 8.4, delay: -5.8, s: 3, o: 0.6, dx: -8 },
  { x: 93, d: 6.8, delay: -3.1, s: 4, o: 0.8, dx: 12 },
  { x: 48, d: 11, delay: -8.4, s: 2, o: 0.55, dx: -20 },
] as const;

export function AegisFallback({
  className = "",
  align = "center",
  paused = false,
}: {
  className?: string;
  align?: "center" | "right";
  /** Pausa as brasas (quando o canvas WebGL já assumiu). */
  paused?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const gId = (n: string) => `${n}-${uid}`;

  const outer = outlineToSvgPath(CREST_OUTLINE, U, CX, CY);
  const field = outlineToSvgPath(transformOutline(CREST_OUTLINE, 0.84, 0, -0.01, 0.84), U, CX, CY);
  const pin = outlineToSvgPath(transformOutline(CREST_OUTLINE, 0.89, 0, -0.012, 0.89), U, CX, CY);

  const wings = WING_FEATHERS.flatMap((f, i) => [
    { d: leafPath(f.len, f.w, WING_ORIGIN.x, WING_ORIGIN.y, f.angle, false), k: `wr${i}` },
    { d: leafPath(f.len, f.w, WING_ORIGIN.x, WING_ORIGIN.y, f.angle, true), k: `wl${i}` },
  ]);
  const laurels = Array.from({ length: LAUREL.count }, (_, i) => {
    const a = ((LAUREL.start + i * LAUREL.step) * Math.PI) / 180;
    const ox = EMBLEM_CENTER.x + LAUREL.radius * Math.cos(a);
    const oy = EMBLEM_CENTER.y + LAUREL.radius * Math.sin(a);
    const rot = (a * 180) / Math.PI + 90 - LAUREL.tilt;
    return [
      { d: leafPath(LAUREL.len, LAUREL.w, ox, oy, rot, false), k: `lr${i}`, alt: i % 2 === 1 },
      { d: leafPath(LAUREL.len, LAUREL.w, ox, oy, rot, true), k: `ll${i}`, alt: i % 2 === 1 },
    ];
  }).flat();

  const cxp = CX + EMBLEM_CENTER.x * U;
  const cyp = CY - EMBLEM_CENTER.y * U;

  return (
    <div
      aria-hidden="true"
      className={`aegis-fb pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      data-paused={paused ? "true" : undefined}
    >
      <style>{`
        @keyframes aegis-fb-rise {
          0% { transform: translate3d(0, 0, 0); opacity: 0; }
          12% { opacity: var(--o); }
          70% { opacity: calc(var(--o) * .6); }
          100% { transform: translate3d(var(--dx), -78cqh, 0); opacity: 0; }
        }
        @keyframes aegis-fb-breathe {
          0%, 100% { opacity: .8; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.05); }
        }
        .aegis-fb { container-type: size; }
        .aegis-fb-ember { animation: aegis-fb-rise var(--d) linear var(--delay) infinite; }
        .aegis-fb-glow { animation: aegis-fb-breathe 6s ease-in-out infinite; }
        .aegis-fb[data-paused="true"] .aegis-fb-ember,
        .aegis-fb[data-paused="true"] .aegis-fb-glow { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) {
          .aegis-fb-ember, .aegis-fb-glow { animation: none; }
          .aegis-fb-ember { opacity: calc(var(--o) * .7); transform: translate3d(0, -30cqh, 0); }
        }
      `}</style>

      {/* Brilho dourado atrás do brasão */}
      <div
        className={`aegis-fb-glow absolute top-1/2 aspect-square -translate-x-1/2 -translate-y-1/2 ${
          align === "right" ? "left-1/2 sm:left-[66%]" : "left-1/2"
        }`}
        style={{
          width: "min(140cqw, 125cqh)",
          background:
            "radial-gradient(closest-side, color-mix(in oklab, var(--gold) 34%, transparent), color-mix(in oklab, var(--gold) 10%, transparent) 55%, transparent 100%)",
        }}
      />
      <div
        className={`absolute inset-y-0 w-px ${align === "right" ? "left-1/2 sm:left-[66%]" : "left-1/2"}`}
        style={{
          background:
            "linear-gradient(to bottom, transparent, color-mix(in oklab, var(--gold) 28%, transparent) 50%, transparent)",
        }}
      />

      {/* Brasas em CSS (só transform/opacity) */}
      {EMBERS.map((e, i) => (
        <span
          key={i}
          className="aegis-fb-ember absolute bottom-[4%] block rounded-full"
          style={
            {
              left: `${e.x}%`,
              width: e.s,
              height: e.s,
              background: i % 5 === 3 ? "var(--accent)" : "var(--gold)",
              boxShadow: `0 0 ${e.s * 2.5}px ${e.s / 2}px color-mix(in oklab, var(--gold) 60%, transparent)`,
              "--d": `${e.d}s`,
              "--delay": `${e.delay}s`,
              "--o": e.o,
              "--dx": `${e.dx}px`,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Brasão */}
      <div
        className={`absolute top-1/2 aspect-square -translate-x-1/2 -translate-y-1/2 ${
          align === "right" ? "left-1/2 sm:left-[66%]" : "left-1/2"
        }`}
        style={{ height: "min(92cqh, 110cqw)" }}
      >
        <svg viewBox="0 0 300 300" className="h-full w-full overflow-visible" role="presentation">
          <defs>
            <linearGradient id={gId("gold")} x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0" stopColor="var(--accent)" />
              <stop offset="0.35" stopColor="var(--gold)" />
              <stop offset="0.7" stopColor="var(--gold-deep)" />
              <stop offset="1" stopColor="var(--gold)" />
            </linearGradient>
            <linearGradient id={gId("field")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="color-mix(in oklab, var(--gold-deep) 30%, var(--background))" />
              <stop offset="1" stopColor="var(--background)" />
            </linearGradient>
            <radialGradient id={gId("boss")} cx="0.38" cy="0.32" r="0.8">
              <stop offset="0" stopColor="var(--accent)" />
              <stop offset="0.5" stopColor="var(--gold)" />
              <stop offset="1" stopColor="var(--gold-deep)" />
            </radialGradient>
            <filter id={gId("shadow")} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="black" floodOpacity="0.55" />
            </filter>
          </defs>

          {/* luzes de contorno: Radiant à esquerda, Dire à direita */}
          <path d={outer} transform="translate(-4 0)" fill="none" stroke="var(--radiant)" strokeOpacity="0.55" strokeWidth="3" />
          <path d={outer} transform="translate(4 0)" fill="none" stroke="var(--dire)" strokeOpacity="0.5" strokeWidth="3" />

          <g filter={`url(#${gId("shadow")})`}>
            <path d={outer} fill={`url(#${gId("gold")})`} stroke="var(--gold-deep)" strokeWidth="1.5" strokeLinejoin="round" />
          </g>
          <path d={outer} fill="none" stroke="var(--accent)" strokeOpacity="0.55" strokeWidth="1" transform="translate(-1 -1)" />
          <path d={field} fill={`url(#${gId("field")})`} stroke="var(--gold-deep)" strokeWidth="1.5" strokeLinejoin="round" />
          <path d={pin} fill="none" stroke="var(--gold)" strokeOpacity="0.8" strokeWidth="1.2" strokeLinejoin="round" />

          {wings.map((w) => (
            <path key={w.k} d={w.d} fill={`url(#${gId("gold")})`} stroke="var(--gold-deep)" strokeWidth="0.8" />
          ))}
          {laurels.map((l) => (
            <path
              key={l.k}
              d={l.d}
              fill={l.alt ? "var(--gold-deep)" : `url(#${gId("gold")})`}
              stroke="var(--gold-deep)"
              strokeWidth="0.7"
            />
          ))}

          <circle cx={cxp} cy={cyp} r="36" fill="none" stroke={`url(#${gId("gold")})`} strokeWidth="5" />
          <circle cx={cxp} cy={cyp} r="30" fill={`url(#${gId("boss")})`} stroke="var(--gold-deep)" strokeWidth="1" />
          <path
            d={`M${cxp} ${cyp - 12}L${cxp + 10} ${cyp}L${cxp} ${cyp + 12}L${cxp - 10} ${cyp}Z`}
            fill="var(--accent)"
            stroke="var(--gold-deep)"
            strokeWidth="0.8"
          />
        </svg>
      </div>
    </div>
  );
}
