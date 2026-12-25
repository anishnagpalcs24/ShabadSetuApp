const DEFAULT_PROD_API = "https://shabad-setu-app.vercel.app/api/v1";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? "/api/v1" : DEFAULT_PROD_API);

let memoryCsrfToken = "";

const readCookieValue = (name) => {
  if (typeof document === "undefined") return "";
  const prefix = `${name}=`;
  const parts = String(document.cookie || "").split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return "";
};

export const getCsrfToken = () =>
  memoryCsrfToken || readCookieValue("shabadsetu_csrf") || "";

export const setCsrfToken = (token) => {
  memoryCsrfToken = token || "";
};

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export async function apiRequest(
  path,
  { method = "GET", body, headers = {}, responseType = "json" } = {}
) {
  const upperMethod = String(method || "GET").toUpperCase();
  const finalHeaders = {
    ...headers,
  };

  if (body !== undefined && !(body instanceof FormData)) {
    finalHeaders["Content-Type"] = "application/json";
  }

  if (MUTATING_METHODS.has(upperMethod)) {
    const csrf = getCsrfToken();
    if (csrf) {
      finalHeaders["X-CSRF-Token"] = csrf;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: upperMethod,
    headers: finalHeaders,
    credentials: "include",
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
        ? body
        : JSON.stringify(body),
  });

  if (responseType === "blob") {
    if (!response.ok) {
      const errText = await response.text().catch(() => "Download failed");
      throw new Error(errText || "Download failed");
    }
    return response.blob();
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      setCsrfToken("");
      window.dispatchEvent(new CustomEvent("admin:unauthorized"));
    }
    const err = new Error(
      payload?.message || `Request failed (${response.status})`
    );
    err.status = response.status;
    err.payload = payload;
    throw err;
  }

  return payload?.data !== undefined ? payload.data : payload;
}

export default apiRequest;
