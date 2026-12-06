import { Crosshair, HandHelping, Skull } from "lucide-react";
import { CountUp } from "@/components/broadcast/CountUp";
import { Panel } from "@/components/broadcast/Panel";
import { ResultPips, Streak } from "@/components/broadcast/ResultPips";
import { Tag } from "@/components/broadcast/Tag";
import type { RecentForm, Standing } from "@/lib/ranking";
import { cn } from "@/lib/utils";

function Attr({
  label,
  value,
  decimals = 0,
  suffix,
  tone,
  none,
}: {
  label: string;
  value: number;
  decimals?: number;
  suffix?: string;
  tone?: string;
  none: boolean;
}) {
  return (
    <div className="min-w-0 bg-secondary px-3 py-2.5">
      <p className="label-caps text-muted-foreground">{label}</p>
      <p className={cn("num text-3xl font-bold leading-tight", tone)}>
        {none ? (
          <span aria-label="sem dados">—</span>
        ) : (
          <>
            <CountUp value={value} decimals={decimals} />
            {suffix}
          </>
        )}
      </p>
    </div>
  );
}

function Avg({
  icon: Icon,
  label,
  value,
  tone,
  none,
}: {
  icon: typeof Skull;
  label: string;
  value: number;
  tone: string;
  none: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 bg-secondary px-3 py-2.5">
      <Icon aria-hidden className={cn("size-5 shrink-0", tone)} />
      <div className="min-w-0">
        <p className="label-caps text-muted-foreground">{label}</p>
        <p className="num text-2xl font-bold leading-tight">
          {none ? <span aria-label="sem dados">—</span> : <CountUp value={value} decimals={1} />}
        </p>
      </div>
    </div>
  );
}

/** Bloco "Atributos", no estilo dos atributos de herói do Dota. */
export function Attributes({ standing, form }: { standing: Standing; form: RecentForm }) {
  const none = standing.games === 0;
  const per = (n: number) => (none ? 0 : n / standing.games);
  return (
    <Panel as="section" tone="gold" aria-labelledby="atributos" className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="atributos" className="label-caps text-gold">
          Atributos no X5
        </h2>
        {none && <Tag tone="neutral">Estreia pendente</Tag>}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-px bg-line-strong sm:grid-cols-4">
        <Attr label="Vitórias" value={standing.wins} none={none} tone="text-radiant" />
        <Attr label="Jogos" value={standing.games} none={none} />
        <Attr label="Winrate" value={standing.winrate} suffix="%" none={none} />
        <Attr label="KDA" value={standing.kda} decimals={2} none={none} tone="text-gold" />
      </div>
      <p className="label-caps mt-3 text-muted-foreground">Média por partida</p>
      <div className="mt-1.5 grid grid-cols-3 gap-px bg-line-strong">
        <Avg icon={Crosshair} label="Abates" value={per(standing.kills)} tone="text-radiant" none={none} />
        <Avg icon={Skull} label="Mortes" value={per(standing.deaths)} tone="text-dire" none={none} />
        <Avg icon={HandHelping} label="Assist." value={per(standing.assists)} tone="text-gold" none={none} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="label-caps text-muted-foreground">Fase</span>
        <ResultPips results={form.results} />
        {form.streak && <Streak kind={form.streak.kind} count={form.streak.count} />}
      </div>
    </Panel>
  );
}
