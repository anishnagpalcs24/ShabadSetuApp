import React from 'react';

global.fetch = jest.fn(async () => ({
  ok: true,
  json: async () => ({ banis: [] }),
}));

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = {};
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async key => (key in store ? store[key] : null)),
      setItem: jest.fn(async (key, val) => {
        store[key] = String(val);
      }),
      removeItem: jest.fn(async key => {
        delete store[key];
      }),
      clear: jest.fn(async () => {
        Object.keys(store).forEach(k => delete store[k]);
      }),
    },
  };
});

jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    onForegroundEvent: jest.fn(() => jest.fn()),
    onBackgroundEvent: jest.fn(),
    getTriggerNotifications: jest.fn(async () => []),
    cancelTriggerNotifications: jest.fn(async () => {}),
    createChannel: jest.fn(async () => 'spiritual-reminders'),
    displayNotification: jest.fn(async () => 'displayed-notif-id'),
    createTriggerNotification: jest.fn(async ({ id }) => id),
    requestPermission: jest.fn(async () => ({ authorizationStatus: 1 })),
  },
  AndroidImportance: { HIGH: 4 },
  AuthorizationStatus: { DENIED: 0, AUTHORIZED: 1, PROVISIONAL: 2 },
  EventType: { DELIVERED: 0, PRESS: 1 },
  RepeatFrequency: { WEEKLY: 2 },
  TriggerType: { TIMESTAMP: 0 },
}));

jest.mock('@op-engineering/op-sqlite', () => ({
  moveAssetsDatabase: jest.fn(async () => true),
  open: jest.fn(() => ({
    execute: jest.fn(() => ({ rows: [] })),
    delete: jest.fn(),
  })),
}));

jest.mock('react-native-audio-pro', () => ({
  AudioPro: {
    configure: jest.fn(),
    play: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
    stop: jest.fn(),
    clear: jest.fn(),
    seekTo: jest.fn(),
    setPlaybackSpeed: jest.fn(),
    setVolume: jest.fn(),
    getState: jest.fn(() => 'IDLE'),
    getPlayingTrack: jest.fn(() => null),
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  AudioProContentType: { MUSIC: 'MUSIC', SPEECH: 'SPEECH' },
  AudioProEventType: {
    STATE_CHANGED: 'STATE_CHANGED',
    PROGRESS: 'PROGRESS',
    TRACK_ENDED: 'TRACK_ENDED',
    REMOTE_NEXT: 'REMOTE_NEXT',
    REMOTE_PREV: 'REMOTE_PREV',
    PLAYBACK_ERROR: 'PLAYBACK_ERROR',
  },
  AudioProState: {
    IDLE: 'IDLE',
    STOPPED: 'STOPPED',
    LOADING: 'LOADING',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    ERROR: 'ERROR',
  },
  useAudioPro: jest.fn(() => ({
    state: 'IDLE',
    position: 0,
    duration: 0,
    playingTrack: null,
    playbackSpeed: 1,
    volume: 1,
    error: null,
  })),
}));

jest.mock('react-native-svg', () => {
  const { View } = require('react-native');
  const MockSvg = props => <View {...props} />;
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    Defs: MockSvg,
    LinearGradient: MockSvg,
    Stop: MockSvg,
    Path: MockSvg,
    Circle: MockSvg,
    Line: MockSvg,
    Polyline: MockSvg,
    Rect: MockSvg,
  };
});

jest.mock('react-native-screens', () => ({
  enableScreens: jest.fn(),
  screensEnabled: jest.fn(() => false),
  compatibilityFlags: {
    usesNewAndroidHeaderHeightImplementation: true,
  },
  featureFlags: {
    experiment: {},
  },
  ScreenContainer: ({ children }) => children,
  Screen: ({ children }) => children,
  NativeScreen: ({ children }) => children,
  ScreenStack: ({ children }) => children,
  ScreenStackItem: ({ children }) => children,
  ScreenFooter: ({ children }) => children,
  ScreenContentWrapper: ({ children }) => children,
  ScreenStackHeaderConfig: () => null,
  ScreenStackHeaderSubview: () => null,
  ScreenStackHeaderLeftView: () => null,
  ScreenStackHeaderRightView: () => null,
  ScreenStackHeaderCenterView: () => null,
  ScreenStackHeaderTitleView: () => null,
  ScreenStackHeaderBackButtonImage: () => null,
  ScreenStackHeaderSearchBarView: () => null,
  FullWindowOverlay: ({ children }) => children,
}));

