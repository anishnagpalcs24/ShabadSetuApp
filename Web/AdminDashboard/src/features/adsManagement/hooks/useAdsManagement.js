import { useCallback, useEffect, useState } from "react";
import adsService from "../services/adsService.js";
import { useToast } from "../../../shared/context/toastContextObject.js";

export function useAdsManagement() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState("overview");

  // Date & report filters
  const [dateRange, setDateRange] = useState("7d");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [reportFilters, setReportFilters] = useState({
    range: "7d",
    startDate: "",
    endDate: "",
    appId: "",
    platform: "all",
    format: "all",
    adUnitId: "",
    country: "",
  });

  // Domain states
  const [overview, setOverview] = useState(null);
  const [placements, setPlacements] = useState([]);
  const [controlsData, setControlsData] = useState(null);
  const [reportsData, setReportsData] = useState(null);
  const [complianceData, setComplianceData] = useState(null);
  const [settingsData, setSettingsData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [migrationPending, setMigrationPending] = useState(false);
  const [connectionTestResult, setConnectionTestResult] = useState(null);

  const loadOverview = useCallback(async () => {
    const res = await adsService.getOverview({
      range: dateRange,
      startDate: dateRange === "custom" ? customStartDate : "",
      endDate: dateRange === "custom" ? customEndDate : "",
    });
    setMigrationPending(Boolean(res?.migrationPending));
    setOverview(res);
  }, [dateRange, customStartDate, customEndDate]);

  const loadPlacements = useCallback(async () => {
    const res = await adsService.listPlacements();
    if (res?.migrationPending !== undefined) {
      setMigrationPending(Boolean(res.migrationPending));
    }
    setPlacements(res?.placements || []);
  }, []);

  const loadControls = useCallback(async () => {
    const res = await adsService.getControls();
    setMigrationPending(Boolean(res?.migrationPending));
    setControlsData(res);
  }, []);

  const loadReports = useCallback(async () => {
    const res = await adsService.getReports(reportFilters);
    if (res?.report?.migrationPending !== undefined) {
      setMigrationPending(Boolean(res.report.migrationPending));
    }
    setReportsData(res?.report || null);
  }, [reportFilters]);

  const loadCompliance = useCallback(async () => {
    const res = await adsService.getCompliance();
    setMigrationPending(Boolean(res?.migrationPending));
    setComplianceData(res);
  }, []);

  const loadSettings = useCallback(async () => {
    const res = await adsService.getSettings();
    setMigrationPending(Boolean(res?.migrationPending));
    setSettingsData(res);
  }, []);

  const refreshActiveTab = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (activeTab === "overview") {
        await loadOverview();
      } else if (activeTab === "placements") {
        await loadPlacements();
      } else if (activeTab === "controls") {
        await loadControls();
      } else if (activeTab === "reports") {
        await Promise.all([loadReports(), loadPlacements()]);
      } else if (activeTab === "compliance") {
        await loadCompliance();
      } else if (activeTab === "settings") {
        await loadSettings();
      }
    } catch (err) {
      setError(err.message || "Failed to load Ads Management data.");
    } finally {
      setLoading(false);
    }
  }, [
    activeTab,
    loadOverview,
    loadPlacements,
    loadControls,
    loadReports,
    loadCompliance,
    loadSettings,
  ]);

  useEffect(() => {
    refreshActiveTab();
  }, [refreshActiveTab]);

  const runMutation = useCallback(
    async (fn, successMsg) => {
      setBusy(true);
      try {
        const out = await fn();
        if (successMsg) toast.success(successMsg);
        await refreshActiveTab();
        return out;
      } catch (err) {
        toast.error(err.message || "Operation failed.");
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [toast, refreshActiveTab]
  );

  const testConnection = useCallback(async () => {
    setBusy(true);
    try {
      const result = await adsService.testConnection();
      setConnectionTestResult(result);
      if (result?.authenticated) {
        toast.success("AdMob Reporting API authenticated successfully.");
      } else if (result?.connectionStatus === "not_configured") {
        toast.info(
          result?.errorMessage ||
            "Google AdMob API OAuth2 credentials require backend setup."
        );
      } else {
        toast.error(
          result?.errorMessage || "AdMob Reporting API connection failed."
        );
      }
      await loadSettings().catch(() => {});
      return result;
    } catch (err) {
      toast.error(err.message || "Failed to test AdMob API connection.");
      throw err;
    } finally {
      setBusy(false);
    }
  }, [loadSettings, toast]);

  return {
    activeTab,
    setActiveTab,
    dateRange,
    setDateRange,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
    reportFilters,
    setReportFilters,
    overview,
    placements,
    controlsData,
    reportsData,
    complianceData,
    settingsData,
    connectionTestResult,
    loading,
    busy,
    error,
    migrationPending,
    refreshActiveTab,
    testConnection,
    syncNow: () =>
      runMutation(
        () =>
          adsService.triggerSync({
            range: dateRange,
            startDate: customStartDate,
            endDate: customEndDate,
          }),
        "AdMob synchronization request completed."
      ),
    createPlacement: (payload) =>
      runMutation(
        () => adsService.createPlacement(payload),
        "Ad placement created."
      ),
    updatePlacement: (id, payload) =>
      runMutation(
        () => adsService.updatePlacement(id, payload),
        "Ad placement updated."
      ),
    deletePlacement: (id) =>
      runMutation(
        () => adsService.deletePlacement(id),
        "Ad placement deleted."
      ),
    saveControls: (payload) =>
      runMutation(
        () => adsService.updateControls(payload),
        "Ad controls updated and mobile config version bumped."
      ),
    saveSettings: (payload) =>
      runMutation(
        () => adsService.updateSettings(payload),
        "AdMob configuration saved."
      ),
    verifyComplianceNow: () =>
      runMutation(
        () => adsService.verifyCompliance(),
        "Compliance verification completed."
      ),
    exportReportsCsv: async () => {
      try {
        await adsService.downloadReportsCsv(reportFilters);
        toast.success("AdMob CSV report downloaded.");
      } catch (err) {
        toast.error(err.message || "Failed to export CSV.");
      }
    },
  };
}

export default useAdsManagement;
