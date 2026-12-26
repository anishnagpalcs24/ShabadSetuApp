import { RefreshCw } from "lucide-react";
import PageHero from "../../../shared/components/PageHero.jsx";
import StateNotice from "../../../shared/components/StateNotice.jsx";
import useAdsManagement from "../hooks/useAdsManagement.js";
import OverviewTab from "./components/OverviewTab.jsx";
import PlacementsTab from "./components/PlacementsTab.jsx";
import ControlsTab from "./components/ControlsTab.jsx";
import ReportsTab from "./components/ReportsTab.jsx";
import ComplianceTab from "./components/ComplianceTab.jsx";
import SettingsTab from "./components/SettingsTab.jsx";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "placements", label: "Ad Placements" },
  { key: "controls", label: "Ad Controls" },
  { key: "reports", label: "Revenue & Analytics" },
  { key: "compliance", label: "Policy & Compliance" },
  { key: "settings", label: "AdMob Settings" },
];

export function AdsManagementPage() {
  const ads = useAdsManagement();

  return (
    <div className="stack" style={{ gap: 16 }}>
      <PageHero
        title="Ads Management & AdMob Controls"
        subtitle="Manage ShabadSetu Mobile Google AdMob placements, remote frequency caps, policy compliance, and official AdMob revenue reporting"
        actions={
          <button
            type="button"
            className="ac-hero-ghost-btn"
            onClick={ads.refreshActiveTab}
            disabled={ads.loading}
          >
            <RefreshCw size={15} />
            <span>{ads.loading ? "Refreshing..." : "Refresh"}</span>
          </button>
        }
      />

      <StateNotice type="error" message={ads.error} onRetry={ads.refreshActiveTab} />

      {ads.migrationPending ? (
        <StateNotice
          type="info"
          message="Database migration 011_create_ads_management_tables is pending on PostgreSQL. Showing safe read-only defaults; apply migration 011 to save changes."
        />
      ) : null}

      <div style={{ overflowX: "auto" }}>
        <div className="ac-segmented" role="tablist" aria-label="Ads Management sections">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={ads.activeTab === tab.key}
              className={`ac-seg-btn ${ads.activeTab === tab.key ? "active" : ""}`}
              onClick={() => ads.setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {ads.activeTab === "overview" ? (
        <OverviewTab
          overview={ads.overview}
          dateRange={ads.dateRange}
          setDateRange={ads.setDateRange}
          customStartDate={ads.customStartDate}
          setCustomStartDate={ads.setCustomStartDate}
          customEndDate={ads.customEndDate}
          setCustomEndDate={ads.setCustomEndDate}
          syncNow={ads.syncNow}
          onOpenSettings={() => ads.setActiveTab("settings")}
          loading={ads.loading}
          busy={ads.busy}
        />
      ) : null}

      {ads.activeTab === "placements" ? (
        <PlacementsTab
          placements={ads.placements}
          loading={ads.loading}
          busy={ads.busy}
          onCreate={ads.createPlacement}
          onUpdate={ads.updatePlacement}
          onDelete={ads.deletePlacement}
        />
      ) : null}

      {ads.activeTab === "controls" ? (
        <ControlsTab
          controlsData={ads.controlsData}
          loading={ads.loading}
          busy={ads.busy}
          onSaveControls={ads.saveControls}
          onTogglePlacement={ads.updatePlacement}
        />
      ) : null}

      {ads.activeTab === "reports" ? (
        <ReportsTab
          report={ads.reportsData}
          placements={ads.placements}
          filters={ads.reportFilters}
          setFilters={ads.setReportFilters}
          loading={ads.loading}
          onRefresh={ads.refreshActiveTab}
          onExportCsv={ads.exportReportsCsv}
        />
      ) : null}

      {ads.activeTab === "compliance" ? (
        <ComplianceTab
          compliance={ads.complianceData}
          loading={ads.loading}
          busy={ads.busy}
          onVerifyNow={ads.verifyComplianceNow}
        />
      ) : null}

      {ads.activeTab === "settings" ? (
        <SettingsTab
          settingsData={ads.settingsData}
          connectionTestResult={ads.connectionTestResult}
          loading={ads.loading}
          busy={ads.busy}
          onSaveSettings={ads.saveSettings}
          onTestConnection={ads.testConnection}
        />
      ) : null}
    </div>
  );
}

export default AdsManagementPage;
