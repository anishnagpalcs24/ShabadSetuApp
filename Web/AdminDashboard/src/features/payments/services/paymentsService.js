import apiRequest, {
  API_BASE_URL,
  getStoredAdminToken,
} from "../../../shared/services/apiClient.js";

function toQueryString(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export const paymentsService = {
  list: (filters) => apiRequest(`/admin/payments${toQueryString(filters)}`),

  getById: (id) => apiRequest(`/admin/payments/${id}`),

  reconcile: (id, adminNotes) =>
    apiRequest(`/admin/payments/${id}/reconcile`, {
      method: "POST",
      body: { adminNotes },
    }),

  refund: (id, { amountPaise, reason }) =>
    apiRequest(`/admin/payments/${id}/refund`, {
      method: "POST",
      body: { amountPaise, reason },
    }),

  downloadCsv: async (filters) => {
    const res = await fetch(
      `${API_BASE_URL}/admin/payments/export${toQueryString(filters)}`,
      {
        headers: {
          Authorization: `Bearer ${getStoredAdminToken()}`,
        },
      }
    );
    if (!res.ok) {
      throw new Error("CSV export failed.");
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shabadsetu-seva-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export default paymentsService;
