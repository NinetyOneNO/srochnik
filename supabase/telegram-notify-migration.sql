-- Telegram bot notifications: package arrived, activity finished, energy full.
-- Requires the pg_net extension and a Vault secret named srochnik_bot_token:
--   select vault.create_secret('<BOT_TOKEN>', 'srochnik_bot_token', 'SROCHNIK bot');
-- If the secret already exists, rotate it with vault.update_secret(...).

create extension if not exists pg_net;

-- Presence: every authenticated cloud call refreshes the last activity time.
-- The client polls "load" every 15 seconds while the game is visible, so a
-- fresh row here means the player is currently in the game.
create or replace function public.srochnik_session_save(
  p_telegram_id text, p_session_id uuid, p_mode text,
  p_data jsonb default null, p_revision bigint default null
) returns jsonb language plpgsql security definer
set search_path = pg_catalog, srochnik_private as $$
declare active_session uuid; result jsonb;
begin
  if p_mode = 'login' then
    insert into srochnik_private.sessions (telegram_id, session_id)
    values (p_telegram_id, p_session_id)
    on conflict (telegram_id) do update set session_id = excluded.session_id, updated_at = now();
    return public.srochnik_save(p_telegram_id, 'load', null, null);
  end if;
  select session_id into active_session from srochnik_private.sessions
    where telegram_id = p_telegram_id for update;
  if active_session is distinct from p_session_id then
    return jsonb_build_object('session_expired', true);
  end if;
  if p_mode not in ('load', 'save') then raise exception 'invalid request'; end if;
  update srochnik_private.sessions set updated_at = now() where telegram_id = p_telegram_id;
  return public.srochnik_save(p_telegram_id, p_mode, p_data, p_revision);
end $$;
revoke all on function public.srochnik_session_save(text, uuid, text, jsonb, bigint) from public, anon, authenticated;
grant execute on function public.srochnik_session_save(text, uuid, text, jsonb, bigint) to service_role;

-- One row per delivered notification, so a minute-by-minute cron never repeats.
create table if not exists srochnik_private.notifications (
  telegram_id text not null,
  kind text not null,
  event_key text not null,
  created_at timestamptz not null default now(),
  primary key (telegram_id, kind, event_key)
);
alter table srochnik_private.notifications enable row level security;
revoke all on srochnik_private.notifications from public, anon, authenticated;

create or replace function srochnik_private.tg_send(p_token text, p_chat_id text, p_text text)
returns void language plpgsql security definer
set search_path = pg_catalog as $$
begin
  perform net.http_post(
    url := 'https://api.telegram.org/bot' || p_token || '/sendMessage',
    body := jsonb_build_object(
      'chat_id', p_chat_id,
      'text', p_text,
      'parse_mode', 'HTML',
      'disable_web_page_preview', true,
      'reply_markup', jsonb_build_object(
        'inline_keyboard', jsonb_build_array(
          jsonb_build_array(jsonb_build_object(
            'text', 'Открыть игру',
            'web_app', jsonb_build_object('url', 'https://ninetyoneno.github.io/srochnik/')
          ))
        )
      )
    ),
    headers := jsonb_build_object('Content-Type', 'application/json'),
    timeout_milliseconds := 10000
  );
end $$;
revoke all on function srochnik_private.tg_send(text, text, text) from public, anon, authenticated;

create or replace function srochnik_private.notify_due()
returns void language plpgsql security definer
set search_path = pg_catalog, srochnik_private, vault as $$
declare
  token text;
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  rec record;
  cfg jsonb;
  event_key text;
  energy numeric;
  max_energy numeric;
  full_at bigint;
begin
  select decrypted_secret into token
    from vault.decrypted_secrets where name = 'srochnik_bot_token' limit 1;
  if coalesce(token, '') = '' then return; end if;

  delete from srochnik_private.notifications where created_at < now() - interval '60 days';

  for rec in
    select s.telegram_id, s.data,
           coalesce(sess.updated_at > now() - interval '90 seconds', false) as online
      from srochnik_private.saves s
      left join srochnik_private.sessions sess on sess.telegram_id = s.telegram_id
     where s.data ? 'settings'
  loop
    cfg := coalesce(rec.data->'settings'->'tgNotify', '{}'::jsonb);

    -- Посылка прибыла и ещё не получена.
    if coalesce((cfg->>'package')::boolean, true)
       and coalesce((rec.data->'package'->>'sentAt')::bigint, 0) > 0
       and coalesce((rec.data->'package'->>'readyAt')::bigint, 0) > 0
       and coalesce((rec.data->'package'->>'claimed')::boolean, false) = false
       and (rec.data->'package'->>'readyAt')::bigint between now_ms - 86400000 and now_ms then
      event_key := 'package:' || (rec.data->'package'->>'readyAt');
      insert into srochnik_private.notifications (telegram_id, kind, event_key)
      values (rec.telegram_id, 'package', event_key)
      on conflict do nothing;
      if found then
        perform srochnik_private.tg_send(token, rec.telegram_id,
          '📦 <b>Посылка из дома прибыла</b>' || E'\n' || 'Забери её на КПП.');
      end if;
    end if;

    -- Занятие завершилось, пока игрок был не в игре.
    if coalesce((cfg->>'action')::boolean, true)
       and not rec.online
       and coalesce(rec.data->'busy'->>'id', '') <> ''
       and jsonb_typeof(rec.data->'busy'->'reward') = 'object'
       and (rec.data->'busy'->>'until')::bigint between now_ms - 43200000 and now_ms then
      event_key := 'action:' || (rec.data->'busy'->>'until');
      insert into srochnik_private.notifications (telegram_id, kind, event_key)
      values (rec.telegram_id, 'action', event_key)
      on conflict do nothing;
      if found then
        perform srochnik_private.tg_send(token, rec.telegram_id,
          '✅ <b>Занятие завершено</b>' || E'\n' ||
          '«' || coalesce(rec.data->'busy'->>'title', 'Занятие') || '». Забери награду.');
      end if;
    end if;

    -- Энергия дошла до максимума.
    energy := coalesce((rec.data->>'energy')::numeric, 0);
    max_energy := coalesce((rec.data->>'maxEnergy')::numeric, 100);
    if coalesce((cfg->>'energy')::boolean, true)
       and energy < max_energy
       and coalesce((rec.data->>'lastEnergyAt')::bigint, 0) > 0 then
      full_at := (rec.data->>'lastEnergyAt')::bigint + ((max_energy - energy) * 216000)::bigint;
      if full_at between now_ms - 43200000 and now_ms then
        event_key := 'energy:' || full_at;
        insert into srochnik_private.notifications (telegram_id, kind, event_key)
        values (rec.telegram_id, 'energy', event_key)
        on conflict do nothing;
        if found then
          perform srochnik_private.tg_send(token, rec.telegram_id,
            '⚡ <b>Энергия восстановлена полностью</b>' || E'\n' ||
            'Можно снова браться за занятия.');
        end if;
      end if;
    end if;
  end loop;
end $$;
revoke all on function srochnik_private.notify_due() from public, anon, authenticated;

-- Re-create the schedule so repeated runs of this file stay idempotent.
select cron.unschedule(jobid) from cron.job where jobname = 'srochnik-notify';
select cron.schedule('srochnik-notify', '* * * * *', $$select srochnik_private.notify_due();$$);
