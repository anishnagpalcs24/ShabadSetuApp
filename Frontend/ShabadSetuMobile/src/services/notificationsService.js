import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, Platform } from 'react-native';
import notifee, { AndroidImportance } from '@notifee/react-native';
import { getApps } from '@react-native-firebase/app';
import messaging from '@react-native-firebase/messaging';
import { SEVA_BACKEND_BASE_URL } from '../config/sevaConfig';

const DEVICE_ID_STORAGE_KEY = '@shabadsetu_mobile_device_id';
const NOTIFICATIONS_CACHE_KEY = '@shabadsetu_notifications_cache';
const NOTIFICATION_CHANNEL_ID = 'shabadsetu-updates';

let cachedDeviceId = null;

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.success === false) {
      throw new Error(data?.message || 'Unable to reach ShabadSetu server.');
    }
    return data?.data ?? data;
  } finally {
    clearTimeout(timer);
  }
}

export async function getOrCreateDeviceId() {
  if (cachedDeviceId) {
    return cachedDeviceId;
  }
  try {
    const existing = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) {
      cachedDeviceId = existing;
      return existing;
    }
    const generated = `and_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    cachedDeviceId = generated;
    return generated;
  } catch {
    return 'android-default-device';
  }
}

export function isFirebaseReady() {
  try {
    const apps = typeof getApps === 'function' ? getApps() : [];
    return Array.isArray(apps) && apps.length > 0;
  } catch {
    return false;
  }
}

export async function ensureAndroidNotificationPermission() {
  try {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        return false;
      }
    }

    if (notifee?.createChannel) {
      await notifee.createChannel({
        id: NOTIFICATION_CHANNEL_ID,
        name: 'ShabadSetu Updates & Hukamnama',
        importance: AndroidImportance.HIGH,
      });
    }

    if (isFirebaseReady()) {
      const msgInstance = messaging();
      await msgInstance.requestPermission();
    }

    return true;
  } catch {
    return false;
  }
}

export async function obtainFcmTokenSafely() {
  if (!isFirebaseReady()) {
    return null;
  }
  try {
    const token = await messaging().getToken();
    return token || null;
  } catch {
    return null;
  }
}

export async function registerDeviceWithBackend({
  notificationsEnabled = true,
  hukamnamaEnabled = true,
  appVersion = '1.0.0',
} = {}) {
  const deviceId = await getOrCreateDeviceId();
  const fcmToken = await obtainFcmTokenSafely();

  return fetchJsonWithTimeout(
    `${SEVA_BACKEND_BASE_URL}/notifications/register-device`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId,
        fcmToken,
        platform: Platform.OS,
        appVersion,
        notificationsEnabled,
        hukamnamaEnabled,
      }),
    },
  );
}

export async function displayForegroundPushNotice(remoteMessage) {
  try {
    const title =
      remoteMessage?.notification?.title ||
      remoteMessage?.data?.title ||
      'ShabadSetu';
    const body =
      remoteMessage?.notification?.body || remoteMessage?.data?.body || '';
    if (!body && !title) return;

    await notifee.displayNotification({
      title,
      body,
      data: remoteMessage?.data || {},
      android: {
        channelId: NOTIFICATION_CHANNEL_ID,
        importance: AndroidImportance.HIGH,
        pressAction: { id: 'default' },
      },
    });
  } catch {
    // Non-fatal foreground local notification display guard
  }
}

export async function fetchMobileNotifications(limit = 50) {
  const deviceId = await getOrCreateDeviceId();
  try {
    const data = await fetchJsonWithTimeout(
      `${SEVA_BACKEND_BASE_URL}/notifications?deviceId=${encodeURIComponent(
        deviceId,
      )}&limit=${encodeURIComponent(limit)}`,
    );
    const items = Array.isArray(data?.items) ? data.items : [];
    const unreadCount = Number(data?.unreadCount ?? 0);

    await AsyncStorage.setItem(
      NOTIFICATIONS_CACHE_KEY,
      JSON.stringify({ items, unreadCount, cachedAt: Date.now() }),
    ).catch(() => {});

    return { items, unreadCount, fromCache: false };
  } catch (err) {
    const rawCache = await AsyncStorage.getItem(NOTIFICATIONS_CACHE_KEY).catch(
      () => null,
    );
    if (rawCache) {
      const parsed = JSON.parse(rawCache);
      return {
        items: Array.isArray(parsed?.items) ? parsed.items : [],
        unreadCount: Number(parsed?.unreadCount ?? 0),
        fromCache: true,
        error: err.message,
      };
    }
    throw err;
  }
}

export async function markNotificationRead(notificationId) {
  const deviceId = await getOrCreateDeviceId();
  return fetchJsonWithTimeout(
    `${SEVA_BACKEND_BASE_URL}/notifications/${encodeURIComponent(
      notificationId,
    )}/read`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId }),
    },
  );
}

export async function markAllNotificationsRead() {
  const deviceId = await getOrCreateDeviceId();
  return fetchJsonWithTimeout(
    `${SEVA_BACKEND_BASE_URL}/notifications/read-all`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId }),
    },
  );
}

export async function fetchPublishedAppContent() {
  return fetchJsonWithTimeout(`${SEVA_BACKEND_BASE_URL}/content/published`);
}

export async function submitUserFeedback({
  category = 'feedback',
  subject,
  message,
  contactEmail = '',
  appVersion = '1.0.0',
}) {
  const deviceId = await getOrCreateDeviceId();
  return fetchJsonWithTimeout(`${SEVA_BACKEND_BASE_URL}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceId,
      category,
      subject,
      message,
      contactEmail: contactEmail || null,
      appVersion,
    }),
  });
}

export default {
  getOrCreateDeviceId,
  isFirebaseReady,
  ensureAndroidNotificationPermission,
  registerDeviceWithBackend,
  displayForegroundPushNotice,
  fetchMobileNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  fetchPublishedAppContent,
  submitUserFeedback,
};
