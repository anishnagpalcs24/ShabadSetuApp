import { Platform } from 'react-native';
import { TestIds } from 'react-native-google-mobile-ads';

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

let adsInitializedState = false;
const initListeners = new Set();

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
