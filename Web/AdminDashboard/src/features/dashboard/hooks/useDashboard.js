import { useCallback, useEffect, useState } from "react";
import dashboardService from "../services/dashboardService.js";

export function useDashboard(initialDays = 30) {
  const [days, setDays] = useState(initialDays);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    async (targetDays = days) => {
      setLoading(true);
      setError("");
      try {
        const res = await dashboardService.getOverview(targetDays);
        setData(res);
      } catch (err) {
        setError(err.message || "Failed to load dashboard overview.");
      } finally {
        setLoading(false);
      }
    },
    [days]
  );

  useEffect(() => {
    load(days);
  }, [days, load]);

  return { days, setDays, data, loading, error, reload: () => load(days) };
}

export default useDashboard;
