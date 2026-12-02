import React, { useEffect, Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";
import { useCart } from "./contexts/CartContext";
import Navbar from "./components/Navbar";
import { useTranslation } from "./contexts/LanguageContext";
import { X, AlertTriangle } from "lucide-react";
import ErrorBoundary from "./components/ErrorBoundary";
import { setNavigateHandler } from "./utils/api";
import RequireAuth from "./components/RequireAuth";
import { FACTORY_ROLES, ORDER_ROLES, STAFF_ROLES, STUDIO_ROLES } from "./routes/access";
import "./opticus.css";

// Lazy Loading para os componentes pesados
const Marketplace = lazy(() => import("./components/Marketplace"));
const LandingPage = lazy(() => import("./components/LandingPage"));
const ProductPage = lazy(() => import("./components/marketplace/ProductPage"));
const CreatorStudio = lazy(() => import("./components/CreatorStudio"));
const DesignsGallery = lazy(() => import("./components/DesignsGallery"));
const AuthPage = lazy(() => import("./components/AuthPage"));
const PasswordRecovery = lazy(() => import("./components/PasswordRecovery"));
const Cart = lazy(() => import("./components/Cart"));
const CustomerOrders = lazy(() => import("./components/CustomerOrders"));
const FactoryDashboard = lazy(() => import("./components/Dashboards").then(module => ({ default: module.FactoryDashboard })));
const StaffDashboard = lazy(() => import("./components/Dashboards").then(module => ({ default: module.StaffDashboard })));

export function AppContent() {
  const { session, authWarning, clearAuthWarning } = useAuth();
  const { refresh: refreshCart } = useCart();
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setNavigateHandler(navigate);
    return () => setNavigateHandler(null);
  }, [navigate]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("payment") === "success") {
      void refreshCart();
      params.delete("payment");
      navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash }, { replace: true });
    }
  }, [location.pathname, location.search, location.hash, refreshCart, navigate]);

  // A proteção de rotas privadas fica no RequireAuth (FE-08). Aqui só resta a
  // regra de produto da fábrica, que trabalha exclusivamente no seu painel.
  useEffect(() => {
    if (session?.role === "factory" && location.pathname !== "/factory-dashboard") {
      navigate("/factory-dashboard", { replace: true });
    }
  }, [session, location.pathname, navigate]);

  // Aplica classes visuais no body dependendo da rota
  useEffect(() => {
    document.body.classList.remove("page-landing", "page-marketplace", "page-create", "page-cart", "page-auth", "page-designs");
    if (location.pathname === "/") {
      document.body.classList.add("page-landing");
    } else if (location.pathname.startsWith("/marketplace")) {
      document.body.classList.add("page-marketplace");
    } else if (location.pathname === "/create") {
      document.body.classList.add("page-create");
    } else if (location.pathname === "/cart") {
      document.body.classList.add("page-cart");
    } else if (location.pathname === "/login") {
      document.body.classList.add("page-auth");
    } else if (location.pathname === "/designs") {
      document.body.classList.add("page-designs");
    }
    if (!location.hash) {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [location.pathname, location.hash]);

  // Função legado de compatibilidade para os componentes que ainda esperam `setView`
  const setViewLegacy = (viewName: string) => {
    navigate(viewName === "home" ? "/" : `/${viewName}`);
  };

  const currentView = location.pathname.split("/")[1] || "home";

  return (
    <div className="app-container">
      <a className="opticus-skip" href="#main-content">{t("redesign-skip")}</a>
      <Navbar currentView={currentView} setView={setViewLegacy} />

      {authWarning && (
        <div
          role="alert"
          className="auth-warning-banner"
          style={{
            background: "rgba(239, 68, 68, 0.15)",
            border: "1px solid rgba(239, 68, 68, 0.4)",
            color: "#f87171",
            padding: "12px 20px",
            borderRadius: "8px",
            margin: "12px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
            backdropFilter: "blur(8px)",
            position: "relative",
            zIndex: 100,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <AlertTriangle size={20} />
            <span style={{ fontWeight: 500 }}>{authWarning}</span>
          </div>
          <button
            onClick={clearAuthWarning}
            aria-label={t("app-close-warning")}
            style={{
              background: "transparent",
              border: "none",
              color: "#f87171",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              padding: "4px",
            }}
          >
            <X size={18} />
          </button>
        </div>
      )}

      <main className="main-content" id="main-content" tabIndex={-1}>
        <Suspense fallback={
          <div className="opticus-page-loading">
            {t("app-loading")}
          </div>
        }>
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/marketplace" element={<Marketplace setView={setViewLegacy} />} />
              <Route path="/marketplace/:kind/:id" element={<ProductPage setView={setViewLegacy} />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/forgot-password" element={<PasswordRecovery key="forgot" />} />
              <Route path="/reset-password" element={<PasswordRecovery key="reset" />} />
              <Route path="/designs" element={<RequireAuth roles={STUDIO_ROLES}><DesignsGallery setView={setViewLegacy} /></RequireAuth>} />
              <Route path="/create" element={<RequireAuth roles={STUDIO_ROLES}><CreatorStudio setView={setViewLegacy} /></RequireAuth>} />
              <Route path="/cart" element={<RequireAuth roles={STUDIO_ROLES}><Cart setView={setViewLegacy} /></RequireAuth>} />
              <Route path="/orders" element={<RequireAuth roles={ORDER_ROLES}><CustomerOrders /></RequireAuth>} />
              <Route path="/orders/:publicId" element={<RequireAuth roles={ORDER_ROLES}><CustomerOrders /></RequireAuth>} />
              <Route path="/factory-dashboard" element={<RequireAuth roles={FACTORY_ROLES}><FactoryDashboard /></RequireAuth>} />
              <Route path="/staff-dashboard" element={<RequireAuth roles={STAFF_ROLES}><StaffDashboard /></RequireAuth>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ErrorBoundary>
        </Suspense>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
