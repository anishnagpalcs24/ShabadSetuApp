import apiRequest from "../../../shared/services/apiClient.js";

export const feedbackService = {
  list: ({ status = "", category = "" } = {}) => {
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (category) qs.set("category", category);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest(`/admin/feedback${suffix}`);
  },

  update: (id, payload) =>
    apiRequest(`/admin/feedback/${id}`, {
      method: "PATCH",
      body: payload,
    }),
};

export default feedbackService;
