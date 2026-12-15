import apiRequest from "../../../shared/services/apiClient.js";

export const contentService = {
  list: (filters = {}) => {
    const qs = new URLSearchParams();
    if (filters.contentType) qs.set("contentType", filters.contentType);
    if (filters.status) qs.set("status", filters.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest(`/admin/content${suffix}`);
  },

  create: (payload) =>
    apiRequest("/admin/content", {
      method: "POST",
      body: payload,
    }),

  update: (id, payload) =>
    apiRequest(`/admin/content/${id}`, {
      method: "PATCH",
      body: payload,
    }),

  remove: (id) =>
    apiRequest(`/admin/content/${id}`, {
      method: "DELETE",
    }),

  updateRuntimeConfig: (key, value) =>
    apiRequest(`/admin/settings/${key}`, {
      method: "PUT",
      body: { value },
    }),
};

export default contentService;
