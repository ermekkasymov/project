import { NavLink, Outlet } from "react-router-dom";
import { DEMO_MODE } from "../lib/api";
import { ROLE_LABELS, useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { to: "/pnl", label: "P&L: Факт vs Бюджет" },
  { to: "/measures", label: "Меры при отклонениях" },
  { to: "/cashflow", label: "Cash Flow (13 недель)" },
  { to: "/scenarios", label: "Сценарии" },
  { to: "/credit-line", label: "Кредитная линия" },
];

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h1>CashFlow &amp; P&amp;L Дашборд</h1>
        <nav>
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => (isActive ? "active" : "")}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="user-info">
          {user?.full_name}
          <br />
          Роль: {user ? ROLE_LABELS[user.role] ?? user.role : ""}
        </div>
        <button className="logout-btn" onClick={logout}>
          Выйти
        </button>
      </aside>
      <main className="main-content">
        {DEMO_MODE && (
          <div className="alert-banner alert-green" style={{ background: "#e0e7ff", color: "#3730a3", borderColor: "#a5b4fc" }}>
            Демо-режим: данные зашиты в браузере (без backend). Изменения сохраняются только до перезагрузки страницы.
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
