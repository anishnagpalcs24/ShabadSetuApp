import { NativeModules, Platform } from 'react-native';

const mockCheckNeedsUpdate = jest.fn();
const mockStartUpdate = jest.fn();
const mockInstallUpdate = jest.fn();
const mockAddListener = jest.fn();
const mockRemoveListener = jest.fn();

jest.mock('sp-react-native-in-app-updates', () => {
  const Ctor = jest.fn().mockImplementation(() => ({
    checkNeedsUpdate: mockCheckNeedsUpdate,
    startUpdate: mockStartUpdate,
    installUpdate: mockInstallUpdate,
    addStatusUpdateListener: mockAddListener,
    removeStatusUpdateListener: mockRemoveListener,
  }));
  Ctor.IAUUpdateKind = { FLEXIBLE: 0, IMMEDIATE: 1 };
  Ctor.IAUInstallStatus = { DOWNLOADED: 11 };
  return {
    __esModule: true,
    default: Ctor,
    IAUUpdateKind: { FLEXIBLE: 0, IMMEDIATE: 1 },
    IAUInstallStatus: { DOWNLOADED: 11 },
  };
});

import {
  checkPlayStoreUpdateAvailable,
  startPlayStoreUpdate,
} from '../src/services/inAppUpdateService';
import { navigateForNotification } from '../src/context/NotificationContext';

describe('Google Play In-App Updates & Notification Tap Navigation', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    NativeModules.RNDeviceInfo = { getVersion: () => '1.0.2' };
  });

  afterAll(() => {
    Platform.OS = originalOs;
  });

  test('checkPlayStoreUpdateAvailable returns available=true when shouldUpdate is true', async () => {
    mockCheckNeedsUpdate.mockResolvedValue({ shouldUpdate: true });
    const res = await checkPlayStoreUpdateAvailable();
    expect(res.available).toBe(true);
    expect(res.supported).toBe(true);
  });

  test('checkPlayStoreUpdateAvailable handles unavailable Play Store gracefully without throwing', async () => {
    mockCheckNeedsUpdate.mockRejectedValue(new Error('Play Store unavailable'));
    const res = await checkPlayStoreUpdateAvailable();
    expect(res.available).toBe(false);
    expect(res.supported).toBe(false);
  });

  test('checkPlayStoreUpdateAvailable skips safely when RNDeviceInfo native module is missing', async () => {
    const prev = NativeModules.RNDeviceInfo;
    delete NativeModules.RNDeviceInfo;
    try {
      const res = await checkPlayStoreUpdateAvailable();
      expect(res).toEqual({ available: false, supported: false });
      expect(mockCheckNeedsUpdate).not.toHaveBeenCalled();
    } finally {
      NativeModules.RNDeviceInfo = prev;
    }
  });

  test('startPlayStoreUpdate flexible attaches listener, installs on DOWNLOADED, and cleans up listener', async () => {
    mockStartUpdate.mockResolvedValue(undefined);
    const { started, cleanup } = await startPlayStoreUpdate({
      updateType: 'flexible',
    });

    expect(started).toBe(true);
    expect(mockAddListener).toHaveBeenCalledTimes(1);
    expect(mockStartUpdate).toHaveBeenCalledWith({ updateType: 0 });

    const listener = mockAddListener.mock.calls[0][0];
    listener({ status: 11 });
    expect(mockInstallUpdate).toHaveBeenCalledTimes(1);

    cleanup();
    expect(mockRemoveListener).toHaveBeenCalledWith(listener);
  });

  test('startPlayStoreUpdate immediate launches IMMEDIATE flow without flexible listener', async () => {
    mockStartUpdate.mockResolvedValue(undefined);
    const { started } = await startPlayStoreUpdate({ updateType: 'immediate' });
    expect(started).toBe(true);
    expect(mockStartUpdate).toHaveBeenCalledWith({ updateType: 1 });
    expect(mockAddListener).not.toHaveBeenCalled();
  });

  test('navigateForNotification supports all simplified Admin Open Screen targets', () => {
    const navigate = jest.fn();
    const navRef = { isReady: () => true, navigate };

    navigateForNotification(navRef, 'Notifications', {});
    expect(navigate).toHaveBeenLastCalledWith('Notifications', {});

    navigateForNotification(navRef, 'Hukamnama', {});
    expect(navigate).toHaveBeenLastCalledWith('Hukamnama', {});

    navigateForNotification(navRef, 'Home', {});
    expect(navigate).toHaveBeenLastCalledWith('MainTabs', {
      screen: 'HomeTab',
      params: {},
    });

    navigateForNotification(navRef, 'Reader', {});
    expect(navigate).toHaveBeenLastCalledWith('MainTabs', {
      screen: 'ReaderTab',
      params: {},
    });

    navigateForNotification(navRef, 'Nitnem', {});
    expect(navigate).toHaveBeenLastCalledWith('Nitnem', {});

    navigateForNotification(navRef, 'AudioLibrary', {});
    expect(navigate).toHaveBeenLastCalledWith('MainTabs', {
      screen: 'AudioTab',
      params: {},
    });

    navigateForNotification(navRef, 'Seva', {});
    expect(navigate).toHaveBeenLastCalledWith('Seva', {});
  });
});
