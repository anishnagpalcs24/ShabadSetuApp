import { useCallback, useEffect, useState } from "react";
import notificationsService from "../services/notificationsService.js";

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
      const notifRes = await notificationsService.list();
      setItems(notifRes?.items || []);
      setHukamnamaConfig(notifRes?.hukamnamaConfig || null);
      setHukamnamaLogs(notifRes?.hukamnamaLogs || []);
      setFirebaseConfigured(Boolean(notifRes?.firebaseConfigured));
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
