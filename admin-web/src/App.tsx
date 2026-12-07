import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { LanguageProvider, useLanguage } from "./i18n/LanguageContext";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { AdminLayout } from "./components/layout/AdminLayout";
import { ErrorBoundary } from "./components/ErrorBoundary";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import QueuePage from "./pages/QueuePage";
import ReviewPage from "./pages/ReviewPage";
import DriversPage from "./pages/DriversPage";
import PassengersPage from "./pages/PassengersPage";
import TripsPage from "./pages/TripsPage";
import ComplaintsPage from "./pages/ComplaintsPage";
import TariffPage from "./pages/TariffPage";
import PaymentsPage from "./pages/PaymentsPage";
import AuditPage from "./pages/AuditPage";
import LocationsPage from "./pages/LocationsPage";
import AccountDeletionsPage from "./pages/AccountDeletionsPage";
import SettingsPage from "./pages/SettingsPage";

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
                  <Route path="/deletions" element={<AccountDeletionsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/audit" element={<AuditPage />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
