const DIRECT_BACKEND_HOSTS = new Set([
  "api.shabadsetu.in",
  "shabad-setu-app.vercel.app",
]);

export const resolveApiBaseUrl = (
  configuredUrl = import.meta.env?.VITE_API_BASE_URL,
  locationObj = typeof window !== "undefined" ? window.location : undefined
) => {
  const raw = String(configuredUrl || "").trim().replace(/\/+$/, "");
  if (!raw) {
    return "/api/v1";
  }

  // On hosted HTTPS admin portals that rewrite /api/* via vercel.json, ignore any
  // leftover cross-origin backend VITE_API_BASE_URL so session and
  // CSRF cookies stay strictly first-party on the admin domain.
  if (locationObj?.protocol === "https:" && raw.startsWith("http")) {
    try {
      const parsed = new URL(raw);
      if (
        DIRECT_BACKEND_HOSTS.has(parsed.hostname) &&
        parsed.origin !== locationObj.origin
      ) {
        return "/api/v1";
      }
    } catch {
      return "/api/v1";
    }
  }

  return raw;
};

export const API_BASE_URL = resolveApiBaseUrl();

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
  readCookieValue("shabadsetu_csrf") || memoryCsrfToken || "";

export const setCsrfToken = (token) => {
  memoryCsrfToken = token || "";
};

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const PUBLIC_AUTH_MUTATIONS = new Set([
  "/admin/auth/login",
  "/admin/auth/bootstrap",
  "/admin/auth/reset-password",
]);

let pendingCsrfRefresh = null;

export async function refreshCsrfToken() {
  if (pendingCsrfRefresh) {
    return pendingCsrfRefresh;
  }

  pendingCsrfRefresh = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/auth/me`, {
        method: "GET",
        credentials: "include",
      });
      if (!response.ok) {
        return getCsrfToken();
      }
      const payload = await response.json().catch(() => ({}));
      const freshToken =
        payload?.data?.csrfToken ||
        readCookieValue("shabadsetu_csrf") ||
        "";
      if (freshToken) {
        setCsrfToken(freshToken);
      }
      return freshToken;
    } catch {
      return getCsrfToken();
    } finally {
      pendingCsrfRefresh = null;
    }
  })();

  return pendingCsrfRefresh;
}

export async function apiRequest(
  path,
  {
    method = "GET",
    body,
    headers = {},
    responseType = "json",
    retryOnCsrf = true,
  } = {}
) {
  const upperMethod = String(method || "GET").toUpperCase();
  const cleanPath = String(path || "").split("?")[0];
  const requiresCsrf =
    MUTATING_METHODS.has(upperMethod) && !PUBLIC_AUTH_MUTATIONS.has(cleanPath);

  const finalHeaders = {
    ...headers,
  };

  if (body !== undefined && !(body instanceof FormData)) {
    finalHeaders["Content-Type"] = "application/json";
  }

  if (requiresCsrf) {
    let csrf = getCsrfToken();
    if (!csrf) {
      csrf = await refreshCsrfToken();
    }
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
    if (
      response.status === 403 &&
      retryOnCsrf &&
      requiresCsrf &&
      /csrf/i.test(String(payload?.message || ""))
    ) {
      setCsrfToken("");
      const recoveredCsrf = await refreshCsrfToken();
      if (recoveredCsrf) {
        return apiRequest(path, {
          method: upperMethod,
          body,
          headers,
          responseType,
          retryOnCsrf: false,
        });
      }
    }

    if (response.status === 401) {
      setCsrfToken("");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("admin:unauthorized"));
      }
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
