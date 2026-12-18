import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Clock,
  IdCard,
  ScanFace,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";

type UiStatus = "review" | "reupload" | "approved" | "rejected";

interface DocumentItem {
  id: string;
  documentType: string;
  titleAr: string;
  titleEn: string;
  signedUrl: string | null;
  status: string;
  isFace: boolean;
}

interface CheckItem {
  id: string;
  labelAr: string;
  labelEn: string;
  result: string;
}

interface VehicleSummary {
  id: string;
  make: string;
  model: string;
  color: string;
  plate: string;
  manufactureYear: number | null;
  seats: number;
  status: string;
}

interface CaseDetails {
  id: string;
  userId: string;
  fullName: string;
  role: "driver" | "passenger";
  district: string;
  submittedAt: string;
  phone: string;
  caseCode: string;
  status: UiStatus;
  rawStatus: string;
  autoBadgeAr: string;
  autoBadgeEn: string;
  autoBadgeVariant: "success" | "warning" | "danger";
  checks: CheckItem[];
  documents: DocumentItem[];
  vehicle: VehicleSummary | null;
  nationalId: string;
  dob: string;
  extractedName: string;
  extractedNationalId: string;
  extractedDob: string;
  lastReviewerNote: string | null;
}

const DOC_LABELS: Record<string, { ar: string; en: string; isFace?: boolean }> =
  {
    national_id_front: {
      ar: "البطاقة الشخصية (أمام)",
      en: "National ID (Front)",
    },
    national_id_back: { ar: "البطاقة الشخصية (خلف)", en: "National ID (Back)" },
    face_scan: { ar: "الوجه (أمام)", en: "Face (Front)", isFace: true },
    face_scan_front: { ar: "الوجه (أمام)", en: "Face (Front)", isFace: true },
    face_scan_right: { ar: "الوجه (يمين)", en: "Face (Right)", isFace: true },
    face_scan_left: { ar: "الوجه (يسار)", en: "Face (Left)", isFace: true },
    face_front: { ar: "الوجه (أمام)", en: "Face (Front)", isFace: true },
    face_right: { ar: "الوجه (يمين)", en: "Face (Right)", isFace: true },
    face_left: { ar: "الوجه (يسار)", en: "Face (Left)", isFace: true },
    driver_license_front: {
      ar: "رخصة القيادة (أمام)",
      en: "Driver License (Front)",
    },
    driver_license_back: {
      ar: "رخصة القيادة (خلف)",
      en: "Driver License (Back)",
    },
    vehicle_front: { ar: "السيارة (أمام)", en: "Vehicle (Front)" },
    vehicle_right: { ar: "السيارة (يمين)", en: "Vehicle (Right)" },
    vehicle_left: { ar: "السيارة (يسار)", en: "Vehicle (Left)" },
    vehicle_rear: { ar: "السيارة (خلف)", en: "Vehicle (Rear)" },
    vehicle_exterior_front: { ar: "السيارة (أمام)", en: "Vehicle (Front)" },
    vehicle_exterior_right: { ar: "السيارة (يمين)", en: "Vehicle (Right)" },
    vehicle_exterior_left: { ar: "السيارة (يسار)", en: "Vehicle (Left)" },
    vehicle_exterior_rear: { ar: "السيارة (خلف)", en: "Vehicle (Rear)" },
    vehicle_license_front: {
      ar: "رخصة السيارة (أمام)",
      en: "Vehicle License (Front)",
    },
    vehicle_license_back: {
      ar: "رخصة السيارة (خلف)",
      en: "Vehicle License (Back)",
    },
  };

const CITY_LABELS_AR: Record<string, string> = {
  mansoura: "المنصورة",
  cairo: "القاهرة",
  "new cairo": "القاهرة الجديدة",
  "nasr city": "مدينة نصر",
  giza: "الجيزة",
  "6th of october": "٦ أكتوبر",
  alexandria: "الإسكندرية",
  tanta: "طنطا",
  zagazig: "الزقازيق",
  dakahlia: "الدقهلية",
  sharqia: "الشرقية",
  gharbia: "الغربية",
  qalyubia: "القليوبية",
  banha: "بنها",
  damietta: "دمياط",
  "port said": "بورسعيد",
  ismailia: "الإسماعيلية",
  suez: "السويس",
  "kafr el sheikh": "كفر الشيخ",
  menoufia: "المنوفية",
  "shibin el kom": "شبين الكوم",
  beheira: "البحيرة",
  damanhour: "دمنهور",
  fayoum: "الفيوم",
  "beni suef": "بني سويف",
  minya: "المنيا",
  assiut: "أسيوط",
  sohag: "سوهاج",
  qena: "قنا",
  luxor: "الأقصر",
  aswan: "أسوان",
};

const VEHICLE_STATUS_META: Record<
  string,
  { ar: string; en: string; pillClass: string }
