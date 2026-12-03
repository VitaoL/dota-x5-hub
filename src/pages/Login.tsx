import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Crown, FlaskConical, HardDrive, LogIn, ShieldAlert } from "lucide-react";
import { Panel } from "@/components/broadcast/Panel";
import { Tag } from "@/components/broadcast/Tag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/hooks";
import { DEMO_KEY } from "@/lib/store";
import { supabase } from "@/lib/supabase";

/** Painel centrado, no estilo da transmissão, usado em todos os ramos da tela de entrada. */
function LoginShell({ children, tone = "gold" }: { children: React.ReactNode; tone?: "gold" | "default" }) {
  return (
    <main className="shell flex min-h-[60vh] items-center justify-center py-10 sm:py-16">
      <Panel as="section" tone={tone} chamfer="lg" className="w-full max-w-md p-5 sm:p-8">
        {children}
      </Panel>
    </main>
  );
}

export function Login() {
  const { session, isAdmin, mode } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [noAdminYet, setNoAdminYet] = useState(false);

  useEffect(() => {
    if (mode !== "supabase") return;
    supabase?.rpc("admin_exists").then(({ data }) => setNoAdminYet(data === false));
  }, [mode]);

  if (mode !== "supabase") {
    const demo = mode === "demo";
    return (
      <LoginShell>
        <Tag tone={demo ? "live" : "gold"} icon={demo ? FlaskConical : HardDrive}>
          {demo ? "Modo demonstração" : "Modo local"}
        </Tag>
        <h1 className="mt-4 font-display text-4xl font-extrabold uppercase leading-none tracking-wide">
          Você já é o organizador
        </h1>
        <p className="mt-3 text-sm">
          {demo ? (
            <>
              Os jogadores e as partidas daqui são <b>inventados</b> só pra testar o visual e ficam <b>só neste navegador</b>.
              Pode mexer à vontade.
            </>
          ) : (
            <>
              O Supabase não está configurado, então tudo fica salvo <b>só neste navegador</b>. Pra valer pra galera toda,
              preencha <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> no <code>.env</code>.
            </>
          )}
        </p>
        <Button
          variant="outline"
          className="mt-6 w-full sm:w-auto"
          onClick={() => {
            if (!confirm(demo ? "Voltar aos dados de demonstração originais?" : "Apagar jogadores e partidas salvos neste navegador?")) return;
            localStorage.removeItem(demo ? DEMO_KEY : "x5-hub:v1");
            location.reload();
          }}
        >
          {demo ? "Recriar dados de demonstração" : "Zerar dados locais"}
        </Button>
      </LoginShell>
    );
  }

  if (session) {
    return (
      <LoginShell tone={isAdmin ? "gold" : "default"}>
        <Tag tone={isAdmin ? "gold" : "dire"} icon={isAdmin ? Crown : ShieldAlert}>
          {isAdmin ? "Organizador" : "Sem permissão"}
        </Tag>
        <h1 className="mt-4 font-display text-4xl font-extrabold uppercase leading-none tracking-wide">
          {isAdmin ? "Você é o organizador" : "Conta sem permissão"}
        </h1>
        <p className="mt-3 break-words text-sm text-muted-foreground">{session.user.email}</p>
        {!isAdmin && (
          <p className="mt-2 text-sm">Essa conta só vê as páginas. Pede pro organizador liberar, ou entra com outra.</p>
        )}
        <Button variant="outline" className="mt-6" onClick={() => supabase!.auth.signOut()}>
          Sair
        </Button>
      </LoginShell>
    );
  }

  async function submit(e: React.FormEvent, signup = false) {
    e.preventDefault();
    setBusy(true);
    // Login simples (ex.: "x5") vira um e-mail interno; quem digitar e-mail de verdade também entra.
    const login = email.trim().toLowerCase();
    const email_ = login.includes("@") ? login : `${login}@x5galera.app`;
    const { error } = signup
      ? await supabase!.auth.signUp({ email: email_, password })
      : await supabase!.auth.signInWithPassword({ email: email_, password });
    setBusy(false);
    if (error) return toast.error(error.message === "Invalid login credentials" ? "Login ou senha errados" : error.message);
    toast.success(signup ? "Conta criada!" : "Bem-vindo!");
    location.hash = "#/";
  }

  return (
    <LoginShell>
      <Tag tone="gold" icon={LogIn}>
        Área do organizador
      </Tag>
      <h1 className="mt-4 font-display text-4xl font-extrabold uppercase leading-none tracking-wide">Entrar</h1>
      <p className="mt-3 text-sm">
        Só o organizador precisa de login, pra cadastrar jogador e subir partida. Sem login dá pra ver tudo.
      </p>
      <form onSubmit={(e) => submit(e)} className="mt-6 space-y-4">
        <label className="block space-y-1.5">
          <span className="label-caps text-foreground">Login</span>
          <Input autoComplete="username" autoCapitalize="none" placeholder="Seu login" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block space-y-1.5">
          <span className="label-caps text-foreground">Senha</span>
          <Input
            type="password"
            autoComplete="current-password"
            placeholder="Sua senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <Button type="submit" size="lg" className="w-full" disabled={busy || !email || !password}>
          {busy ? "Entrando…" : "Entrar"}
        </Button>
        {noAdminYet && (
          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">
              Ainda não existe organizador. A primeira conta criada aqui vira a do organizador (senha com 6 caracteres ou mais).
            </p>
            <Button type="button" variant="outline" className="w-full" disabled={busy || !email || password.length < 6} onClick={(e) => submit(e, true)}>
              Criar conta de organizador
            </Button>
          </div>
        )}
      </form>
    </LoginShell>
  );
}
