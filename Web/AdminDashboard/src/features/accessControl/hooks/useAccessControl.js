import { useCallback, useEffect, useState } from "react";
import accessControlService from "../services/accessControlService.js";

export function useAccessControl() {
  const [admins, setAdmins] = useState([]);
  const [modules, setModules] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await accessControlService.getOverview();
      setAdmins(data?.admins || []);
      setModules(data?.modules || []);
      setAuditLogs(data?.auditLogs || []);
    } catch (err) {
      setError(err.message || "Failed to load access control settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return {
    admins,
    modules,
    auditLogs,
    loading,
    error,
    reload: load,
  };
}

export default useAccessControl;
