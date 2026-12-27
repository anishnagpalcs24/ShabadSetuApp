
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';

import mobileAds, {
  AdsConsent,
  AppOpenAd,
  AdEventType,
} from 'react-native-google-mobile-ads';

const devLog = (...args) => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log(...args);
  }
};

const devWarn = (...args) => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn(...args);
  }
};

import { AD_UNIT_IDS, markAdsInitialized } from './src/ads/adConfig';
import {
  initializeInterstitialAds,
} from './src/ads/InterstitialAdManager';

import {
  UserPreferencesProvider,
  useUserPreferences,
} from './src/context/UserPreferencesContext';

import { ReaderProvider } from './src/context/ReaderContext';
import { AudioPlayerProvider } from './src/context/AudioPlayerContext';
import {
  NotificationProvider,
  useNotifications,
} from './src/context/NotificationContext';
import { AppUpdateModal } from './src/components/AppUpdateModal';
import {
  checkPlayStoreUpdateAvailable,
  startPlayStoreUpdate,
} from './src/services/inAppUpdateService';
import {
  attachAppLifecycleAnalytics,
  trackRouteVisit,
} from './src/services/analyticsService';
import { AppNavigator } from './src/navigation/AppNavigator';

import { FONTS, RADII, SPACING } from './src/theme/tokens';

// --------------------------------------------------
// ADMOB CONFIGURATION (Test Ads in __DEV__ or Emulator; Live Ads in physical-device Release APK)
// --------------------------------------------------

const APP_OPEN_AD_UNIT_ID = AD_UNIT_IDS.appOpen;

const APP_OPEN_AD_COOLDOWN = 30 * 60 * 1000;
const APP_OPEN_AD_MAX_AGE = 4 * 60 * 60 * 1000;
const APP_OPEN_RETRY_DELAYS_MS = [5000, 15000, 30000];

// --------------------------------------------------
// NAVIGATION REF
// --------------------------------------------------

const navigationRef = createNavigationContainerRef();

const getActiveRouteName = state => {
  if (!state?.routes?.length) return '';

  const route = state.routes[state.index ?? 0];

  if (route.state) {
    return getActiveRouteName(route.state);
  }

  return route.name || '';
};

// Do not interrupt active Gurbani reading or listening.
const isAdAllowedOnRoute = routeName => {
  return !/(reader|audio|paath|player|nitnem|hukamnama)/i.test(
    routeName || '',
  );
};

const appLogo = require('./src/assets/images/logo.png');

// --------------------------------------------------
// MAIN APP SHELL
// --------------------------------------------------

