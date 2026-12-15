import apiRequest from "../../../shared/services/apiClient.js";

export const dashboardService = {
  getOverview: (days = 30) =>
    apiRequest(`/admin/dashboard?days=${encodeURIComponent(days)}`),
};

export default dashboardService;
