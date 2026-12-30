import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Bell,
  ChevronsLeft,
  ChevronsRight,
  CreditCard,
  FileBarChart2,
  HeartHandshake,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  MessageSquareHeart,
  Moon,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import useAuth from "../../features/authentication/hooks/useAuth.js";
import apiRequest from "../services/apiClient.js";
import CommandPalette from "../components/CommandPalette.jsx";
import { PORTAL_MODULES, hasModuleAccess } from "../constants/modules.js";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { moduleKey: "dashboard", to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { moduleKey: "analytics", to: "/analytics", label: "User Analytics", icon: TrendingUp },
    ],
  },
  {
    label: "Seva & Finance",
    items: [
      { moduleKey: "payments", to: "/payments", label: "Seva Payments", icon: CreditCard },
      { moduleKey: "distributions", to: "/distributions", label: "Seva Distribution", icon: HeartHandshake },
    ],
  },
  {
    label: "Streaming & Media",
    items: [
      { moduleKey: "live_streams", to: "/live-streams", label: "Live Streams", icon: Radio },
    ],
  },
  {
    label: "Engagement",
    items: [
      { moduleKey: "notifications", to: "/notifications", label: "Notifications & Devices", icon: Bell },
      { moduleKey: "content", to: "/content", label: "App Content", icon: Layers },
      { moduleKey: "users", to: "/users", label: "Users", icon: Users },
      { moduleKey: "feedback", to: "/feedback", label: "Feedback & Support", icon: MessageSquareHeart },
    ],
  },
  {
    label: "Administration",
    items: [
      { moduleKey: "access_control", to: "/access-control", label: "Access Control", icon: ShieldCheck },
      { moduleKey: "reports", to: "/reports", label: "Reports & Health", icon: FileBarChart2 },
      { moduleKey: "settings", to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function AdminLayout() {
  const { admin, logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [liveSummary, setLiveSummary] = useState(null);
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem("shabadsetu_admin_theme") === "dark"
        ? "dark"
        : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("shabadsetu_admin_theme", theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape" && sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  useEffect(() => {
    if (admin?.role !== "super_admin") {
      setLiveSummary(null);
      return undefined;
    }

    let cancelled = false;
    const fetchLiveUsers = async () => {
      try {
        const res = await apiRequest("/admin/live-users");
        if (!cancelled && typeof res?.liveUsersNow === "number") {
          setLiveSummary({
            liveUsers: res.liveUsers ?? res.liveUsersNow,
            activeDevices: res.activeDevices ?? 0,
            totalRegisteredDevices: res.totalRegisteredDevices ?? 0,
            lastUpdated: res.lastUpdated || new Date().toISOString(),
          });
        }
      } catch {
        // leave existing count untouched on transient poll failure
      }
    };
    fetchLiveUsers();
    const timer = window.setInterval(fetchLiveUsers, 20_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [admin?.role]);

  const visibleGroups = useMemo(() => {
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => hasModuleAccess(admin, item.moduleKey)),
    })).filter((group) => group.items.length > 0);
  }, [admin]);

  const currentModule = useMemo(() => {
    return (
      PORTAL_MODULES.find((m) => m.route === location.pathname) ||
      PORTAL_MODULES[0]
    );
  }, [location.pathname]);

  return (
    <div className={`admin-shell ${collapsed ? "collapsed" : ""}`}>
      {sidebarOpen ? (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}
      <aside className={`admin-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <img
            src="/shabadsetu-logo.png"
            alt="ShabadSetu"
            className="brand-logo-img"
          />
          <div className="sidebar-brand-text" style={{ flex: 1 }}>
            <div className="sidebar-brand-title">ShabadSetu</div>
            <div className="sidebar-brand-sub">Admin Portal</div>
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

        <button
          type="button"
          className="collapse-btn"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronsRight size={15} /> : <ChevronsLeft size={15} />}
          {!collapsed ? <span>Collapse</span> : null}
        </button>

        <nav className="sidebar-nav" aria-label="Admin sections">
          {visibleGroups.map((group) => (
            <div key={group.label}>
              <div className="nav-section-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={item.label}
                    className={({ isActive }) =>
                      `nav-link ${isActive ? "active" : ""}`
                    }
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Icon size={17} strokeWidth={1.9} />
                    <span className="nav-link-label">{item.label}</span>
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
            className="sidebar-user-meta"
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              padding: "0 10px 8px",
            }}
          >
            Signed in as{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              {admin?.username ? `@${admin.username}` : admin?.name || admin?.email}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{
              width: "100%",
              justifyContent: collapsed ? "center" : "flex-start",
              paddingInline: collapsed ? 8 : 14,
            }}
            onClick={logout}
            title="Log Out"
          >
            <LogOut size={16} />
            {!collapsed ? <span>Log Out</span> : null}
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
            <div className="topbar-breadcrumb">
              <span className="topbar-breadcrumb-prefix">Admin /</span>
              <span className="topbar-breadcrumb-title">
                {currentModule?.label || "Control Center"}
              </span>
            </div>

            <button
              type="button"
              className="cmd-trigger-btn"
              onClick={() => setCmdOpen(true)}
              aria-label="Open command palette"
            >
              <Search size={14} />
              <span className="cmd-trigger-label">Quick Jump</span>
              <kbd className="kbd-hint">Ctrl+K</kbd>
            </button>
          </div>

          <div className="topbar-user">
            {admin?.role === "super_admin" ? (
              <span
                className="live-users-pill"
                title={
                  liveSummary
                    ? `Live Users: ${liveSummary.liveUsers} | Active Devices: ${liveSummary.activeDevices} | Registered Devices: ${liveSummary.totalRegisteredDevices}`
                    : "Unique users currently active in ShabadSetu Mobile"
                }
              >
                <span className="live-dot" aria-hidden="true" />
                <span>
                  {liveSummary === null ? "—" : liveSummary.liveUsers}{" "}
                  <span className="live-users-label-long">Live Users</span>
                  <span className="live-users-label-short">Live</span>
                </span>
              </span>
            ) : null}

            <button
              type="button"
              className="btn btn-secondary btn-sm topbar-icon-btn"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              title={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
              aria-label="Toggle color theme"
            >
              {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
            </button>

            <span
              className={`role-chip topbar-role-chip ${
                admin?.role === "super_admin" ? "role-chip-gold" : ""
              }`}
            >
              {admin?.role === "super_admin" ? "Super Admin" : "Admin"}
            </span>
            <span className="topbar-username">
              {admin?.username ? `@${admin.username}` : admin?.email}
            </span>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}

export default AdminLayout;
