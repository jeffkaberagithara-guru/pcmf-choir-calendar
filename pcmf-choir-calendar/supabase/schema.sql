-- PCMF Choir Calendar — Supabase schema
-- Apply in the Supabase SQL editor before enabling shared sync.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'choir_member',
  display_name text not null default 'Choir member',
  updated_at timestamptz not null default now()
);

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('super_admin', 'calendar_admin', 'event_coordinator', 'choir_member'));

create table if not exists public.event_categories (
  id text primary key,
  name text not null,
  "group" text not null,
  color_key text not null default 'sage',
  sort_order integer not null default 0,
  archived boolean not null default false,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id text primary key,
  title text not null,
  category_id text references public.event_categories(id),
  start_date date not null,
  end_date date not null,
  start_time time,
  end_time time,
  all_day boolean not null default false,
  location text not null default '',
  description text not null default '',
  coordinator text not null default '',
  status text not null default 'draft',
  recurrence jsonb not null default '{}'::jsonb,
  series_id text,
  is_exception boolean not null default false,
  original_date date,
  excluded_dates text[] not null default '{}',
  assigned_people text[] not null default '{}',
  visibility text not null default 'published',
  internal_notes text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

create table if not exists public.follow_up_tasks (
  id text primary key,
  title text not null,
  event_id text references public.events(id),
  assignee text not null default '',
  due_date date,
  priority text not null default 'medium',
  status text not null default 'pending',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

create table if not exists public.responsibilities (
  id text primary key,
  title text not null,
  person text not null default '',
  event_id text references public.events(id),
  description text not null default '',
  due_date date,
  priority text not null default 'medium',
  status text not null default 'pending',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

create index if not exists events_updated_at_idx on public.events (updated_at);
create index if not exists event_categories_updated_at_idx on public.event_categories (updated_at);
create index if not exists follow_up_tasks_updated_at_idx on public.follow_up_tasks (updated_at);
create index if not exists responsibilities_updated_at_idx on public.responsibilities (updated_at);

alter table public.profiles enable row level security;
alter table public.event_categories enable row level security;
alter table public.events enable row level security;
alter table public.follow_up_tasks enable row level security;
alter table public.responsibilities enable row level security;

drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select to authenticated using (true);

drop policy if exists "profiles super admin update" on public.profiles;
create policy "profiles super admin update" on public.profiles for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'super_admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'super_admin'
    )
  );

drop policy if exists "categories readable" on public.event_categories;
create policy "categories readable" on public.event_categories for select to authenticated using (true);

drop policy if exists "events readable" on public.events;
create policy "events readable" on public.events for select to authenticated using (
  visibility <> 'private'
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('super_admin', 'calendar_admin', 'event_coordinator')
  )
);

drop policy if exists "follow-ups readable" on public.follow_up_tasks;
create policy "follow-ups readable" on public.follow_up_tasks for select to authenticated using (
  event_id is null or exists (
    select 1 from public.events e
    where e.id = event_id
      and (e.visibility <> 'private' or exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.role in ('super_admin', 'calendar_admin', 'event_coordinator')
      ))
  )
);

drop policy if exists "responsibilities readable" on public.responsibilities;
create policy "responsibilities readable" on public.responsibilities for select to authenticated using (
  event_id is null or exists (
    select 1 from public.events e
    where e.id = event_id
      and (e.visibility <> 'private' or exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.role in ('super_admin', 'calendar_admin', 'event_coordinator')
      ))
  )
);

