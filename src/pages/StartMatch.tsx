import { Check, Copy, ExternalLink, MessageCircle, Swords } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LOBBY } from "@/config";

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
        Manda o <b>ID da partida</b> no grupo. O organizador importa em <a href="#/partidas" className="text-gold hover:underline">Partidas</a>{" "}
        e o ranking atualiza.
      </>
    ),
  },
];

/** Aba "Iniciar partida": link do lobby no Challengermode e o passo a passo pra galera entrar. */
export function StartMatch() {
  const [copied, setCopied] = useState(false);
  const zap = `https://wa.me/?text=${encodeURIComponent(`Bora X5! Entra no lobby: ${LOBBY.INVITE_URL}`)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(LOBBY.INVITE_URL);
      setCopied(true);
      toast.success("Link copiado!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não deu pra copiar. Segura no link e copia na mão.");
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <section className="overflow-hidden rounded-lg border border-gold/40 bg-lava p-6 text-center">
        <Swords className="mx-auto size-10 text-gold" />
        <h1 className="mt-3 font-display text-3xl font-extrabold">Iniciar partida</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          O X5 roda num lobby privado do Challengermode: 5 contra 5, {LOBBY.MODO}, servidor {LOBBY.SERVIDOR}. Clica, entra num time e
          espera o convite no Dota.
        </p>

        <Button asChild size="lg" className="mt-6 gap-2 px-8 text-base font-bold">
          <a href={LOBBY.INVITE_URL} target="_blank" rel="noreferrer">
            <ExternalLink className="size-5" /> Entrar no lobby
          </a>
        </Button>

        <div className="mx-auto mt-5 flex max-w-md items-center gap-2 rounded-md border border-border bg-background/60 p-1.5 pl-3">
          <code className="min-w-0 flex-1 truncate text-left text-sm">{LOBBY.INVITE_URL}</code>
          <Button size="sm" variant="outline" className="gap-1" onClick={copy}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar"}
          </Button>
        </div>
        <a
          href={zap}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-radiant hover:underline"
        >
          <MessageCircle className="size-4" /> Mandar no WhatsApp
        </a>
      </section>

      <section>
        <h2 className="mb-4 font-display text-2xl font-bold">Como entrar</h2>
        <ol className="space-y-3">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="flex gap-4 rounded-lg border border-border bg-card p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gold/15 font-display font-extrabold text-gold">
                {i + 1}
              </span>
              <div>
                <p className="font-semibold">{p.titulo}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <p className="text-center text-xs text-muted-foreground">
        Link não abre?{" "}
        <a href={LOBBY.LOBBY_URL} target="_blank" rel="noreferrer" className="text-gold hover:underline">
          Abrir o lobby direto no Challengermode
        </a>{" "}
        (precisa estar logado) ou pede um convite novo pro organizador.
      </p>
    </main>
  );
}
