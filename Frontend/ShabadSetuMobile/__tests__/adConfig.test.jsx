describe('AdMob configuration, AdBanner & InterstitialAdManager', () => {
  const originalDev = global.__DEV__;

  afterEach(() => {
    global.__DEV__ = originalDev;
    jest.useRealTimers();
    jest.restoreAllMocks();
    jest.resetModules();
    jest.clearAllMocks();
  });

  test('uses TestIds on Android emulator even when __DEV__ is false', () => {
    jest.resetModules();
    global.__DEV__ = false;
    const { Platform } = require('react-native');
    Platform.OS = 'android';
    jest.spyOn(Platform, 'constants', 'get').mockReturnValue({
      Fingerprint:
        'google/sdk_gphone64_x86_64/emu64xa:17/CE2A.260420.051.A2/16418371:user/release-keys',
      Model: 'sdk_gphone64_x86_64',
      Brand: 'google',
      Manufacturer: 'Google',
    });

    const { isEmulatorDevice, USE_TEST_ADS, AD_UNIT_IDS } = require('../src/ads/adConfig');
    const { TestIds } = require('react-native-google-mobile-ads');

    expect(isEmulatorDevice()).toBe(true);
    expect(USE_TEST_ADS).toBe(true);
    expect(AD_UNIT_IDS.appOpen).toBe(TestIds.APP_OPEN);
    expect(AD_UNIT_IDS.interstitial).toBe(TestIds.INTERSTITIAL);
    expect(AD_UNIT_IDS.banner).toBe(TestIds.ADAPTIVE_BANNER);
  });

  test('uses Live AdMob IDs on physical Android device when __DEV__ is false', () => {
    jest.resetModules();
    global.__DEV__ = false;
    const { Platform } = require('react-native');
    Platform.OS = 'android';
    jest.spyOn(Platform, 'constants', 'get').mockReturnValue({
      Fingerprint: 'samsung/dm3qxxx/dm3q:14/UP1A.231005.007/S918B:user/release-keys',
      Model: 'SM-S918B',
      Brand: 'samsung',
      Manufacturer: 'samsung',
    });

    const { isEmulatorDevice, USE_TEST_ADS, AD_UNIT_IDS } = require('../src/ads/adConfig');

    expect(isEmulatorDevice()).toBe(false);
    expect(USE_TEST_ADS).toBe(false);
    expect(AD_UNIT_IDS.appOpen).toBe('ca-app-pub-1322817830606512/1742006127');
    expect(AD_UNIT_IDS.interstitial).toBe('ca-app-pub-1322817830606512/7348937470');
    expect(AD_UNIT_IDS.banner).toBe('ca-app-pub-1322817830606512/3685256148');
  });

  test('defers InterstitialAd creation until initialize and retries on load error', () => {
    jest.useFakeTimers();
    jest.resetModules();
    const handlers = {};
    const mockAd = {
      load: jest.fn(),
      show: jest.fn(async () => {}),
      addAdEventListener: jest.fn((eventType, cb) => {
        handlers[eventType] = cb;
        return jest.fn();
      }),
    };

    const { InterstitialAd, AdEventType } = require('react-native-google-mobile-ads');
    InterstitialAd.createForAdRequest.mockReturnValue(mockAd);

    const {
      initializeInterstitialAds,
      showInterstitialAd,
    } = require('../src/ads/InterstitialAdManager');

    expect(InterstitialAd.createForAdRequest).not.toHaveBeenCalled();

    initializeInterstitialAds();
    expect(InterstitialAd.createForAdRequest).toHaveBeenCalledTimes(1);
    expect(mockAd.load).toHaveBeenCalledTimes(1);

    const validTypes = new Set(Object.values(AdEventType));
    Object.keys(handlers).forEach(type => {
      expect(validTypes.has(type)).toBe(true);
    });
    expect(handlers.undefined).toBeUndefined();

    // Error triggers a scheduled retry cleanly.
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    handlers[AdEventType.ERROR]({ code: 'no-fill', message: 'No fill' });
    jest.advanceTimersByTime(5000);
    expect(mockAd.load).toHaveBeenCalledTimes(2);
    warnSpy.mockRestore();

    const onNotReady = jest.fn();
    showInterstitialAd(onNotReady);
    expect(onNotReady).toHaveBeenCalledTimes(1);

    handlers[AdEventType.LOADED]();
    const onAfterClose = jest.fn();
    showInterstitialAd(onAfterClose);
    expect(mockAd.show).toHaveBeenCalledTimes(1);
    expect(onAfterClose).not.toHaveBeenCalled();

    handlers[AdEventType.CLOSED]();
    expect(onAfterClose).toHaveBeenCalledTimes(1);
    expect(mockAd.load).toHaveBeenCalledTimes(3);

    // Rapid follow-up taps within cooldown skip showing ad and navigate immediately.
    handlers[AdEventType.LOADED]();
    const onCooldownTap = jest.fn();
    showInterstitialAd(onCooldownTap);
    expect(onCooldownTap).toHaveBeenCalledTimes(1);
    expect(mockAd.show).toHaveBeenCalledTimes(1);

    // After 2-minute cooldown elapses, the next loaded interstitial can present again.
    jest.advanceTimersByTime(120 * 1000 + 1);
    const onAfterCooldown = jest.fn();
    showInterstitialAd(onAfterCooldown);
    expect(mockAd.show).toHaveBeenCalledTimes(2);
  });

  test('AdBanner waits for SDK initialization and retries on load failure', () => {
    jest.useFakeTimers();
    jest.resetModules();
    const React = require('react');
    const ReactTestRenderer = require('react-test-renderer');
    const { markAdsInitialized } = require('../src/ads/adConfig');
    const AdBanner = require('../src/ads/AdBanner').default;
    const { BannerAd } = require('react-native-google-mobile-ads');

    let tree;
    ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(<AdBanner />);
    });
    expect(tree.root.findAllByType(BannerAd).length).toBe(0);

    ReactTestRenderer.act(() => {
      markAdsInitialized();
    });
    const banners = tree.root.findAllByType(BannerAd);
    expect(banners.length).toBe(1);

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    ReactTestRenderer.act(() => {
      banners[0].props.onAdFailedToLoad({ code: 'no-fill', message: 'No fill' });
      jest.advanceTimersByTime(4000);
    });
    warnSpy.mockRestore();

    expect(tree.root.findAllByType(BannerAd).length).toBe(1);
    ReactTestRenderer.act(() => {
      tree.unmount();
    });
  });
});
