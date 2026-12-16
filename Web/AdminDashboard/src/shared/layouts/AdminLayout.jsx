import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  BarChart3,
  Bell,
  CreditCard,
  FileBarChart2,
  HeartHandshake,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  MessageSquareHeart,
  Settings,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import useAuth from "../../features/authentication/hooks/useAuth.js";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/analytics", label: "User Analytics", icon: TrendingUp },
    ],
  },
  {
    label: "Seva & Finance",
    items: [
      { to: "/payments", label: "Seva Payments", icon: CreditCard },
      { to: "/distributions", label: "Seva Distribution", icon: HeartHandshake },
    ],
  },
  {
    label: "Engagement",
    items: [
      { to: "/notifications", label: "Notifications & Hukamnama", icon: Bell },
      { to: "/content", label: "App Content", icon: Layers },
      { to: "/users", label: "Users", icon: Users },
      { to: "/feedback", label: "Feedback & Support", icon: MessageSquareHeart },
    ],
  },
  {
    label: "Administration",
    items: [
      { to: "/reports", label: "Reports & Health", icon: FileBarChart2 },
      { to: "/settings", label: "Settings & Roles", icon: Settings },
    ],
  },
];

export function AdminLayout() {
  const { admin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="sidebar-crest" aria-hidden="true">
            ੴ
          </div>
          <div style={{ flex: 1 }}>
            <div className="sidebar-brand-title">ShabadSetu</div>
            <div className="sidebar-brand-sub">Mobile Admin</div>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Close navigation menu"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Admin sections">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="nav-section-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `nav-link ${isActive ? "active" : ""}`
                    }
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Icon size={17} strokeWidth={1.9} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div
          style={{
            borderTop: "1px solid var(--border)",
            paddingTop: 12,
            marginTop: 12,
          }}
        >
          <div
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              padding: "0 10px 8px",
            }}
          >
            Signed in as{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              {admin?.name || admin?.email}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: "100%", justifyContent: "flex-start" }}
            onClick={logout}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={18} />
            </button>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontSize: 13,
                color: "var(--text-secondary)",
                fontWeight: 500,
              }}
            >
              <BarChart3 size={16} color="#1E4639" />
              ShabadSetu Mobile Control Center
            </span>
          </div>

          <div className="topbar-user">
            <span className="role-chip">
              {admin?.role === "super_admin" ? "Super Admin" : "Admin"}
            </span>
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              {admin?.email}
            </span>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
