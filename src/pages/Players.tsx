import { useMemo, useState } from "react";
import { toast } from "sonner";
import { UserPlus, Users } from "lucide-react";
import { EmptyState } from "@/components/broadcast/EmptyState";
import { SectionHeading } from "@/components/broadcast/SectionHeading";
import { PlayerForm } from "@/components/profile/PlayerForm";
import { RosterCard } from "@/components/profile/RosterCard";
import { Button } from "@/components/ui/button";
import { useX5Mutation } from "@/lib/hooks";
import { buildStandings, rankingLeader, recentForm } from "@/lib/ranking";
import { store, type Player, type X5Data } from "@/lib/store";

export function Players({ data, isAdmin }: { data: X5Data; isAdmin: boolean }) {
  const [editing, setEditing] = useState<Player | "new" | null>(null);
  const standings = useMemo(
    () => new Map(buildStandings(data.players, data.matches, data.stats).map((s) => [s.player.id, s])),
    [data],
  );
  const forms = useMemo(
    () => new Map(data.players.map((p) => [p.id, recentForm(p.id, data.matches, data.stats, 5)])),
    [data],
  );
  // Líder do ranking: o mesmo 1º lugar do pódio da Home.
  const leaderId = useMemo(() => rankingLeader([...standings.values()])?.player.id ?? null, [standings]);
  const remove = useX5Mutation((id: string) => store.deletePlayer(id));

  const players = useMemo(
    () => [...data.players].sort((a, b) => Number(b.id === leaderId) - Number(a.id === leaderId)),
    [data.players, leaderId],
  );

  return (
    <main className="shell py-8 sm:py-10">
      <div data-tour="players-header">
        <SectionHeading
          level={1}
          kicker={`${data.players.length} na escalação`}
          title="Jogadores"
          action={
            isAdmin && editing === null ? (
              <Button onClick={() => setEditing("new")}>
                <UserPlus className="size-4" /> Cadastrar jogador
              </Button>
            ) : undefined
          }
        />
      </div>

      {isAdmin && editing !== null && (
        <PlayerForm
          key={editing === "new" ? "new" : editing.id}
          player={editing === "new" ? null : editing}
          players={data.players}
          onDone={() => setEditing(null)}
        />
      )}

      {data.players.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={Users} title="Ninguém cadastrado ainda" tone="gold">
            {isAdmin ? "Cadastra o primeiro jogador pra montar a escalação." : "O organizador ainda não cadastrou a galera."}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {players.map((p) => (
            <li key={p.id} className={p.id === leaderId ? "col-span-2 flex" : "flex"}>
              <RosterCard
                player={p}
                standing={standings.get(p.id)}
                form={forms.get(p.id) ?? { results: [], streak: null }}
                leader={p.id === leaderId}
                isAdmin={isAdmin}
                deleting={remove.isPending}
                onEdit={() => {
                  setEditing(p);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onDelete={() => {
                  if (!confirm(`Excluir ${p.nickname}? As estatísticas dele nas partidas somem junto.`)) return;
                  remove.mutate(p.id, {
                    onSuccess: () => toast.success(`${p.nickname} saiu do X5`),
                    onError: (e) => toast.error(e.message),
                  });
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
