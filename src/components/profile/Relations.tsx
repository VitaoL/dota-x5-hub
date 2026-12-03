import { Panel } from "@/components/broadcast/Panel";
import { PlayerPhoto } from "@/components/bits";
import type { FriendRelation } from "@/lib/ranking";

function Relation({
  title,
  tone,
  r,
  text,
}: {
  title: string;
  tone: "gold" | "radiant" | "dire";
  r: FriendRelation | null;
  text: (r: FriendRelation) => string;
}) {
  const color = tone === "radiant" ? "text-radiant" : tone === "dire" ? "text-dire" : "text-gold";
  const body = (
    <>
      <div className="chamfer-sm size-16 shrink-0 overflow-hidden bg-secondary">
        {r && <PlayerPhoto player={r.friend} className="size-full text-xl" />}
      </div>
      <div className="min-w-0">
        <p className={`label-caps ${color}`}>{title}</p>
        {r ? (
          <>
            <p className="truncate font-display text-xl font-bold uppercase leading-tight">{r.friend.nickname}</p>
            <p className="text-sm text-muted-foreground">{text(r)}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Ainda ninguém</p>
        )}
      </div>
    </>
  );
  const cls = "flex min-h-[4.5rem] items-center gap-3 p-2.5";
  return r ? (
    <Panel as="a" href={`#/jogador/${r.friend.id}`} edge={tone} chamfer="sm" light className={`${cls} pl-4 hover:bg-secondary/40`}>
      {body}
    </Panel>
  ) : (
    <Panel chamfer="sm" className={`${cls} pl-4`}>
      {body}
    </Panel>
  );
}

/** Parça, Freguês e Pai: quem mais ajuda, quem mais perde pra ele e pra quem ele mais perde. */
export function Relations({
  rel,
}: {
  rel: { bestBuddy: FriendRelation | null; fregues: FriendRelation | null; nemesis: FriendRelation | null };
}) {
  return (
    <section aria-labelledby="relacoes">
      <h2 id="relacoes" className="label-caps mb-2 text-gold">
        Com a galera
      </h2>
      <div className="grid gap-3 md:grid-cols-3">
        <Relation
          title="Parça da sorte"
          tone="radiant"
          r={rel.bestBuddy}
          text={(r) => `${r.wins}V ${r.losses}D jogando juntos`}
        />
        <Relation
          title="Freguês"
          tone="gold"
          r={rel.fregues}
          text={(r) => `ganhou ${r.wins} de ${r.games} contra ele`}
        />
        <Relation
          title="Pai no X5"
          tone="dire"
          r={rel.nemesis}
          text={(r) => `perdeu ${r.losses} de ${r.games} contra ele`}
        />
      </div>
    </section>
  );
}
