import { useMemo } from "react";
import { ArrowLeft, Trophy, UserX } from "lucide-react";
import { MatchCard } from "@/components/bits";
import { EmptyState } from "@/components/broadcast/EmptyState";
import { Panel } from "@/components/broadcast/Panel";
import { SectionHeading } from "@/components/broadcast/SectionHeading";
import { Attributes } from "@/components/profile/Attributes";
import { OpenDotaPanel } from "@/components/profile/OpenDotaPanel";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { Relations } from "@/components/profile/Relations";
import { Button } from "@/components/ui/button";
import { ZoeiraCard } from "@/components/zoeira";
import { useAuth, usePlayerSummary, useZoeira } from "@/lib/hooks";
import { buildStandings, playerRelationships, rankingLeader, recentForm } from "@/lib/ranking";
import type { X5Data } from "@/lib/store";

export function PlayerProfile({ data, playerId }: { data: X5Data; playerId: string }) {
  const { isAdmin } = useAuth();
  const player = data.players.find((p) => p.id === playerId);
  const standings = useMemo(() => buildStandings(data.players, data.matches, data.stats), [data]);
  const standing = standings.find((s) => s.player.id === playerId) ?? null;
  const od = usePlayerSummary(player?.dotaAccountId ?? null);
  const zo = useZoeira(player?.dotaAccountId ?? null);
  const rel = useMemo(
    () => (player ? playerRelationships(player.id, data.players, data.matches, data.stats) : null),
    [player, data],
  );
  const form = useMemo(
    () => (player ? recentForm(player.id, data.matches, data.stats, 5) : { results: [], streak: null }),
    [player, data],
  );

  if (!player || !standing) {
    return (
      <main className="shell py-8">
        <EmptyState
          icon={UserX}
          title="Esse jogador não existe"
          action={
            <Button asChild variant="outline">
              <a href="#/jogadores">Ver os jogadores</a>
            </Button>
          }
        >
          Ou foi removido do X5. Confere a lista de jogadores.
        </EmptyState>
      </main>
    );
  }

  // Líder do ranking: o mesmo 1º lugar do pódio da Home.
  const isLeader = rankingLeader(standings)?.player.id === player.id;

  const myMatchIds = new Set(data.stats.filter((s) => s.playerId === player.id).map((s) => s.matchId));
  const myMatches = data.matches.filter((m) => myMatchIds.has(m.id));
  const hasRel = standing.games > 0 && rel && (rel.bestBuddy || rel.fregues || rel.nemesis);

  return (
    <main className="shell space-y-8 py-6 sm:py-8">
      <a href="#/jogadores" className="tap inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-gold">
        <ArrowLeft className="size-4" /> Jogadores
      </a>

      <ProfileHero player={player} od={od} leader={isLeader}>
        <Attributes standing={standing} form={form} />
      </ProfileHero>

      {hasRel && rel && <Relations rel={rel} />}

      <OpenDotaPanel player={player} od={od} zo={zo} isAdmin={isAdmin} />

      {player.dotaAccountId &&
        (zo.data ? (
          <ZoeiraCard z={zo.data} />
        ) : zo.isLoading ? (
          <Panel role="status" className="p-5 text-sm text-muted-foreground">
            Puxando a ficha corrida na OpenDota…
          </Panel>
        ) : zo.error ? (
          <Panel role="alert" tone="dire" edge="dire" className="p-4 pl-5 text-sm">
            {(zo.error as Error).message}
          </Panel>
        ) : null)}

      <section aria-labelledby="partidas-x5">
        <SectionHeading id="partidas-x5" title="Partidas no X5" icon={Trophy} />
        {myMatches.length === 0 ? (
          <EmptyState title="Estreia pendente">Ainda não jogou nenhum X5 registrado.</EmptyState>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {myMatches.map((m) => (
              <MatchCard key={m.id} match={m} stats={data.stats} players={data.players} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
