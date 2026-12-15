import apiRequest from "../../../shared/services/apiClient.js";

export const notificationsService = {
  list: (filters = {}) => {
    const qs = new URLSearchParams();
    if (filters.status) qs.set("status", filters.status);
    if (filters.type) qs.set("type", filters.type);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest(`/admin/notifications${suffix}`);
  },

  sendOrSchedule: (payload) =>
    apiRequest("/admin/notifications", {
      method: "POST",
      body: payload,
    }),

  cancelScheduled: (id) =>
    apiRequest(`/admin/notifications/${id}/cancel`, {
      method: "POST",
    }),

  triggerHukamnamaCheck: (forceWindow = true) =>
    apiRequest("/admin/notifications/hukamnama/check", {
      method: "POST",
      body: { forceWindow },
    }),
};

export default notificationsService;
