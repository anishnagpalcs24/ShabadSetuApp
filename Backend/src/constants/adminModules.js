/**
 * Canonical module catalog shared between Backend RBAC middleware
 * and the ShabadSetu Admin Portal Access Control UI.
 */
export const ADMIN_MODULES = [
  {
    key: "dashboard",
    label: "Dashboard",
    group: "Overview",
    description: "KPI overview, Seva totals, and recent platform activity.",
    superAdminOnly: false,
  },
  {
    key: "analytics",
    label: "User Analytics",
    group: "Overview",
    description: "DAU, WAU, MAU, retention, and growth trend charts.",
    superAdminOnly: false,
  },
  {
    key: "payments",
    label: "Seva Payments",
    group: "Seva & Finance",
    description: "Inspect Razorpay transactions, reconcile payments, and export CSVs.",
    superAdminOnly: false,
  },
  {
    key: "distributions",
    label: "Seva Distribution",
    group: "Seva & Finance",
    description: "Record Gurdwara distributions and ledger notes.",
    superAdminOnly: false,
  },
  {
    key: "ads_management",
    label: "Ads Management",
    group: "Monetization",
    description: "Manage Google AdMob placements, remote mobile ad controls, reporting, and compliance.",
    superAdminOnly: false,
  },
  {
    key: "live_streams",
    label: "Live Streams",
    group: "Streaming & Media",
    description: "Schedule, update, and end YouTube Live streams.",
    superAdminOnly: false,
  },
  {
    key: "notifications",
    label: "Notifications & Hukamnama",
    group: "Engagement",
    description: "Compose announcements and trigger daily Hukamnama dispatches.",
    superAdminOnly: false,
  },
  {
    key: "content",
    label: "App Content",
    group: "Engagement",
    description: "Manage maintenance banners, announcements, and scripture prompts.",
    superAdminOnly: false,
  },
  {
    key: "users",
    label: "Users",
    group: "Engagement",
    description: "View mobile user accounts and moderation status.",
    superAdminOnly: false,
  },
  {
    key: "feedback",
    label: "Feedback & Support",
    group: "Engagement",
    description: "Review and respond to user feedback and support tickets.",
    superAdminOnly: false,
  },
  {
    key: "reports",
    label: "Reports & Health",
    group: "Administration",
    description: "Inspect operational reports, webhook deliveries, and health status.",
    superAdminOnly: false,
  },
  {
    key: "settings",
    label: "Settings",
    group: "Administration",
    description: "Configure Seva allocation ratios and portal runtime settings.",
    superAdminOnly: false,
  },
  {
    key: "access_control",
    label: "Access Control",
    group: "Administration",
    description: "Create admins, assign module permissions, reset passwords, and view audit logs.",
    superAdminOnly: true,
  },
];

export const ALL_MODULE_KEYS = ADMIN_MODULES.map((m) => m.key);
export const ASSIGNABLE_MODULE_KEYS = ADMIN_MODULES.filter(
  (m) => !m.superAdminOnly
).map((m) => m.key);

export const normalizeAllowedModules = (modules, role = "admin") => {
  if (role === "super_admin") {
    return [...ALL_MODULE_KEYS];
  }
  if (!Array.isArray(modules)) {
    return [];
  }
  const allowedSet = new Set(ASSIGNABLE_MODULE_KEYS);
  return Array.from(
    new Set(
      modules
        .map((m) => String(m || "").trim())
        .filter((key) => allowedSet.has(key))
    )
  );
};

export const adminHasModuleAccess = (admin, moduleKey) => {
  if (!admin) return false;
  if (admin.role === "super_admin") return true;
  if (!ASSIGNABLE_MODULE_KEYS.includes(moduleKey)) return false;
  const list = Array.isArray(admin.allowedModules)
    ? admin.allowedModules
    : Array.isArray(admin.allowed_modules)
    ? admin.allowed_modules
    : [];
  return list.includes(moduleKey);
};
