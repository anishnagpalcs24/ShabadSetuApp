import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { TestIds } from 'react-native-google-mobile-ads';
import { AudioPro, AudioProState } from 'react-native-audio-pro';
import { getMobileBackendBaseUrls } from '../config/sevaConfig';

const REMOTE_CONFIG_STORAGE_KEY = '@shabadsetu_remote_ad_config_v1';
const DAILY_IMPRESSIONS_STORAGE_KEY = '@shabadsetu_ad_daily_impressions_v1';
const ADMOB_UNIT_RE = /^ca-app-pub-\d{16}\/\d{10}$/;

const LIVE_AD_UNIT_IDS = {
  appOpen: 'ca-app-pub-1322817830606512/1742006127',
  interstitial: 'ca-app-pub-1322817830606512/7348937470',
  banner: 'ca-app-pub-1322817830606512/3685256148',
};

const EMULATOR_SIGNATURES = [
  'sdk_gphone',
  'emu64',
  'emulator',
  'android sdk built for',
  'google_sdk',
  'goldfish',
  'ranchu',
  'vbox86',
  'genymotion',
  'bluestacks',
  'ldplayer',
  'droid4x',
  'bignox',
  'nox_player',
  'noxplayer',
];

export const DEFAULT_RESTRICTED_ROUTES = [
  'Reader',
  'GurbaniReader',
  'BaniReader',
  'Nitnem',
  'SundarGutka',
  'Audio',
  'AudioPlayer',
  'LiveKirtan',
  'LiveStreamPlayer',
  'Hukamnama',
];

export const DEFAULT_REMOTE_AD_CONFIG = {
  globalAdsEnabled: true,
  maintenancePause: false,
  pauseReason: null,
  enabledPlacementKeys: ['home_banner', 'interstitial_nav', 'app_open'],
  placements: {
    home_banner: {
      placementKey: 'home_banner',
      adFormat: 'adaptive_banner',
      adUnitId: LIVE_AD_UNIT_IDS.banner,
      environmentMode: 'production',
      enabled: true,
      implementationStatus: 'implemented',
    },
    interstitial_nav: {
      placementKey: 'interstitial_nav',
      adFormat: 'interstitial',
      adUnitId: LIVE_AD_UNIT_IDS.interstitial,
      environmentMode: 'production',
      enabled: true,
      implementationStatus: 'implemented',
    },
    app_open: {
      placementKey: 'app_open',
      adFormat: 'app_open',
      adUnitId: LIVE_AD_UNIT_IDS.appOpen,
      environmentMode: 'production',
      enabled: true,
      implementationStatus: 'implemented',
    },
  },
  frequencyControls: {
    maxInterstitialsPerSession: 3,
    minInterstitialIntervalSeconds: 120,
    maxDailyImpressionsPerUser: 20,
    appOpenCooldownMinutes: 30,
  },
  restrictedRoutes: DEFAULT_RESTRICTED_ROUTES,
  allowForcedRewarded: false,
  configVersion: 1,
  lastUpdatedAt: null,
  source: 'safe_defaults',
};

let adsInitializedState = false;
const initListeners = new Set();
const configListeners = new Set();

let currentRemoteConfig = { ...DEFAULT_REMOTE_AD_CONFIG };
let currentRouteName = '';
let sessionInterstitialCount = 0;
let dailyImpressionsState = {
  date: new Date().toISOString().slice(0, 10),
  count: 0,
};

export const isAdsInitialized = () => adsInitializedState;

export const markAdsInitialized = () => {
  if (adsInitializedState) return;
  adsInitializedState = true;
  initListeners.forEach(listener => {
    try {
      listener();
    } catch {}
  });
  initListeners.clear();
};

export const onAdsInitialized = listener => {
  if (typeof listener !== 'function') {
    return () => {};
  }
  if (adsInitializedState) {
    listener();
    return () => {};
  }
  initListeners.add(listener);
  return () => {
    initListeners.delete(listener);
  };
};

export const onAdConfigChange = listener => {
  if (typeof listener !== 'function') {
    return () => {};
  }
  configListeners.add(listener);
  return () => {
    configListeners.delete(listener);
  };
};

const notifyConfigListeners = () => {
  configListeners.forEach(listener => {
    try {
      listener(currentRemoteConfig);
    } catch {}
  });
};

/**
 * Detects whether the app is currently running on an Android emulator
 * (even in release APKs where __DEV__ is false) so emulator sessions
 * always receive AdMob test ads instead of live ads.
 */
