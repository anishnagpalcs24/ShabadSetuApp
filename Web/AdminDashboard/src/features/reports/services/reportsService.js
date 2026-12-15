import apiRequest from "../../../shared/services/apiClient.js";

export const reportsService = {
  getAll: () =>
    Promise.all([
      apiRequest("/admin/dashboard?days=90"),
      apiRequest("/admin/distributions"),
      apiRequest("/admin/notifications?limit=100"),
      apiRequest("/admin/settings"),
    ]),
};

export default reportsService;
