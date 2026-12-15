import { useCallback, useEffect, useState } from "react";
import distributionsService from "../services/distributionsService.js";

export function useDistributions() {
  const [data, setData] = useState({ summary: {}, distributions: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await distributionsService.getSummary();
      setData({
        summary: res?.summary || {},
        distributions: res?.distributions || [],
      });
    } catch (err) {
      setError(err.message || "Unable to load Seva distribution ledger.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return {
    summary: data.summary,
    distributions: data.distributions,
    loading,
    error,
    reload: load,
  };
}

export default useDistributions;
