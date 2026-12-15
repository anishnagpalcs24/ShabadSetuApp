import apiRequest from "../../../shared/services/apiClient.js";

export const settingsService = {
  getAll: () => apiRequest("/admin/settings"),

  updateSetting: (key, value) =>
    apiRequest(`/admin/settings/${key}`, {
      method: "PUT",
      body: { value },
    }),

  createAdminAccount: (payload) =>
    apiRequest("/admin/accounts", {
      method: "POST",
      body: payload,
    }),

  updateAdminAccount: (id, payload) =>
    apiRequest(`/admin/accounts/${id}`, {
      method: "PATCH",
      body: payload,
    }),
};

export default settingsService;
