-- Keeps the last revisions of every save, so an accidental reset, a buggy
-- client or a bad admin edit can be rolled back from the admin panel.
-- Requires schema.sql, session-migration.sql, leaderboard-migration.sql and
-- admin-migration.sql. Apply with the Supabase SQL Editor.

begin;

create table if not exists srochnik_private.save_history (
  id bigint generated always as identity primary key,
  telegram_id text not null,
  revision bigint not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create unique index if not exists save_history_revision_idx
  on srochnik_private.save_history (telegram_id, revision);
create index if not exists save_history_player_idx
  on srochnik_private.save_history (telegram_id, revision desc);
alter table srochnik_private.save_history enable row level security;
revoke all on srochnik_private.save_history from public, anon, authenticated;

-- Every write of a save leaves a snapshot; only the 12 newest per player stay.
create or replace function srochnik_private.remember_save()
returns trigger language plpgsql security definer
set search_path = pg_catalog, srochnik_private as $$
begin
  insert into srochnik_private.save_history (telegram_id, revision, data)
  values (new.telegram_id, new.revision, new.data)
  on conflict (telegram_id, revision) do update set data = excluded.data;
  delete from srochnik_private.save_history
    where telegram_id = new.telegram_id
      and revision not in (
        select revision from srochnik_private.save_history
        where telegram_id = new.telegram_id
        order by revision desc
        limit 12
      );
  return null;
end $$;
revoke all on function srochnik_private.remember_save() from public, anon, authenticated;

drop trigger if exists remember_save_after_write on srochnik_private.saves;
create trigger remember_save_after_write
  after insert or update on srochnik_private.saves
  for each row execute function srochnik_private.remember_save();

-- Existing saves start their history with the version that is live right now.
insert into srochnik_private.save_history (telegram_id, revision, data)
select telegram_id, revision, data from srochnik_private.saves
on conflict (telegram_id, revision) do nothing;

create or replace function public.srochnik_admin(p_actor text, p_session uuid, p_action text, p_target text default null, p_data jsonb default null, p_revision bigint default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog, srochnik_private as $$
declare
  r srochnik_private.saves%rowtype;
  current_session uuid;
  v_data jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_actor, 0));
  if not exists (select 1 from srochnik_private.admins where telegram_id = p_actor) then return jsonb_build_object('forbidden', true); end if;
  select session_id into current_session from srochnik_private.sessions where telegram_id = p_actor;
  if current_session is distinct from p_session then return jsonb_build_object('session_expired', true); end if;
  if exists (select 1 from srochnik_private.bans where telegram_id = p_actor) then return jsonb_build_object('forbidden', true); end if;
  if p_action = 'list' then
    return jsonb_build_object('players', coalesce((select jsonb_agg(x) from (select p.telegram_id, p.name, p.xp, exists(select 1 from srochnik_private.bans b where b.telegram_id=p.telegram_id) as banned from srochnik_private.players p order by p.updated_at desc limit 100) x), '[]'::jsonb));
  end if;
  if p_target is null or p_target !~ '^[0-9]{1,20}$' then return jsonb_build_object('invalid', true); end if;
  if p_target <> p_actor then perform pg_advisory_xact_lock(hashtextextended(p_target, 0)); end if;
  select * into r from srochnik_private.saves where telegram_id = p_target for update;
  if not found then return jsonb_build_object('not_found', true); end if;
  if p_action = 'get' then return jsonb_build_object('data', r.data, 'revision', r.revision, 'banned', exists(select 1 from srochnik_private.bans where telegram_id=p_target)); end if;
  if p_action = 'history' then
    return jsonb_build_object('history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'revision', h.revision,
        'createdAt', h.created_at,
        'name', h.data->>'name',
        'xp', case when h.data->>'xp' ~ '^[0-9]{1,12}$' then (h.data->>'xp')::bigint else 0 end,
        'money', case when h.data->>'money' ~ '^[0-9]{1,12}$' then (h.data->>'money')::bigint else 0 end,
        'actions', case when h.data->'stats'->>'actionsTotal' ~ '^[0-9]{1,12}$' then (h.data->'stats'->>'actionsTotal')::bigint else 0 end
      ) order by h.revision desc)
      from srochnik_private.save_history h
      where h.telegram_id = p_target
    ), '[]'::jsonb));
  end if;
  if p_action = 'restore' then
    if p_revision is null then return jsonb_build_object('invalid', true); end if;
    select h.data into v_data from srochnik_private.save_history h
      where h.telegram_id = p_target and h.revision = p_revision;
    if v_data is null then return jsonb_build_object('not_found', true); end if;
    insert into srochnik_private.admin_audit(admin_id,target_id,action,old_data) values(p_actor,p_target,p_action,r.data);
    update srochnik_private.saves set data = v_data, revision = revision + 1, updated_at = now()
      where telegram_id = p_target;
    return jsonb_build_object('ok', true, 'revision', r.revision + 1);
  end if;
  if p_action = 'save' then
    if p_revision is distinct from r.revision then return jsonb_build_object('conflict', true); end if;
    if p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 131072 then return jsonb_build_object('invalid', true); end if;
    insert into srochnik_private.admin_audit(admin_id,target_id,action,old_data) values(p_actor,p_target,p_action,r.data);
    update srochnik_private.saves set data=p_data, revision=revision+1, updated_at=now() where telegram_id=p_target;
  elsif p_action in ('ban','unban') then
    if p_target = p_actor then return jsonb_build_object('invalid', true); end if;
    insert into srochnik_private.admin_audit(admin_id,target_id,action) values(p_actor,p_target,p_action);
    if p_action = 'ban' then insert into srochnik_private.bans(telegram_id) values(p_target) on conflict do nothing;
    else delete from srochnik_private.bans where telegram_id=p_target; end if;
  else return jsonb_build_object('invalid', true); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.srochnik_admin(text, uuid, text, text, jsonb, bigint) from public, anon, authenticated;
grant execute on function public.srochnik_admin(text, uuid, text, text, jsonb, bigint) to service_role;

notify pgrst, 'reload schema';
commit;