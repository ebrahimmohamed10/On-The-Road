-- 3-Level Cascading Locations Hierarchy:
-- Level 1: public.cities (Governorates / Main Cities - already exists)
-- Level 2: public.location_centers (Districts / Centers)
-- Level 3: public.location_villages (Villages / Neighborhoods)

begin;

create table if not exists public.location_centers (
  id uuid primary key default extensions.gen_random_uuid(),
  city_id uuid not null references public.cities(id) on delete cascade,
  code text not null,
  name_ar text not null,
  name_en text not null,
  lat double precision,
  lng double precision,
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint location_centers_city_code_unique unique (city_id, code)
);

create index if not exists location_centers_city_idx
  on public.location_centers(city_id, is_active);

create table if not exists public.location_villages (
  id uuid primary key default extensions.gen_random_uuid(),
  center_id uuid not null references public.location_centers(id) on delete cascade,
  code text not null,
  name_ar text not null,
  name_en text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint location_villages_center_code_unique unique (center_id, code)
);

create index if not exists location_villages_center_idx
  on public.location_villages(center_id, is_active);

drop trigger if exists set_updated_at on public.location_centers;
create trigger set_updated_at
  before update on public.location_centers
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.location_villages;
create trigger set_updated_at
  before update on public.location_villages
  for each row execute function public.set_updated_at();

alter table public.location_centers enable row level security;
alter table public.location_villages enable row level security;

revoke all on table public.location_centers, public.location_villages from public, anon, authenticated;
grant select on public.location_centers, public.location_villages to authenticated;
grant insert, update, delete on public.location_centers, public.location_villages to authenticated;

drop policy if exists location_centers_read_all on public.location_centers;
create policy location_centers_read_all
  on public.location_centers
  for select
  to authenticated
  using (true);

drop policy if exists location_centers_admin_write on public.location_centers;
create policy location_centers_admin_write
  on public.location_centers
  for all
  to authenticated
  using (public.has_role('admin'::public.app_role))
  with check (public.has_role('admin'::public.app_role));

drop policy if exists location_villages_read_all on public.location_villages;
create policy location_villages_read_all
  on public.location_villages
  for select
  to authenticated
  using (true);

drop policy if exists location_villages_admin_write on public.location_villages;
create policy location_villages_admin_write
  on public.location_villages
  for all
  to authenticated
  using (public.has_role('admin'::public.app_role))
  with check (public.has_role('admin'::public.app_role));

commit;
