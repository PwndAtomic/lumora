-- Run once in the SQL Editor of the Lumora Supabase project.
-- Supabase Auth owns passwords/session tokens. No credentials in this table.
begin;
create table if not exists public.lumora_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  constraint lumora_state_shape check (
    jsonb_typeof(state) = 'object'
    and jsonb_typeof(state -> 'sets') = 'array'
    and jsonb_typeof(state -> 'days') = 'object'
    and state ? 'sets'
    and state ? 'days'
    and octet_length(state::text) <= 3200000
  )
);
alter table public.lumora_state enable row level security;
revoke all on table public.lumora_state from public, anon, authenticated;
grant select, insert, update on table public.lumora_state to authenticated;

drop policy if exists lumora_read_own on public.lumora_state;
create policy lumora_read_own on public.lumora_state for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists lumora_insert_own on public.lumora_state;
create policy lumora_insert_own on public.lumora_state for insert to authenticated
  with check ((select auth.uid()) = user_id and revision = 1);
drop policy if exists lumora_update_own on public.lumora_state;
create policy lumora_update_own on public.lumora_state for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.lumora_state_touch()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.revision <> old.revision + 1 then
    raise exception 'Revision conflict' using errcode = '40001';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.lumora_state_touch() from public, anon;
drop trigger if exists lumora_state_touch on public.lumora_state;
create trigger lumora_state_touch before update on public.lumora_state
  for each row execute function public.lumora_state_touch();
commit;
