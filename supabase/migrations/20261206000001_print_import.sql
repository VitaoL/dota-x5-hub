-- ============================================================================
-- Importar por print
-- Roda depois da migration inicial (20261202000001_init_x5_opendota.sql).
-- Adiciona: apelidos dos jogadores (nomes da Steam e nomes confirmados pelo
-- organizador), controle da última sincronização de nomes, e as colunas de
-- origem/impressão digital em matches para partidas importadas por print
-- (que podem não ter Match ID). Pode ser executada de novo sem efeito.
-- ============================================================================

-- Apelidos dos jogadores. As Edge Functions escrevem com a service role
-- (ignora RLS); o organizador lê e edita pelo app.
create table if not exists public.player_aliases (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  alias text not null check (char_length(alias) between 1 and 64),
  source text not null check (source in ('steam_current', 'steam_history', 'confirmed')),
  seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (player_id, source, alias)
);
create index if not exists player_aliases_player_id_idx on public.player_aliases (player_id);
grant select, insert, update, delete on public.player_aliases to authenticated;
alter table public.player_aliases enable row level security;

drop policy if exists "Admins read player_aliases" on public.player_aliases;
create policy "Admins read player_aliases"
  on public.player_aliases for select
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "Admins insert player_aliases" on public.player_aliases;
create policy "Admins insert player_aliases"
  on public.player_aliases for insert
  to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "Admins update player_aliases" on public.player_aliases;
create policy "Admins update player_aliases"
  on public.player_aliases for update
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

drop policy if exists "Admins delete player_aliases" on public.player_aliases;
create policy "Admins delete player_aliases"
  on public.player_aliases for delete
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Quando a última sincronização de nomes da Steam aconteceu para o jogador.
alter table public.players add column if not exists aliases_synced_at timestamptz;

-- Se o Steam ID do jogador muda, os nomes vindos da Steam deixam de valer:
-- apaga os steam_* (os confirmados ficam) e zera o controle de sincronização.
create or replace function public.reset_steam_aliases()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.player_aliases
  where player_id = new.id
    and source in ('steam_current', 'steam_history');
  new.aliases_synced_at := null;
  return new;
end;
$$;
revoke all on function public.reset_steam_aliases() from public, anon, authenticated;

drop trigger if exists reset_steam_aliases_trigger on public.players;
create trigger reset_steam_aliases_trigger
  before update of dota_account_id on public.players
  for each row
  when (old.dota_account_id is distinct from new.dota_account_id)
  execute function public.reset_steam_aliases();

-- Partidas: origem e impressão digital (partidas por print sem Match ID).
alter table public.matches
  add column if not exists source text not null default 'opendota'
  check (source in ('opendota', 'print'));

alter table public.matches
  add column if not exists print_fingerprint text unique;

-- Toda partida precisa de Match ID ou de impressão digital. "not valid" mantém
-- as linhas antigas como estão e só vale para novas inserções/alterações.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'matches_has_identifier_check'
      and conrelid = 'public.matches'::regclass
  ) then
    alter table public.matches
      add constraint matches_has_identifier_check
      check (external_match_id is not null or print_fingerprint is not null)
      not valid;
  end if;
end;
$$;
