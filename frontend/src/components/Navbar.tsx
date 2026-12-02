import React, { useState, useEffect, useRef, startTransition } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useCart } from "../contexts/CartContext";
import { useTranslation } from "../contexts/LanguageContext";
import { Moon, Sun, Globe, LogOut, Menu, X, Lock } from "lucide-react";

export default function Navbar({ currentView, setView }: { currentView: string; setView: (view: string) => void }) {
  const { session, sessionLoading, logout } = useAuth();
  const { cart } = useCart();
  const { t, language, setLanguage } = useTranslation();
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("opticus_theme") === "dark");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.body.classList.toggle("dark", darkMode);
    document.documentElement.classList.toggle("dark-mode", darkMode);
    localStorage.setItem("opticus_theme", darkMode ? "dark" : "light");
  }, [darkMode]);
  useEffect(() => setMenuOpen(false), [currentView]);

  const closeMenu = () => setMenuOpen(false);
  const visitor = !session && !sessionLoading;
  const loginRequired = visitor ? t("nav-login-required") : undefined;
  const privateMark = visitor && <>
    <Lock size={12} aria-hidden="true" />
    <span className="opticus-sr-only"> ({loginRequired})</span>
  </>;
  const count = session ? cart.reduce((sum, item) => sum + (item.quantity || 1), 0) : 0;

  function handleLogout() {
    closeMenu();
    startTransition(() => {
      setView("home");
      logout();
    });
  }

  return (
    <header className="opticus-site-nav" onKeyDown={event => {
      if (event.key !== "Escape" || !menuOpen) return;
      closeMenu();
      menuTrigger.current?.focus();
    }}>
      <div className="opticus-nav-inner">
        <Link to="/" className="opticus-wordmark" onClick={closeMenu}>{t("brand-name")}</Link>
        <button ref={menuTrigger} type="button" className="opticus-menu-toggle" aria-label={t("navbar-toggle-navigation-menu")}
          aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <div id="main-navigation" className="opticus-nav-content" data-open={menuOpen}>
          <nav aria-label={t("navbar-main-navigation")}>
            <NavLink to="/marketplace" onClick={closeMenu}>{t("nav-explore")}</NavLink>
            {session?.role !== "factory" && <>
              <NavLink to="/create" title={loginRequired} onClick={closeMenu}>{t("nav-studio")}{privateMark}</NavLink>
              <NavLink to="/designs" title={loginRequired} onClick={closeMenu}>{t("nav-my-designs")}{privateMark}</NavLink>
              <NavLink to="/cart" title={loginRequired} onClick={closeMenu}>
                {t("nav-cart")}{privateMark}
                {count > 0 && <span className="opticus-cart-count">{count}</span>}
              </NavLink>
            </>}
            {session?.role === "client" && <NavLink to="/orders" onClick={closeMenu}>{t("nav-orders")}</NavLink>}
            {session?.role === "factory" && <NavLink to="/factory-dashboard" onClick={closeMenu}>{t("nav-dashboard")}</NavLink>}
            {session?.role === "staff" && <NavLink to="/staff-dashboard" onClick={closeMenu}>{t("nav-dashboard")}</NavLink>}
          </nav>
          <div className="opticus-nav-actions">
            <label className="opticus-nav-language">
              <Globe size={15} aria-hidden="true" />
              <select aria-label={t("navbar-select-language")} value={language} onChange={e => setLanguage(e.target.value)}>
                <option value="pt">PT</option>
                <option value="en">EN</option>
              </select>
            </label>
            <button className="opticus-nav-theme" type="button" aria-label={t("navbar-toggle-dark-mode")}
              aria-pressed={darkMode} onClick={() => setDarkMode(!darkMode)}>
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            {!sessionLoading && (session
              ? <button className="opticus-nav-account" type="button" onClick={handleLogout}>
                <LogOut size={15} aria-hidden="true" />{t("nav-logout")}
              </button>
              : <button className="opticus-nav-account" type="button" onClick={() => { setView("login"); closeMenu(); }}>
                {t("nav-login").toUpperCase()}
              </button>)}
          </div>
        </div>
      </div>
    </header>
  );
}
