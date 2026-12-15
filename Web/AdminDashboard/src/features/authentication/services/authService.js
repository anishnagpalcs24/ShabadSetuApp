import apiRequest, {
  setStoredAdminToken,
} from "../../../shared/services/apiClient.js";

export const authService = {
  getStatus: () => apiRequest("/admin/auth/status"),

  bootstrap: async (payload) => {
    const data = await apiRequest("/admin/auth/bootstrap", {
      method: "POST",
      body: payload,
    });
    if (data?.token) {
      setStoredAdminToken(data.token);
    }
    return data;
  },

  login: async ({ email, password }) => {
    const data = await apiRequest("/admin/auth/login", {
      method: "POST",
      body: { email, password },
    });
    if (data?.token) {
      setStoredAdminToken(data.token);
    }
    return data;
  },

  logout: async () => {
    try {
      await apiRequest("/admin/auth/logout", { method: "POST" });
    } finally {
      setStoredAdminToken("");
    }
  },

  getMe: () => apiRequest("/admin/auth/me"),

  updateTestFcmToken: (testFcmToken) =>
    apiRequest("/admin/auth/me/test-device", {
      method: "PATCH",
      body: { testFcmToken },
    }),
};

export default authService;
