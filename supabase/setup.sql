create table if not exists public.asset_tag_overrides (
  asset_id text not null,
  tag_key text not null,
  tag text not null,
  status text not null default 'added',
  updated_at timestamptz not null default now(),
  primary key (asset_id, tag_key),
  constraint asset_tag_overrides_status_check check (status in ('added', 'removed')),
  constraint asset_tag_overrides_asset_id_length_check check (char_length(asset_id) between 1 and 160),
  constraint asset_tag_overrides_tag_key_length_check check (char_length(tag_key) between 1 and 96),
  constraint asset_tag_overrides_tag_length_check check (char_length(tag) between 1 and 80)
);

alter table public.asset_tag_overrides enable row level security;

grant select, insert, update on public.asset_tag_overrides to anon;
grant select, insert, update on public.asset_tag_overrides to authenticated;

drop policy if exists asset_finder_tags_select on public.asset_tag_overrides;
drop policy if exists asset_finder_tags_insert on public.asset_tag_overrides;
drop policy if exists asset_finder_tags_update on public.asset_tag_overrides;

create policy asset_finder_tags_select
on public.asset_tag_overrides
for select
to anon
using (true);

create policy asset_finder_tags_insert
on public.asset_tag_overrides
for insert
to anon
with check (
  status in ('added', 'removed')
  and char_length(asset_id) between 1 and 160
  and char_length(tag_key) between 1 and 96
  and char_length(tag) between 1 and 80
);

create policy asset_finder_tags_update
on public.asset_tag_overrides
for update
to anon
using (true)
with check (
  status in ('added', 'removed')
  and char_length(asset_id) between 1 and 160
  and char_length(tag_key) between 1 and 96
  and char_length(tag) between 1 and 80
);

alter table public.asset_tag_overrides replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.asset_tag_overrides;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

create or replace function public.asset_finder_set_tag(
  p_asset_id text,
  p_tag text,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_asset_id text := trim(coalesce(p_asset_id, ''));
  v_tag text := regexp_replace(trim(coalesce(p_tag, '')), '\s+', ' ', 'g');
  v_status text := trim(coalesce(p_status, ''));
begin
  if char_length(v_asset_id) < 1 or char_length(v_asset_id) > 160 then
    raise exception 'Invalid asset id';
  end if;

  if char_length(v_tag) < 1 or char_length(v_tag) > 80 then
    raise exception 'Invalid tag';
  end if;

  if v_status not in ('added', 'removed') then
    raise exception 'Invalid tag status';
  end if;

  insert into public.asset_tag_overrides (asset_id, tag_key, tag, status, updated_at)
  values (v_asset_id, lower(v_tag), v_tag, v_status, now())
  on conflict (asset_id, tag_key)
  do update set
    tag = excluded.tag,
    status = excluded.status,
    updated_at = excluded.updated_at;
end;
$$;

create or replace function public.asset_finder_list_tags()
returns table (
  asset_id text,
  tag_key text,
  tag text,
  status text,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    asset_tag_overrides.asset_id,
    asset_tag_overrides.tag_key,
    asset_tag_overrides.tag,
    asset_tag_overrides.status,
    asset_tag_overrides.updated_at
  from public.asset_tag_overrides
  order by asset_tag_overrides.updated_at asc;
$$;

revoke all on function public.asset_finder_set_tag(text, text, text) from public;
revoke all on function public.asset_finder_list_tags() from public;

grant execute on function public.asset_finder_set_tag(text, text, text) to anon;
grant execute on function public.asset_finder_set_tag(text, text, text) to authenticated;
grant execute on function public.asset_finder_list_tags() to anon;
grant execute on function public.asset_finder_list_tags() to authenticated;
