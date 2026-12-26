import { google } from "googleapis";
import env from "../config/env.js";
import logger from "../utils/logger.js";

const ADMOB_SCOPES = [
  "https://www.googleapis.com/auth/admob.readonly",
  "https://www.googleapis.com/auth/admob.report",
];

const IST_TZ = "Asia/Kolkata";

const formatIstYmd = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

const shiftYmd = (ymd, deltaDays) => {
  const [y, m, d] = String(ymd).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
};

const toAdMobDateObj = (ymd) => {
  const [year, month, day] = String(ymd).split("-").map(Number);
  return { year, month, day };
};

const normalizePublisherId = (raw) => {
  const val = String(raw || "").trim();
  if (!val) return "";
  if (val.startsWith("ca-app-pub-")) {
    return val.replace(/^ca-app-/, "");
  }
  return val;
};

const toAccountResourceName = (publisherId) => {
  const clean = normalizePublisherId(publisherId);
  if (!clean) return "";
  return clean.startsWith("accounts/") ? clean : `accounts/${clean}`;
};

const parseMetricValue = (entry) => {
  if (!entry || typeof entry !== "object") return 0;
  if (entry.microsValue !== undefined) {
    return Number(entry.microsValue) / 1_000_000;
  }
  if (entry.integerValue !== undefined) {
    return Number(entry.integerValue);
  }
  if (entry.doubleValue !== undefined) {
    return Number(entry.doubleValue);
  }
  return 0;
};

export const resolveAdDateRange = (
  range = "7d",
  customStart = "",
  customEnd = "",
  now = new Date()
) => {
  const today = formatIstYmd(now);
  const normalized = String(range || "7d").toLowerCase().trim();

  if (normalized === "today") {
    return { range: "today", startDate: today, endDate: today };
  }
  if (normalized === "30d" || normalized === "last_30_days") {
    return { range: "30d", startDate: shiftYmd(today, -29), endDate: today };
  }
  if (normalized === "90d" || normalized === "last_90_days") {
    return { range: "90d", startDate: shiftYmd(today, -89), endDate: today };
  }
  if (normalized === "custom" && /^\d{4}-\d{2}-\d{2}$/.test(customStart)) {
    const end = /^\d{4}-\d{2}-\d{2}$/.test(customEnd) ? customEnd : today;
    return customStart <= end
      ? { range: "custom", startDate: customStart, endDate: end }
      : { range: "custom", startDate: end, endDate: customStart };
  }
  return { range: "7d", startDate: shiftYmd(today, -6), endDate: today };
};

const GOOGLE_SAMPLE_ADMOB_ACCOUNT_PREFIX = "3940256099942544";

export function classifyAdMobIdentifier(value) {
  const clean = String(value || "").trim();
  if (!clean) {
    return {
      configured: false,
      mode: "not_configured",
      isTestId: false,
      isProductionId: false,
      value: null,
    };
  }
  const isTestId = clean.includes(GOOGLE_SAMPLE_ADMOB_ACCOUNT_PREFIX);
  return {
    configured: true,
    mode: isTestId ? "test" : "production",
    isTestId,
    isProductionId: !isTestId,
    value: clean,
  };
}

export function getAdMobConnectionDiagnostics({
  envConfig = env,
  publisherIdOverride = "",
  androidAppIdOverride = "",
  iosAppIdOverride = "",
} = {}) {
  const missingCredentials = [];
  if (!String(envConfig.ADMOB_CLIENT_ID || "").trim()) {
    missingCredentials.push("ADMOB_CLIENT_ID");
  }
  if (!String(envConfig.ADMOB_CLIENT_SECRET || "").trim()) {
    missingCredentials.push("ADMOB_CLIENT_SECRET");
  }
  if (!String(envConfig.ADMOB_REFRESH_TOKEN || "").trim()) {
    missingCredentials.push("ADMOB_REFRESH_TOKEN");
  }

  const publisherId = normalizePublisherId(
    publisherIdOverride || envConfig.ADMOB_PUBLISHER_ID || ""
  );
  if (!publisherId) {
    missingCredentials.push("ADMOB_PUBLISHER_ID");
  }

  const androidAppId =
    String(androidAppIdOverride || envConfig.ADMOB_ANDROID_APP_ID || "").trim() ||
    null;
  const iosAppId =
    String(iosAppIdOverride || envConfig.ADMOB_IOS_APP_ID || "").trim() || null;

  return {
    configured: missingCredentials.length === 0,
    missingCredentials,
    publisherId: publisherId || null,
    androidAppId,
    iosAppId,
    identifierModes: {
      publisher: classifyAdMobIdentifier(publisherId),
      androidApp: classifyAdMobIdentifier(androidAppId),
      iosApp: classifyAdMobIdentifier(iosAppId),
    },
    iosSampleTestAppId: "ca-app-pub-3940256099942544~1458002511",
    appAdsTxtUrl:
      String(envConfig.APP_ADS_TXT_URL || "").trim() ||
      "https://shabadsetu.vercel.app/app-ads.txt",
    apiScopes: ADMOB_SCOPES,
    consoleLinks: {
      admobConsole: "https://apps.admob.com",
      googleCloudCredentials: "https://console.cloud.google.com/apis/credentials",
      admobApiLibrary:
        "https://console.cloud.google.com/apis/library/admob.googleapis.com",
    },
    disclaimer:
      "Estimated earnings are retrieved solely from Google AdMob Reporting API and are not finalized payouts. AdMob reports may experience latency up to 24 hours.",
  };
}

