-- Этап 2: синхронизация прогресса. Только прогресс, контент в БД не хранится.
-- Доступ к таблицам закрыт; клиент работает только через RPC с семейным кодом.
-- Сам код/его хеш сюда НЕ пишется (репозиторий публичный): хеш вносится отдельно через execute_sql.

create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  id text primary key,
  name text not null
);
insert into public.profiles (id, name) values ('semyon', 'Семён'), ('katherine', 'Кэтрин');

create table public.review_log (
  id uuid primary key,
  profile_id text not null references public.profiles (id),
  item_id text not null,
  exercise_type text not null,
  result text not null check (result in ('intro', 'known', 'correct', 'almost', 'wrong', 'focus', 'unfocus')),
  reviewed_at timestamptz not null,
  device_id text not null,
  received_at timestamptz not null default now()
);
create index review_log_profile_received on public.review_log (profile_id, received_at);

create table public.family_code (
  id int primary key default 1 check (id = 1),
  code_hash text not null
);

alter table public.profiles enable row level security;
alter table public.review_log enable row level security;
alter table public.family_code enable row level security;
revoke all on public.profiles, public.review_log, public.family_code from anon, authenticated;

create function public.code_ok(p_code text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.family_code
    where code_hash = extensions.crypt(coalesce(p_code, ''), code_hash)
  );
$$;
revoke execute on function public.code_ok(text) from public, anon, authenticated;

create function public.check_code(p_code text) returns boolean
language sql stable security definer set search_path = ''
as $$ select public.code_ok(p_code); $$;

create function public.push_events(p_code text, p_events jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  if not public.code_ok(p_code) then
    raise exception 'bad family code' using errcode = '28000';
  end if;
  insert into public.review_log (id, profile_id, item_id, exercise_type, result, reviewed_at, device_id)
  select (e ->> 'id')::uuid, e ->> 'profileId', e ->> 'itemId', e ->> 'exercise', e ->> 'result',
         (e ->> 'at')::timestamptz, e ->> 'deviceId'
  from jsonb_array_elements(p_events) as e
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Курсор — время прихода на сервер; перекрытие 5 минут, дубликаты клиент отсекает по id.
create function public.pull_events(p_code text, p_profile text, p_since text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  fmt constant text := 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';
  rows jsonb;
  last timestamptz;
begin
  if not public.code_ok(p_code) then
    raise exception 'bad family code' using errcode = '28000';
  end if;
  with picked as (
    select * from public.review_log
    where profile_id = p_profile
      and received_at > coalesce(p_since::timestamptz - interval '5 minutes', '-infinity'::timestamptz)
    order by received_at
    limit 5000
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id::text, 'profileId', profile_id, 'itemId', item_id, 'exercise', exercise_type,
           'result', result, 'at', to_char(reviewed_at at time zone 'UTC', fmt), 'deviceId', device_id
         ) order by received_at), '[]'::jsonb),
         max(received_at)
    into rows, last
  from picked;
  return jsonb_build_object(
    'events', rows,
    'cursor', case when last is null then p_since else to_char(last at time zone 'UTC', fmt) end
  );
end;
$$;

revoke execute on function public.check_code(text), public.push_events(text, jsonb),
  public.pull_events(text, text, text) from public;
grant execute on function public.check_code(text), public.push_events(text, jsonb),
  public.pull_events(text, text, text) to anon;
