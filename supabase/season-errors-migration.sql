-- Weekly season rating and client error log.
-- Requires schema.sql, session-migration.sql and leaderboard-migration.sql.
-- Apply with the Supabase SQL Editor, then redeploy the telegram-save function.

begin;

-- ---------- сезонный рейтинг ----------
-- Храним опыт на начало недели и лучший прирост за неделю.
create table if not exists srochnik_private.season_scores (
  telegram_id text primary key references srochnik_private.saves(telegram_id) on delete cascade,
  week_start date not null,
  start_xp bigint not null default 0,
  xp bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table srochnik_private.season_scores enable row level security;
revoke all on srochnik_private.season_scores from public, anon, authenticated;

create or replace function srochnik_private.refresh_season_score()
returns trigger language plpgsql security definer
set search_path = pg_catalog, srochnik_private as $$
declare
  v_week date := date_trunc('week', now() at time zone 'utc')::date;
  v_xp bigint := case when new.data->>'xp' ~ '^[0-9]{1,12}$'
    then least(1000000, (new.data->>'xp')::bigint) else 0 end;
  v_row srochnik_private.season_scores%rowtype;
begin
  select * into v_row from srochnik_private.season_scores where telegram_id = new.telegram_id;
  if not found then
    insert into srochnik_private.season_scores (telegram_id, week_start, start_xp, xp, updated_at)
    values (new.telegram_id, v_week, v_xp, 0, now());
  elsif v_row.week_start <> v_week then
    -- Новая неделя: точкой отсчёта становится текущий опыт.
    update srochnik_private.season_scores
      set week_start = v_week, start_xp = v_xp, xp = 0, updated_at = now()
      where telegram_id = new.telegram_id;
  else
    update srochnik_private.season_scores
      set xp = greatest(v_row.xp, greatest(0, v_xp - v_row.start_xp)), updated_at = now()
      where telegram_id = new.telegram_id;
  end if;
  return null;
end $$;
revoke all on function srochnik_private.refresh_season_score() from public, anon, authenticated;

drop trigger if exists season_score_after_save on srochnik_private.saves;
create trigger season_score_after_save
after insert or update of data on srochnik_private.saves
for each row execute function srochnik_private.refresh_season_score();

-- Существующие сейвы начинают сезон с текущего опыта.
insert into srochnik_private.season_scores (telegram_id, week_start, start_xp, xp)
select s.telegram_id,
  date_trunc('week', now() at time zone 'utc')::date,
  case when s.data->>'xp' ~ '^[0-9]{1,12}$' then least(1000000, (s.data->>'xp')::bigint) else 0 end,
  0
from srochnik_private.saves s
on conflict (telegram_id) do nothing;

create or replace function public.srochnik_season_leaderboard(p_telegram_id text, p_limit integer default 50)
returns jsonb language sql security definer
set search_path = pg_catalog, srochnik_private as $$
with ranked as (
  select p.telegram_id, p.name, p.contract, p.service_days, p.actions_total, sc.xp, sc.updated_at,
    row_number() over (order by sc.xp desc, p.service_days desc, p.actions_total desc, sc.updated_at asc, p.telegram_id asc) as place
  from srochnik_private.season_scores sc
  join srochnik_private.players p on p.telegram_id = sc.telegram_id
  where not exists (select 1 from srochnik_private.bans b where b.telegram_id = sc.telegram_id)
), top as (
  select * from ranked order by place limit greatest(1, least(coalesce(p_limit, 50), 100))
)
select jsonb_build_object(
  'season', date_trunc('week', now() at time zone 'utc')::date,
  'players', coalesce((select jsonb_agg(jsonb_build_object(
    'place', place,
    'name', name,
    'xp', xp,
    'contract', contract,
    'serviceDays', service_days,
    'actions', actions_total,
    'isMe', telegram_id = p_telegram_id
  ) order by place) from top), '[]'::jsonb),
  'total', (select count(*) from ranked),
  'me', (select jsonb_build_object(
    'place', place,
    'name', name,
    'xp', xp,
    'contract', contract,
    'serviceDays', service_days,
    'actions', actions_total
  ) from ranked where telegram_id = p_telegram_id)
);
$$;
revoke all on function public.srochnik_season_leaderboard(text, integer) from public, anon, authenticated;
grant execute on function public.srochnik_season_leaderboard(text, integer) to service_role;

-- ---------- журнал ошибок клиента ----------
create table if not exists srochnik_private.client_errors (
  id bigint generated always as identity primary key,
  telegram_id text not null,
  kind text not null default 'error',
  message text not null default '',
  where_at text not null default '',
  build text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists client_errors_player_idx
  on srochnik_private.client_errors (telegram_id, created_at desc);
alter table srochnik_private.client_errors enable row level security;
revoke all on srochnik_private.client_errors from public, anon, authenticated;

create or replace function public.srochnik_client_error(p_telegram_id text, p_errors jsonb)
returns jsonb language plpgsql security definer
set search_path = pg_catalog, srochnik_private as $$
declare
  v_item jsonb;
  v_recent integer;
  v_stored integer := 0;
begin
  -- Ограничение: не больше 30 записей в час с одного аккаунта.
  select count(*) into v_recent
    from srochnik_private.client_errors
    where telegram_id = p_telegram_id and created_at > now() - interval '1 hour';
  if v_recent >= 30 then return jsonb_build_object('stored', 0); end if;

  for v_item in select * from jsonb_array_elements(coalesce(p_errors, '[]'::jsonb)) limit 10 loop
    insert into srochnik_private.client_errors (telegram_id, kind, message, where_at, build)
    values (
      p_telegram_id,
      left(coalesce(v_item->>'kind', 'error'), 32),
      left(coalesce(v_item->>'message', ''), 300),
      left(coalesce(v_item->>'where', ''), 200),
      left(coalesce(v_item->>'build', ''), 40)
    );
    v_stored := v_stored + 1;
  end loop;

  return jsonb_build_object('stored', v_stored);
end $$;
revoke all on function public.srochnik_client_error(text, jsonb) from public, anon, authenticated;
grant execute on function public.srochnik_client_error(text, jsonb) to service_role;

notify pgrst, 'reload schema';

commit;