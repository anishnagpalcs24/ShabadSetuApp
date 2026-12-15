import { useCallback, useEffect, useState } from "react";
import feedbackService from "../services/feedbackService.js";

export function useFeedback() {
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await feedbackService.list({ status, category });
      setTickets(res?.tickets || []);
    } catch (err) {
      setError(err.message || "Unable to load support tickets.");
    } finally {
      setLoading(false);
    }
  }, [status, category]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    status,
    setStatus,
    category,
    setCategory,
    tickets,
    loading,
    error,
    reload: load,
  };
}

export default useFeedback;
