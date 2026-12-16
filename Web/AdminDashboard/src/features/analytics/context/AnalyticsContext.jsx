import { useCallback, useEffect, useMemo, useState } from "react";
import { AnalyticsContext } from "./analyticsContextObject.js";
import analyticsService from "../services/analyticsService.js";

export function AnalyticsProvider({ children }) {
  const [range, setRange] = useState("last_30_days");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchAnalytics = useCallback(
    async (overrides = {}) => {
      const activeRange = overrides.range ?? range;
      const activeStart = overrides.startDate ?? customStart;
      const activeEnd = overrides.endDate ?? customEnd;

      if (activeRange === "custom" && (!activeStart || !activeEnd)) {
        return;
      }

      setLoading(true);
      setError("");
      try {
        const res = await analyticsService.getAnalytics({
          range: activeRange,
          startDate: activeStart,
          endDate: activeEnd,
        });
        setData(res);
      } catch (err) {
        setError(err.message || "Failed to load user analytics.");
      } finally {
        setLoading(false);
      }
    },
    [range, customStart, customEnd]
  );

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const applyPreset = useCallback((nextPreset) => {
    setRange(nextPreset);
  }, []);

  const applyCustomRange = useCallback((startDate, endDate) => {
    setCustomStart(startDate);
    setCustomEnd(endDate);
    setRange("custom");
  }, []);

  const value = useMemo(
    () => ({
      range,
      customStart,
      customEnd,
      data,
      loading,
      error,
      applyPreset,
      applyCustomRange,
      reload: () => fetchAnalytics(),
    }),
    [
      range,
      customStart,
      customEnd,
      data,
      loading,
      error,
      applyPreset,
      applyCustomRange,
      fetchAnalytics,
    ]
  );

  return (
    <AnalyticsContext.Provider value={value}>
      {children}
    </AnalyticsContext.Provider>
  );
}

export default AnalyticsProvider;
