import apiRequest from "../../../shared/services/apiClient.js";

export const distributionsService = {
  getSummary: () => apiRequest("/admin/distributions"),

  create: (payload) =>
    apiRequest("/admin/distributions", {
      method: "POST",
      body: payload,
    }),

  verify: (id, payload) =>
    apiRequest(`/admin/distributions/${id}/verify`, {
      method: "PATCH",
      body: payload,
    }),
};

export default distributionsService;
