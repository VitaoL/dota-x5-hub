import { UserRound } from "lucide-react";
import { HeroCutoutCard, HeroName } from "@/components/bits";
import { CountUp, Panel, Reveal } from "@/components/broadcast";
import type { Standing } from "@/lib/ranking";
import { cn } from "@/lib/utils";

const PLACES = [
  { n: 1, text: "text-gold", tone: "gold" as const, ring: "ring-gold" },
  { n: 2, text: "text-silver", tone: "default" as const, ring: "ring-silver" },
  { n: 3, text: "text-bronze", tone: "default" as const, ring: "ring-bronze" },
];

function PodiumCard({ s, place }: { s: Standing; place: 0 | 1 | 2 }) {
  const p = PLACES[place];
  const heroId = s.heroes[0]?.heroId ?? 0;
  return (
    <Panel
      as="a"
      href={`#/jogador/${s.player.id}`}
      tone={p.tone}
      edge={place === 0 ? "gold" : undefined}
      light
      className={cn(
        "tap block h-full p-3 transition-transform hover:-translate-y-0.5 sm:p-4",
        place === 0 && "md:pb-6",
      )}
    >
      <div className="mb-2 flex items-end justify-between gap-2">
        <span
          aria-label={`${p.n}º lugar`}
          className={cn("num font-extrabold leading-none", p.text, place === 0 ? "text-6xl" : "text-5xl")}
        >
          {p.n}º
        </span>
        <span className="label-caps min-w-0 truncate text-right text-muted-foreground">
          {s.games} {s.games === 1 ? "jogo" : "jogos"}
        </span>
      </div>
      <HeroCutoutCard
        player={s.player}
        heroId={heroId}
        caption={heroId ? <HeroName heroId={heroId} /> : "Sem herói fixo"}
        className={cn("w-full ring-1 ring-inset", p.ring, place === 0 ? "aspect-[3/4] md:aspect-[4/5]" : "aspect-[4/5] md:aspect-[3/4]")}
      />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div>
          <p className="label-caps text-muted-foreground">Vitórias</p>
          <p className={cn("num text-3xl font-extrabold leading-none", p.text)}>
            <CountUp value={s.wins} />
          </p>
        </div>
        <div>
          <p className="label-caps text-muted-foreground">Winrate</p>
          <p className="num text-3xl font-extrabold leading-none text-foreground">
            <CountUp value={s.winrate} format={(n) => `${Math.round(n)}%`} />
          </p>
        </div>
      </div>
    </Panel>
  );
}

function OpenSlot({ place }: { place: 0 | 1 | 2 }) {
  const p = PLACES[place];
  return (
    <Panel className="flex h-full flex-col p-3 sm:p-4">
      <span className={cn("num mb-2 text-5xl font-extrabold leading-none", p.text)}>{p.n}º</span>
      <div className="chamfer relative grid aspect-[4/5] w-full place-items-center bg-secondary">
        <UserRound aria-hidden className="size-24 text-line-strong" strokeWidth={1.25} />
      </div>
      <p className="mt-3 font-display text-2xl font-bold uppercase tracking-wide text-foreground">Vaga aberta</p>
      <p className="text-xs text-muted-foreground">Ganhe uma partida pra entrar no pódio.</p>
    </Panel>
  );
}

/** Top 3 por vitórias: o 1º fica elevado no meio (md+); no celular, o 1º ocupa a linha toda. */
export function Podium({ top }: { top: Standing[] }) {
  const slots = [0, 1, 2] as const;
  // Ordem visual no desktop: 2º, 1º, 3º.
  const order = ["md:order-2", "md:order-1", "md:order-3"];
  return (
    <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 md:items-end md:gap-4">
      {slots.map((i) => (
        <Reveal
          as="li"
          key={i}
          delay={i * 0.1}
          className={cn("min-w-0", order[i], i === 0 && "col-span-2 md:col-span-1")}
        >
          <div className={cn(i !== 0 && "md:mt-10")}>
            {top[i] ? <PodiumCard s={top[i]} place={i} /> : <OpenSlot place={i} />}
          </div>
        </Reveal>
      ))}
    </ol>
  );
}
