-- Server-side protection of player saves.
-- Blocks implausible progress (edited clients, clock tricks) and logs anomalies.
-- Requires schema.sql, session-migration.sql, leaderboard-migration.sql.
-- Apply in the Supabase SQL Editor; no client changes are needed.

begin;

-- Накопитель прироста за суточное окно.
create table if not exists srochnik_private.save_guard (
  telegram_id text primary key references srochnik_private.saves(telegram_id) on delete cascade,
  window_start timestamptz not null default now(),
  xp_gain bigint not null default 0,
  money_gain bigint not null default 0
);
alter table srochnik_private.save_guard enable row level security;
revoke all on srochnik_private.save_guard from public, anon, authenticated;

create table if not exists srochnik_private.save_anomalies (
  id bigint generated always as identity primary key,
  telegram_id text not null,
  kind text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists save_anomalies_created_idx
  on srochnik_private.save_anomalies (created_at desc);
alter table srochnik_private.save_anomalies enable row level security;
revoke all on srochnik_private.save_anomalies from public, anon, authenticated;

-- Сохранение с проверкой правдоподобия. Лимиты: за одно сохранение не больше
-- 2000 XP и 8000 ₽ (обычная офлайн-сессия даёт в разы меньше), за сутки —
-- 6000 XP и 25000 ₽ (активная игра с запасом укладывается).
create or replace function public.srochnik_save(p_telegram_id text, p_mode text, p_data jsonb default null, p_revision bigint default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog, srochnik_private as $$
declare
  row_data srochnik_private.saves%rowtype;
  g_row srochnik_private.save_guard%rowtype;
  old_xp bigint;
  old_money bigint;
  new_xp bigint;
  new_money bigint;
  delta_xp bigint;
  delta_money bigint;
begin
  if p_mode = 'load' then
    select * into row_data from srochnik_private.saves where telegram_id = p_telegram_id;
  elsif p_mode = 'save' and p_data is not null and jsonb_typeof(p_data) = 'object' and octet_length(p_data::text) <= 131072 then
    perform pg_advisory_xact_lock(hashtextextended(p_telegram_id, 0));

    if p_revision = 0 then
      insert into srochnik_private.saves (telegram_id, data) values (p_telegram_id, p_data)
      on conflict do nothing returning * into row_data;
      if row_data.telegram_id is not null then
        insert into srochnik_private.save_guard (telegram_id, window_start, xp_gain, money_gain)
        values (p_telegram_id, now(), 0, 0)
        on conflict (telegram_id) do update set window_start = now(), xp_gain = 0, money_gain = 0;
      end if;
    else
      select * into row_data from srochnik_private.saves
        where telegram_id = p_telegram_id and revision = p_revision
        for update;
      if not found then return jsonb_build_object('conflict', true); end if;

      old_xp := case when row_data.data->>'xp' ~ '^[0-9]{1,12}$' then (row_data.data->>'xp')::bigint else 0 end;
      old_money := case when row_data.data->>'money' ~ '^[0-9]{1,12}$' then (row_data.data->>'money')::bigint else 0 end;
      new_xp := case when p_data->>'xp' ~ '^[0-9]{1,12}$' then (p_data->>'xp')::bigint else 0 end;
      new_money := case when p_data->>'money' ~ '^[0-9]{1,12}$' then (p_data->>'money')::bigint else 0 end;

      -- Абсолютные пределы: выше них прогресс не бывает даже у дембеля.
      if new_xp > 1000000 or new_money > 10000000 then
        insert into srochnik_private.save_anomalies (telegram_id, kind, detail)
        values (p_telegram_id, 'limits', jsonb_build_object('xp', new_xp, 'money', new_money));
        return jsonb_build_object('invalid', true, 'reason', 'limits');
      end if;

      delta_xp := greatest(0, new_xp - old_xp);
      delta_money := greatest(0, new_money - old_money);

      if delta_xp > 0 or delta_money > 0 then
        select * into g_row from srochnik_private.save_guard where telegram_id = p_telegram_id for update;
        if not found then
          -- Первое сохранение после установки защиты: принимаем накопленное,
          -- но фиксируем крупный скачок в журнале. Дальше действуют лимиты.
          insert into srochnik_private.save_guard (telegram_id, window_start, xp_gain, money_gain)
          values (p_telegram_id, now(), delta_xp, delta_money);
          if delta_xp > 2000 or delta_money > 8000 then
            insert into srochnik_private.save_anomalies (telegram_id, kind, detail)
            values (p_telegram_id, 'first-save', jsonb_build_object('delta_xp', delta_xp, 'delta_money', delta_money));
          end if;
        else
          -- Один скачок не может быть больше, чем даёт долгая офлайн-сессия.
          if delta_xp > 2000 or delta_money > 8000 then
            insert into srochnik_private.save_anomalies (telegram_id, kind, detail)
            values (p_telegram_id, 'burst', jsonb_build_object('delta_xp', delta_xp, 'delta_money', delta_money));
            return jsonb_build_object('invalid', true, 'reason', 'burst');
          end if;

          if g_row.window_start < now() - interval '24 hours' then
            update srochnik_private.save_guard
              set window_start = now(), xp_gain = delta_xp, money_gain = delta_money
              where telegram_id = p_telegram_id;
          else
            if g_row.xp_gain + delta_xp > 6000 or g_row.money_gain + delta_money > 25000 then
              insert into srochnik_private.save_anomalies (telegram_id, kind, detail)
              values (p_telegram_id, 'rate', jsonb_build_object(
                'delta_xp', delta_xp, 'delta_money', delta_money,
                'window_xp', g_row.xp_gain, 'window_money', g_row.money_gain
              ));
              return jsonb_build_object('invalid', true, 'reason', 'rate');
            end if;
            update srochnik_private.save_guard
              set xp_gain = g_row.xp_gain + delta_xp, money_gain = g_row.money_gain + delta_money
              where telegram_id = p_telegram_id;
          end if;
        end if;
      end if;

      update srochnik_private.saves set data = p_data, revision = revision + 1, updated_at = now()
      where telegram_id = p_telegram_id and revision = p_revision returning * into row_data;
      if not found then return jsonb_build_object('conflict', true); end if;
    end if;
  else
    raise exception 'invalid request';
  end if;

  if row_data.telegram_id is null then return jsonb_build_object('exists', false); end if;
  return jsonb_build_object('exists', true, 'revision', row_data.revision, 'data', row_data.data, 'updated_at', row_data.updated_at);
end $$;
revoke all on function public.srochnik_save(text, text, jsonb, bigint) from public, anon, authenticated;
grant execute on function public.srochnik_save(text, text, jsonb, bigint) to service_role;

-- Профиль игрока: отсутствующее поле contract не должно ронять сохранение
-- (раньше NULL в NOT NULL-колонке отклонял запись целиком).
create or replace function srochnik_private.sync_player()
returns trigger language plpgsql security definer
set search_path = pg_catalog, srochnik_private as $$
declare
  v_name text;
  v_xp bigint;
  v_contract boolean;
  v_actions bigint;
  v_started_ms numeric;
  v_days integer;
begin
  v_name := left(coalesce(nullif(btrim(new.data->>'name'), ''), 'Срочник'), 24);
  v_xp := least(1000000, case when new.data->>'xp' ~ '^[0-9]{1,12}$' then (new.data->>'xp')::bigint else 0 end);
  v_contract := coalesce(new.data->>'contract', 'false') = 'true';
  v_actions := least(1000000, case when new.data->'stats'->>'actionsTotal' ~ '^[0-9]{1,12}$' then (new.data->'stats'->>'actionsTotal')::bigint else 0 end);
  v_started_ms := case when new.data->>'startedAt' ~ '^[0-9]{1,16}$' then (new.data->>'startedAt')::numeric else null end;
  v_days := case when v_started_ms is null then 0 else
    greatest(0, least(3650, floor((extract(epoch from now()) - v_started_ms / 1000) / 43200)::integer))
  end;

  insert into srochnik_private.players (telegram_id, name, xp, contract, service_days, actions_total, updated_at)
  values (new.telegram_id, v_name, v_xp, v_contract, v_days, v_actions, now())
  on conflict (telegram_id) do update set
    name = excluded.name,
    xp = excluded.xp,
    contract = excluded.contract,
    service_days = excluded.service_days,
    actions_total = excluded.actions_total,
    updated_at = now();
  return new;
end $$;
revoke all on function srochnik_private.sync_player() from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;