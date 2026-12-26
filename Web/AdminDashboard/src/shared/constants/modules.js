export const PORTAL_MODULES = [
  {
    key: "dashboard",
    label: "Dashboard",
    route: "/",
    group: "Overview",
    description: "KPI overview, Seva totals, and recent platform telemetry.",
    superAdminOnly: false,
  },
  {
    key: "analytics",
    label: "User Analytics",
    route: "/analytics",
    group: "Overview",
    description: "DAU, WAU, MAU, user retention, and growth trend charts.",
    superAdminOnly: false,
  },
  {
    key: "payments",
    label: "Seva Payments",
    route: "/payments",
    group: "Seva & Finance",
    description: "Inspect Razorpay transactions, reconcile payments, and export CSVs.",
    superAdminOnly: false,
  },
  {
    key: "distributions",
    label: "Seva Distribution",
    route: "/distributions",
    group: "Seva & Finance",
    description: "Record Gurdwara society distributions and ledger notes.",
    superAdminOnly: false,
  },
  {
    key: "ads_management",
    label: "Ads Management",
    route: "/ads-management",
    group: "Monetization",
    description: "Manage Google AdMob placements, remote mobile controls, reporting, and compliance.",
    superAdminOnly: false,
  },
  {
    key: "live_streams",
    label: "Live Streams",
    route: "/live-streams",
    group: "Streaming & Media",
    description: "Create, schedule, update, and end YouTube Live streams.",
    superAdminOnly: false,
  },
  {
    key: "notifications",
    label: "Notifications & Hukamnama",
    route: "/notifications",
    group: "Engagement",
    description: "Compose announcements and manage daily Hukamnama dispatches.",
    superAdminOnly: false,
  },
  {
    key: "content",
    label: "App Content",
    route: "/content",
    group: "Engagement",
    description: "Manage maintenance banners, announcements, and app content.",
    superAdminOnly: false,
  },
  {
    key: "users",
    label: "Users",
    route: "/users",
    group: "Engagement",
    description: "View mobile user accounts and manage suspension state.",
    superAdminOnly: false,
  },
  {
    key: "feedback",
    label: "Feedback & Support",
    route: "/feedback",
    group: "Engagement",
    description: "Review and respond to user feedback and support tickets.",
    superAdminOnly: false,
  },
  {
    key: "reports",
    label: "Reports & Health",
    route: "/reports",
    group: "Administration",
    description: "Operational reports, webhook deliveries, and backend health checks.",
    superAdminOnly: false,
  },
  {
    key: "settings",
    label: "Settings",
    route: "/settings",
    group: "Administration",
    description: "Configure Seva allocation policies and general settings.",
    superAdminOnly: false,
  },
  {
    key: "access_control",
    label: "Access Control",
    route: "/access-control",
    group: "Administration",
    description: "Create admins, tick allowed modules, reset passwords, and inspect audit logs.",
    superAdminOnly: true,
  },
];

export const ASSIGNABLE_MODULES = PORTAL_MODULES.filter((m) => !m.superAdminOnly);

export function hasModuleAccess(admin, moduleKey) {
  if (!admin) return false;
  if (admin.role === "super_admin") return true;
  const mod = PORTAL_MODULES.find((m) => m.key === moduleKey);
  if (!mod || mod.superAdminOnly) return false;
  const allowed = Array.isArray(admin.allowedModules)
    ? admin.allowedModules
    : Array.isArray(admin.allowed_modules)
    ? admin.allowed_modules
    : [];
  return allowed.includes(moduleKey);
}

export function getDefaultRouteForAdmin(admin) {
  if (!admin) return "/";
  if (admin.role === "super_admin") return "/";
  const firstPermitted = PORTAL_MODULES.find((m) => hasModuleAccess(admin, m.key));
  return firstPermitted ? firstPermitted.route : "/live-streams";
}
