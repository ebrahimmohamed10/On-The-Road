-- ============================================================================
-- Admin Web Dashboard Support (RPCs, Tariff Versions, Driver Suspension, RLS)
-- ============================================================================

-- 1. Helper: check if current user is admin or reviewer
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = auth.uid()
      and ur.role in ('admin', 'reviewer')
  );
$$;

grant execute on function public.is_staff() to authenticated;

-- 2. Extend driver_profiles for expiry date & temporary suspension
alter table public.driver_profiles
  add column if not exists verified_until timestamptz,
  add column if not exists suspended_at timestamptz,
  add column if not exists suspension_reason text;

update public.driver_profiles
set verified_until = approved_at + interval '12 months'
where status = 'approved'
  and approved_at is not null
  and verified_until is null;

-- 3. Tariff versions table
create table if not exists public.tariff_versions (
  id uuid primary key default extensions.gen_random_uuid(),
  governorate text not null default 'الدقهلية',
  effective_from date not null default current_date,
  effective_to date,
  is_current boolean not null default false,
  tiers jsonb not null,
  model_factor_new numeric(4,2) not null default 1.00,
  model_factor_old numeric(4,2) not null default 0.90,
  service_fee_pct numeric(5,2) not null default 10.00,
  traffic_share_pct numeric(5,2) not null default 3.00,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default pg_catalog.now()
);

alter table public.tariff_versions enable row level security;

drop policy if exists "staff_read_tariff_versions" on public.tariff_versions;
create policy "staff_read_tariff_versions"
  on public.tariff_versions
  for select
  to authenticated
  using (public.is_staff() or is_current = true);

-- Seed initial tariff versions if empty
insert into public.tariff_versions (
  governorate, effective_from, effective_to, is_current, tiers,
  model_factor_new, model_factor_old, service_fee_pct, traffic_share_pct
)
select * from (
  values
    (
      'الدقهلية', date '2026-11-01', null::date, true,
      '[
        {"range": "0-5", "price": "٦ ج.م", "base": 6, "perKm": 0, "pax2": 0.85, "pax3": 0.90},
        {"range": "6-20", "price": "٤ ج.م + ١,٢ ج.م/كم", "base": 4, "perKm": 1.2, "pax2": 0.85, "pax3": 0.90},
        {"range": "21-100", "price": "٢٠ ج.م + ١,٠ ج.م/كم", "base": 20, "perKm": 1.0, "pax2": 0.85, "pax3": 0.90}
      ]'::jsonb,
      1.00, 0.90, 10.00, 3.00
    ),
    (
      'الدقهلية', date '2026-06-01', date '2026-10-31', false,
      '[
        {"range": "0-5", "price": "٥ ج.م", "base": 5, "perKm": 0, "pax2": 0.85, "pax3": 0.90},
        {"range": "6-20", "price": "٣,٥ ج.م + ١,١ ج.م/كم", "base": 3.5, "perKm": 1.1, "pax2": 0.85, "pax3": 0.90},
        {"range": "21-100", "price": "١٨ ج.م + ٠,٩ ج.م/كم", "base": 18, "perKm": 0.9, "pax2": 0.85, "pax3": 0.90}
      ]'::jsonb,
      1.00, 0.90, 10.00, 3.00
    ),
    (
      'الدقهلية', date '2026-01-01', date '2026-05-31', false,
      '[
        {"range": "0-5", "price": "٥ ج.م", "base": 5, "perKm": 0, "pax2": 0.85, "pax3": 0.90},
        {"range": "6-20", "price": "٣ ج.م + ١,٠ ج.م/كم", "base": 3, "perKm": 1.0, "pax2": 0.85, "pax3": 0.90},
        {"range": "21-100", "price": "١٥ ج.م + ٠,٩ ج.م/كم", "base": 15, "perKm": 0.9, "pax2": 0.85, "pax3": 0.90}
      ]'::jsonb,
      1.00, 0.90, 10.00, 3.00
    )
) as seed(governorate, effective_from, effective_to, is_current, tiers, model_factor_new, model_factor_old, service_fee_pct, traffic_share_pct)
where not exists (select 1 from public.tariff_versions);

-- 4. RPC: Publish new tariff version + log to audit_log
create or replace function public.publish_tariff_version(
  p_tiers jsonb,
  p_model_factor_new numeric,
  p_model_factor_old numeric,
  p_service_fee_pct numeric,
  p_traffic_share_pct numeric,
  p_note text default 'تحديث التعريفة'
)
returns public.tariff_versions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new public.tariff_versions%rowtype;
begin
  if not public.is_staff() then
    raise exception using errcode = '42501', message = 'Staff role required.';
  end if;

  update public.tariff_versions
  set is_current = false,
      effective_to = coalesce(effective_to, current_date)
  where is_current = true;

  insert into public.tariff_versions (
    governorate, effective_from, is_current, tiers,
    model_factor_new, model_factor_old, service_fee_pct, traffic_share_pct, created_by
  )
  values (
    'الدقهلية', current_date, true, p_tiers,
    p_model_factor_new, p_model_factor_old, p_service_fee_pct, p_traffic_share_pct, auth.uid()
  )
  returning * into v_new;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'tariff_updated',
    'tariff_version',
    v_new.id,
    jsonb_build_object('note', p_note, 'effective_from', v_new.effective_from)
  );

  return v_new;
