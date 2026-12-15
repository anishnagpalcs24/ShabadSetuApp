import { useCallback, useEffect, useState } from "react";
import reportsService from "../services/reportsService.js";

export function useReports() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dashboard, distributions, notificationsRes, settings] =
        await reportsService.getAll();
      setData({
        dashboard,
        distributions,
        notifications: notificationsRes?.items || [],
        settings,
      });
    } catch (err) {
      setError(err.message || "Unable to load operational reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: load };
}

export default useReports;
