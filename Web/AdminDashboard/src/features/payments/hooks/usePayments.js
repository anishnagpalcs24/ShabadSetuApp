import { useCallback, useEffect, useState } from "react";
import paymentsService from "../services/paymentsService.js";

export function usePayments() {
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    startDate: "",
    endDate: "",
  });
  const [data, setData] = useState({ payments: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (activeFilters = filters) => {
    setLoading(true);
    setError("");
    try {
      const res = await paymentsService.list(activeFilters);
      setData({
        payments: res?.payments || [],
        summary: res?.summary || {},
      });
    } catch (err) {
      setError(err.message || "Unable to fetch payment records.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load(filters);
  }, [filters, load]);

  return {
    filters,
    setFilters,
    payments: data.payments,
    summary: data.summary,
    loading,
    error,
    reload: () => load(filters),
  };
}

export default usePayments;
