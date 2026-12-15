import apiRequest from "../../../shared/services/apiClient.js";

export const usersService = {
  list: ({ search = "", status = "" } = {}) => {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    if (status) qs.set("status", status);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest(`/admin/users${suffix}`);
  },

  getDetail: (id) => apiRequest(`/admin/users/${id}`),

  updateStatus: (id, isSuspended) =>
    apiRequest(`/admin/users/${id}/status`, {
      method: "PATCH",
      body: { isSuspended },
    }),
};

export default usersService;
