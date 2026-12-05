-- 1) دالة موحدة لإرسال الإشعارات الثنائية (عربي / إنجليزي) مع منع التكرار
CREATE OR REPLACE FUNCTION public.admin_notify_user(
  p_recipient_id uuid,
  p_category text,
  p_title_ar text,
  p_title_en text,
  p_body_ar text,
  p_body_en text,
  p_data jsonb DEFAULT '{}'::jsonb,
  p_idempotency_key text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_recipient_id IS NULL THEN
    RETURN;
  END IF;

  BEGIN
    INSERT INTO public.notifications (
      recipient_id,
      category,
      title,
      body,
      data,
      idempotency_key
    )
    VALUES (
      p_recipient_id,
      p_category,
      jsonb_build_object('ar', p_title_ar, 'en', p_title_en),
      jsonb_build_object('ar', p_body_ar, 'en', p_body_en),
      COALESCE(p_data, '{}'::jsonb),
      p_idempotency_key
    );
  EXCEPTION
    WHEN unique_violation THEN
      NULL;
    WHEN check_violation THEN
      INSERT INTO public.notifications (
        recipient_id,
        category,
        title,
        body,
        data,
        idempotency_key
      )
      VALUES (
        p_recipient_id,
        'system',
        jsonb_build_object('ar', p_title_ar, 'en', p_title_en),
        jsonb_build_object('ar', p_body_ar, 'en', p_body_en),
        COALESCE(p_data, '{}'::jsonb),
        p_idempotency_key
      )
      ON CONFLICT DO NOTHING;
  END;
END;
$$;

-- 2) إشعار المستخدم عند قبول أو رفض طلب التوثيق
CREATE OR REPLACE FUNCTION public.trg_notify_verification_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row jsonb := to_jsonb(NEW);
  v_reason text := NULLIF(
    COALESCE(v_row->>'rejection_reason', v_row->>'reviewer_notes', ''),
    ''
  );
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'approved' THEN
    PERFORM public.admin_notify_user(
      NEW.user_id,
      'verification',
      'تم توثيق حسابك بنجاح',
      'Account Verified',
      'تمت مراجعة مستنداتك واعتماد حسابك على منصة على الطريق.',
      'Your documents have been reviewed and your On The Road account is now verified.',
      jsonb_build_object(
        'type', 'verification_approved',
        'verification_request_id', NEW.id,
        'role', NEW.user_role
      ),
      'vr:' || NEW.id::text || ':approved'
    );
  ELSIF NEW.status = 'rejected' THEN
    PERFORM public.admin_notify_user(
      NEW.user_id,
      'verification',
      'تم رفض طلب التوثيق',
      'Verification Request Rejected',
      CASE
        WHEN v_reason IS NOT NULL THEN 'تعذر قبول مستندات التوثيق. السبب: ' || v_reason
        ELSE 'تعذر قبول مستندات التوثيق. يرجى مراجعة البيانات وإعادة المحاولة.'
      END,
      CASE
        WHEN v_reason IS NOT NULL THEN 'Your verification request was rejected. Reason: ' || v_reason
        ELSE 'Your verification request was rejected. Please review your details and try again.'
      END,
      jsonb_build_object(
        'type', 'verification_rejected',
        'verification_request_id', NEW.id,
        'reason', v_reason
      ),
      'vr:' || NEW.id::text || ':rejected'
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_verification_status_notify ON public.verification_requests;
CREATE TRIGGER on_verification_status_notify
AFTER UPDATE OF status ON public.verification_requests
FOR EACH ROW
EXECUTE FUNCTION public.trg_notify_verification_status();

-- 3) إشعار المستخدم عند البت في طلب الاسترداد
CREATE OR REPLACE FUNCTION public.trg_notify_refund_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row jsonb := to_jsonb(NEW);
  v_recipient uuid := COALESCE(
    NULLIF(v_row->>'user_id', '')::uuid,
    NULLIF(v_row->>'requester_id', '')::uuid,
    NULLIF(v_row->>'passenger_id', '')::uuid
  );
  v_amount_egp text := ROUND(COALESCE((v_row->>'amount_minor')::numeric, 0) / 100, 2)::text;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status OR v_recipient IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.status IN ('approved', 'processed', 'completed') THEN
    PERFORM public.admin_notify_user(
      v_recipient,
      'payment',
      'تمت الموافقة على طلب الاسترداد',
      'Refund Request Approved',
      'تم اعتماد استرداد مبلغ ' || v_amount_egp || ' ج.م لحسابك.',
      'Your refund of ' || v_amount_egp || ' EGP has been approved.',
      jsonb_build_object(
        'type', 'refund_approved',
        'refund_request_id', NEW.id,
        'amount_egp', v_amount_egp
      ),
      'refund:' || NEW.id::text || ':' || NEW.status
    );
  ELSIF NEW.status = 'rejected' THEN
    PERFORM public.admin_notify_user(
      v_recipient,
      'payment',
      'تم رفض طلب الاسترداد',
      'Refund Request Rejected',
      'تمت مراجعة طلب الاسترداد الخاص بك وتعذر قبوله وفق سياسة الحجز.',
      'Your refund request was reviewed and could not be approved under booking policy.',
      jsonb_build_object(
        'type', 'refund_rejected',
        'refund_request_id', NEW.id
      ),
      'refund:' || NEW.id::text || ':rejected'
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_refund_status_notify ON public.refund_requests;
CREATE TRIGGER on_refund_status_notify
AFTER UPDATE OF status ON public.refund_requests
FOR EACH ROW
EXECUTE FUNCTION public.trg_notify_refund_status();

-- 4) إشعار صاحب الشكوى عند تحديث حالة البلاغ أو حله
CREATE OR REPLACE FUNCTION public.trg_notify_report_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row jsonb := to_jsonb(NEW);
  v_reporter uuid := COALESCE(
    NULLIF(v_row->>'reporter_id', '')::uuid,
    NULLIF(v_row->>'user_id', '')::uuid
  );
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status OR v_reporter IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'under_review' THEN
    PERFORM public.admin_notify_user(
      v_reporter,
      'safety',
      'بلاغك قيد المراجعة',
      'Report Under Review',
      'فريق الإدارة يراجع البلاغ المقدم منك حالياً.',
      'Our moderation team is currently reviewing your report.',
      jsonb_build_object('type', 'report_under_review', 'report_id', NEW.id),
      'report:' || NEW.id::text || ':under_review'
    );
  ELSIF NEW.status IN ('resolved', 'closed') THEN
    PERFORM public.admin_notify_user(
      v_reporter,
      'safety',
      'تمت معالجة بلاغك',
      'Report Resolved',
      'تم الانتهاء من فحص البلاغ واتخاذ الإجراء اللازم.',
      'Your report has been reviewed and resolved by our team.',
      jsonb_build_object('type', 'report_resolved', 'report_id', NEW.id),
      'report:' || NEW.id::text || ':' || NEW.status
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_report_status_notify ON public.reports;
CREATE TRIGGER on_report_status_notify
AFTER UPDATE OF status ON public.reports
FOR EACH ROW
EXECUTE FUNCTION public.trg_notify_report_status();

-- 5) إشعار السائق والركاب عند إلغاء الرحلة إدارياً
CREATE OR REPLACE FUNCTION public.trg_notify_trip_cancelled()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row jsonb := to_jsonb(NEW);
  v_cancelled_by uuid := NULLIF(v_row->>'cancelled_by', '')::uuid;
  v_reason text := NULLIF(COALESCE(NEW.cancellation_reason, ''), '');
  v_booking record;