-- All writes go through sync_apply_mutation, which verifies the base version
-- and returns conflicts instead of silently overwriting newer records.
create or replace function public.sync_apply_mutation(
  p_entity text,
  p_op text,
  p_payload jsonb,
  p_base_version integer,
  p_device_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed_tables text[] := array['events', 'event_categories', 'follow_up_tasks', 'responsibilities'];
  record_id text := p_payload->>'id';
  current_row jsonb;
  current_version integer;
  next_version integer;
  column_list text;
  update_list text;
  caller_role text;
  can_edit_private boolean;
begin
  if auth.role() <> 'authenticated' then
    raise exception 'Authentication required';
  end if;
  if not (p_entity = any(allowed_tables)) then
    raise exception 'Unknown entity: %', p_entity;
  end if;
  if record_id is null or p_op not in ('upsert', 'delete') then
    raise exception 'Invalid mutation payload';
  end if;

  select coalesce((select role from public.profiles where id = auth.uid()), 'choir_member')
    into caller_role;
  if p_entity in ('events', 'event_categories', 'responsibilities')
     and caller_role not in ('super_admin', 'calendar_admin') then
    raise exception 'Not permitted to sync this entity';
  end if;
  if p_entity = 'follow_up_tasks' and caller_role = 'choir_member' then
    raise exception 'Not permitted to sync follow-ups';
  end if;
  can_edit_private := caller_role in ('super_admin', 'calendar_admin', 'event_coordinator');
  if p_entity = 'events' and p_op = 'upsert' and not can_edit_private then
    if coalesce(p_payload->>'visibility', 'published') = 'private'
       or nullif(coalesce(p_payload->>'internal_notes', ''), '') is not null then
      raise exception 'Not permitted to sync private event details';
    end if;
  end if;

  execute format('select to_jsonb(t.*) from %I t where t.id = $1', p_entity)
    into current_row using record_id;

  if p_entity = 'events' and not can_edit_private
     and coalesce(current_row->>'visibility', 'published') = 'private' then
    raise exception 'Not permitted to sync private event details';
  end if;

  current_version := coalesce((current_row->>'version')::integer, 0);
  if current_version <> coalesce(p_base_version, 0) then
    return jsonb_build_object('conflict', true, 'remote', current_row);
  end if;
  next_version := current_version + 1;

  if p_op = 'delete' then
    if p_entity = 'event_categories' then
      update public.event_categories
      set archived = true, version = next_version, updated_at = now()
      where id = record_id;
    else
      execute format(
        'update %I set deleted_at = now(), version = $2, updated_at = now() where id = $1',
        p_entity
      ) using record_id, next_version;
    end if;
    return jsonb_build_object('ok', true, 'version', next_version);
  end if;

  p_payload := jsonb_set(
    jsonb_set(p_payload, '{version}', to_jsonb(next_version)),
    '{updated_at}', to_jsonb(now()::text)
  );

  select string_agg(column_name, ', ' order by ordinal_position)
    into column_list
    from information_schema.columns
    where table_schema = 'public' and table_name = p_entity;

  select string_agg(format('%1$I = excluded.%1$I', column_name), ', ' order by ordinal_position)
    into update_list
    from information_schema.columns
    where table_schema = 'public' and table_name = p_entity and column_name <> 'id';

  execute format(
    'insert into %I (%s) select * from jsonb_populate_record(null::%I, $1) on conflict (id) do update set %s',
    p_entity, column_list, column_list, p_entity, update_list
  ) using p_payload;

  return jsonb_build_object('ok', true, 'version', next_version);
end;
$$;

revoke all on function public.sync_apply_mutation(text, text, jsonb, integer, text) from public;
grant execute on function public.sync_apply_mutation(text, text, jsonb, integer, text) to authenticated;

drop view if exists public.events_readable;
create view public.events_readable with (security_barrier = true) as
select
  e.id, e.title, e.category_id, e.start_date, e.end_date, e.start_time, e.end_time,
  e.all_day, e.location, e.description, e.coordinator, e.status, e.recurrence,
  e.series_id, e.is_exception, e.original_date, e.excluded_dates, e.assigned_people,
  e.visibility,
  case
    when exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('super_admin', 'calendar_admin', 'event_coordinator')
    ) then e.internal_notes
    else '' end as internal_notes,
  e.attachments, e.created_by, e.created_at, e.updated_at, e.deleted_at, e.version
from public.events e
where e.visibility <> 'private'
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('super_admin', 'calendar_admin', 'event_coordinator')
  );

revoke select on public.events from authenticated;
grant select on public.profiles, public.event_categories,
  public.follow_up_tasks, public.responsibilities to authenticated;
grant select on public.events_readable to authenticated;

-- Optional helper to grant an invited member an organiser role.
create or replace function public.set_profile_role(p_user uuid, p_role text, p_name text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select role from public.profiles where id = auth.uid()), '') <> 'super_admin' then
    raise exception 'Only super admins can change roles';
  end if;
  if p_role not in ('super_admin', 'calendar_admin', 'event_coordinator', 'choir_member') then
    raise exception 'Unknown role: %', p_role;
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'Unknown user';
  end if;
  insert into public.profiles (id, role, display_name)
  values (p_user, p_role, coalesce(p_name, 'Choir member'))
  on conflict (id) do update set role = excluded.role, display_name = excluded.display_name, updated_at = now();
end;
$$;

revoke all on function public.set_profile_role(uuid, text, text) from public;
grant execute on function public.set_profile_role(uuid, text, text) to authenticated;
