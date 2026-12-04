import { Search, Bell, Globe } from "lucide-react";
import { useLanguage } from "../../i18n/LanguageContext";

export function Topbar() {
  const { lang, toggleLang } = useLanguage();
  const isAr = lang === "ar";

  const todayLabel = new Intl.DateTimeFormat(isAr ? "ar-EG" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <header className="h-16 bg-white border-b border-slate-100 px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="relative w-full max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
        <input
          type="text"
          placeholder={
            isAr
              ? "ابحث باسم أو رقم قومي أو رقم رحلة"
              : "Search by name, national ID, or trip ID"
          }
          className="w-full bg-[#F4F6FA] text-xs text-slate-800 placeholder:text-slate-400 rounded-xl ps-10 pe-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0B1736]/10"
        />
      </div>

      <div className="flex items-center gap-3">
        <span className="text-xs text-slate-400 hidden sm:inline">
          {todayLabel}
        </span>

        <button
          type="button"
          onClick={toggleLang}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-slate-400" />
          <span>{isAr ? "English" : "عربي"}</span>
        </button>

        <button
          type="button"
          className="relative w-9 h-9 rounded-full bg-[#F4F6FA] flex items-center justify-center text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          <span className="w-2 h-2 rounded-full bg-[#F59E0B] absolute top-2 end-2.5" />
        </button>
      </div>
    </header>
  );
}
