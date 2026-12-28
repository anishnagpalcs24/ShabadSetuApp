import { NativeModules, Platform } from 'react-native';

function loadInAppUpdatesModule() {
  if (Platform.OS !== 'android') {
    return null;
  }
  if (!NativeModules?.RNDeviceInfo) {
    return null;
  }
  try {
    const mod = require('sp-react-native-in-app-updates');
    const SpInAppUpdates = mod?.default || mod;
    if (typeof SpInAppUpdates !== 'function') {
      return null;
    }
    return {
      SpInAppUpdates,
      IAUUpdateKind: mod?.IAUUpdateKind || { FLEXIBLE: 0, IMMEDIATE: 1 },
      IAUInstallStatus: mod?.IAUInstallStatus || { DOWNLOADED: 11 },
    };
  } catch {
    return null;
  }
}

export async function checkPlayStoreUpdateAvailable() {
  const pkg = loadInAppUpdatesModule();
  if (!pkg) {
    return { available: false, supported: false };
  }

  try {
    const inAppUpdates = new pkg.SpInAppUpdates(false);
    const result = await inAppUpdates.checkNeedsUpdate();
    return {
      available: Boolean(result?.shouldUpdate),
      supported: true,
      result,
    };
  } catch (err) {
    // Gracefully handle devices/emulators without Google Play Store or sideloaded builds
    return {
      available: false,
      supported: false,
      error: err?.message || 'Play In-App Updates unavailable',
    };
  }
}

export async function startPlayStoreUpdate({
  updateType = 'flexible',
  onStatusChange,
} = {}) {
  const pkg = loadInAppUpdatesModule();
  if (!pkg) {
    return { started: false, cleanup: () => {} };
  }

  const inAppUpdates = new pkg.SpInAppUpdates(false);
  const updateKind =
    updateType === 'immediate'
      ? pkg.IAUUpdateKind.IMMEDIATE
      : pkg.IAUUpdateKind.FLEXIBLE;

  const statusListener = event => {
    if (typeof onStatusChange === 'function') {
      onStatusChange(event);
    }
    if (event?.status === pkg.IAUInstallStatus.DOWNLOADED) {
      try {
        inAppUpdates.installUpdate();
      } catch {
        // Non-fatal guard if Play UI already handles completion
      }
    }
  };

  if (updateKind === pkg.IAUUpdateKind.FLEXIBLE) {
    inAppUpdates.addStatusUpdateListener(statusListener);
  }

  try {
    await inAppUpdates.startUpdate({ updateType: updateKind });
    return {
      started: true,
      cleanup: () => {
        if (updateKind === pkg.IAUUpdateKind.FLEXIBLE) {
          try {
            inAppUpdates.removeStatusUpdateListener(statusListener);
          } catch {
            // Ignore cleanup errors
          }
        }
      },
    };
  } catch (err) {
    if (updateKind === pkg.IAUUpdateKind.FLEXIBLE) {
      try {
        inAppUpdates.removeStatusUpdateListener(statusListener);
      } catch {
        // Ignore cleanup errors
      }
    }
    return {
      started: false,
      error: err?.message || 'Unable to start Google Play update',
      cleanup: () => {},
    };
  }
}

export default {
  checkPlayStoreUpdateAvailable,
  startPlayStoreUpdate,
};
