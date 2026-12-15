import { useCallback, useEffect, useState } from "react";
import contentService from "../services/contentService.js";
import apiRequest from "../../../shared/services/apiClient.js";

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
      const [contentRes, settingsRes] = await Promise.all([
        contentService.list(),
        apiRequest("/admin/settings"),
      ]);
      setItems(contentRes?.items || []);
      setLiveKirtan(settingsRes?.settings?.live_kirtan || null);
      setMaintenanceBanner(settingsRes?.settings?.maintenance_banner || null);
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