const ShabadSetuShell = ({ adsInitialized }) => {
  const { isDark, amritvelaMode, colors, hydrated } =
    useUserPreferences();
  const { runtimeConfig } = useNotifications();

  const [showStartupLogo, setShowStartupLogo] = useState(true);
  const [activeRouteName, setActiveRouteName] = useState('');
  const [updateModalVisible, setUpdateModalVisible] = useState(false);
  const [updateStarting, setUpdateStarting] = useState(false);

  const sessionUpdateHandledRef = useRef(false);
  const updateCleanupRef = useRef(null);
  const updatePolicy = runtimeConfig?.app_update_policy || null;

  const splashOpacity = useRef(new Animated.Value(1)).current;

  // App Open Ad references
  const appOpenAdRef = useRef(null);
  const appOpenAdLoadedRef = useRef(false);
  const appOpenAdLoadingRef = useRef(false);
  const appOpenAdShowingRef = useRef(false);

  const appOpenAdLoadedAtRef = useRef(0);
  const appOpenAdLastShownAtRef = useRef(0);

  const pendingShowRef = useRef(true);
  const appStateRef = useRef(AppState.currentState);

  const canShowAppOpenAd =
    adsInitialized &&
    hydrated &&
    !showStartupLogo &&
    isAdAllowedOnRoute(activeRouteName);

  // Keep the latest screen eligibility available to ad callbacks.
  const canShowAppOpenAdRef = useRef(false);
  canShowAppOpenAdRef.current = canShowAppOpenAd;

  // --------------------------------------------------
  // STARTUP LOGO ANIMATION
  // --------------------------------------------------

  useEffect(() => {
    if (!hydrated || !showStartupLogo) return undefined;

    let cancelled = false;
    let activeAnimation = null;

    const timer = setTimeout(() => {
      activeAnimation = Animated.timing(splashOpacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      });
      activeAnimation.start(() => {
        if (!cancelled) {
          setShowStartupLogo(false);
        }
      });
    }, 900);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      activeAnimation?.stop?.();
    };
  }, [hydrated, showStartupLogo, splashOpacity]);

  // --------------------------------------------------
  // ADMOB APP OPEN AD
  // --------------------------------------------------

  useEffect(() => {
    if (!adsInitialized) return undefined;

    const appOpenAd = AppOpenAd.createForAdRequest(
      APP_OPEN_AD_UNIT_ID,
    );

    appOpenAdRef.current = appOpenAd;
    let retryAttempt = 0;
    let retryTimer = null;

    const clearRetryTimer = () => {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
    };

    const loadAppOpenAd = () => {
      if (
        appOpenAdLoadingRef.current ||
        appOpenAdLoadedRef.current ||
        appOpenAdShowingRef.current
      ) {
        return;
      }

      clearRetryTimer();
      appOpenAdLoadingRef.current = true;
      appOpenAd.load();
    };

    const showAppOpenAd = () => {
      if (
        !canShowAppOpenAdRef.current ||
        !appOpenAdLoadedRef.current ||
        appOpenAdShowingRef.current
      ) {
        return;
      }

      // Check whether the loaded ad has expired.
      const adAge = Date.now() - appOpenAdLoadedAtRef.current;

      if (adAge > APP_OPEN_AD_MAX_AGE) {
        appOpenAdLoadedRef.current = false;
        pendingShowRef.current = true;
        loadAppOpenAd();
        return;
      }

      // Apply cooldown after the first ad.
      if (
        appOpenAdLastShownAtRef.current > 0 &&
        Date.now() - appOpenAdLastShownAtRef.current <
          APP_OPEN_AD_COOLDOWN
      ) {
        pendingShowRef.current = false;
        return;
      }

      pendingShowRef.current = false;
      appOpenAdShowingRef.current = true;
      appOpenAdLoadedRef.current = false;
      appOpenAdLastShownAtRef.current = Date.now();

      appOpenAd.show().catch(error => {
        devWarn('App Open Ad show failed:', error);

        appOpenAdShowingRef.current = false;
        appOpenAdLoadedRef.current = false;

        loadAppOpenAd();
      });
    };

    // Ad successfully loaded.
    const unsubscribeLoaded = appOpenAd.addAdEventListener(
      AdEventType.LOADED,
      () => {
        clearRetryTimer();
        retryAttempt = 0;
        appOpenAdLoadingRef.current = false;
        appOpenAdLoadedRef.current = true;
        appOpenAdLoadedAtRef.current = Date.now();

        devLog('App Open Ad loaded successfully');

        if (pendingShowRef.current) {
          showAppOpenAd();
        }
      },
    );

    // Ad opened.
    const unsubscribeOpened = appOpenAd.addAdEventListener(
      AdEventType.OPENED,
      () => {
        appOpenAdShowingRef.current = true;
        devLog('App Open Ad opened');
      },
    );

    // Ad closed.
    const unsubscribeClosed = appOpenAd.addAdEventListener(
      AdEventType.CLOSED,
      () => {
        devLog('App Open Ad closed');

        appOpenAdShowingRef.current = false;
        appOpenAdLoadedRef.current = false;
        appOpenAdLoadingRef.current = false;

        loadAppOpenAd();
      },
    );

    // Ad failed.
    const unsubscribeError = appOpenAd.addAdEventListener(
      AdEventType.ERROR,
      error => {
        devWarn('App Open Ad error:', error?.code, error?.message);

        appOpenAdShowingRef.current = false;
        appOpenAdLoadedRef.current = false;
        appOpenAdLoadingRef.current = false;

        if (retryAttempt < APP_OPEN_RETRY_DELAYS_MS.length && !retryTimer) {
          const delay = APP_OPEN_RETRY_DELAYS_MS[retryAttempt];
          retryAttempt += 1;
          retryTimer = setTimeout(() => {
            retryTimer = null;
            loadAppOpenAd();
          }, delay);
        }
      },
    );

    // Load the first ad.
    loadAppOpenAd();

    // Detect when the user returns to the app.
    const appStateSubscription = AppState.addEventListener(
      'change',
      nextState => {
        const previousState = appStateRef.current;

        const returnedToForeground =
          (previousState === 'background' ||
            previousState === 'inactive') &&
          nextState === 'active';

        appStateRef.current = nextState;

        if (returnedToForeground) {
          pendingShowRef.current = true;

          if (appOpenAdLoadedRef.current) {
            showAppOpenAd();
          } else {
            loadAppOpenAd();
          }
        }
      },
    );

    return () => {
      clearRetryTimer();
      appStateSubscription.remove();

      unsubscribeLoaded();
      unsubscribeOpened();
      unsubscribeClosed();
      unsubscribeError();

      appOpenAdRef.current = null;
      appOpenAdLoadedRef.current = false;
      appOpenAdLoadingRef.current = false;
      appOpenAdShowingRef.current = false;
    };
  }, [adsInitialized]);

  // Show a pending ad when the startup logo disappears
  // or when the user navigates back to an eligible screen.
  useEffect(() => {
    if (!canShowAppOpenAd || !pendingShowRef.current) return;

    const ad = appOpenAdRef.current;

    if (!ad || !appOpenAdLoadedRef.current) return;
    if (appOpenAdShowingRef.current) return;

    // Check ad expiration.
    if (
      Date.now() - appOpenAdLoadedAtRef.current >
      APP_OPEN_AD_MAX_AGE
    ) {
      appOpenAdLoadedRef.current = false;
      appOpenAdLoadingRef.current = true;
      ad.load();
      return;
    }

    // Apply cooldown after the first display.
    if (
      appOpenAdLastShownAtRef.current > 0 &&
      Date.now() - appOpenAdLastShownAtRef.current <
        APP_OPEN_AD_COOLDOWN
    ) {
      pendingShowRef.current = false;
      return;
    }

    pendingShowRef.current = false;
    appOpenAdShowingRef.current = true;
    appOpenAdLoadedRef.current = false;
    appOpenAdLastShownAtRef.current = Date.now();

    ad.show().catch(error => {
      devWarn('App Open Ad show failed:', error);

      appOpenAdShowingRef.current = false;
      appOpenAdLoadedRef.current = false;
      appOpenAdLoadingRef.current = false;
      appOpenAdRef.current?.load();
    });
  }, [canShowAppOpenAd]);

  // --------------------------------------------------
  // GOOGLE PLAY IN-APP UPDATES (LAUNCH & FOREGROUND RESUME)
  // --------------------------------------------------

  useEffect(() => {
    if (!hydrated || showStartupLogo) return undefined;
    if (updatePolicy?.enabled === false) return undefined;

    let active = true;

    const evaluatePlayUpdate = async () => {
      if (!active || sessionUpdateHandledRef.current || updateModalVisible) {
        return;
      }
      const check = await checkPlayStoreUpdateAvailable();
      if (!active || !check?.available || sessionUpdateHandledRef.current) {
        return;
      }
      sessionUpdateHandledRef.current = true;
      setUpdateModalVisible(true);
    };

    evaluatePlayUpdate();

    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        evaluatePlayUpdate();
      }
    });

    return () => {
      active = false;
      sub?.remove?.();
    };
  }, [hydrated, showStartupLogo, updatePolicy?.enabled, updateModalVisible]);

  useEffect(() => {
    return () => {
      if (typeof updateCleanupRef.current === 'function') {
        updateCleanupRef.current();
        updateCleanupRef.current = null;
      }
    };
  }, []);

  const handleUpdateLater = () => {
    sessionUpdateHandledRef.current = true;
    setUpdateModalVisible(false);
  };

  const handleUpdateNow = async () => {
    setUpdateStarting(true);
    try {
      const flowType =
        updatePolicy?.updateType === 'immediate' ? 'immediate' : 'flexible';
      const outcome = await startPlayStoreUpdate({ updateType: flowType });
      if (typeof outcome?.cleanup === 'function') {
        updateCleanupRef.current = outcome.cleanup;
      }
      setUpdateModalVisible(false);
    } finally {
      setUpdateStarting(false);
    }
  };

  // --------------------------------------------------
  // NAVIGATION THEME
  // --------------------------------------------------

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.accent,
    },
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={
          showStartupLogo
            ? 'dark-content'
            : isDark || amritvelaMode
            ? 'light-content'
            : 'dark-content'
        }
        backgroundColor={showStartupLogo ? '#FFFFFF' : colors.surface}
      />

      <NavigationContainer
        ref={navigationRef}
        theme={navTheme}
        onReady={() => {
          const initialRoute = getActiveRouteName(navigationRef.getRootState());
          setActiveRouteName(initialRoute);
          trackRouteVisit(initialRoute);
        }}
        onStateChange={state => {
          const nextRoute = getActiveRouteName(state);
          setActiveRouteName(nextRoute);
          trackRouteVisit(nextRoute);
        }}
      >
        <AppNavigator />
      </NavigationContainer>

      <AppUpdateModal
        visible={updateModalVisible}
        message={updatePolicy?.message || ''}
        busy={updateStarting}
        onUpdateNow={handleUpdateNow}
        onLater={handleUpdateLater}
      />

      {/* STARTUP LOGO */}
      {showStartupLogo && (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.startupOverlay,
            {
              backgroundColor: '#FFFFFF',
              opacity: splashOpacity,
            },
          ]}
        >
          <View
            style={[
              styles.startupLogoWrap,
              styles.startupLogoBorder,
            ]}
          >
            <Image
              source={appLogo}
              style={styles.startupLogo}
              resizeMode="cover"
              fadeDuration={0}
              accessibilityLabel="ShabadSetu logo"
            />
          </View>

          <Text
            style={[
              styles.startupTitle,
              styles.startupTitleLight,
            ]}
          >
            ShabadSetu
          </Text>

          <Text
            style={[
              styles.startupSubtitle,
              styles.startupSubtitleLight,
            ]}
          >
            ਸ਼ਬਦ ਸੇਤੁ
          </Text>
        </Animated.View>
      )}
    </View>
  );
};

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },

  startupOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    elevation: 999,
  },

  startupLogoWrap: {
    width: 116,
    height: 116,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: SPACING.md,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.24,
    shadowRadius: 14,
  },

  startupLogo: {
    width: '100%',
    height: '100%',
  },

  startupLogoBorder: {
    borderColor: 'rgba(10, 33, 66, 0.12)',
  },

  startupTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 28,
    letterSpacing: 0.3,
  },

  startupTitleLight: {
    color: '#0A2142',
  },

  startupSubtitleLight: {
    color: '#9E7330',
  },

  startupSubtitle: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 16,
    marginTop: 4,
    borderRadius: RADII.sm,
  },
});

