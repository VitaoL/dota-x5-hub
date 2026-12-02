import type { PlaystyleRadar } from "@/lib/opendota";

export function RadarPentagon({ radar }: { radar: PlaystyleRadar }) {
  const axes = [
    { label: "Luta", value: radar.fighting },
    { label: "Farm", value: radar.farming },
    { label: "Suporte", value: radar.supporting },
    { label: "Push", value: radar.pushing },
    { label: "Versat.", value: radar.versatility },
  ];

  const cx = 130;
  const cy = 115;
  const maxR = 72;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / 5;
  const point = (i: number, pct: number): [number, number] => {
    const r = (pct / 100) * maxR;
    return [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))];
  };

  const rings = [33, 66, 100].map((lvl) =>
    [0, 1, 2, 3, 4].map((i) => point(i, lvl).join(",")).join(" "),
  );
  const polygonPoints = axes.map((a, i) => point(i, a.value).join(",")).join(" ");

  return (
    <svg viewBox="0 0 260 230" className="mx-auto h-auto w-full max-w-[250px] overflow-visible">
      {rings.map((pts, idx) => (
        <polygon
          key={idx}
          points={pts}
          fill="none"
          stroke="var(--border)"
          strokeWidth={1}
        />
      ))}
      {axes.map((_, i) => {
        const [ex, ey] = point(i, 100);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={ex}
            y2={ey}
            stroke="var(--border)"
            strokeWidth={1}
          />
        );
      })}
      <polygon
        points={polygonPoints}
        fill="var(--primary)"
        fillOpacity={0.25}
        stroke="var(--primary)"
        strokeWidth={2}
      />
      {axes.map((a, i) => {
        const [dx, dy] = point(i, a.value);
        const [lx, ly] = point(i, 126);
        return (
          <g key={a.label}>
            <circle cx={dx} cy={dy} r={4} fill="var(--gold)" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="var(--foreground)"
              fontSize={12}
              fontWeight={600}
            >
              {a.label} ({a.value})
            </text>
          </g>
        );
      })}
    </svg>
  );
}