> = {
  draft: {
    ar: "مسودة",
    en: "Draft",
    pillClass: "bg-[#F1F5F9] text-slate-600",
  },
  submitted: {
    ar: "للمراجعة",
    en: "For Review",
    pillClass: "bg-[#FEF3C7] text-[#B45309]",
  },
  approved: {
    ar: "معتمدة",
    en: "Approved",
    pillClass: "bg-[#DCFCE7] text-[#15803D]",
  },
  rejected: {
    ar: "مرفوضة",
    en: "Rejected",
    pillClass: "bg-[#FEE2E2] text-[#DC2626]",
  },
  needs_resubmission: {
    ar: "إعادة تصوير",
    en: "Needs Re-upload",
    pillClass: "bg-[#FEF3C7] text-[#B45309]",
  },
};

function formatCityName(city: string, isAr: boolean): string {
  if (!isAr) return city;
  return CITY_LABELS_AR[city.trim().toLowerCase()] ?? city;
}

const CHECK_LABELS: Record<string, { ar: string; en: string }> = {
  ocr: { ar: "استخراج البيانات آلياً (OCR)", en: "Automated OCR Extraction" },
  document_consistency: {
    ar: "تطابق البيانات بين المستندات",
    en: "Document Data Consistency",
  },
  face_match: { ar: "مطابقة الوجه مع البطاقة", en: "Face Match with ID" },
  liveness: { ar: "التحقق من حيوية الوجه", en: "Face Liveness Check" },
};

function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

function formatRelativeTime(isoDate: string, isAr: boolean): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) {
    return isAr ? `منذ ${toArabicDigits(mins)} دقيقة` : `${mins} mins ago`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return isAr ? `منذ ${toArabicDigits(hours)} ساعة` : `${hours} hrs ago`;
  }
  const days = Math.floor(hours / 24);
  if (days === 1) return isAr ? "أمس" : "Yesterday";
  return isAr ? `منذ ${toArabicDigits(days)} يوم` : `${days} days ago`;
}

