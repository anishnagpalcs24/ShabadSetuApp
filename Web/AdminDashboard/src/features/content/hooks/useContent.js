import { useCallback, useEffect, useState } from "react";
import contentService from "../services/contentService.js";

export function useContent() {
  const [items, setItems] = useState([]);
  const [liveKirtan, setLiveKirtan] = useState(null);
  const [maintenanceBanner, setMaintenanceBanner] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const contentRes = await contentService.list();
      setItems(contentRes?.items || []);
      setLiveKirtan(contentRes?.liveKirtan || null);
      setMaintenanceBanner(contentRes?.maintenanceBanner || null);
    } catch (err) {
      setError(err.message || "Failed to load app content.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return {
    items,
    liveKirtan,
    maintenanceBanner,
    loading,
    error,
    reload: load,
  };
}

export default useContent;
