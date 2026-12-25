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
      const report = await reportsService.getAll();
      setData(report);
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
