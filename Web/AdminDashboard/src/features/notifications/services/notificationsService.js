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

  cancelBulk: (ids) =>
    apiRequest("/admin/notifications/cancel-bulk", {
      method: "POST",
      body: { ids },
    }),

  deleteNotification: (id) =>
    apiRequest(`/admin/notifications/${id}`, {
      method: "DELETE",
    }),

  deleteBulk: (ids) =>
    apiRequest("/admin/notifications/delete-bulk", {
      method: "POST",
      body: { ids },
    }),

  triggerHukamnamaCheck: (forceWindow = true) =>
    apiRequest("/admin/notifications/hukamnama/check", {
      method: "POST",
      body: { forceWindow },
    }),

  listDevices: ({ search = "", platform = "", pushState = "", limit = 100 } = {}) => {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    if (platform) qs.set("platform", platform);
    if (pushState) qs.set("pushState", pushState);
    if (limit) qs.set("limit", String(limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest(`/admin/devices${suffix}`);
  },

  clearDeviceToken: (deviceId) =>
    apiRequest(`/admin/devices/${encodeURIComponent(deviceId)}/clear-token`, {
      method: "POST",
    }),
};

export default notificationsService;
