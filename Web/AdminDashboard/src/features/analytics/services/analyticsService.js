import apiRequest from "../../../shared/services/apiClient.js";

export const analyticsService = {
  getAnalytics: ({ range = "last_30_days", startDate = "", endDate = "" } = {}) => {
    const qs = new URLSearchParams();
    qs.set("range", range);
    if (range === "custom" && startDate && endDate) {
      qs.set("startDate", startDate);
      qs.set("endDate", endDate);
    }
    return apiRequest(`/admin/analytics?${qs.toString()}`);
  },
};

export default analyticsService;
