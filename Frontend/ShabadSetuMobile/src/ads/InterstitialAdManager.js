import {
  InterstitialAd,
  AdEventType,
} from 'react-native-google-mobile-ads';
import { AD_UNIT_IDS } from './adConfig';

const RETRY_DELAYS_MS = [5000, 15000, 30000];

let interstitial = null;
let isLoaded = false;
let isLoading = false;
let isShowing = false;
let pendingAction = null;
let retryAttempt = 0;
let retryTimer = null;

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

const ensureInterstitialInstance = () => {
  if (interstitial) return interstitial;

  const instance = InterstitialAd.createForAdRequest(
    AD_UNIT_IDS.interstitial,
  );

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
    console.warn('Interstitial Ad error:', error?.code, error?.message);

    isLoaded = false;
    isLoading = false;
    if (isShowing) {
      isShowing = false;
      flushPendingAction();
    }

    if (retryAttempt < RETRY_DELAYS_MS.length && !retryTimer) {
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
    flushPendingAction();
    loadInterstitialAd();
  });

  interstitial = instance;
  return interstitial;
};

const loadInterstitialAd = () => {
  if (isLoaded || isLoading || isShowing) return;
  clearRetryTimer();

  const ad = ensureInterstitialInstance();
  isLoading = true;
  ad.load();
};

// Start preloading after AdMob SDK initialization.
export const initializeInterstitialAds = () => {
  retryAttempt = 0;
  loadInterstitialAd();
};

// Show interstitial if ready, otherwise execute navigation action immediately.
export const showInterstitialAd = action => {
  if (typeof action !== 'function') return;

  const ad = ensureInterstitialInstance();

  // Avoid overlapping ad requests.
  if (isShowing || pendingAction) return;

  // If no ad is ready, continue immediately and preload for next time.
  if (!isLoaded) {
    action();
    loadInterstitialAd();
    return;
  }

  pendingAction = action;
  isLoaded = false;
  isShowing = true;

  Promise.resolve(ad.show()).catch(error => {
    console.warn('Interstitial Ad presentation error:', error);

    isShowing = false;
    isLoaded = false;
    flushPendingAction();
    loadInterstitialAd();
  });
};
