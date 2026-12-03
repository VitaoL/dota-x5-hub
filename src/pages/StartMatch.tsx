import { Check, Copy, ExternalLink, MessageCircle, UsersRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Panel, SectionHeading, Tag } from "@/components/broadcast";
import { Button } from "@/components/ui/button";
import { LOBBY } from "@/config";
import { usePrefersReducedMotion } from "@/lib/fx";

const PASSOS: { titulo: string; texto: React.ReactNode }[] = [
  {
    titulo: "Crie a conta no Challengermode",
    texto: (
      <>
        Abra o convite e clique em <b>Sign up</b>. O mais rápido é entrar <b>com a Steam</b>, que já liga sua conta do Dota.
        Só precisa fazer isso uma vez.
      </>
    ),
  },
  {
    titulo: "Ligue o Dota 2 (se pedir)",
    texto: (
      <>
        Se aparecer <i>Connect Dota 2</i>, conecte a mesma Steam que você joga. Sem isso o Challengermode não consegue te chamar
        pro lobby.
      </>
    ),
  },
  {
    titulo: "Entre num time",
    texto: (
      <>
        No lobby <b>X5 da Galera</b>, escolha <b>Team 1</b> ou <b>Team 2</b>. Cada time tem 5 vagas; combina no grupo quem vai
        pra onde.
      </>
    ),
  },
  {
    titulo: "Deixe o Dota aberto e aceite o convite",
    texto: (
      <>
        Quando os 10 entrarem, o Challengermode cria o lobby dentro do Dota e manda o convite. Aceite no jogo e boa: {LOBBY.MODO},
        servidor {LOBBY.SERVIDOR}.
      </>
    ),
  },
  {
    titulo: "Depois da partida",
    texto: (
      <>
        Manda o <b>ID da partida</b> no grupo. O organizador importa em <a href="#/partidas" className="text-gold underline-offset-2 hover:underline">Partidas</a>{" "}
        e o ranking atualiza.
      </>
    ),
  },
];

const RING_R = 45;
const RING_LEN = Math.round(2 * Math.PI * RING_R);

/** Aba "Jogar": tela de "Partida encontrada" com o convite do lobby no Challengermode e o passo a passo. */
export function StartMatch() {
  const [copied, setCopied] = useState(false);
  const reduced = usePrefersReducedMotion();
  const invite = `Bora X5! Entra no lobby: ${LOBBY.INVITE_URL}`;
  const zap = `https://wa.me/?text=${encodeURIComponent(invite)}`;

  async function copyInvite(quiet = false) {
    try {
      await navigator.clipboard.writeText(LOBBY.INVITE_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      return true;
    } catch {
      if (!quiet) toast.error("Não deu pra copiar. Segura no link e copia na mão.");
      return false;
    }
  }

  function aceitar() {
    // Tem que abrir na hora do clique, senão o navegador trata como popup e bloqueia.
    // Sem "noopener" na lista de features: com ele o window.open devolve null mesmo com a aba aberta.
    const win = window.open(LOBBY.INVITE_URL, "_blank");
    if (win) win.opener = null;
    void copyInvite(true).then((ok) => {
      if (!win) toast.error("O navegador bloqueou a aba. Usa o link logo abaixo.");
      else toast.success(ok ? "Convite aberto e copiado. Agora é entrar num time." : "Convite aberto no Challengermode.");
    });
  }

  return (
    <main className="shell space-y-8 py-6 sm:py-8">
      <Panel tone="gold" chamfer="lg" className="bg-arena p-5 sm:p-8">
        <div className="flex flex-col items-center gap-8 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 text-center md:text-left">
            <Tag tone="live">Lobby aberto</Tag>
            <h1 className="mt-3 font-display text-4xl font-extrabold uppercase leading-none tracking-wide text-glow sm:text-5xl">
              Partida encontrada
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm text-foreground md:mx-0">
              O X5 roda num lobby privado do Challengermode: 5 contra 5, {LOBBY.MODO}, servidor {LOBBY.SERVIDOR}. Aceita, entra
              num time e espera o convite no Dota.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3 md:justify-start">
              <Button asChild variant="outline">
                <a href="#/times">
                  <UsersRound className="size-4" /> Montar times primeiro
                </a>
              </Button>
              <Button asChild variant="ghost">
                <a href={zap} target="_blank" rel="noreferrer">
                  <MessageCircle className="size-4" /> Mandar no WhatsApp
                </a>
              </Button>
            </div>
          </div>

          <div className="relative grid size-56 shrink-0 place-items-center sm:size-64">
            <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full -rotate-90">
              <circle cx="50" cy="50" r={RING_R} fill="none" strokeWidth="3" className="stroke-line-strong" />
              <circle
                cx="50"
                cy="50"
                r={RING_R}
                fill="none"
                strokeWidth="3"
                strokeLinecap="butt"
                strokeDasharray={RING_LEN}
                className="stroke-gold"
                style={
                  {
                    "--ring-len": RING_LEN,
                    animation: reduced ? undefined : "ring-countdown 10s linear infinite",
                  } as React.CSSProperties
                }
              />
            </svg>
            <Button variant="radiant" size="lg" onClick={aceitar} className="h-16 px-8 text-2xl shadow-glow-radiant">
              Aceitar
            </Button>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2 border border-input bg-background/60 p-1.5 pl-3 chamfer-sm">
          <code className="min-w-0 flex-1 truncate text-sm">{LOBBY.INVITE_URL}</code>
          <Button size="sm" variant="outline" onClick={() => void copyInvite().then((ok) => ok && toast.success("Link copiado!"))}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar"}
          </Button>
          <Button asChild size="sm" variant="ghost">
            <a href={LOBBY.INVITE_URL} target="_blank" rel="noreferrer" aria-label="Abrir o convite em outra aba">
              <ExternalLink className="size-4" />
            </a>
          </Button>
        </div>
      </Panel>

      <section>
        <SectionHeading level={2} title="Como entrar" />
        <ol className="mt-4 space-y-3">
          {PASSOS.map((p, i) => (
            <li key={p.titulo}>
              <Panel chamfer="sm" className="flex gap-4 p-4">
                <span className="num chamfer-sm grid size-10 shrink-0 place-items-center bg-gold text-2xl font-extrabold text-gold-foreground">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold uppercase tracking-wide">{p.titulo}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.texto}</p>
                </div>
              </Panel>
            </li>
          ))}
        </ol>
      </section>

      <p className="text-xs text-muted-foreground">
        Link não abre?{" "}
        <a href={LOBBY.LOBBY_URL} target="_blank" rel="noreferrer" className="text-gold underline-offset-2 hover:underline">
          Abrir o lobby direto no Challengermode
        </a>{" "}
        (precisa estar logado) ou pede um convite novo pro organizador.
      </p>
    </main>
  );
}
