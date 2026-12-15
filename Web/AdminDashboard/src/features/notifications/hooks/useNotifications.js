import { useCallback, useEffect, useState } from "react";
import notificationsService from "../services/notificationsService.js";
import apiRequest from "../../../shared/services/apiClient.js";

export function useNotifications() {
  const [items, setItems] = useState([]);
  const [hukamnamaConfig, setHukamnamaConfig] = useState(null);
  const [hukamnamaLogs, setHukamnamaLogs] = useState([]);
  const [firebaseConfigured, setFirebaseConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [notifRes, settingsRes] = await Promise.all([
        notificationsService.list(),
        apiRequest("/admin/settings"),
      ]);
      setItems(notifRes?.items || []);
      setHukamnamaConfig(settingsRes?.settings?.hukamnama_scheduler || null);
      setHukamnamaLogs(settingsRes?.hukamnamaLogs || []);
      setFirebaseConfigured(Boolean(settingsRes?.serviceHealth?.firebaseConfigured));
    } catch (err) {
      setError(err.message || "Unable to fetch notification center data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return {
    items,
    hukamnamaConfig,
    hukamnamaLogs,
    firebaseConfigured,
    loading,
    error,
    reload: load,
  };
}

export default useNotifications;
