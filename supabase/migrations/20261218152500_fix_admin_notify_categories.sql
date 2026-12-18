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
        'account',
        jsonb_build_object('ar', p_title_ar, 'en', p_title_en),
        jsonb_build_object('ar', p_body_ar, 'en', p_body_en),
        COALESCE(p_data, '{}'::jsonb),
        p_idempotency_key
      )
      ON CONFLICT DO NOTHING;
  END;
END;
$$;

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
      'account',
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
      'account',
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
      'booking',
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
      'booking',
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