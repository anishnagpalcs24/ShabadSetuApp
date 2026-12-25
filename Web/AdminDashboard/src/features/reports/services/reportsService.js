import apiRequest from "../../../shared/services/apiClient.js";

export const reportsService = {
  getAll: () => apiRequest("/admin/reports"),
};

export default reportsService;
