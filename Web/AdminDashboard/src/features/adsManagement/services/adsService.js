import { API_BASE_URL, apiRequest } from "../../../shared/services/apiClient.js";

const buildQs = (params = {}) => {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      qs.set(k, String(v).trim());
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
};

export const adsService = {
  getOverview(filters = {}) {
    return apiRequest(`/admin/ads/overview${buildQs(filters)}`);
  },

  triggerSync(filters = {}) {
    return apiRequest("/admin/ads/sync", {
      method: "POST",
      body: filters,
    });
  },

  listPlacements(filters = {}) {
    return apiRequest(`/admin/ads/placements${buildQs(filters)}`);
  },

  createPlacement(payload) {
    return apiRequest("/admin/ads/placements", {
      method: "POST",
      body: payload,
    });
  },

  updatePlacement(id, payload) {
    return apiRequest(`/admin/ads/placements/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  deletePlacement(id) {
    return apiRequest(`/admin/ads/placements/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  getControls() {
    return apiRequest("/admin/ads/controls");
  },

  updateControls(payload) {
    return apiRequest("/admin/ads/controls", {
      method: "PUT",
      body: payload,
    });
  },

  getReports(filters = {}) {
    return apiRequest(`/admin/ads/reports${buildQs(filters)}`);
  },

  async downloadReportsCsv(filters = {}) {
    const blob = await apiRequest(
      `/admin/ads/reports/export${buildQs(filters)}`,
      { responseType: "blob" }
    );
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "shabadsetu-admob-report.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  },

  getSettings() {
    return apiRequest("/admin/ads/settings");
  },

  updateSettings(payload) {
    return apiRequest("/admin/ads/settings", {
      method: "PUT",
      body: payload,
    });
  },

  testConnection() {
    return apiRequest("/admin/ads/settings/test-connection", {
      method: "POST",
      body: {},
    });
  },

  getCompliance() {
    return apiRequest("/admin/ads/compliance");
  },

  verifyCompliance() {
    return apiRequest("/admin/ads/compliance/verify-app-ads", {
      method: "POST",
      body: {},
    });
  },
};

export { API_BASE_URL };
export default adsService;