export default function ReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [allIds, setAllIds] = useState<string[]>([]);
  const [currentCase, setCurrentCase] = useState<CaseDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const [banner, setBanner] = useState<{
    status: UiStatus;
    messageAr: string;
    messageEn: string;
  } | null>(null);

  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [zoom, setZoom] = useState(1);

  const loadCase = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const { data: idRows } = await supabase
      .from("verification_requests")
      .select("id, status")
      .order("submitted_at", { ascending: true });

    const orderedIds = (idRows ?? []).map((r) => r.id);
    setAllIds(orderedIds);

    let targetId = id;
    if (!targetId) {
      const firstPending = (idRows ?? []).find(
        (r) => r.status === "submitted" || r.status === "in_review",
      );
      targetId = firstPending?.id ?? orderedIds[0];
    }

    if (!targetId) {
      setCurrentCase(null);
      setLoading(false);
      return;
    }

    const { data: vr, error: vrError } = await supabase
      .from("verification_requests")
      .select(
        "id, user_id, user_role, status, submitted_at, client_pose_challenge_completed_at",
      )
      .eq("id", targetId)
      .maybeSingle();

    if (vrError || !vr) {
      setErrorMsg(
        vrError?.message ?? (isAr ? "الطلب غير موجود" : "Request not found"),
      );
      setLoading(false);
      return;
    }

    const [profileRes, privateRes, docsRes, checksRes, reviewsRes] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, name, phone, city")
          .eq("id", vr.user_id)
          .maybeSingle(),
        supabase
          .from("user_private_details")
          .select("user_id, full_legal_name, national_id, date_of_birth, city")
          .eq("user_id", vr.user_id)
          .maybeSingle(),
        supabase
          .from("verification_documents")
          .select("id, document_type, storage_path, version, status")
          .eq("verification_request_id", vr.id)
          .order("version", { ascending: false }),
        supabase
          .from("verification_checks")
          .select("id, check_type, result, score, extracted_fields")
          .eq("verification_request_id", vr.id),
        supabase
          .from("verification_reviews")
          .select("decision, reviewer_notes, decided_at")
          .eq("verification_request_id", vr.id)
          .order("decided_at", { ascending: false })
          .limit(1),
      ]);

    const vehicleRes =
      vr.user_role === "driver"
        ? await supabase
            .from("vehicles")
            .select(
              "id, make, model, color, plate, manufacture_year, seats, status",
            )
            .eq("owner_id", vr.user_id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : { data: null, error: null };

    const vehicle: VehicleSummary | null = vehicleRes.data
      ? {
          id: vehicleRes.data.id,
          make: vehicleRes.data.make,
          model: vehicleRes.data.model,
          color: vehicleRes.data.color,
          plate: vehicleRes.data.plate,
          manufactureYear: vehicleRes.data.manufacture_year ?? null,
          seats: vehicleRes.data.seats,
          status: vehicleRes.data.status,
        }
      : null;

    const vehicleDocsRes = vehicle
      ? await supabase
          .from("vehicle_documents")
          .select("id, document_type, storage_path, version, status")
          .eq("vehicle_id", vehicle.id)
          .order("version", { ascending: false })
      : { data: null, error: null };

    const latestByType = new Map<
      string,
      {
        id: string;
        document_type: string;
        storage_path: string;
        status: string;
        bucket: "identity-documents" | "vehicle-documents";
      }
    >();
    for (const d of docsRes.data ?? []) {
      if (!latestByType.has(d.document_type)) {
        latestByType.set(d.document_type, {
          ...d,
          bucket: "identity-documents",
        });
      }
    }
    for (const d of vehicleDocsRes.data ?? []) {
      if (!latestByType.has(d.document_type)) {
        latestByType.set(d.document_type, {
          ...d,
          bucket: "vehicle-documents",
        });
      }
    }

    const docEntries = Array.from(latestByType.values());
    const signedUrls = await Promise.all(
      docEntries.map((d) =>
        supabase.storage.from(d.bucket).createSignedUrl(d.storage_path, 3600),
      ),
    );

    const documents: DocumentItem[] = docEntries.map((d, idx) => {
      const meta = DOC_LABELS[d.document_type] ?? {
        ar: d.document_type,
        en: d.document_type,
      };
      return {
        id: d.id,
        documentType: d.document_type,
        titleAr: meta.ar,
        titleEn: meta.en,
        signedUrl: signedUrls[idx]?.data?.signedUrl ?? null,
        status: d.status,
        isFace: Boolean(meta.isFace),
      };
    });

    const rawChecks = checksRes.data ?? [];
    const checks: CheckItem[] = rawChecks.map((c) => {
      const lbl = CHECK_LABELS[c.check_type] ?? {
        ar: c.check_type,
        en: c.check_type,
      };
      const pct =
        c.score !== null && c.score !== undefined
          ? Math.round(Number(c.score) * 100)
          : null;
      return {
        id: c.id,
        labelAr: pct !== null ? `${lbl.ar} (٪${toArabicDigits(pct)})` : lbl.ar,
        labelEn: pct !== null ? `${lbl.en} (${pct}%)` : lbl.en,
        result: c.result,
      };
    });

    if (vr.client_pose_challenge_completed_at) {
      checks.push({
        id: "pose-challenge",
        labelAr: "اجتياز اختبار حركة الرأس على الهاتف",
        labelEn: "On-device head-pose challenge completed",
        result: "passed",
      });
    }

    let extractedName = "—";
    let extractedNationalId = "—";
    let extractedDob = "—";
    for (const c of rawChecks) {
      const ef = (c.extracted_fields ?? {}) as Record<string, unknown>;
      if (typeof ef.full_name === "string" && ef.full_name)
        extractedName = ef.full_name;
      else if (typeof ef.name === "string" && ef.name) extractedName = ef.name;
      if (typeof ef.national_id === "string" && ef.national_id)
        extractedNationalId = ef.national_id;
      if (typeof ef.date_of_birth === "string" && ef.date_of_birth)
        extractedDob = ef.date_of_birth;
    }

    let autoBadgeAr = "بانتظار الفحص الآلي";
    let autoBadgeEn = "Pending auto check";
    let autoBadgeVariant: CaseDetails["autoBadgeVariant"] = "warning";

    if (rawChecks.some((c) => c.result === "failed")) {
      autoBadgeAr = "يوجد عدم تطابق";
      autoBadgeEn = "Mismatch detected";
      autoBadgeVariant = "danger";
    } else if (
      rawChecks.some(
        (c) => c.result === "needs_human_review" || c.result === "error",
      )
    ) {
      autoBadgeAr = "يحتاج مراجعة يدوية";
      autoBadgeEn = "Needs manual review";
      autoBadgeVariant = "warning";
    } else if (
      rawChecks.length > 0 &&
      rawChecks.every((c) => c.result === "passed")
    ) {
      autoBadgeAr = "كل البنود سليمة";
      autoBadgeEn = "All checks passed";
      autoBadgeVariant = "success";
    }

    let uiStatus: UiStatus = "review";
    if (vr.status === "approved") uiStatus = "approved";
    else if (vr.status === "rejected") uiStatus = "rejected";
    else if (vr.status === "needs_resubmission") uiStatus = "reupload";

    const formattedDob = privateRes.data?.date_of_birth
      ? new Date(privateRes.data.date_of_birth).toLocaleDateString(
          isAr ? "ar-EG" : "en-GB",
          { day: "numeric", month: "long", year: "numeric" },
        )
      : "—";

    setCurrentCase({
      id: vr.id,
      userId: vr.user_id,
      fullName:
        privateRes.data?.full_legal_name?.trim() ||
        profileRes.data?.name?.trim() ||
        (isAr ? "مستخدم" : "User"),
      role: vr.user_role === "driver" ? "driver" : "passenger",
      district: (() => {
        const rawCity =
          privateRes.data?.city?.trim() || profileRes.data?.city?.trim() || "";
        return rawCity
          ? formatCityName(rawCity, isAr)
          : isAr
            ? "غير محدد"
            : "Not specified";
      })(),
      submittedAt: vr.submitted_at,
      phone: profileRes.data?.phone?.trim() || "—",
      caseCode: vr.id.slice(0, 8).toUpperCase(),
      status: uiStatus,
      rawStatus: vr.status,
      autoBadgeAr,
      autoBadgeEn,
      autoBadgeVariant,
      checks,
      documents,
      vehicle,
      nationalId: privateRes.data?.national_id ?? "—",
      dob: formattedDob,
      extractedName,
      extractedNationalId,
      extractedDob,
      lastReviewerNote: reviewsRes.data?.[0]?.reviewer_notes ?? null,
    });

    setLoading(false);
  }, [id, isAr]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBanner(null);
      setReason("");
      setReasonError(false);
      void loadCase();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCase]);

  const statusMeta: Record<
    UiStatus,
    { labelAr: string; labelEn: string; pillClass: string }
  > = {
    review: {
      labelAr: "للمراجعة",
      labelEn: "For Review",
      pillClass: "bg-[#FEF3C7] text-[#B45309]",
    },
    approved: {
      labelAr: "معتمد",
      labelEn: "Approved",
      pillClass: "bg-[#DCFCE7] text-[#15803D]",
    },
    rejected: {
      labelAr: "مرفوض",
      labelEn: "Rejected",
      pillClass: "bg-[#FEE2E2] text-[#DC2626]",
    },
    reupload: {
      labelAr: "إعادة تصوير",
      labelEn: "Re-upload Requested",
      pillClass: "bg-[#FEF3C7] text-[#B45309]",
    },
  };

  const autoBadgeStyles: Record<CaseDetails["autoBadgeVariant"], string> = {
    success: "bg-[#DCFCE7] text-[#15803D]",
    warning: "bg-[#FEF3C7] text-[#B45309]",
    danger: "bg-[#FEE2E2] text-[#DC2626]",
  };

  const handleNavigateCase = (offset: -1 | 1) => {
    if (!currentCase || allIds.length <= 1) return;
    const idx = allIds.indexOf(currentCase.id);
    if (idx === -1) return;
    const nextIdx = (idx + offset + allIds.length) % allIds.length;
    navigate(`/review/${allIds[nextIdx]}`);
  };

  const handleDecision = async (
    action: "approved" | "reupload" | "rejected",
  ) => {
    if (!currentCase || submitting) return;

    if ((action === "rejected" || action === "reupload") && !reason.trim()) {
      setReasonError(true);
      return;
    }

    setReasonError(false);
    setSubmitting(true);
    setErrorMsg(null);

    const dbDecision =
      action === "approved"
        ? "approved"
        : action === "reupload"
          ? "needs_resubmission"
          : "rejected";

    const { error } = await supabase.rpc("review_verification_request", {
      p_request_id: currentCase.id,
      p_decision: dbDecision,
      p_notes: reason.trim() || null,
    });

    if (error) {
      setSubmitting(false);
      setErrorMsg(error.message);
      return;
    }

    let vehicleErrorMsg: string | null = null;
    if (currentCase.vehicle && currentCase.vehicle.status === "submitted") {
      const { error: vError } = await supabase.rpc("review_vehicle", {
        p_vehicle_id: currentCase.vehicle.id,
        p_decision: dbDecision,
        p_notes: reason.trim() || null,
      });
      if (vError) {
        vehicleErrorMsg = vError.message;
      }
    }

    setSubmitting(false);

    if (vehicleErrorMsg) {
      setErrorMsg(
        isAr
          ? `تم حفظ قرار الحساب لكن تعذر تحديث حالة السيارة: ${vehicleErrorMsg}`
          : `Account decision saved, but vehicle review failed: ${vehicleErrorMsg}`,
      );
    }

    if (action === "approved") {
      setBanner({
        status: "approved",
        messageAr:
          currentCase.vehicle?.status === "submitted" && !vehicleErrorMsg
            ? "تم اعتماد الحساب والسيارة بنجاح وتسجيل القرار في سجل المراجعة."
            : "تم اعتماد الحساب بنجاح وتسجيل القرار في سجل المراجعة.",
        messageEn:
          currentCase.vehicle?.status === "submitted" && !vehicleErrorMsg
            ? "Account and vehicle approved and logged in the audit trail."
            : "Account approved and logged in the audit trail.",
      });
    } else if (action === "reupload") {
      setBanner({
        status: "reupload",
        messageAr: `تم إرسال طلب إعادة تصوير (${reason.trim()}).`,
        messageEn: `Re-upload request sent (${reason.trim()}).`,
      });
    } else {
      setBanner({
        status: "rejected",
        messageAr: `تم رفض الطلب (${reason.trim()}).`,
        messageEn: `Application rejected (${reason.trim()}).`,
      });
    }

    await loadCase();
  };

  const handleVehicleDecision = async (
    action: "approved" | "reupload" | "rejected",
  ) => {
    if (!currentCase?.vehicle || submitting) return;

    if ((action === "rejected" || action === "reupload") && !reason.trim()) {
      setReasonError(true);
      return;
    }

    setReasonError(false);
    setSubmitting(true);
    setErrorMsg(null);

    const dbDecision =
      action === "approved"
        ? "approved"
        : action === "reupload"
          ? "needs_resubmission"
          : "rejected";

    const { error } = await supabase.rpc("review_vehicle", {
      p_vehicle_id: currentCase.vehicle.id,
      p_decision: dbDecision,
      p_notes: reason.trim() || null,
    });

    setSubmitting(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setBanner({
      status: action,
      messageAr:
        action === "approved"
          ? "تم اعتماد السيارة بنجاح."
          : action === "reupload"
            ? `تم طلب إعادة تصوير مستندات السيارة (${reason.trim()}).`
            : `تم رفض السيارة (${reason.trim()}).`,
      messageEn:
        action === "approved"
          ? "Vehicle approved successfully."
          : action === "reupload"
            ? `Vehicle re-upload requested (${reason.trim()}).`
            : `Vehicle rejected (${reason.trim()}).`,
    });

    await loadCase();
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-xs text-slate-400">
        {isAr
          ? "جاري تحميل بيانات الطلب والمستندات..."
          : "Loading case & documents..."}
      </div>
    );
  }

  if (!currentCase) {
    return (
      <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center space-y-3">
        <p className="text-sm font-bold text-[#0B1736]">
          {isAr
            ? "لا توجد طلبات مراجعة متاحة حالياً"
            : "No verification cases found"}
        </p>
        <Link
          to="/queue"
          className="inline-block text-xs font-bold text-[#1D4ED8] hover:underline"
        >
          {isAr ? "العودة إلى قائمة الطلبات" : "Back to Review Queue"}
        </Link>
      </div>
    );
  }

  const st = statusMeta[currentCase.status];
  const canTakeAction =
    currentCase.rawStatus === "submitted" ||
    currentCase.rawStatus === "in_review";

  const docByType = new Map(
    currentCase.documents.map((d) => [d.documentType, d]),
  );

  const idDocs = ["national_id_front", "national_id_back"]
    .map((key) => docByType.get(key))
    .filter((d): d is DocumentItem => Boolean(d));

  const faceRight =
    docByType.get("face_scan_right") ?? docByType.get("face_right");
  const faceFront =
    docByType.get("face_scan_front") ??
    docByType.get("face_front") ??
    docByType.get("face_scan");
  const faceLeft =
    docByType.get("face_scan_left") ?? docByType.get("face_left");
  const faceDocs = [faceRight, faceFront, faceLeft].filter(
    (d): d is DocumentItem => Boolean(d),
  );

  const licenseDocs = ["driver_license_front", "driver_license_back"]
    .map((key) => docByType.get(key))
    .filter((d): d is DocumentItem => Boolean(d));

  const vehicleDocs = [
    "vehicle_exterior_front",
    "vehicle_exterior_right",
    "vehicle_exterior_left",
    "vehicle_exterior_rear",
    "vehicle_front",
    "vehicle_right",
    "vehicle_left",
    "vehicle_rear",
    "vehicle_license_front",
    "vehicle_license_back",
  ]
    .map((key) => docByType.get(key))
    .filter((d): d is DocumentItem => Boolean(d));

  const renderedIds = new Set([
    ...idDocs.map((d) => d.id),
    ...faceDocs.map((d) => d.id),
    ...licenseDocs.map((d) => d.id),
    ...vehicleDocs.map((d) => d.id),
  ]);
  const extraDocs = currentCase.documents.filter((d) => !renderedIds.has(d.id));

  const renderDocCard = (
    doc: DocumentItem,
    aspectClass: string,
    fitClass: string,
  ) => {
    const Icon = doc.isFace ? ScanFace : IdCard;
    return (
      <div key={doc.id} className="flex flex-col">
        <div
          onClick={() => {
            setZoom(1);
            setPreviewDoc(doc);
          }}
          className={`${aspectClass} w-full rounded-2xl bg-[#ECEEF2] hover:bg-[#E2E6EC] transition-colors overflow-hidden flex flex-col items-center justify-center gap-2 text-slate-400 cursor-pointer select-none relative`}
        >
          {doc.signedUrl ? (
            <img
              src={doc.signedUrl}
              alt={isAr ? doc.titleAr : doc.titleEn}
              className={`w-full h-full ${fitClass}`}
            />
          ) : (
            <>
              <Icon className="w-6 h-6 text-slate-400 stroke-[1.75]" />
              <span className="text-[11px] font-medium text-slate-400">
                {isAr ? "تعذر تحميل الصورة" : "Image unavailable"}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center justify-between pt-2.5 px-0.5">
          <span className="text-xs font-bold text-[#0B1736]">
            {isAr ? doc.titleAr : doc.titleEn}
          </span>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPreviewDoc(doc);
            }}
            className="text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
          >
            {isAr ? "تكبير" : "Enlarge"}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 text-xs text-slate-400">
        <Link to="/queue" className="hover:text-[#0B1736] transition-colors">
          {isAr ? "طلبات المراجعة" : "Review Queue"}
        </Link>
        <span>›</span>
        <span className="text-slate-600 font-medium">
          {currentCase.fullName}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1736]">
            {currentCase.fullName}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? `${currentCase.role === "driver" ? "سائق" : "راكب"} • ${currentCase.district} • وصل ${formatRelativeTime(currentCase.submittedAt, true)} • موبايل ${toArabicDigits(currentCase.phone)} • الحالة #${currentCase.caseCode}`
              : `${currentCase.role === "driver" ? "Driver" : "Passenger"} • ${currentCase.district} • Arrived ${formatRelativeTime(currentCase.submittedAt, false)} • Mobile ${currentCase.phone} • Case #${currentCase.caseCode}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
              currentCase.role === "driver"
                ? "bg-[#EEF2FF] text-[#3730A3]"
                : "bg-[#F1F5F9] text-slate-600"
            }`}
          >
            {currentCase.role === "driver"
              ? isAr
                ? "سائق"
                : "Driver"
              : isAr
                ? "راكب"
                : "Passenger"}
          </span>

          <span
            className={`px-3 py-1 rounded-full text-[11px] font-semibold ${st.pillClass}`}
          >
            {isAr ? st.labelAr : st.labelEn}
          </span>

          <button
            type="button"
            disabled={allIds.length <= 1}
            onClick={() => handleNavigateCase(-1)}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200/90 text-xs font-bold text-[#0B1736] hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isAr ? "السابق" : "Previous"}
          </button>

          <button
            type="button"
            disabled={allIds.length <= 1}
            onClick={() => handleNavigateCase(1)}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200/90 text-xs font-bold text-[#0B1736] hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isAr ? "التالي" : "Next"}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {banner && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-between ${
            banner.status === "approved"
              ? "bg-[#DCFCE7] text-[#15803D]"
              : banner.status === "reupload"
                ? "bg-[#FEF3C7] text-[#B45309]"
                : "bg-[#FEE2E2] text-[#DC2626]"
          }`}
        >
          <span>{isAr ? banner.messageAr : banner.messageEn}</span>
        </div>
      )}

      {currentCase.lastReviewerNote && !banner && (
        <div className="rounded-2xl bg-slate-100 px-4 py-3 text-xs text-slate-700">
          <span className="font-bold">
            {isAr ? "ملاحظة المراجع السابقة: " : "Previous reviewer note: "}
          </span>
          {currentCase.lastReviewerNote}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-5">
          <h2 className="text-sm font-bold text-[#0B1736]">
            {isAr ? "المستندات" : "Documents"}
          </h2>

          {currentCase.documents.length === 0 ? (
            <div className="min-h-[260px] rounded-2xl bg-[#F8FAFC] flex items-center justify-center text-xs text-slate-400">
              {isAr
                ? "لا توجد مستندات مرفوعة لهذا الطلب"
                : "No documents uploaded for this request"}
            </div>
          ) : (
            <div className="space-y-5">
              {idDocs.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {idDocs.map((doc) =>
                    renderDocCard(doc, "aspect-[1.6/1]", "object-contain"),
                  )}
                </div>
              )}

              {faceDocs.length > 0 && (
                <div
                  className={`grid grid-cols-1 ${
                    faceDocs.length === 3
                      ? "sm:grid-cols-3"
                      : faceDocs.length === 2
                        ? "sm:grid-cols-2"
                        : "sm:grid-cols-1 max-w-xs mx-auto"
                  } gap-4`}
                >
                  {faceDocs.map((doc) =>
                    renderDocCard(doc, "aspect-[3/4]", "object-cover"),
                  )}
                </div>
              )}

              {licenseDocs.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  {licenseDocs.map((doc) =>
                    renderDocCard(doc, "aspect-[1.6/1]", "object-contain"),
                  )}
                </div>
              )}

              {vehicleDocs.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  {vehicleDocs.map((doc) =>
                    renderDocCard(
                      doc,
                      "aspect-[1.6/1]",
                      doc.documentType.startsWith("vehicle_license_")
                        ? "object-contain"
                        : "object-cover",
                    ),
                  )}
                </div>
              )}
              {extraDocs.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  {extraDocs.map((doc) =>
                    renderDocCard(doc, "aspect-[1.6/1]", "object-contain"),
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-bold text-[#0B1736]">
                {isAr ? "الفحص الآلي" : "Automated Check"}
              </h2>
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                  autoBadgeStyles[currentCase.autoBadgeVariant]
                }`}
              >
                {isAr ? currentCase.autoBadgeAr : currentCase.autoBadgeEn}
              </span>
            </div>

            {currentCase.checks.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                {isAr
                  ? "لم يتم تسجيل نتائج فحص آلي لهذا الطلب بعد."
                  : "No automated check results recorded yet."}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {currentCase.checks.map((chk) => {
                  const isPassed = chk.result === "passed";
                  const isFailed = chk.result === "failed";
                  return (
                    <div
                      key={chk.id}
                      className="py-2.5 first:pt-1 last:pb-0.5 flex items-center gap-2.5"
                    >
                      {isPassed ? (
                        <span className="w-4 h-4 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      ) : isFailed ? (
                        <span className="w-4 h-4 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
                          <X className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      ) : (
                        <span className="w-4 h-4 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                          {chk.result === "pending" ? (
                            <Clock className="w-2.5 h-2.5 stroke-[2.5]" />
                          ) : (
                            <AlertCircle className="w-2.5 h-2.5 stroke-[2.5]" />
                          )}
                        </span>
                      )}
                      <span className="text-xs text-slate-600">
                        {isAr ? chk.labelAr : chk.labelEn}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex-1">
            <h2 className="text-sm font-bold text-[#0B1736] mb-3.5">
              {isAr ? "مقارنة البيانات" : "Data Comparison"}
            </h2>

            <div className="overflow-hidden rounded-xl border border-slate-100">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] text-slate-400 border-b border-slate-100">
                    <th className="py-2.5 px-3 text-start font-medium">
                      {isAr ? "البند" : "Field"}
                    </th>
                    <th className="py-2.5 px-3 text-center font-medium">
                      {isAr ? "البيانات المسجلة" : "Submitted Data"}
                    </th>
                    <th className="py-2.5 px-3 text-end font-medium">
                      {isAr ? "استخراج OCR" : "OCR Extracted"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 px-3 text-start font-bold text-[#0B1736]">
                      {isAr ? "الاسم" : "Name"}
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-600">
                      {currentCase.fullName}
                    </td>
                    <td className="py-2.5 px-3 text-end text-slate-600">
                      {currentCase.extractedName}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-start font-bold text-[#0B1736]">
                      {isAr ? "الرقم القومي" : "National ID"}
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-600">
                      {isAr
                        ? toArabicDigits(currentCase.nationalId)
                        : currentCase.nationalId}
                    </td>
                    <td className="py-2.5 px-3 text-end text-slate-500">
                      {isAr
                        ? toArabicDigits(currentCase.extractedNationalId)
                        : currentCase.extractedNationalId}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-start font-bold text-[#0B1736]">
                      {isAr ? "تاريخ الميلاد" : "Birth Date"}
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-600">
                      {currentCase.dob}
                    </td>
                    <td className="py-2.5 px-3 text-end text-slate-600">
                      {currentCase.extractedDob}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {currentCase.role === "driver" && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <h2 className="text-sm font-bold text-[#0B1736]">
                  {isAr ? "بيانات السيارة" : "Vehicle Details"}
                </h2>
                {currentCase.vehicle && (
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                      (
                        VEHICLE_STATUS_META[currentCase.vehicle.status] ??
                        VEHICLE_STATUS_META.draft
                      ).pillClass
                    }`}
                  >
                    {isAr
                      ? (
                          VEHICLE_STATUS_META[currentCase.vehicle.status] ??
                          VEHICLE_STATUS_META.draft
                        ).ar
                      : (
                          VEHICLE_STATUS_META[currentCase.vehicle.status] ??
                          VEHICLE_STATUS_META.draft
                        ).en}
                  </span>
                )}
              </div>

              {!currentCase.vehicle ? (
                <p className="text-xs text-slate-400 py-1">
                  {isAr
                    ? "لا توجد سيارة مسجلة لهذا السائق بعد."
                    : "No vehicle registered for this driver yet."}
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-xl border border-slate-100">
                    <table className="w-full text-xs">
                      <tbody className="divide-y divide-slate-100">
                        <tr>
                          <td className="py-2.5 px-3 text-start font-bold text-[#0B1736]">
                            {isAr ? "الماركة والموديل" : "Make & Model"}
                          </td>
                          <td className="py-2.5 px-3 text-end text-slate-600">
                            {currentCase.vehicle.make}{" "}
                            {currentCase.vehicle.model}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 text-start font-bold text-[#0B1736]">
                            {isAr ? "اللون" : "Color"}
                          </td>
                          <td className="py-2.5 px-3 text-end text-slate-600">
                            {currentCase.vehicle.color}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 text-start font-bold text-[#0B1736]">
                            {isAr ? "رقم اللوحة" : "Plate Number"}
                          </td>
                          <td className="py-2.5 px-3 text-end text-slate-600">
                            {currentCase.vehicle.plate}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 text-start font-bold text-[#0B1736]">
                            {isAr ? "عدد المقاعد" : "Seats"}
                          </td>
                          <td className="py-2.5 px-3 text-end text-slate-600">
                            {isAr
                              ? toArabicDigits(currentCase.vehicle.seats)
                              : currentCase.vehicle.seats}
                          </td>
                        </tr>
                        {currentCase.vehicle.manufactureYear !== null && (
                          <tr>
                            <td className="py-2.5 px-3 text-start font-bold text-[#0B1736]">
                              {isAr ? "سنة الصنع" : "Year"}
                            </td>
                            <td className="py-2.5 px-3 text-end text-slate-600">
                              {isAr
                                ? toArabicDigits(
                                    currentCase.vehicle.manufactureYear,
                                  )
                                : currentCase.vehicle.manufactureYear}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {!canTakeAction &&
                    currentCase.vehicle.status === "submitted" && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleVehicleDecision("rejected")}
                          className="px-4 py-2 rounded-xl bg-white border border-[#FCA5A5] text-xs font-bold text-[#DC2626] hover:bg-red-50 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          {isAr ? "رفض السيارة" : "Reject Vehicle"}
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleVehicleDecision("reupload")}
                          className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0B1736] hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          {isAr ? "إعادة تصوير السيارة" : "Re-upload Vehicle"}
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleVehicleDecision("approved")}
                          className="px-5 py-2 rounded-xl bg-[#0B1736] hover:bg-[#142759] text-xs font-bold text-white disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          {isAr ? "اعتماد السيارة" : "Approve Vehicle"}
                        </button>
                      </div>
                    )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="flex-1">
          <input
            type="text"
            disabled={!canTakeAction || submitting}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (reasonError) setReasonError(false);
            }}
            placeholder={
              !canTakeAction
                ? isAr
                  ? "تم اتخاذ قرار نهائي لهذه الحالة"
                  : "A decision has already been recorded for this case"
                : reasonError
                  ? isAr
                    ? "يرجى إدخال سبب القرار أولاً لإتمام الرفض أو إعادة التصوير"
                    : "Please enter a decision reason first"
                  : isAr
                    ? "سبب القرار (مطلوب عند الرفض أو إعادة التصوير)"
                    : "Decision reason (required for rejection or re-upload)"
            }
            className={`w-full rounded-xl border px-4 py-2.5 text-xs outline-none transition-colors disabled:bg-slate-50 disabled:text-slate-400 ${
              reasonError
                ? "border-[#DC2626] bg-red-50/40 placeholder:text-[#DC2626]"
                : "border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-[#0B1736]/40"
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!canTakeAction || submitting}
            onClick={() => handleDecision("rejected")}
            className="px-5 py-2.5 rounded-xl bg-white border border-[#FCA5A5] text-xs font-bold text-[#DC2626] hover:bg-red-50 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isAr ? "رفض" : "Reject"}
          </button>

          <button
            type="button"
            disabled={!canTakeAction || submitting}
            onClick={() => handleDecision("reupload")}
            className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0B1736] hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isAr ? "طلب إعادة تصوير" : "Request Re-upload"}
          </button>

          <button
            type="button"
            disabled={!canTakeAction || submitting}
            onClick={() => handleDecision("approved")}
            className="px-6 py-2.5 rounded-xl bg-[#0B1736] hover:bg-[#142759] text-xs font-bold text-white disabled:opacity-40 transition-colors cursor-pointer"
          >
            {submitting
              ? isAr
                ? "جاري الحفظ..."
                : "Saving..."
              : isAr
                ? "اعتماد لمدة ١٢ شهرًا"
                : "Approve for 12 Months"}
          </button>
        </div>
      </div>

      {previewDoc && (
        <div
          onClick={() => setPreviewDoc(null)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-3xl p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B1736]">
                {isAr ? previewDoc.titleAr : previewDoc.titleEn} —{" "}
                {currentCase.fullName}
              </h3>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))
                  }
                  className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))
                  }
                  className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="h-[440px] rounded-2xl bg-[#ECEEF2] overflow-auto flex items-center justify-center">
              {previewDoc.signedUrl ? (
                <img
                  src={previewDoc.signedUrl}
                  alt={isAr ? previewDoc.titleAr : previewDoc.titleEn}
                  style={{ transform: `scale(${zoom})` }}
                  className="max-h-full max-w-full object-contain transition-transform"
                />
              ) : (
                <div className="flex flex-col items-center gap-3 text-slate-500">
                  {previewDoc.isFace ? (
                    <ScanFace className="w-14 h-14 stroke-[1.5]" />
                  ) : (
                    <IdCard className="w-14 h-14 stroke-[1.5]" />
                  )}
                  <span className="text-xs font-semibold">
                    {isAr ? "الصورة غير متوفرة" : "Image unavailable"}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