// --------------------------------------------------
// APP ENTRY
// --------------------------------------------------

const App = () => {
  const [adsInitialized, setAdsInitialized] = useState(false);

  useEffect(() => {
    let mounted = true;
    const detachLifecycle = attachAppLifecycleAnalytics();

    const initAds = async () => {
      try {
        if (typeof AdsConsent?.gatherConsent === 'function') {
          await AdsConsent.gatherConsent().catch(consentErr => {
            devWarn('AdMob consent gathering skipped/failed:', consentErr);
          });
        }
        await mobileAds().initialize();
        devLog('AdMob SDK initialized successfully');

        markAdsInitialized();

        // Preload Interstitial Ads.
        initializeInterstitialAds();

        devLog('Interstitial Ads initialization started');

        if (mounted) {
          setAdsInitialized(true);
        }
      } catch (error) {
        devWarn('AdMob initialization failed:', error);
      }
    };

    initAds();

    return () => {
      mounted = false;
      detachLifecycle?.();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <UserPreferencesProvider>
        <ReaderProvider>
          <AudioPlayerProvider>
            <NotificationProvider navigationRef={navigationRef}>
              <ShabadSetuShell
                adsInitialized={adsInitialized}
              />
            </NotificationProvider>
          </AudioPlayerProvider>
        </ReaderProvider>
      </UserPreferencesProvider>
    </SafeAreaProvider>
  );
};

export default App;
