-- Pre-OTP login check for existing accounts:
-- Returns: 'ok', 'not_found', 'suspended', or 'deletion_pending'
-- without exposing any personal profile fields to anonymous callers.

begin;

create or replace function public.check_phone_login_status(p_phone text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text := pg_catalog.btrim(coalesce(p_phone, ''));
  v_user_id uuid;
  v_suspended_at timestamptz;
  v_has_deletion boolean := false;
begin
  if v_clean = '' then
    return 'not_found';
  end if;

  select p.id, p.suspended_at
  into v_user_id, v_suspended_at
  from public.profiles p
  where p.phone = v_clean
  limit 1;

  if v_user_id is null then
    return 'not_found';
  end if;

  if v_suspended_at is not null then
    return 'suspended';
  end if;

  select exists(
    select 1
    from public.account_deletion_requests r
    where r.user_id = v_user_id
      and r.status in ('requested', 'processing', 'completed')
  ) into v_has_deletion;

  if v_has_deletion then
    return 'deletion_pending';
  end if;

  return 'ok';
end;
$$;

revoke all on function public.check_phone_login_status(text) from public;
grant execute on function public.check_phone_login_status(text) to anon, authenticated;

commit;
