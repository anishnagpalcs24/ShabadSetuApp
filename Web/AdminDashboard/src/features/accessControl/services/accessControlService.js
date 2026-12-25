import apiRequest from "../../../shared/services/apiClient.js";

export const accessControlService = {
  getOverview: () => apiRequest("/admin/access-control"),

  getAuditLogs: ({ action = "", adminEmail = "", limit = 100 } = {}) => {
    const qs = new URLSearchParams();
    if (action) qs.set("action", action);
    if (adminEmail) qs.set("adminEmail", adminEmail);
    if (limit) qs.set("limit", String(limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest(`/admin/audit-logs${suffix}`);
  },

  createAdmin: (payload) =>
    apiRequest("/admin/accounts", {
      method: "POST",
      body: payload,
    }),

  updateAdmin: (id, payload) =>
    apiRequest(`/admin/accounts/${id}`, {
      method: "PATCH",
      body: payload,
    }),

  initiatePasswordReset: (id) =>
    apiRequest(`/admin/accounts/${id}/reset-password`, {
      method: "POST",
    }),

  revokeSessions: (id) =>
    apiRequest(`/admin/accounts/${id}/revoke-sessions`, {
      method: "POST",
    }),

  deleteAdmin: (id) =>
    apiRequest(`/admin/accounts/${id}`, {
      method: "DELETE",
    }),

  downloadAuditCsv: async ({ action = "", adminEmail = "" } = {}) => {
    const qs = new URLSearchParams();
    if (action) qs.set("action", action);
    if (adminEmail) qs.set("adminEmail", adminEmail);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    const blob = await apiRequest(`/admin/audit-logs/export${suffix}`, {
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shabadsetu-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export default accessControlService;