jest.mock('react-native-safe-area-context', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }) => <View>{children}</View>,
    SafeAreaView: ({ children, style }) => (
      <View style={style}>{children}</View>
    ),
    SafeAreaInsetsContext: ReactLib.createContext(inset),
    SafeAreaFrameContext: ReactLib.createContext(frame),
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets: inset, frame },
  };
});

jest.mock('react-native-blur-overlay', () => {
  const { View } = require('react-native');
  const BlurOverlay = ({ visible, children, style, customStyles }) =>
    visible ? (
      <View style={[style, customStyles]}>{children}</View>
    ) : null;
  const BlurTarget = ({ children, style }) => (
    <View style={style}>{children}</View>
  );
  return {
    __esModule: true,
    default: BlurOverlay,
    BlurTarget,
    openOverlay: jest.fn(),
    closeOverlay: jest.fn(),
    DEFAULT_ID: 'default',
  };
});

jest.mock('react-native-google-mobile-ads', () => {
  const { View } = require('react-native');
  const createMockAd = () => ({
    load: jest.fn(),
    show: jest.fn(async () => {}),
    addAdEventListener: jest.fn(() => jest.fn()),
  });
  return {
    __esModule: true,
    default: jest.fn(() => ({
      initialize: jest.fn(async () => []),
      setRequestConfiguration: jest.fn(async () => {}),
    })),
    AdsConsent: {
      gatherConsent: jest.fn(async () => ({ canRequestAds: true })),
      getConsentInfo: jest.fn(async () => ({
        privacyOptionsRequirementStatus: 'NOT_REQUIRED',
      })),
      showPrivacyOptionsForm: jest.fn(async () => ({})),
    },
    AppOpenAd: {
      createForAdRequest: jest.fn(createMockAd),
    },
    InterstitialAd: {
      createForAdRequest: jest.fn(createMockAd),
    },
    BannerAd: props => <View {...props} />,
    BannerAdSize: {
      BANNER: 'BANNER',
      ANCHORED_ADAPTIVE_BANNER: 'ANCHORED_ADAPTIVE_BANNER',
      LARGE_ANCHORED_ADAPTIVE_BANNER: 'LARGE_ANCHORED_ADAPTIVE_BANNER',
      INLINE_ADAPTIVE_BANNER: 'INLINE_ADAPTIVE_BANNER',
    },
    AdEventType: {
      LOADED: 'loaded',
      ERROR: 'error',
      OPENED: 'opened',
      PAID: 'paid',
      CLICKED: 'clicked',
      CLOSED: 'closed',
      IMPRESSION: 'impression',
    },
    TestIds: {
      APP_OPEN: 'test-app-open-id',
      INTERSTITIAL: 'test-interstitial-id',
      ADAPTIVE_BANNER: 'test-adaptive-banner-id',
    },
  };
});

jest.mock('react-native-razorpay', () => ({
  __esModule: true,
  default: {
    open: jest.fn(async () => ({
      razorpay_payment_id: 'pay_mock_123',
      razorpay_order_id: 'order_mock_123',
      razorpay_signature: 'sig_mock_123',
    })),
  },
}));

jest.mock('@react-native-firebase/app', () => ({
  __esModule: true,
  default: {},
  getApps: jest.fn(() => [{}]),
}), { virtual: true });

jest.mock('@react-native-firebase/messaging', () => {
  const mockInstance = {
    hasPermission: jest.fn(async () => 1),
    requestPermission: jest.fn(async () => 1),
    registerDeviceForRemoteMessages: jest.fn(async () => {}),
    getToken: jest.fn(async () => 'fcm_mock_token_123456'),
    onTokenRefresh: jest.fn(() => jest.fn()),
    onMessage: jest.fn(() => jest.fn()),
    onNotificationOpenedApp: jest.fn(() => jest.fn()),
    getInitialNotification: jest.fn(async () => null),
    setBackgroundMessageHandler: jest.fn(),
  };
  const fn = jest.fn(() => mockInstance);
  return {
    __esModule: true,
    default: fn,
  };
}, { virtual: true });

jest.mock('react-native-webview', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    WebView: props => <View {...props} />,
    default: props => <View {...props} />,
  };
});
