import { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutGrid,
  ClipboardCheck,
  UserCheck,
  Users,
  Route as RouteIcon,
  MapPin,
  AlertTriangle,
  SlidersHorizontal,
  CreditCard,
  UserX,
  Settings,
  FileText,
  LogOut,
} from "lucide-react";
import { useLanguage } from "../../i18n/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";
import appLogo from "../../assets/app-logo.png";

export function Sidebar() {
  const { lang } = useLanguage();
  const { user, role, profileName, signOut } = useAuth();
  const navigate = useNavigate();
  const isAr = lang === "ar";

  const [pendingQueueCount, setPendingQueueCount] = useState<number>(0);
  const [openReportsCount, setOpenReportsCount] = useState<number>(0);
  const [pendingDeletionsCount, setPendingDeletionsCount] = useState<number>(0);

  const loadCounts = useCallback(async () => {
    const [queueRes, reportsRes, emergenciesRes, ticketsRes, deletionsRes] =
      await Promise.all([
        supabase
          .from("verification_requests")
          .select("id", { count: "exact", head: true })
          .in("status", ["submitted", "in_review"]),
        supabase
          .from("reports")
          .select("id", { count: "exact", head: true })
          .in("status", ["open", "under_review"]),
        supabase
          .from("emergency_incidents")
          .select("id", { count: "exact", head: true })
          .in("status", ["open", "acknowledged"]),
        supabase
          .from("support_tickets")
          .select("id", { count: "exact", head: true })
          .not("status", "in", "(resolved,closed)"),
        supabase
          .from("account_deletion_requests")
          .select("id", { count: "exact", head: true })
          .eq("status", "requested"),
      ]);

    setPendingQueueCount(queueRes.count ?? 0);
    setOpenReportsCount(
      (reportsRes.count ?? 0) +
        (emergenciesRes.count ?? 0) +
        (ticketsRes.count ?? 0),
    );
    setPendingDeletionsCount(deletionsRes.count ?? 0);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadCounts();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadCounts]);

  useEffect(() => {
    const channel = supabase
      .channel("sidebar-badges-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "verification_requests" },
        () => {
          loadCounts();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reports" },
        () => {
          loadCounts();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "emergency_incidents" },
        () => {
          loadCounts();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_tickets" },
        () => {
          loadCounts();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadCounts]);

  const displayName =
    profileName?.trim() ||
    user?.email?.split("@")[0] ||
    (isAr ? "موظف الإدارة" : "Staff Member");

  const roleLabel =
    role === "admin"
      ? isAr
        ? "مدير النظام"
        : "Administrator"
      : isAr
        ? "مراجع أول"
        : "Senior Reviewer";

  const initialChar = displayName.charAt(0).toUpperCase();

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const navItems = [
    {
      to: "/",
      label: isAr ? "نظرة عامة" : "Overview",
      icon: LayoutGrid,
    },
    {
      to: "/queue",
      label: isAr ? "طلبات المراجعة" : "Review Queue",
      icon: ClipboardCheck,
      badge:
        pendingQueueCount > 0
          ? pendingQueueCount.toLocaleString(isAr ? "ar-EG" : "en-US")
          : undefined,
    },
    {
      to: "/drivers",
      label: isAr ? "السائقون المعتمدون" : "Verified Drivers",
      icon: UserCheck,
    },
    {
      to: "/passengers",
      label: isAr ? "الركاب والتقييمات" : "Passengers & Reviews",
      icon: Users,
    },
    {
      to: "/trips",
      label: isAr ? "الرحلات" : "Trips",
      icon: RouteIcon,
    },
    {
      to: "/locations",
      label: isAr ? "المدن والمواقف" : "Cities & Stops",
      icon: MapPin,
    },
    {
      to: "/complaints",
      label: isAr ? "الشكاوى والبلاغات" : "Complaints & Reports",
      icon: AlertTriangle,
      badge:
        openReportsCount > 0
          ? openReportsCount.toLocaleString(isAr ? "ar-EG" : "en-US")
          : undefined,
    },
    {
      to: "/tariff",
      label: isAr ? "التسعيرة" : "Tariff",
      icon: SlidersHorizontal,
    },
    {
      to: "/payments",
      label: isAr ? "المدفوعات" : "Payments",
      icon: CreditCard,
    },
    {
      to: "/deletions",
      label: isAr ? "طلبات الحذف" : "Account Deletions",
      icon: UserX,
      badge:
        pendingDeletionsCount > 0
          ? pendingDeletionsCount.toLocaleString(isAr ? "ar-EG" : "en-US")
          : undefined,
    },
    {
      to: "/settings",
      label: isAr ? "إعدادات النظام" : "System Settings",
      icon: Settings,
    },
    {
      to: "/audit",
      label: isAr ? "سجل القرارات" : "Decision Audit Log",
      icon: FileText,
    },
  ];

  return (
    <aside className="w-60 shrink-0 bg-[#0B1736] text-white flex flex-col justify-between min-h-screen select-none">
      <div>
        <div className="px-5 pt-6 pb-5">
          <img
            src={appLogo}
            alt="On The Road"
            className="h-14 w-auto mx-auto object-contain rounded-xl"
          />
          <p className="text-[11px] text-slate-400 text-center mt-2.5">
            {isAr ? "إدارة المرور - الدقهلية" : "Traffic Department - Dakahlia"}
          </p>
        </div>

        <nav className="px-3 mt-2 space-y-1">
          {navItems.map(({ to, label, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13px] transition-colors ${
                  isActive
                    ? "bg-white/12 text-white font-semibold"
                    : "text-slate-300/90 hover:bg-white/6 hover:text-white font-medium"
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 text-slate-300 shrink-0" />
                <span>{label}</span>
              </span>
              {badge && (
                <span className="w-5 h-5 rounded-full bg-[#F59E0B] text-[#0B1736] text-[11px] font-bold flex items-center justify-center">
                  {badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="p-3.5">
        <div className="bg-white/6 rounded-2xl p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#DCE4F9] text-[#0B1736] text-xs font-bold flex items-center justify-center shrink-0">
              {initialChar}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {displayName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {roleLabel}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            title={isAr ? "تسجيل الخروج" : "Sign Out"}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
