import adsManagementService from "../services/adsManagement.service.js";
import { sendSuccess } from "../utils/api-response.js";

export const getPublicMobileAdConfig = async (req, res, next) => {
  try {
    const config = await adsManagementService.getPublicMobileAdConfig({
      platform: req.query.platform || "android",
    });
    res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    return sendSuccess(res, {
      statusCode: 200,
      message: "Mobile ad configuration fetched",
      data: config,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdsOverview = async (req, res, next) => {
  try {
    const overview = await adsManagementService.getOverview({
      range: req.query.range || "7d",
      startDate: req.query.startDate || "",
      endDate: req.query.endDate || "",
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Ads overview fetched",
      data: overview,
    });
  } catch (error) {
    next(error);
  }
};

export const triggerAdMobSync = async (req, res, next) => {
  try {
    const result = await adsManagementService.syncAdMobReports(
      {
        range: req.body?.range || req.query.range || "7d",
        startDate: req.body?.startDate || req.query.startDate || "",
        endDate: req.body?.endDate || req.query.endDate || "",
      },
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message:
        result.syncRecord?.status === "success"
          ? "AdMob reporting synchronized successfully"
          : "AdMob sync recorded",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const listAdPlacements = async (req, res, next) => {
  try {
    const placements = await adsManagementService.listPlacements({
      search: req.query.search || "",
      adFormat: req.query.adFormat || "",
      platform: req.query.platform || "",
      enabled: req.query.enabled ?? "",
      implementationStatus: req.query.implementationStatus || "",
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Ad placements fetched",
      data: {
        placements: Array.from(placements || []),
        migrationPending: Boolean(placements?.migrationPending),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createAdPlacement = async (req, res, next) => {
  try {
    const placement = await adsManagementService.createPlacement(req.body || {}, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: "Ad placement created",
      data: { placement },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdPlacement = async (req, res, next) => {
  try {
    const placement = await adsManagementService.updatePlacement(
      req.params.id,
      req.body || {},
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: "Ad placement updated",
      data: { placement },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAdPlacement = async (req, res, next) => {
  try {
    const deleted = await adsManagementService.deletePlacement(req.params.id, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Ad placement deleted",
      data: { deleted },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdControls = async (req, res, next) => {
  try {
    const controls = await adsManagementService.getControls();
    return sendSuccess(res, {
      statusCode: 200,
      message: "Ad controls fetched",
      data: controls,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdControls = async (req, res, next) => {
  try {
    const config = await adsManagementService.updateControls(req.body || {}, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "Ad controls saved",
      data: { config },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdsReports = async (req, res, next) => {
  try {
    const report = await adsManagementService.getReports({
      range: req.query.range || "7d",
      startDate: req.query.startDate || "",
      endDate: req.query.endDate || "",
      appId: req.query.appId || "",
      platform: req.query.platform || "",
      format: req.query.format || "",
      adUnitId: req.query.adUnitId || "",
      country: req.query.country || "",
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "AdMob reports fetched",
      data: { report },
    });
  } catch (error) {
    next(error);
  }
};

export const exportAdsReportsCsv = async (req, res, next) => {
  try {
    const csv = await adsManagementService.exportReportsCsv({
      range: req.query.range || "7d",
      startDate: req.query.startDate || "",
      endDate: req.query.endDate || "",
      appId: req.query.appId || "",
      platform: req.query.platform || "",
      format: req.query.format || "",
      adUnitId: req.query.adUnitId || "",
      country: req.query.country || "",
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="shabadsetu-admob-report.csv"'
    );
    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
};

export const getAdMobSettings = async (req, res, next) => {
  try {
    const data = await adsManagementService.getSettings();
    return sendSuccess(res, {
      statusCode: 200,
      message: "AdMob settings fetched",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdMobSettings = async (req, res, next) => {
  try {
    const settings = await adsManagementService.updateSettings(req.body || {}, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: "AdMob settings saved",
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};

export const testAdMobConnection = async (req, res, next) => {
  try {
    const connection = await adsManagementService.testSettingsConnection(
      {},
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: connection.authenticated
        ? "AdMob API connection succeeded"
        : connection.errorMessage || "AdMob API connection requires setup",
      data: connection,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdsCompliance = async (req, res, next) => {
  try {
    const compliance = await adsManagementService.getComplianceOverview();
    return sendSuccess(res, {
      statusCode: 200,
      message: "Policy and compliance status fetched",
      data: compliance,
    });
  } catch (error) {
    next(error);
  }
};

export const verifyAdsCompliance = async (req, res, next) => {
  try {
    const compliance = await adsManagementService.verifyAndRecordCompliance(
      {},
      { admin: req.admin, ipAddress: req.ip }
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: "Compliance check completed",
      data: compliance,
    });
  } catch (error) {
    next(error);
  }
};