end;
$$;

grant execute on function public.publish_tariff_version(jsonb, numeric, numeric, numeric, numeric, text) to authenticated;

-- 5. RPC: Suspend driver temporarily + log to audit_log
create or replace function public.suspend_driver(
  p_driver_user_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception using errcode = '42501', message = 'Staff role required.';
  end if;

  update public.driver_profiles
  set suspended_at = pg_catalog.now(),
      suspension_reason = p_reason
  where user_id = p_driver_user_id;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'driver_suspended',
    'driver_profile',
    p_driver_user_id,
    jsonb_build_object('reason', p_reason)
  );
end;
$$;

grant execute on function public.suspend_driver(uuid, text) to authenticated;

-- 6. RPC: Dashboard Overview Aggregation
create or replace function public.get_admin_dashboard_overview(p_days integer default 7)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pending_count int;
  v_pending_over_24h int;
  v_verified_drivers int;
  v_verified_week int;
  v_trips_today int;
  v_active_trips int;
  v_open_reports int;
  v_daily_trips jsonb;
  v_oldest_pending jsonb;
  v_decisions jsonb;
  v_recent_logs jsonb;
begin
  if not public.is_staff() then
    raise exception using errcode = '42501', message = 'Staff role required.';
  end if;

  select count(*), count(*) filter (where submitted_at < pg_catalog.now() - interval '24 hours')
  into v_pending_count, v_pending_over_24h
  from public.verification_requests
  where status = 'pending';

  select count(*), count(*) filter (where approved_at >= pg_catalog.now() - interval '7 days')
  into v_verified_drivers, v_verified_week
  from public.driver_profiles
  where status = 'approved';

  select count(*) into v_trips_today
  from public.trips
  where departure_time::date = current_date;

  select count(*) into v_active_trips
  from public.trips
  where status = 'active';

  select count(*) into v_open_reports
  from public.reports
  where status in ('open', 'under_review');

  select coalesce(jsonb_agg(row_to_json(d)), '[]'::jsonb)
  into v_daily_trips
  from (
    select
      gs::date as day_date,
      count(t.id)::int as trip_count
    from generate_series(current_date - (greatest(p_days, 1) - 1), current_date, interval '1 day') gs
    left join public.trips t on t.departure_time::date = gs::date
    group by gs::date
    order by gs::date asc
  ) d;

  select coalesce(jsonb_agg(row_to_json(op)), '[]'::jsonb)
  into v_oldest_pending
  from (
    select
      vr.id,
      vr.user_role,
      vr.submitted_at,
      p.name as user_name
    from public.verification_requests vr
    join public.profiles p on p.id = vr.user_id
    where vr.status = 'pending'
    order by vr.submitted_at asc
    limit 3
  ) op;

  select jsonb_build_object(
    'approved', count(*) filter (where action = 'verification_decided' and metadata->>'decision' = 'approved'),
    'resubmission', count(*) filter (where action = 'verification_decided' and metadata->>'decision' = 'needs_resubmission'),
    'rejected', count(*) filter (where action = 'verification_decided' and metadata->>'decision' = 'rejected')
  )
  into v_decisions
  from public.audit_log
  where occurred_at >= pg_catalog.now() - interval '30 days';

  select coalesce(jsonb_agg(row_to_json(rl)), '[]'::jsonb)
  into v_recent_logs
  from (
    select
      al.id,
      al.action,
      al.entity_type,
      al.occurred_at,
      al.metadata,
      coalesce(p.name, 'موظف المرور') as actor_name
    from public.audit_log al
    left join public.profiles p on p.id = al.actor_id
    order by al.occurred_at desc
    limit 5
  ) rl;

  return jsonb_build_object(
    'pending_count', v_pending_count,
    'pending_over_24h', v_pending_over_24h,
    'verified_drivers', v_verified_drivers,
    'verified_week', v_verified_week,
    'trips_today', v_trips_today,
    'active_trips', v_active_trips,
    'open_reports', v_open_reports,
    'daily_trips', v_daily_trips,
    'oldest_pending', v_oldest_pending,
    'decisions', v_decisions,
    'recent_logs', v_recent_logs
  );
end;
$$;

grant execute on function public.get_admin_dashboard_overview(integer) to authenticated;

-- 7. Staff Read Policies across core tables
do $$
declare
  t text;
  tables text[] := array[
    'profiles', 'verification_requests', 'verification_checks', 'verification_documents',
    'driver_profiles', 'vehicles', 'trips', 'trip_events', 'reports',
    'emergency_incidents', 'simulated_payments', 'refund_requests', 'audit_log'
  ];
begin
  foreach t in array tables loop
    execute format('drop policy if exists "staff_select_%I" on public.%I', t, t);
    execute format('create policy "staff_select_%I" on public.%I for select to authenticated using (public.is_staff())', t, t);
  end loop;
end $$;
