import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Settings,
  ShieldAlert,
  X,
} from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

interface AppSettingRow {
  key: string;
  value: unknown;
  description: string;
  is_public: boolean;
  updated_at: string;
}

const SETTING_LABELS: Record<string, { ar: string; en: string }> = {
  booking_approval_mode: {
    ar: "وضع الموافقة على الحجز",
    en: "Booking Approval Mode",
  },
  booking_pending_ttl_minutes: {
    ar: "مهلة انتهاء طلب الحجز (دقائق)",
    en: "Pending Booking Expiry (minutes)",
  },
  payment_mode: {
    ar: "وضع الدفع",
    en: "Payment Mode",
  },
  boarding_confirmation_mode: {
    ar: "تأكيد صعود الراكب",
    en: "Boarding Confirmation Mode",
  },
  trip_completion_grace_minutes: {
    ar: "فترة السماح لإتمام الرحلة (دقائق)",
    en: "Trip Completion Grace Period (minutes)",
  },
  seat_allocation_mode: {
    ar: "نظام تخصيص المقاعد",
    en: "Seat Allocation Mode",
  },
  location_retention_days: {
    ar: "مدة الاحتفاظ بسجل المواقع (أيام)",
    en: "Location History Retention (days)",
  },
  identity_document_retention_months_after_closure: {
    ar: "مدة الاحتفاظ بمستندات الهوية بعد إغلاق الحساب (شهور)",
    en: "ID Document Retention After Closure (months)",
  },
  chat_retention_days_after_trip: {
    ar: "مدة إتاحة المحادثة بعد انتهاء الرحلة (أيام)",
    en: "Chat Availability After Trip (days)",
  },
};

export default function SettingsPage() {
  const { lang } = useLanguage();
  const { role } = useAuth();
  const isAr = lang === "ar";
  const isAdmin = role === "admin";

  const [settings, setSettings] = useState<AppSettingRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const { data, error } = await supabase
      .from("app_settings")
      .select("key, value, description, is_public, updated_at")
      .order("key", { ascending: true });

    if (error) {
      setErrorMsg(error.message);
      setSettings([]);
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as AppSettingRow[];
    const initialDrafts: Record<string, string> = {};
    for (const row of rows) {
      initialDrafts[row.key] =
        typeof row.value === "object" && row.value !== null
          ? JSON.stringify(row.value)
          : String(row.value ?? "");
    }

    setSettings(rows);
    setDrafts(initialDrafts);
    setLoading(false);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadSettings();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadSettings]);

  const handleSave = async (row: AppSettingRow) => {
    if (!isAdmin || savingKey) return;

    const rawDraft = (drafts[row.key] ?? "").trim();
    const originalType = typeof row.value;
    let typedValue: unknown;

    if (originalType === "number") {
      const parsed = Number(rawDraft);
      if (!Number.isFinite(parsed)) {
        setBanner({
          type: "error",
          text: isAr
            ? "يرجى إدخال رقم صحيح لهذا الإعداد."
            : "Please enter a valid number for this setting.",
        });
        return;
      }
      typedValue = parsed;
    } else if (originalType === "boolean") {
      if (rawDraft !== "true" && rawDraft !== "false") {
        setBanner({
          type: "error",
          text: isAr
            ? "القيمة يجب أن تكون true أو false."
            : "Value must be true or false.",
        });
        return;
      }
      typedValue = rawDraft === "true";
    } else if (originalType === "object" && row.value !== null) {
      try {
        typedValue = JSON.parse(rawDraft);
      } catch {
        setBanner({
          type: "error",
          text: isAr ? "صيغة JSON غير صالحة." : "Invalid JSON format.",
        });
        return;
      }
    } else {
      if (!rawDraft) {
        setBanner({
          type: "error",
          text: isAr ? "لا يمكن ترك القيمة فارغة." : "Value cannot be empty.",
        });
        return;
      }
      typedValue = rawDraft;
    }

    setSavingKey(row.key);
    setBanner(null);

    const { error } = await supabase.rpc("set_app_setting", {
      p_key: row.key,
      p_value: typedValue,
    });

    setSavingKey(null);

    if (error) {
      setBanner({ type: "error", text: error.message });
      return;
    }

    setBanner({
      type: "success",
      text: isAr
        ? `تم حفظ الإعداد (${SETTING_LABELS[row.key]?.ar ?? row.key}) بنجاح.`
        : `Saved setting (${SETTING_LABELS[row.key]?.en ?? row.key}) successfully.`,
    });
    void loadSettings();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0B1736]">
            {isAr ? "إعدادات النظام العامة" : "System Settings"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAr
              ? "إدارة قواعد التشغيل، مهلات الحجز، وسياسات الاحتفاظ بالبيانات والمستندات."
              : "Configure operational rules, booking expirations, and data retention policies."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadSettings()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{isAr ? "تحديث" : "Refresh"}</span>
        </button>
      </div>

      {/* Role notice */}
      {!isAdmin && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3 text-xs text-amber-900">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
          <span>
            {isAr
              ? "عرض للقراءة فقط: تعديل إعدادات النظام العامة متاح لمدير النظام (Administrator) فقط."
              : "Read-only view: Updating system settings requires the Administrator role."}
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`rounded-2xl p-4 border flex items-center justify-between gap-3 text-xs font-medium ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-1 hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-100 py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin text-[#0B1736]" />
          <span>{isAr ? "جاري تحميل الإعدادات..." : "Loading settings..."}</span>
        </div>
      ) : settings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 py-16 text-center space-y-2">
          <Settings className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-600">
            {isAr ? "لا توجد إعدادات مسجلة" : "No system settings found"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {settings.map((row) => {
            const label = SETTING_LABELS[row.key]
              ? isAr
                ? SETTING_LABELS[row.key].ar
                : SETTING_LABELS[row.key].en
              : row.key;

            const currentValStr =
              typeof row.value === "object" && row.value !== null
                ? JSON.stringify(row.value)
                : String(row.value ?? "");
            const isDirty = (drafts[row.key] ?? "") !== currentValStr;
            const isSaving = savingKey === row.key;
            const valueType = typeof row.value;

            return (
              <div
                key={row.key}
                className="bg-white rounded-2xl border border-slate-100 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#0B1736]">
                      {label}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        row.is_public
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {row.is_public ? (
                        <Globe className="w-3 h-3" />
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                      {row.is_public
                        ? isAr
                          ? "عام"
                          : "Public"
                        : isAr
                          ? "داخلي"
                          : "Internal"}
                    </span>
                  </div>

                  <p className="text-[11px] font-mono text-slate-400">
                    {row.key} ({valueType})
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {row.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  {valueType === "boolean" ? (
                    <select
                      value={drafts[row.key] ?? "false"}
                      disabled={!isAdmin || isSaving}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [row.key]: e.target.value,
                        }))
                      }
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#0B1736] disabled:bg-slate-50"
                    >
                      <option value="true">true</option>
                      <option value="false">false</option>
                    </select>
                  ) : (
                    <input
                      type={valueType === "number" ? "number" : "text"}
                      value={drafts[row.key] ?? ""}
                      disabled={!isAdmin || isSaving}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [row.key]: e.target.value,
                        }))
                      }
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#0B1736] disabled:bg-slate-50"
                    />
                  )}

                  {isAdmin && (
                    <button
                      type="button"
                      disabled={!isDirty || isSaving}
                      onClick={() => void handleSave(row)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1736] text-white text-xs font-semibold hover:bg-[#142552] disabled:opacity-40 cursor-pointer"
                    >
                      {isSaving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>{isAr ? "حفظ" : "Save"}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
