/**
 * Atmosfera da Aegis: brilho dourado + brasas em CSS, SEM nenhum brasão. É o que aparece
 * enquanto o modelo 3D carrega e, para sempre, em celular fraco / sem WebGL / modelo com
 * falha. Assim a tela nunca mostra uma Aegis que não seja o modelo real. Não importa three.
 */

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

      {/* Brilho dourado (onde a Aegis vai se materializar) */}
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
    </div>
  );
}
