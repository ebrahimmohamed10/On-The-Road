ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS suspended_at timestamptz,
  ADD COLUMN IF NOT EXISTS suspension_reason text;

GRANT SELECT (suspended_at, suspension_reason),
      UPDATE (suspended_at, suspension_reason)
ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

DROP POLICY IF EXISTS "staff_manage_profiles_suspension" ON public.profiles;
CREATE POLICY "staff_manage_profiles_suspension"
ON public.profiles
FOR UPDATE
TO authenticated
USING (public.is_staff())
WITH CHECK (public.is_staff());

GRANT SELECT, UPDATE (is_visible) ON public.ratings TO authenticated;

DROP POLICY IF EXISTS "staff_read_all_ratings" ON public.ratings;
CREATE POLICY "staff_read_all_ratings"
ON public.ratings
FOR SELECT
TO authenticated
USING (public.is_staff());

DROP POLICY IF EXISTS "staff_update_ratings_visibility" ON public.ratings;
CREATE POLICY "staff_update_ratings_visibility"
ON public.ratings
FOR UPDATE
TO authenticated
USING (public.is_staff())
WITH CHECK (public.is_staff());

GRANT INSERT, UPDATE, DELETE ON public.tariff_versions TO authenticated;
GRANT UPDATE ON public.refund_requests TO authenticated;
GRANT UPDATE (status) ON public.simulated_payments TO authenticated;

DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'tariff_versions'
      AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.tariff_versions', pol.policyname);
  END LOOP;

  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'refund_requests'
      AND cmd IN ('UPDATE', 'DELETE', 'ALL')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.refund_requests', pol.policyname);
  END LOOP;
END;
$$;

CREATE POLICY "admin_only_insert_tariff"
ON public.tariff_versions
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "admin_only_update_tariff"
ON public.tariff_versions
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "admin_only_delete_tariff"
ON public.tariff_versions
FOR DELETE
TO authenticated
USING (public.is_admin());

CREATE POLICY "admin_only_decide_refunds"
ON public.refund_requests
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());