import {
  InterstitialAd,
  AdEventType,
} from 'react-native-google-mobile-ads';
import {
  canShowSessionInterstitial,
  getPlacementAdUnitId,
  getRemoteAdConfig,
  isPlacementEnabled,
  isSpiritualExperienceActive,
  onAdConfigChange,
  recordAdImpression,
} from './adConfig';

const RETRY_DELAYS_MS = [5000, 15000, 30000];
const PLACEMENT_KEY = 'interstitial_nav';

let interstitial = null;
let interstitialUnitId = null;
let isLoaded = false;
let isLoading = false;
let isShowing = false;
let pendingAction = null;
let retryAttempt = 0;
let retryTimer = null;
let lastShownAt = 0;
let configUnsubscribe = null;

const logDevWarning = (...args) => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn(...args);
  }
};

const clearRetryTimer = () => {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
};

const flushPendingAction = () => {
  if (!pendingAction) return;
  const action = pendingAction;
  pendingAction = null;
  action();
};

const resetInterstitialInstance = () => {
  clearRetryTimer();
  interstitial = null;
  interstitialUnitId = null;
  isLoaded = false;
  isLoading = false;
};

const ensureInterstitialInstance = () => {
  const targetUnitId = getPlacementAdUnitId(PLACEMENT_KEY);
  if (interstitial && interstitialUnitId === targetUnitId) {
    return interstitial;
  }

  resetInterstitialInstance();
  interstitialUnitId = targetUnitId;

  const instance = InterstitialAd.createForAdRequest(targetUnitId);

  instance.addAdEventListener(AdEventType.LOADED, () => {
    clearRetryTimer();
    retryAttempt = 0;
    isLoaded = true;
    isLoading = false;
  });

  instance.addAdEventListener(AdEventType.OPENED, () => {
    isShowing = true;
  });

  instance.addAdEventListener(AdEventType.ERROR, error => {
    logDevWarning('Interstitial Ad error:', error?.code, error?.message);

    isLoaded = false;
    isLoading = false;
    if (isShowing) {
      isShowing = false;
      flushPendingAction();
    }

    if (
      isPlacementEnabled(PLACEMENT_KEY) &&
      retryAttempt < RETRY_DELAYS_MS.length &&
      !retryTimer
    ) {
      const delay = RETRY_DELAYS_MS[retryAttempt];
      retryAttempt += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        loadInterstitialAd();
      }, delay);
    }
  });

  instance.addAdEventListener(AdEventType.CLOSED, () => {
    clearRetryTimer();
    retryAttempt = 0;
    isLoaded = false;
    isShowing = false;
    lastShownAt = Date.now();
    flushPendingAction();
    if (isPlacementEnabled(PLACEMENT_KEY)) {
      loadInterstitialAd();
    }
  });

  interstitial = instance;
  return interstitial;
};

const loadInterstitialAd = () => {
  if (!isPlacementEnabled(PLACEMENT_KEY)) return;
  if (isLoaded || isLoading || isShowing) return;
  clearRetryTimer();

  const ad = ensureInterstitialInstance();
  isLoading = true;
  ad.load();
};

const getCooldownMs = () => {
  const sec = Number(
    getRemoteAdConfig()?.frequencyControls?.minInterstitialIntervalSeconds ??
      120,
  );
  return Math.max(30, sec) * 1000;
};

// Start preloading after AdMob SDK initialization and keep synced with remote ad controls.
export const initializeInterstitialAds = () => {
  retryAttempt = 0;
  if (!configUnsubscribe) {
    configUnsubscribe = onAdConfigChange(() => {
      if (!isPlacementEnabled(PLACEMENT_KEY)) {
        clearRetryTimer();
        isLoaded = false;
        isLoading = false;
        return;
      }
      const nextUnit = getPlacementAdUnitId(PLACEMENT_KEY);
      if (interstitialUnitId && interstitialUnitId !== nextUnit) {
        resetInterstitialInstance();
      }
      loadInterstitialAd();
    });
  }
  loadInterstitialAd();
};

// Show interstitial if allowed & ready, otherwise execute navigation action immediately.
export const showInterstitialAd = (action, options = {}) => {
  if (typeof action !== 'function') return;

  // Avoid overlapping ad requests.
  if (isShowing || pendingAction) return;

  // Respect global ad toggle, maintenance pause, placement toggle, spiritual UX & caps.
  if (
    !isPlacementEnabled(PLACEMENT_KEY) ||
    isSpiritualExperienceActive(options.routeName) ||
    !canShowSessionInterstitial()
  ) {
    action();
    return;
  }

  const ad = ensureInterstitialInstance();
  const cooldownMs = getCooldownMs();

  // Enforce minimum cooldown between interstitials to protect UX and comply with AdMob policies.
  if (lastShownAt > 0 && Date.now() - lastShownAt < cooldownMs) {
    action();
    loadInterstitialAd();
    return;
  }

  // If no ad is ready, continue immediately and preload for next time.
  if (!isLoaded) {
    action();
    loadInterstitialAd();
    return;
  }

  pendingAction = action;
  isLoaded = false;
  isShowing = true;
  lastShownAt = Date.now();
  recordAdImpression('interstitial');

  Promise.resolve(ad.show()).catch(error => {
    logDevWarning('Interstitial Ad presentation error:', error);

    isShowing = false;
    isLoaded = false;
    flushPendingAction();
    loadInterstitialAd();
  });
};
