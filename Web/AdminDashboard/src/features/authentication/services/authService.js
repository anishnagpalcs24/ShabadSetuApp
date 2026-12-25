import apiRequest, { setCsrfToken } from "../../../shared/services/apiClient.js";

export const authService = {
  getStatus: () => apiRequest("/admin/auth/status"),

  bootstrap: async (payload) => {
    const data = await apiRequest("/admin/auth/bootstrap", {
      method: "POST",
      body: payload,
    });
    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    return data;
  },

  login: async ({ identifier, email, password }) => {
    const data = await apiRequest("/admin/auth/login", {
      method: "POST",
      body: { identifier: identifier || email, email, password },
    });
    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    return data;
  },

  resetPassword: async (payload) =>
    apiRequest("/admin/auth/reset-password", {
      method: "POST",
      body: payload,
    }),

  logout: async () => {
    try {
      await apiRequest("/admin/auth/logout", { method: "POST" });
    } finally {
      setCsrfToken("");
    }
  },

  getMe: async () => {
    const data = await apiRequest("/admin/auth/me");
    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    return data;
  },

  updateTestFcmToken: (testFcmToken) =>
    apiRequest("/admin/auth/me/test-device", {
      method: "PATCH",
      body: { testFcmToken },
    }),
};

export default authService;