export const isEmulatorDevice = () => {
  if (Platform.OS !== 'android') {
    return false;
  }

  const constants = Platform.constants || {};
  const fingerprint = String(constants.Fingerprint || '').toLowerCase();
  const model = String(constants.Model || '').toLowerCase();
  const brand = String(constants.Brand || '').toLowerCase();
  const manufacturer = String(constants.Manufacturer || '').toLowerCase();

  if (
    fingerprint.startsWith('generic') ||
    fingerprint.startsWith('unknown') ||
    brand === 'generic' ||
    brand === 'nox' ||
    manufacturer.includes('genymotion')
  ) {
    return true;
  }

  const combined = `${fingerprint} ${model} ${brand} ${manufacturer}`;
  return EMULATOR_SIGNATURES.some(signature => combined.includes(signature));
};

export const USE_TEST_ADS =
  (typeof __DEV__ !== 'undefined' && __DEV__) || isEmulatorDevice();

export const AD_UNIT_IDS = USE_TEST_ADS
  ? {
      appOpen: TestIds.APP_OPEN,
      interstitial: TestIds.INTERSTITIAL,
      banner: TestIds.ADAPTIVE_BANNER,
    }
  : LIVE_AD_UNIT_IDS;

function normalizeRemoteConfig(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.placements !== 'object') {
    return null;
  }

  const freq = raw.frequencyControls || {};
  return {
    globalAdsEnabled: raw.globalAdsEnabled !== false,
    maintenancePause: Boolean(raw.maintenancePause),
    pauseReason: raw.pauseReason || null,
    enabledPlacementKeys: Array.isArray(raw.enabledPlacementKeys)
      ? raw.enabledPlacementKeys
      : [],
    placements: raw.placements,
    frequencyControls: {
      maxInterstitialsPerSession:
        Number.isFinite(Number(freq.maxInterstitialsPerSession))
          ? Math.max(0, Number(freq.maxInterstitialsPerSession))
          : 3,
      minInterstitialIntervalSeconds:
        Number.isFinite(Number(freq.minInterstitialIntervalSeconds))
          ? Math.max(30, Number(freq.minInterstitialIntervalSeconds))
          : 120,
      maxDailyImpressionsPerUser:
        Number.isFinite(Number(freq.maxDailyImpressionsPerUser))
          ? Math.max(0, Number(freq.maxDailyImpressionsPerUser))
          : 20,
      appOpenCooldownMinutes:
        Number.isFinite(Number(freq.appOpenCooldownMinutes))
          ? Math.max(5, Number(freq.appOpenCooldownMinutes))
          : 30,
    },
    restrictedRoutes: Array.isArray(raw.restrictedRoutes) && raw.restrictedRoutes.length
      ? raw.restrictedRoutes
      : DEFAULT_RESTRICTED_ROUTES,
    allowForcedRewarded: false,
    configVersion: Number(raw.configVersion || 1),
    lastUpdatedAt: raw.lastUpdatedAt || null,
    source: raw.source || 'remote_db',
  };
}

export const getRemoteAdConfig = () => currentRemoteConfig;

export const setRemoteAdConfig = nextRaw => {
  const normalized = normalizeRemoteConfig(nextRaw);
  if (!normalized) return false;
  currentRemoteConfig = normalized;
  notifyConfigListeners();
  return true;
};

export const setCurrentAdRoute = routeName => {
  currentRouteName = String(routeName || '');
};

export const getCurrentAdRoute = () => currentRouteName;

export const areGlobalAdsEnabled = () =>
  Boolean(currentRemoteConfig.globalAdsEnabled) &&
  !currentRemoteConfig.maintenancePause;

export const isPlacementEnabled = placementKey => {
  if (!areGlobalAdsEnabled()) return false;
  const placement = currentRemoteConfig.placements?.[placementKey];
  if (!placement) return false;
  if (placement.implementationStatus === 'planned' || placement.implementationStatus === 'deprecated') {
    return false;
  }
  return Boolean(placement.enabled);
};

export const getPlacementAdUnitId = placementKey => {
  const formatTestMap = {
    home_banner: TestIds.ADAPTIVE_BANNER,
    interstitial_nav: TestIds.INTERSTITIAL,
    app_open: TestIds.APP_OPEN,
  };
  const fallbackLiveMap = {
    home_banner: LIVE_AD_UNIT_IDS.banner,
    interstitial_nav: LIVE_AD_UNIT_IDS.interstitial,
    app_open: LIVE_AD_UNIT_IDS.appOpen,
  };

  const placement = currentRemoteConfig.placements?.[placementKey];
  const testFallback = formatTestMap[placementKey] || TestIds.ADAPTIVE_BANNER;

  if (USE_TEST_ADS || placement?.environmentMode === 'test') {
    return testFallback;
  }

  const candidate = String(placement?.adUnitId || '').trim();
  if (ADMOB_UNIT_RE.test(candidate)) {
    return candidate;
  }

  return fallbackLiveMap[placementKey] || testFallback;
};