BEGIN
  IF NEW.status <> 'cancelled' OR OLD.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  -- إشعار السائق إذا كان الإلغاء صادراً من الإدارة
  IF v_cancelled_by IS NOT NULL AND v_cancelled_by <> NEW.driver_id THEN
    PERFORM public.admin_notify_user(
      NEW.driver_id,
      'trip',
      'تم إلغاء رحلتك من قبل الإدارة',
      'Trip Cancelled by Admin',
      'تم إلغاء رحلة ' || NEW.origin_city || ' ← ' || NEW.destination_city ||
        COALESCE(' (السبب: ' || v_reason || ')', '.'),
      'Your trip ' || NEW.origin_city || ' to ' || NEW.destination_city ||
        ' was cancelled by admin' || COALESCE(': ' || v_reason, '.'),
      jsonb_build_object('type', 'trip_cancelled_admin', 'trip_id', NEW.id),
      'trip:' || NEW.id::text || ':cancelled:driver'
    );
  END IF;

  -- إشعار جميع الركاب أصحاب الحجوزات النشطة على الرحلة
  FOR v_booking IN
    SELECT id, passenger_id
    FROM public.bookings
    WHERE trip_id = NEW.id
      AND status IN ('pending', 'confirmed')
  LOOP
    PERFORM public.admin_notify_user(
      v_booking.passenger_id,
      'trip',
      'تم إلغاء الرحلة المحجوزة',
      'Booked Trip Cancelled',
      'نأسف لإبلاغك بإلغاء رحلة ' || NEW.origin_city || ' ← ' || NEW.destination_city ||
        COALESCE(' (' || v_reason || ')', '.'),
      'Your booked trip from ' || NEW.origin_city || ' to ' || NEW.destination_city ||
        ' has been cancelled' || COALESCE(': ' || v_reason, '.'),
      jsonb_build_object(
        'type', 'trip_cancelled_passenger',
        'trip_id', NEW.id,
        'booking_id', v_booking.id
      ),
      'trip:' || NEW.id::text || ':cancelled:booking:' || v_booking.id::text
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_trip_cancelled_notify ON public.trips;
CREATE TRIGGER on_trip_cancelled_notify
AFTER UPDATE OF status ON public.trips
FOR EACH ROW
EXECUTE FUNCTION public.trg_notify_trip_cancelled();