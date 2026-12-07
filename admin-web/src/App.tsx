import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { LanguageProvider, useLanguage } from "./i18n/LanguageContext";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { AdminLayout } from "./components/layout/AdminLayout";
import { ErrorBoundary } from "./components/ErrorBoundary";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const QueuePage = lazy(() => import("./pages/QueuePage"));
const ReviewPage = lazy(() => import("./pages/ReviewPage"));
const DriversPage = lazy(() => import("./pages/DriversPage"));
const PassengersPage = lazy(() => import("./pages/PassengersPage"));
const TripsPage = lazy(() => import("./pages/TripsPage"));
const ComplaintsPage = lazy(() => import("./pages/ComplaintsPage"));
const TariffPage = lazy(() => import("./pages/TariffPage"));
const PaymentsPage = lazy(() => import("./pages/PaymentsPage"));
const AuditPage = lazy(() => import("./pages/AuditPage"));
const LocationsPage = lazy(() => import("./pages/LocationsPage"));
const AccountDeletionsPage = lazy(() => import("./pages/AccountDeletionsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-3 border-[#0B1736] border-t-transparent animate-spin" />
    </div>
  );
}

export function PlaceholderPage({ title }: { title: string }) {
  const { lang } = useLanguage();
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center">
      <h1 className="text-lg font-bold text-[#0B1736] mb-1">{title}</h1>
      <p className="text-xs text-slate-400">
        {lang === "ar"
          ? "جاري بناء هذه الصفحة..."
          : "Building this page next..."}
      </p>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route element={<ProtectedRoute />}>
                  <Route element={<AdminLayout />}>
                    <Route path="/" element={<DashboardPage />} />
                    <Route path="/queue" element={<QueuePage />} />
                    <Route path="/review/:id" element={<ReviewPage />} />
                    <Route path="/drivers" element={<DriversPage />} />
                    <Route path="/passengers" element={<PassengersPage />} />
                    <Route path="/trips" element={<TripsPage />} />
                    <Route path="/locations" element={<LocationsPage />} />
                    <Route path="/complaints" element={<ComplaintsPage />} />
                    <Route path="/tariff" element={<TariffPage />} />
                    <Route path="/payments" element={<PaymentsPage />} />
                    <Route
                      path="/deletions"
                      element={<AccountDeletionsPage />}
                    />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/audit" element={<AuditPage />} />
                  </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
