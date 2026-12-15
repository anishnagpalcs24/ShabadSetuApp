const STORAGE_TOKEN_KEY = "shabadsetu_admin_token";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV
    ? "/api/v1"
    : "https://shabad-setu-app.vercel.app/api/v1");

export function getStoredAdminToken() {
  try {
    return window.localStorage.getItem(STORAGE_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredAdminToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(STORAGE_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(STORAGE_TOKEN_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body = undefined,
    headers = {},
    responseType = "json",
  } = options;

  const token = getStoredAdminToken();
  const reqHeaders = { ...headers };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined && !(body instanceof FormData)) {
    reqHeaders["Content-Type"] = "application/json";
  }

  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const res = await fetch(`${API_BASE_URL}${cleanPath}`, {
    method,
    headers: reqHeaders,
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
        ? body
        : JSON.stringify(body),
  });

  if (responseType === "blob") {
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || "Download failed");
    }
    return res.blob();
  }

  const payload = await res.json().catch(() => null);
  if (!res.ok || payload?.success === false) {
    const err = new Error(
      payload?.message || `Request failed with status ${res.status}`
    );
    err.status = res.status;
    err.details = payload?.errors || null;
    if (res.status === 401 && cleanPath !== "/admin/auth/login") {
      window.dispatchEvent(new CustomEvent("admin:unauthorized"));
    }
    throw err;
  }

  return payload?.data ?? payload;
}

export default apiRequest;
