import { useEffect, useState } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { fetchActivity, fetchPlayerSummary, loadHeroes } from "@/lib/opendota";
import { store, type Player, type X5Data } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { buildZoeira, type Zoeira } from "@/lib/zoeira";

const DATA_KEY = ["x5-data"];
const ZOEIRA_DAYS = 30;
const ZOEIRA_STALE = 30 * 60 * 1000;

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

const zoeiraQuery = (accountId: number) => ({
  queryKey: ["od-zoeira", accountId],
  queryFn: async () =>
    buildZoeira(await fetchActivity(accountId, ZOEIRA_DAYS), ZOEIRA_DAYS, Date.now(), String(accountId)),
  staleTime: ZOEIRA_STALE,
  retry: 1,
});

/** Ficha da zoeira (últimos 30 dias) de um jogador. */
export function useZoeira(accountId: number | null) {
  return useQuery({ ...zoeiraQuery(accountId ?? 0), enabled: Boolean(accountId) });
}

/** Ficha da zoeira de toda a galera com ID do Dota (1 requisição por jogador). */
export function useGangZoeira(players: Player[]): {
  rows: { player: Player; z: Zoeira }[];
  loading: number;
  failed: number;
} {
  const linked = players.filter((p) => p.dotaAccountId);
  const results = useQueries({ queries: linked.map((p) => zoeiraQuery(p.dotaAccountId!)) });
  return {
    rows: linked.flatMap((player, i) => (results[i].data ? [{ player, z: results[i].data! }] : [])),
    loading: results.filter((r) => r.isLoading).length,
    failed: results.filter((r) => r.isError).length,
  };
}

/** Organizador logado? Nos modos local e demo, quem abre o site é o organizador. */
export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(store.mode !== "supabase");
  const [ready, setReady] = useState(store.mode !== "supabase");

  useEffect(() => {
    if (store.mode !== "supabase" || !supabase) return;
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