export const isSpiritualExperienceActive = routeOverride => {
  const routeToCheck = String(
    routeOverride !== undefined ? routeOverride : currentRouteName,
  ).trim();

  if (/(reader|audio|paath|player|nitnem|hukamnama|sundargutka|kirtan)/i.test(routeToCheck)) {
    return true;
  }

  const restricted = Array.isArray(currentRemoteConfig.restrictedRoutes)
    ? currentRemoteConfig.restrictedRoutes
    : DEFAULT_RESTRICTED_ROUTES;

  if (
    routeToCheck &&
    restricted.some(r => r.toLowerCase() === routeToCheck.toLowerCase())
  ) {
    return true;
  }

  try {
    const audioState = AudioPro?.getState?.();
    if (
      audioState === AudioProState.PLAYING ||
      audioState === AudioProState.LOADING
    ) {
      return true;
    }
  } catch {
    // Non-fatal AudioPro check guard
  }

  return false;
};

const todayYmd = () => new Date().toISOString().slice(0, 10);

export const canAcceptDailyImpression = () => {
  const maxDaily = Number(
    currentRemoteConfig.frequencyControls?.maxDailyImpressionsPerUser ?? 20,
  );
  if (maxDaily <= 0) return false;
  const today = todayYmd();
  if (dailyImpressionsState.date !== today) {
    dailyImpressionsState = { date: today, count: 0 };
  }
  return dailyImpressionsState.count < maxDaily;
};

export const canShowSessionInterstitial = () => {
  const maxSession = Number(
    currentRemoteConfig.frequencyControls?.maxInterstitialsPerSession ?? 3,
  );
  return sessionInterstitialCount < maxSession && canAcceptDailyImpression();
};

export const recordAdImpression = async (kind = 'banner') => {
  const today = todayYmd();
  if (dailyImpressionsState.date !== today) {
    dailyImpressionsState = { date: today, count: 0 };
  }
  dailyImpressionsState.count += 1;
  if (kind === 'interstitial') {
    sessionInterstitialCount += 1;
  }
  await AsyncStorage.setItem(
    DAILY_IMPRESSIONS_STORAGE_KEY,
    JSON.stringify(dailyImpressionsState),
  ).catch(() => {});
};

export async function hydrateDailyImpressionCount() {
  try {
    const raw = await AsyncStorage.getItem(DAILY_IMPRESSIONS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const today = todayYmd();
    if (parsed?.date === today && Number.isFinite(Number(parsed.count))) {
      dailyImpressionsState = { date: today, count: Number(parsed.count) };
    }
  } catch {
    // Safe ignore
  }
}

export async function loadCachedRemoteAdConfig() {
  try {
    const raw = await AsyncStorage.getItem(REMOTE_CONFIG_STORAGE_KEY);
    if (!raw) return currentRemoteConfig;
    const parsed = JSON.parse(raw);
    const normalized = normalizeRemoteConfig(parsed);
    if (normalized) {
      currentRemoteConfig = normalized;
      notifyConfigListeners();
    }
  } catch {
    // Ignore malformed cache and retain safe defaults
  }
  return currentRemoteConfig;
}

export async function fetchRemoteAdConfig({ timeoutMs = 8000 } = {}) {
  const baseUrls = getMobileBackendBaseUrls();
  const path = `/ads/config?platform=${encodeURIComponent(Platform.OS)}`;

  for (const baseUrl of baseUrls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: 'GET',
        signal: controller.signal,
      });
      const json = await response.json().catch(() => null);
      if (response.ok && json?.success !== false) {
        const candidate = json?.data ?? json;
        const normalized = normalizeRemoteConfig(candidate);
        if (normalized) {
          currentRemoteConfig = normalized;
          await AsyncStorage.setItem(
            REMOTE_CONFIG_STORAGE_KEY,
            JSON.stringify(normalized),
          ).catch(() => {});
          notifyConfigListeners();
          return currentRemoteConfig;
        }
      }
    } catch {
      // Try next backend candidate cleanly; fall back to cached or safe defaults
    } finally {
      clearTimeout(timer);
    }
  }

  return currentRemoteConfig;
}

export function resetRemoteAdStateForTesting() {
  currentRemoteConfig = { ...DEFAULT_REMOTE_AD_CONFIG };
  currentRouteName = '';
  sessionInterstitialCount = 0;
  dailyImpressionsState = { date: todayYmd(), count: 0 };
}
