-- ============================================================================
-- Dota X5 Hub v2 — Consolidated Clean Schema (Zero Lovable Lock-in)
-- Supports: Seasons, Admin Auth, Players linked to OpenDota (Steam32),
-- Rich Match Telemetry, OpenDota Analysis Snapshots & Player Photos Storage
-- ============================================================================

create type public.app_role as enum ('admin', 'user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  created_at timestamptz not null default now()
);
grant select on public.profiles to anon, authenticated;
grant update on public.profiles to authenticated;
alter table public.profiles enable row level security;

create policy "Anyone can read profiles"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "Users update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
create index user_roles_user_id_idx on public.user_roles (user_id);
grant select on public.user_roles to authenticated;
alter table public.user_roles enable row level security;

create policy "Users read own roles"
  on public.user_roles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  );
$$;
revoke all on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.admin_exists()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_roles where role = 'admin');
$$;
revoke all on function public.admin_exists() from public;
grant execute on function public.admin_exists() to anon, authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.user_roles where role = 'admin') then
    raise exception 'Cadastros fechados: apenas o organizador possui conta.';
  end if;
  insert into public.profiles (id, nickname)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'nickname', ''), split_part(new.email, '@', 1))
  );
  insert into public.user_roles (user_id, role)
  values (new.id, 'admin');
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Seasons
create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  number integer not null unique check (number > 0),
  name text not null default 'Season 1',
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index seasons_one_active_idx on public.seasons (is_active) where is_active;
grant select on public.seasons to anon, authenticated;
alter table public.seasons enable row level security;

create policy "Anyone reads seasons"
  on public.seasons for select
  to anon, authenticated
  using (true);

insert into public.seasons (number, name, is_active) values (1, 'Season 1', true);

-- Players (with OpenDota Steam32 link)
create table public.players (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  dota_account_id bigint unique check (dota_account_id > 0),
  steam_avatar_url text,
  photo_url text,
  rank_tier integer check (rank_tier is null or (rank_tier >= 0 and rank_tier <= 85)),
  primary_role text,
  signature_hero text,
  description text,
  created_at timestamptz not null default now()
);
grant select on public.players to anon, authenticated;
grant insert, update, delete on public.players to authenticated;
alter table public.players enable row level security;

create policy "Anyone reads players"
  on public.players for select
  to anon, authenticated
  using (true);

create policy "Admins insert players"
  on public.players for insert
  to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins update players"
  on public.players for update
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins delete players"
  on public.players for delete
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- OpenDota Cached Profile Analysis
create table public.player_opendota_snapshots (
  player_id uuid primary key references public.players(id) on delete cascade,
  total_wins integer not null default 0,
  total_losses integer not null default 0,
  top_heroes jsonb not null default '[]'::jsonb,
  playstyle_metrics jsonb not null default '{}'::jsonb,
  recent_averages jsonb not null default '{}'::jsonb,
  synced_at timestamptz not null default now()
);
grant select on public.player_opendota_snapshots to anon, authenticated;
grant insert, update, delete on public.player_opendota_snapshots to authenticated;
alter table public.player_opendota_snapshots enable row level security;

create policy "Anyone reads snapshots"
  on public.player_opendota_snapshots for select
  to anon, authenticated
  using (true);

create policy "Admins manage snapshots"
  on public.player_opendota_snapshots for all
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- Matches
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  external_match_id bigint unique,
  season_id uuid references public.seasons(id) on delete set null,
  title text not null,
  played_at date not null default current_date,
  duration_sec integer check (duration_sec is null or duration_sec >= 0),
  winner text check (winner in ('radiant', 'dire')),
  radiant_score integer not null default 0,
  dire_score integer not null default 0,
  created_at timestamptz not null default now()
);
create index matches_season_id_idx on public.matches (season_id);
create index matches_played_at_idx on public.matches (played_at desc);
grant select on public.matches to anon, authenticated;
grant insert, update, delete on public.matches to authenticated;
alter table public.matches enable row level security;

create policy "Anyone reads matches"
  on public.matches for select
  to anon, authenticated
  using (true);

create policy "Admins insert matches"
  on public.matches for insert
  to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins update matches"
  on public.matches for update
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins delete matches"
  on public.matches for delete
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.assign_match_season()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.season_id is null then
    select id into new.season_id from public.seasons where is_active;
  end if;
  return new;
end;
$$;
create trigger assign_match_season_trigger
  before insert on public.matches
  for each row execute function public.assign_match_season();

-- Rich Match Stats per Player
create table public.match_stats (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  team text not null check (team in ('radiant', 'dire')),
  is_captain boolean not null default false,
  hero_id integer,
  hero_name text,
  kills integer not null default 0 check (kills >= 0),
  deaths integer not null default 0 check (deaths >= 0),
  assists integer not null default 0 check (assists >= 0),
  gpm integer not null default 0 check (gpm >= 0),
  xpm integer not null default 0 check (xpm >= 0),
  hero_damage integer not null default 0 check (hero_damage >= 0),
  tower_damage integer not null default 0 check (tower_damage >= 0),
  net_worth integer not null default 0 check (net_worth >= 0),
  items jsonb not null default '[]'::jsonb,
  award_badge text,
  unique (match_id, player_id)
);
create index match_stats_match_id_idx on public.match_stats (match_id);
create index match_stats_player_id_idx on public.match_stats (player_id);
create unique index match_stats_one_captain_per_team_idx
  on public.match_stats (match_id, team) where is_captain;

grant select on public.match_stats to anon, authenticated;
grant insert, update, delete on public.match_stats to authenticated;
alter table public.match_stats enable row level security;

create policy "Anyone reads match_stats"
  on public.match_stats for select
  to anon, authenticated
  using (true);

create policy "Admins insert match_stats"
  on public.match_stats for insert
  to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins update match_stats"
  on public.match_stats for update
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins delete match_stats"
  on public.match_stats for delete
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
