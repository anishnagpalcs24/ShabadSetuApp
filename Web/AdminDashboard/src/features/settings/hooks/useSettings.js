import { useCallback, useEffect, useState } from "react";
import settingsService from "../services/settingsService.js";

export function useSettings() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await settingsService.getAll();
      setData(res);
    } catch (err) {
      setError(err.message || "Failed to load admin settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: load };
}

export default useSettings;
