import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "./authContextObject.js";
import authService from "../services/authService.js";
import { setCsrfToken } from "../../../shared/services/apiClient.js";
import { hasModuleAccess } from "../../../shared/constants/modules.js";

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [statusError, setStatusError] = useState("");
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    setStatusError("");
    try {
      const statusData = await authService.getStatus();
      setHasAdmin(Boolean(statusData?.hasAdmin));

      try {
        const meData = await authService.getMe();
        setAdmin(meData?.admin || null);
      } catch (meErr) {
        if (meErr?.status === 401 || meErr?.status === 403) {
          setCsrfToken("");
          setAdmin(null);
        } else {
          throw meErr;
        }
      }
    } catch (err) {
      setCsrfToken("");
      setAdmin(null);
      if (
        err?.status === 404 ||
        err?.message?.includes("Endpoint not found") ||
        err?.message?.includes("Failed to fetch")
      ) {
        setStatusError(
          "Backend Admin API is unreachable or outdated. Make sure the local Backend server is running on port 3000 or deploy the latest Backend to Vercel."
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const onUnauthorized = () => {
      setCsrfToken("");
      setAdmin(null);
    };
    window.addEventListener("admin:unauthorized", onUnauthorized);
    return () => window.removeEventListener("admin:unauthorized", onUnauthorized);
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    setAdmin(data?.admin || null);
    setHasAdmin(true);
    return data;
  }, []);

  const bootstrap = useCallback(async (payload) => {
    const data = await authService.bootstrap(payload);
    setAdmin(data?.admin || null);
    setHasAdmin(true);
    return data;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setAdmin(null);
  }, []);

  const hasModule = useCallback(
    (moduleKey) => hasModuleAccess(admin, moduleKey),
    [admin]
  );

  const value = useMemo(
    () => ({
      admin,
      hasAdmin,
      statusError,
      loading,
      isAuthenticated: Boolean(admin),
      isSuperAdmin: admin?.role === "super_admin",
      hasModule,
      login,
      bootstrap,
      logout,
      refreshSession,
    }),
    [
      admin,
      hasAdmin,
      statusError,
      loading,
      hasModule,
      login,
      bootstrap,
      logout,
      refreshSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
