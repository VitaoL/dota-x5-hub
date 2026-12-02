import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { fetchPlayerSummary, loadHeroes } from "@/lib/opendota";
import { store, type X5Data } from "@/lib/store";
import { supabase } from "@/lib/supabase";

const DATA_KEY = ["x5-data"];

export function useX5Data() {
  return useQuery<X5Data>({ queryKey: DATA_KEY, queryFn: () => store.load() });
}

/** Executa uma escrita e recarrega os dados do X5. */
export function useX5Mutation<T>(fn: (arg: T) => Promise<void>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: DATA_KEY }),
  });
}

export function useHeroes() {
  return useQuery({ queryKey: ["heroes"], queryFn: loadHeroes, staleTime: Infinity });
}

export function usePlayerSummary(accountId: number | null) {
  return useQuery({
    queryKey: ["od-player", accountId],
    queryFn: () => fetchPlayerSummary(accountId!),
    enabled: Boolean(accountId),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}

/** Organizador logado? No modo local, quem abre o site é o organizador. */
export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(store.mode === "local");
  const [ready, setReady] = useState(store.mode === "local");

  useEffect(() => {
    if (!supabase) return;
    const check = async (s: Session | null) => {
      setSession(s);
      if (!s) {
        setIsAdmin(false);
      } else {
        const { data } = await supabase!.rpc("has_role", { _user_id: s.user.id, _role: "admin" });
        setIsAdmin(Boolean(data));
      }
      setReady(true);
    };
    supabase.auth.getSession().then(({ data }) => check(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => void check(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return { session, isAdmin, ready, mode: store.mode };
}