function createAdMobClient(envConfig = env) {
  const oauth2Client = new google.auth.OAuth2(
    envConfig.ADMOB_CLIENT_ID,
    envConfig.ADMOB_CLIENT_SECRET,
    envConfig.ADMOB_REDIRECT_URI || undefined
  );
  oauth2Client.setCredentials({
    refresh_token: envConfig.ADMOB_REFRESH_TOKEN,
  });
  return google.admob({
    version: "v1",
    auth: oauth2Client,
  });
}

function parseNetworkReportChunks(rawChunks = []) {
  const chunks = Array.isArray(rawChunks) ? rawChunks : [rawChunks];
  const rows = [];

  for (const chunk of chunks) {
    if (!chunk?.row) continue;
    const dims = chunk.row.dimensionValues || {};
    const metrics = chunk.row.metricValues || {};

    const rawDate = dims.DATE?.value || "";
    const formattedDate =
      /^\d{8}$/.test(rawDate)
        ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
        : rawDate;

    rows.push({
      date: formattedDate || "—",
      appId: dims.APP?.value || "",
      appName: dims.APP?.displayLabel || dims.APP?.value || "ShabadSetu",
      platform: dims.PLATFORM?.value || "UNKNOWN",
      format: dims.FORMAT?.value || "UNKNOWN",
      adUnitId: dims.AD_UNIT?.value || "",
      adUnitName: dims.AD_UNIT?.displayLabel || dims.AD_UNIT?.value || "—",
      country: dims.COUNTRY?.value || "ALL",
      estimatedEarnings: Number(parseMetricValue(metrics.ESTIMATED_EARNINGS).toFixed(4)),
      impressions: Math.round(parseMetricValue(metrics.IMPRESSIONS)),
      clicks: Math.round(parseMetricValue(metrics.CLICKS)),
      adRequests: Math.round(parseMetricValue(metrics.AD_REQUESTS)),
      matchedRequests: Math.round(parseMetricValue(metrics.MATCHED_REQUESTS)),
      matchRate: Number((parseMetricValue(metrics.MATCH_RATE) * 100).toFixed(2)),
      showRate: Number((parseMetricValue(metrics.SHOW_RATE) * 100).toFixed(2)),
      eCpm: Number(parseMetricValue(metrics.IMPRESSION_RPM).toFixed(2)),
    });
  }

  let totalEarnings = 0;
  let totalImpressions = 0;
  let totalClicks = 0;
  let totalRequests = 0;
  let totalMatched = 0;

  const dailyMap = new Map();
  const formatMap = new Map();
  const adUnitMap = new Map();

  for (const r of rows) {
    totalEarnings += r.estimatedEarnings;
    totalImpressions += r.impressions;
    totalClicks += r.clicks;
    totalRequests += r.adRequests;
    totalMatched += r.matchedRequests;

    if (r.date && r.date !== "—") {
      const d = dailyMap.get(r.date) || {
        date: r.date,
        estimatedEarnings: 0,
        impressions: 0,
        clicks: 0,
        adRequests: 0,
        matchedRequests: 0,
      };
      d.estimatedEarnings += r.estimatedEarnings;
      d.impressions += r.impressions;
      d.clicks += r.clicks;
      d.adRequests += r.adRequests;
      d.matchedRequests += r.matchedRequests;
      dailyMap.set(r.date, d);
    }

    const fmt = formatMap.get(r.format) || {
      format: r.format,
      estimatedEarnings: 0,
      impressions: 0,
      clicks: 0,
      adRequests: 0,
    };
    fmt.estimatedEarnings += r.estimatedEarnings;
    fmt.impressions += r.impressions;
    fmt.clicks += r.clicks;
    fmt.adRequests += r.adRequests;
    formatMap.set(r.format, fmt);

    if (r.adUnitId || r.adUnitName) {
      const key = r.adUnitId || r.adUnitName;
      const u = adUnitMap.get(key) || {
        adUnitId: r.adUnitId,
        adUnitName: r.adUnitName,
        format: r.format,
        estimatedEarnings: 0,
        impressions: 0,
        clicks: 0,
        adRequests: 0,
      };
      u.estimatedEarnings += r.estimatedEarnings;
      u.impressions += r.impressions;
      u.clicks += r.clicks;
      u.adRequests += r.adRequests;
      adUnitMap.set(key, u);
    }
  }

  const matchRate =
    totalRequests > 0 ? Number(((totalMatched / totalRequests) * 100).toFixed(2)) : 0;
  const showRate =
    totalMatched > 0 ? Number(((totalImpressions / totalMatched) * 100).toFixed(2)) : 0;
  const eCpm =
    totalImpressions > 0
      ? Number(((totalEarnings / totalImpressions) * 1000).toFixed(2))
      : 0;

  return {
    metrics: {
      estimatedEarnings: Number(totalEarnings.toFixed(4)),
      impressions: totalImpressions,
      clicks: totalClicks,
      adRequests: totalRequests,
      matchedRequests: totalMatched,
      matchRate,
      showRate,
      eCpm,
    },
    dailySeries: Array.from(dailyMap.values())
      .map((d) => ({
        ...d,
        estimatedEarnings: Number(d.estimatedEarnings.toFixed(4)),
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    byFormat: Array.from(formatMap.values())
      .map((f) => ({
        ...f,
        estimatedEarnings: Number(f.estimatedEarnings.toFixed(4)),
      }))
      .sort((a, b) => b.estimatedEarnings - a.estimatedEarnings),
    byAdUnit: Array.from(adUnitMap.values())
      .map((u) => ({
        ...u,
        estimatedEarnings: Number(u.estimatedEarnings.toFixed(4)),
      }))
      .sort((a, b) => b.estimatedEarnings - a.estimatedEarnings),
    rows,
  };
}

export const admobService = {
  resolveAdDateRange,
  classifyAdMobIdentifier,
  getConnectionDiagnostics: getAdMobConnectionDiagnostics,

  async testConnection({
    publisherIdOverride = "",
    androidAppIdOverride = "",
    iosAppIdOverride = "",
    envConfig = env,
    admobClientOverride = null,
  } = {}) {
    const diagnostics = getAdMobConnectionDiagnostics({
      envConfig,
      publisherIdOverride,
      androidAppIdOverride,
      iosAppIdOverride,
    });
    const checkedAt = new Date().toISOString();

    if (!diagnostics.configured && !admobClientOverride) {
      return {
        configured: false,
        authenticated: false,
        connectionStatus: "not_configured",
        accountName: null,
        currencyCode: null,
        reportingTimeZone: null,
        appsCount: 0,
        apps: [],
        missingCredentials: diagnostics.missingCredentials,
        errorMessage:
          "Google AdMob API OAuth2 credentials are not configured on the backend server.",
        checkedAt,
      };
    }

    try {
      const admob = admobClientOverride || createAdMobClient(envConfig);
      const parent = toAccountResourceName(diagnostics.publisherId);
      let accountData = null;

      if (admob.accounts?.get && parent) {
        const acctRes = await admob.accounts.get({ name: parent });
        accountData = acctRes?.data || null;
      }

      const appsState = await this.fetchAccountAppsStatus({
        publisherIdOverride: diagnostics.publisherId || "",
        envConfig,
        admobClientOverride: admob,
      });

      if (appsState.connectionStatus === "error") {
        return {
          configured: true,
          authenticated: false,
          connectionStatus: "error",
          accountName: accountData?.name || null,
          currencyCode: accountData?.currencyCode || null,
          reportingTimeZone: accountData?.reportingTimeZone || null,
          appsCount: 0,
          apps: [],
          missingCredentials: [],
          errorMessage:
            appsState.errorMessage || "AdMob API authentication failed.",
          checkedAt,
        };
      }

      return {
        configured: true,
        authenticated: true,
        connectionStatus: "connected",
        accountName: accountData?.name || parent || null,
        currencyCode: accountData?.currencyCode || null,
        reportingTimeZone: accountData?.reportingTimeZone || null,
        appsCount: appsState.apps?.length || 0,
        apps: appsState.apps || [],
        missingCredentials: [],
        errorMessage: null,
        checkedAt,
      };
    } catch (err) {
      const safeError = String(
        err?.response?.data?.error?.message ||
          err?.message ||
          "AdMob API connection test failed."
      ).replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]");
      logger.warn(`AdMob testConnection error: ${safeError}`);
      return {
        configured: true,
        authenticated: false,
        connectionStatus: "error",
        accountName: null,
        currencyCode: null,
        reportingTimeZone: null,
        appsCount: 0,
        apps: [],
        missingCredentials: [],
        errorMessage: safeError,
        checkedAt,
      };
    }
  },

  async fetchNetworkReport({
    range = "7d",
    startDate = "",
    endDate = "",
    appId = "",
    platform = "",
    format = "",
    adUnitId = "",
    country = "",
    publisherIdOverride = "",
    envConfig = env,
    admobClientOverride = null,
  } = {}) {
    const diagnostics = getAdMobConnectionDiagnostics({
      envConfig,
      publisherIdOverride,
    });
    const resolvedRange = resolveAdDateRange(range, startDate, endDate);

    if (!diagnostics.configured && !admobClientOverride) {
      return {
        configured: false,
        setupRequired: true,
        connectionStatus: "not_configured",
        missingCredentials: diagnostics.missingCredentials,
        disclaimer: diagnostics.disclaimer,
        dateRange: resolvedRange,
        metrics: null,
        dailySeries: [],
        byFormat: [],
        byAdUnit: [],
        rows: [],
      };
    }

    const parent = toAccountResourceName(diagnostics.publisherId);
    const dimensionFilters = [];

    if (appId) {
      dimensionFilters.push({
        dimension: "APP",
        matchesAny: { values: [String(appId).trim()] },
      });
    }
    if (platform && platform !== "all") {
      dimensionFilters.push({
        dimension: "PLATFORM",
        matchesAny: { values: [String(platform).trim().toUpperCase()] },
      });
    }
    if (format && format !== "all") {
      const apiFormat = String(format).trim().toUpperCase().replace("ADAPTIVE_BANNER", "BANNER");
      dimensionFilters.push({
        dimension: "FORMAT",
        matchesAny: { values: [apiFormat] },
      });
    }
    if (adUnitId) {
      dimensionFilters.push({
        dimension: "AD_UNIT",
        matchesAny: { values: [String(adUnitId).trim()] },
      });
    }
    if (country && country !== "all") {
      dimensionFilters.push({
        dimension: "COUNTRY",
        matchesAny: { values: [String(country).trim().toUpperCase()] },
      });
    }

    try {
      const admob = admobClientOverride || createAdMobClient(envConfig);
      const response = await admob.accounts.networkReport.generate({
        parent,
        requestBody: {
          reportSpec: {
            dateRange: {
              startDate: toAdMobDateObj(resolvedRange.startDate),
              endDate: toAdMobDateObj(resolvedRange.endDate),
            },
            dimensions: ["DATE", "FORMAT", "AD_UNIT", "PLATFORM", "APP", "COUNTRY"],
            metrics: [
              "ESTIMATED_EARNINGS",
              "IMPRESSIONS",
              "CLICKS",
              "AD_REQUESTS",
              "MATCHED_REQUESTS",
              "MATCH_RATE",
              "SHOW_RATE",
              "IMPRESSION_RPM",
            ],
            ...(dimensionFilters.length > 0 ? { dimensionFilters } : {}),
            localizationSettings: {
              currencyCode: "INR",
              languageCode: "en-US",
            },
          },
        },
      });

      const parsed = parseNetworkReportChunks(response?.data || []);
      return {
        configured: true,
        setupRequired: false,
        connectionStatus: "connected",
        missingCredentials: [],
        disclaimer: diagnostics.disclaimer,
        dateRange: resolvedRange,
        ...parsed,
      };
    } catch (err) {
      const safeError = String(err?.response?.data?.error?.message || err?.message || "AdMob reporting request failed")
        .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]");
      logger.warn(`AdMob networkReport error: ${safeError}`);
      return {
        configured: true,
        setupRequired: false,
        connectionStatus: "error",
        errorMessage: safeError,
        missingCredentials: [],
        disclaimer: diagnostics.disclaimer,
        dateRange: resolvedRange,
        metrics: null,
        dailySeries: [],
        byFormat: [],
        byAdUnit: [],
        rows: [],
      };
    }
  },

  async fetchAccountAppsStatus({
    publisherIdOverride = "",
    envConfig = env,
    admobClientOverride = null,
  } = {}) {
    const diagnostics = getAdMobConnectionDiagnostics({
      envConfig,
      publisherIdOverride,
    });

    if (!diagnostics.configured && !admobClientOverride) {
      return {
        configured: false,
        connectionStatus: "not_configured",
        apps: [],
      };
    }

    try {
      const admob = admobClientOverride || createAdMobClient(envConfig);
      const parent = toAccountResourceName(diagnostics.publisherId);
      const response = await admob.accounts.apps.list({ parent, pageSize: 50 });
      const apps = Array.isArray(response?.data?.apps) ? response.data.apps : [];
      return {
        configured: true,
        connectionStatus: "connected",
        apps: apps.map((app) => ({
          name: app.name,
          appId: app.appId,
          platform: app.platform,
          approvalState: app.appApprovalState || "UNKNOWN",
          displayName: app.linkedAppInfo?.displayName || app.manualAppInfo?.displayName || app.appId,
          appStoreId: app.linkedAppInfo?.appStoreId || null,
        })),
      };
    } catch (err) {
      const safeError = String(err?.response?.data?.error?.message || err?.message || "AdMob apps check failed")
        .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]");
      logger.warn(`AdMob apps.list error: ${safeError}`);
      return {
        configured: true,
        connectionStatus: "error",
        errorMessage: safeError,
        apps: [],
      };
    }
  },

  async verifyAppAdsTxt({
    appAdsUrl = env.APP_ADS_TXT_URL || "https://shabadsetu.vercel.app/app-ads.txt",
    publisherId = env.ADMOB_PUBLISHER_ID || "",
    fetchImpl = fetch,
  } = {}) {
    const cleanUrl = String(appAdsUrl || "").trim();
    const cleanPubId = normalizePublisherId(publisherId);

    if (!cleanUrl) {
      return {
        url: null,
        reachable: false,
        verified: false,
        status: "not_configured",
        checkedAt: new Date().toISOString(),
        error: "app-ads.txt URL is not configured.",
      };
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(cleanUrl);
      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        throw new Error("Unsupported URL protocol");
      }
    } catch {
      return {
        url: cleanUrl,
        reachable: false,
        verified: false,
        status: "invalid_url",
        checkedAt: new Date().toISOString(),
        error: "Invalid app-ads.txt URL format.",
      };
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      let res;
      let text = "";
      try {
        res = await fetchImpl(parsedUrl.toString(), {
          method: "GET",
          signal: controller.signal,
          headers: { Accept: "text/plain,*/*" },
        });
        text = res.ok ? await res.text() : "";
      } finally {
        clearTimeout(timer);
      }

      if (!res.ok) {
        return {
          url: parsedUrl.toString(),
          reachable: false,
          verified: false,
          status: "unreachable",
          statusCode: res.status,
          checkedAt: new Date().toISOString(),
          error: `HTTP ${res.status} returned when fetching app-ads.txt`,
        };
      }

      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#"));

      const matchedLine = cleanPubId
        ? lines.find((line) => line.toLowerCase().includes(cleanPubId.toLowerCase())) || null
        : lines[0] || null;

      return {
        url: parsedUrl.toString(),
        reachable: true,
        verified: Boolean(matchedLine),
        status: matchedLine ? "verified" : "publisher_missing",
        statusCode: res.status,
        lineCount: lines.length,
        matchedLine,
        checkedAt: new Date().toISOString(),
        error: matchedLine
          ? null
          : "app-ads.txt is reachable, but matching publisher ID entry was not found.",
      };
    } catch (err) {
      return {
        url: parsedUrl.toString(),
        reachable: false,
        verified: false,
        status: "unreachable",
        checkedAt: new Date().toISOString(),
        error: err?.message || "Failed to fetch app-ads.txt",
      };
    }
  },
};

export default admobService;
