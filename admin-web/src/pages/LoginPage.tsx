import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Lock, Globe, ShieldCheck, AlertCircle } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../context/AuthContext";
import appLogo from "../assets/app-logo.png";

export default function LoginPage() {
  const { lang, toggleLang } = useLanguage();
  const { user, role, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const isAr = lang === "ar";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!loading && user && role) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      await signIn(email, password);
      navigate("/", { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "UNAUTHORIZED_STAFF") {
        setErrorMsg(
          isAr
            ? "هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة."
            : "This account is not authorized to access the admin dashboard.",
        );
      } else if (message.toLowerCase().includes("invalid login credentials")) {
        setErrorMsg(
          isAr
            ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
            : "Invalid email or password.",
        );
      } else {
        setErrorMsg(
          isAr
            ? "تعذر تسجيل الدخول، تأكد من الاتصال وحاول مرة أخرى."
            : message || "Sign in failed. Please try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col lg:flex-row">
      <div className="lg:w-[58%] flex">
        <div className="w-full bg-[#0B1736] text-white px-8 py-10 sm:px-14 sm:py-12 flex flex-col justify-between min-h-[340px]">
          <div className="flex justify-start">
            <img
              src={appLogo}
              alt="On The Road"
              className="h-16 w-auto object-contain rounded-xl"
            />
          </div>

          <div className="max-w-lg my-auto py-12 text-start">
            <h2 className="text-3xl sm:text-[38px] font-bold leading-[1.35] tracking-tight">
              {isAr ? (
                <>
                  مركز التحقق من الهوية
                  <br />
                  واعتماد حسابات السائقين والركاب.
                </>
              ) : (
                <>
                  Identity Verification Center
                  <br />
                  &amp; Driver/Passenger Approvals
                </>
              )}
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-300/90 mt-4 leading-relaxed max-w-md">
              {isAr
                ? "تخضع الطلبات للفحص الآلي أولاً، ثم تُحال إليك لاتخاذ القرار النهائي، مع تسجيل كل إجراء في سجل النظام باسمك."
                : "Requests undergo automated screening first, then route to you for the final decision, with every action logged under your name."}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              {isAr
                ? "إدارة المرور • محافظة الدقهلية"
                : "Traffic Department • Dakahlia Governorate"}
            </span>
          </div>
        </div>
      </div>

      <div className="lg:w-[42%] flex flex-col justify-between px-6 py-8 sm:px-14 lg:px-16">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleLang}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-slate-400" />
            <span>{isAr ? "English" : "عربي"}</span>
          </button>
        </div>

        <div className="w-full max-w-sm mx-auto my-auto py-8">
          <h1 className="text-[26px] font-bold text-[#0B1736] text-start">
            {isAr ? "تسجيل دخول الموظفين" : "Staff Sign In"}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 text-start">
            {isAr
              ? "سجّل الدخول لمتابعة ومراجعة طلبات التوثيق."
              : "Sign in to follow up and review verification requests."}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-2 text-start">
                {isAr ? "البريد الإلكتروني" : "Official Email"}
              </label>
              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="k.elazab45@gmail.com"
                required
                disabled={submitting}
                className={`w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#0B1736] outline-none focus:border-[#0B1736] focus:ring-2 focus:ring-[#0B1736]/10 disabled:opacity-60 ${
                  isAr ? "text-right" : "text-left"
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-2 text-start">
                {isAr ? "كلمة المرور" : "Password"}
              </label>
              <div className="relative">
                <input
                  type="password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  required
                  disabled={submitting}
                  className={`w-full rounded-xl border border-slate-200 bg-white py-3 text-sm text-[#0B1736] outline-none focus:border-[#0B1736] focus:ring-2 focus:ring-[#0B1736]/10 disabled:opacity-60 ${
                    isAr ? "text-right pe-4 ps-10" : "text-left ps-4 pe-10"
                  }`}
                />
                <Lock className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 end-3.5 pointer-events-none" />
              </div>
            </div>

            {errorMsg ? (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            ) : (
              <div className="rounded-xl bg-[#EEF2FF] px-4 py-3 text-xs text-[#1E3A8A] text-center font-medium">
                {isAr
                  ? "الدخول مقتصر على حسابات الإدارة والمراجعين المعتمدين فقط."
                  : "Access is restricted to authorized administrators and reviewers only."}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#0B1736] hover:bg-[#142759] disabled:opacity-60 text-white font-semibold py-3.5 rounded-xl text-sm transition-colors cursor-pointer"
            >
              {submitting
                ? isAr
                  ? "جاري تسجيل الدخول..."
                  : "Signing in..."
                : isAr
                  ? "دخول"
                  : "Sign In"}
            </button>
          </form>

          <p className="text-xs text-slate-500 text-center mt-5">
            {isAr
              ? "نسيت كلمة المرور؟ تواصل مع مسؤول النظام"
              : "Forgot password? Contact system administrator"}
          </p>
        </div>

        <div className="h-4" />
      </div>
    </div>
  );
}
