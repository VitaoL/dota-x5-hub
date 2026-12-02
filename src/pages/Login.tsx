import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/hooks";
import { supabase } from "@/lib/supabase";

export function Login() {
  const { session, isAdmin, mode } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [noAdminYet, setNoAdminYet] = useState(false);

  useEffect(() => {
    supabase?.rpc("admin_exists").then(({ data }) => setNoAdminYet(data === false));
  }, []);

  if (mode === "local") {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        <h1 className="font-display text-3xl font-extrabold">Modo local</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          O Supabase não está configurado, então você já é o organizador e tudo fica salvo <b>só neste navegador</b>. Para valer
          pra galera toda, preencha <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> no <code>.env</code>.
        </p>
        <Button
          variant="outline"
          className="mt-6"
          onClick={() => {
            if (!confirm("Apagar jogadores e partidas salvos neste navegador?")) return;
            localStorage.removeItem("x5-hub:v1");
            location.reload();
          }}
        >
          Zerar dados locais
        </Button>
      </main>
    );
  }

  if (session) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        <h1 className="font-display text-3xl font-extrabold">{isAdmin ? "Você é o organizador 👑" : "Conta sem permissão"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{session.user.email}</p>
        <Button variant="outline" className="mt-6" onClick={() => supabase!.auth.signOut()}>
          Sair
        </Button>
      </main>
    );
  }

  async function submit(e: React.FormEvent, signup = false) {
    e.preventDefault();
    setBusy(true);
    const { error } = signup
      ? await supabase!.auth.signUp({ email, password })
      : await supabase!.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(signup ? "Conta de organizador criada!" : "Bem-vindo, organizador!");
    location.hash = "#/";
  }

  return (
    <main className="mx-auto max-w-sm px-4 py-12">
      <h1 className="font-display text-3xl font-extrabold">Entrar</h1>
      <p className="mt-2 text-sm text-muted-foreground">Só o organizador entra. A galera só olha. 👀</p>
      <form onSubmit={(e) => submit(e)} className="mt-6 space-y-3">
        <Input type="email" autoComplete="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input
          type="password"
          autoComplete="current-password"
          placeholder="Senha"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" className="w-full" disabled={busy || !email || !password}>
          {busy ? "Entrando…" : "Entrar"}
        </Button>
        {noAdminYet && (
          <Button type="button" variant="outline" className="w-full" disabled={busy || !email || password.length < 6} onClick={(e) => submit(e, true)}>
            Criar conta de organizador (só a primeira)
          </Button>
        )}
      </form>
    </main>
  );
}
