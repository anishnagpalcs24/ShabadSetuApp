import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, Platform } from 'react-native';
import notifee, { AndroidImportance } from '@notifee/react-native';
import { getMobileBackendBaseUrls } from '../config/sevaConfig';
import { fetchTodayHukamnama } from './hukamnamaApi';

const DEVICE_ID_STORAGE_KEY = '@shabadsetu_mobile_device_id';
const DEVICE_TOKEN_STORAGE_KEY = '@shabadsetu_mobile_device_token';
const NOTIFICATIONS_CACHE_KEY = '@shabadsetu_notifications_cache';
const NOTIFIED_IDS_KEY = '@shabadsetu_notified_ids';
const LOCAL_READ_IDS_KEY = '@shabadsetu_local_read_notification_ids';
const NOTIFICATION_CHANNEL_ID = 'shabadsetu-general';
const LEGACY_NOTIFICATION_CHANNEL_ID = 'shabadsetu-updates';

async function ensureNotificationChannels() {
  if (!notifee?.createChannel) return;
  await notifee.createChannel({
    id: NOTIFICATION_CHANNEL_ID,
    name: 'ShabadSetu Updates & Hukamnama',
    importance: AndroidImportance.HIGH,
  });
  await notifee.createChannel({
    id: LEGACY_NOTIFICATION_CHANNEL_ID,
    name: 'ShabadSetu General Notifications',
    importance: AndroidImportance.HIGH,
  });
}

let cachedDeviceId = null;
let cachedDeviceToken = null;

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.success === false) {
      const error = new Error(
        data?.message || `Request failed with status ${res.status}`,
      );
      error.status = res.status;
      throw error;
    }
    return data?.data ?? data;
  } finally {
    clearTimeout(timer);
  }
}

async function requestMobileBackend(path, options = {}) {
  const candidates = getMobileBackendBaseUrls();
  let lastError = null;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;

  for (const baseUrl of candidates) {
    try {
      return await fetchJsonWithTimeout(`${baseUrl}${cleanPath}`, options);
    } catch (err) {
      lastError = err;
      // Try next candidate only when unreachable or 404 (e.g. un-redeployed host)
    }
  }

  throw lastError || new Error('Unable to reach ShabadSetu server.');
}

export function normalizeNotificationItem(item) {
  if (!item || typeof item !== 'object') return null;
  const body = String(item.message || item.body || '').trim();
  const type = String(item.type || item.notification_type || 'announcement');
  return {
    id: String(item.id),
    title: String(item.title || 'ShabadSetu'),
    body,
    message: body,
    type,
    notification_type: type,
    image_url: item.image_url || null,
    action_route: item.action_route || 'Notifications',
    action_params: item.action_params || {},
    hukamnama_date: item.hukamnama_date || null,
    created_at: item.sent_at || item.created_at || null,
    is_read: Boolean(item.is_read),
    read_at: item.read_at || null,
  };
}

/**
 * Retains all active in-app notification categories (Announcement, App Update,
 * Maintenance, Gurbani Information, Seva, Live Stream, and latest Daily Hukamnama),
 * excluding push-only dispatches and superseded Hukamnama entries.
 */
export function filterSupportedNotificationItems(rawList) {
  const normalized = (Array.isArray(rawList) ? rawList : [])
    .map(normalizeNotificationItem)
    .filter(
      item =>
        item &&
        String(item.action_params?.deliveryMethod || '').toLowerCase() !== 'push',
    );

  const hukamnamaItems = normalized
    .filter(item => item.type === 'hukamnama')
    .sort((a, b) => {
      const aTime =
        new Date(a.hukamnama_date || a.created_at || 0).getTime() || 0;
      const bTime =
        new Date(b.hukamnama_date || b.created_at || 0).getTime() || 0;
      return bTime - aTime;
    })
    .slice(0, 1);

  const otherItems = normalized.filter(item => item.type !== 'hukamnama');

  return [...otherItems, ...hukamnamaItems].sort((a, b) => {
    const aTime = new Date(a.created_at || a.hukamnama_date || 0).getTime() || 0;
    const bTime = new Date(b.created_at || b.hukamnama_date || 0).getTime() || 0;
    return bTime - aTime;
  });
}

export const filterHukamnamaOnlyItems = filterSupportedNotificationItems;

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

async function getStoredDeviceToken() {
  if (cachedDeviceToken) {
    return cachedDeviceToken;
  }
  try {
    const existing = await AsyncStorage.getItem(DEVICE_TOKEN_STORAGE_KEY);
    if (existing) {
      cachedDeviceToken = existing;
      return existing;
    }
  } catch {
    // Ignore storage read failure
  }
  return null;
}

async function storeDeviceToken(token) {
  if (!token) return;
  const cleanToken = String(token).trim();
  if (!cleanToken) return;
  cachedDeviceToken = cleanToken;
  await AsyncStorage.setItem(DEVICE_TOKEN_STORAGE_KEY, cleanToken).catch(
    () => {},
  );
}

async function resetStoredDeviceIdentity() {
  cachedDeviceId = null;
  cachedDeviceToken = null;
  await AsyncStorage.multiRemove([
    DEVICE_ID_STORAGE_KEY,
    DEVICE_TOKEN_STORAGE_KEY,
  ]).catch(() => {});
}

export function getFirebaseMessagingModule() {
  try {
    const { TurboModuleRegistry, NativeModules } = require('react-native');
    const hasNativeFirebase = Boolean(
      TurboModuleRegistry?.get?.('NativeRNFBTurboApp') ||
        NativeModules?.RNFBAppModule,
    );
    if (!hasNativeFirebase) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[Notifications] Native Firebase app module is not registered.');
      }
      return null;
    }
    const mod = require('@react-native-firebase/messaging');
    const legacyFactory = mod?.default || mod;
    if (typeof legacyFactory === 'function') {
      return legacyFactory;
    }
    // @react-native-firebase/messaging v27+ exposes modular functions (getMessaging, getToken, ...)
    if (typeof mod?.getMessaging === 'function') {
      return () => {
        const instance = mod.getMessaging();
        if (!instance) return null;
        return {
          getToken: opts =>
            typeof mod.getToken === 'function'
              ? mod.getToken(instance, opts)
              : instance.getToken(opts),
          hasPermission: () =>
            typeof mod.hasPermission === 'function'
              ? mod.hasPermission(instance)
              : instance.hasPermission(),
          requestPermission: perms =>
            typeof mod.requestPermission === 'function'
              ? mod.requestPermission(instance, perms)
              : instance.requestPermission(perms),
          registerDeviceForRemoteMessages: () =>
            typeof mod.registerDeviceForRemoteMessages === 'function'
              ? mod.registerDeviceForRemoteMessages(instance)
              : instance.registerDeviceForRemoteMessages(),
          onTokenRefresh: listener =>
            typeof mod.onTokenRefresh === 'function'
              ? mod.onTokenRefresh(instance, listener)
              : instance.onTokenRefresh(listener),
          onMessage: listener =>
            typeof mod.onMessage === 'function'
              ? mod.onMessage(instance, listener)
              : instance.onMessage(listener),
          onNotificationOpenedApp: listener =>
            typeof mod.onNotificationOpenedApp === 'function'
              ? mod.onNotificationOpenedApp(instance, listener)
              : instance.onNotificationOpenedApp(listener),
          getInitialNotification: () =>
            typeof mod.getInitialNotification === 'function'
              ? mod.getInitialNotification(instance)
              : instance.getInitialNotification(),
          setBackgroundMessageHandler: handler =>
            typeof mod.setBackgroundMessageHandler === 'function'
              ? mod.setBackgroundMessageHandler(instance, handler)
              : instance.setBackgroundMessageHandler(handler),
        };
      };
    }
    return null;
  } catch (err) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn('[Notifications] Failed loading Firebase messaging:', err?.message || err);
    }
    return null;
  }
}

export async function getDeviceFcmToken() {
  try {
    const messagingFactory = getFirebaseMessagingModule();
    if (typeof messagingFactory !== 'function') {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[Notifications] Firebase messaging factory unavailable.');
      }
      return null;
    }
    const messaging = messagingFactory();
    if (!messaging || typeof messaging.getToken !== 'function') {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[Notifications] Firebase messaging getToken method unavailable.');
      }
      return null;
    }
    if (typeof messaging.hasPermission === 'function') {
      const authStatus = await messaging.hasPermission().catch(() => 0);
      if (!authStatus && typeof messaging.requestPermission === 'function') {
        await messaging.requestPermission().catch(() => 0);
      }
    }
    if (typeof messaging.registerDeviceForRemoteMessages === 'function') {
      await messaging.registerDeviceForRemoteMessages().catch(() => {});
    }
    const token = await messaging.getToken().catch(err => {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[Notifications] messaging.getToken() failed:', err?.code || '', err?.message || err);
      }
      return null;
    });
    return token && String(token).trim() ? String(token).trim() : null;
  } catch (err) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn('[Notifications] getDeviceFcmToken error:', err?.message || err);
    }
    return null;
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

    await ensureNotificationChannels();

    return true;
  } catch {
    return false;
  }
}

export async function registerDeviceWithBackend({
  fcmToken = null,
  notificationsEnabled = true,
  hukamnamaEnabled = true,
  appVersion = '1.0.1',
} = {}) {
  const deviceId = await getOrCreateDeviceId();
  const deviceToken = await getStoredDeviceToken();
  const resolvedFcmToken = fcmToken || (await getDeviceFcmToken());

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (deviceToken) {
      headers['X-Device-Token'] = deviceToken;
    }
    const data = await requestMobileBackend('/notifications/register-device', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        deviceId,
        fcmToken: resolvedFcmToken || null,
        platform: Platform.OS,
        appVersion,
        notificationsEnabled,
        hukamnamaEnabled,
      }),
    });
    if (data?.deviceToken) {
      await storeDeviceToken(data.deviceToken);
    }
    return data;
  } catch (err) {
    if (err?.status === 401) {
      await resetStoredDeviceIdentity();
      const freshDeviceId = await getOrCreateDeviceId();
      const retryData = await requestMobileBackend(
        '/notifications/register-device',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId: freshDeviceId,
            fcmToken: resolvedFcmToken || null,
            platform: Platform.OS,
            appVersion,
            notificationsEnabled,
            hukamnamaEnabled,
          }),
        },
      );
      if (retryData?.deviceToken) {
        await storeDeviceToken(retryData.deviceToken);
      }
      return retryData;
    }
    throw err;
  }
}

async function requestAuthenticatedDevice(buildPath, options = {}) {
  let deviceId = await getOrCreateDeviceId();
  let deviceToken = await getStoredDeviceToken();

  if (!deviceToken) {
    await registerDeviceWithBackend().catch(() => null);
    deviceId = await getOrCreateDeviceId();
    deviceToken = await getStoredDeviceToken();
  }

  const perform = async (id, token) => {
    const headers = { ...(options.headers || {}) };
    if (token) {
      headers['X-Device-Token'] = token;
    }
    return requestMobileBackend(buildPath(id), {
      ...options,
      headers,
      body:
        typeof options.buildBody === 'function'
          ? JSON.stringify(options.buildBody(id))
          : options.body,
    });
  };

  try {
    return await perform(deviceId, deviceToken);
  } catch (err) {
    if (err?.status === 401) {
      await registerDeviceWithBackend();
      const nextId = await getOrCreateDeviceId();
      const nextToken = await getStoredDeviceToken();
      return perform(nextId, nextToken);
    }
    throw err;
  }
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

    await ensureNotificationChannels();

    await notifee.displayNotification({
      id: remoteMessage?.data?.notificationId
        ? String(remoteMessage.data.notificationId)
        : undefined,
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

export async function notifyUnseenUnreadItems(items = []) {
  if (!Array.isArray(items) || items.length === 0) return;
  try {
    const raw = await AsyncStorage.getItem(NOTIFIED_IDS_KEY);
    const seenList = raw ? JSON.parse(raw) : null;
    const unreadItems = items.filter(i => i && !i.is_read);

    // On first initialization, record existing backlog cleanly OR surface latest unread item
    if (!Array.isArray(seenList)) {
      const initialIds = items.map(i => String(i.id));
      await AsyncStorage.setItem(
        NOTIFIED_IDS_KEY,
        JSON.stringify(initialIds.slice(0, 100)),
      );
      if (unreadItems.length > 0) {
        const latest = unreadItems[0];
        await displayForegroundPushNotice({
          notification: { title: latest.title, body: latest.body || latest.message },
          data: {
            notificationId: String(latest.id),
            action_route: latest.action_route || 'Notifications',
          },
        });
      }
      return;
    }

    const seenSet = new Set(seenList.map(String));
    const freshUnread = unreadItems.filter(i => !seenSet.has(String(i.id)));
    if (freshUnread.length === 0) return;

    for (const item of freshUnread.slice(0, 3)) {
      await displayForegroundPushNotice({
        notification: { title: item.title, body: item.body || item.message },
        data: {
          notificationId: String(item.id),
          action_route: item.action_route || 'Notifications',
        },
      });
      seenSet.add(String(item.id));
    }

    await AsyncStorage.setItem(
      NOTIFIED_IDS_KEY,
      JSON.stringify(Array.from(seenSet).slice(-120)),
    );
  } catch {
    // Ignore AsyncStorage / Notifee non-fatal edge issues
  }
}

async function getLocalReadNotificationIds() {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_READ_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
}

async function markLocalNotificationIdsRead(ids = []) {
  try {
    const existing = await getLocalReadNotificationIds();
    ids.filter(Boolean).forEach(id => existing.add(String(id)));
    await AsyncStorage.setItem(
      LOCAL_READ_IDS_KEY,
      JSON.stringify(Array.from(existing).slice(-100)),
    );
  } catch {
    // Non-fatal local read persistence guard
  }
}

async function buildLiveHukamnamaNotification() {
  const hukam = await fetchTodayHukamnama();
  const dateIso =
    hukam?.date?.gregorianIso || new Date().toISOString().slice(0, 10);
  const ang = hukam?.ang ? ` · Ang ${hukam.ang}` : '';
  const id = `hukamnama_${dateIso}`;
  const readSet = await getLocalReadNotificationIds();

  const item = normalizeNotificationItem({
    id,
    title: "Today's Hukamnama is here 🙏",
    message: `Begin your day with the blessings of Gurbani. Tap to read today's Hukamnama on ShabadSetu. (${dateIso}${ang})`,
    type: 'hukamnama',
    action_route: 'Hukamnama',
    hukamnama_date: dateIso,
    is_read: readSet.has(id),
    created_at: new Date().toISOString(),
  });

  return item ? [item] : [];
}

export async function fetchMobileNotifications(limit = 50) {
  try {
    const data = await requestAuthenticatedDevice(
      id =>
        `/notifications?deviceId=${encodeURIComponent(
          id,
        )}&limit=${encodeURIComponent(limit)}`,
    );

    const rawList = Array.isArray(data?.notifications)
      ? data.notifications
      : Array.isArray(data?.items)
      ? data.items
      : [];

    const readSet = await getLocalReadNotificationIds();
    const items = filterHukamnamaOnlyItems(rawList).map(item =>
      readSet.has(item.id) ? { ...item, is_read: true } : item,
    );
    const unreadCount = items.filter(i => !i.is_read).length;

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
      let parsed = null;
      try {
        parsed = JSON.parse(rawCache);
      } catch {
        parsed = null;
      }
      const readSet = await getLocalReadNotificationIds();
      const cachedItems = filterHukamnamaOnlyItems(parsed?.items).map(item =>
        readSet.has(item.id) ? { ...item, is_read: true } : item,
      );
      const unreadCount = cachedItems.filter(i => !i.is_read).length;
      if (
        Array.isArray(parsed?.items) &&
        parsed.items.length !== cachedItems.length
      ) {
        await AsyncStorage.setItem(
          NOTIFICATIONS_CACHE_KEY,
          JSON.stringify({ items: cachedItems, unreadCount, cachedAt: Date.now() }),
        ).catch(() => {});
      }
      return {
        items: cachedItems,
        unreadCount,
        fromCache: true,
        error: err.message,
      };
    }

    // Fallback to genuine live Hukamnama endpoint when backend /notifications returns 5xx/unavailable
    try {
      const liveItems = await buildLiveHukamnamaNotification();
      if (liveItems.length > 0) {
        const unreadCount = liveItems.filter(i => !i.is_read).length;
        await AsyncStorage.setItem(
          NOTIFICATIONS_CACHE_KEY,
          JSON.stringify({ items: liveItems, unreadCount, cachedAt: Date.now() }),
        ).catch(() => {});
        return {
          items: liveItems,
          unreadCount,
          fromCache: false,
        };
      }
    } catch {
      // Genuine offline or live Hukamnama unavailable: rethrow original error below
    }

    throw err;
  }
}

export async function markNotificationRead(notificationId) {
  await markLocalNotificationIdsRead([notificationId]);
  if (String(notificationId || '').startsWith('hukamnama_')) {
    return { updated: true, localOnly: true };
  }
  return requestAuthenticatedDevice(
    () => `/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      buildBody: id => ({ deviceId: id }),
    },
  );
}

export async function markAllNotificationsRead() {
  try {
    const rawCache = await AsyncStorage.getItem(NOTIFICATIONS_CACHE_KEY);
    const parsed = rawCache ? JSON.parse(rawCache) : null;
    if (Array.isArray(parsed?.items)) {
      const ids = parsed.items.map(i => i?.id).filter(Boolean);
      await markLocalNotificationIdsRead(ids);
      await AsyncStorage.setItem(
        NOTIFICATIONS_CACHE_KEY,
        JSON.stringify({
          ...parsed,
          items: parsed.items.map(i => ({ ...i, is_read: true })),
          unreadCount: 0,
        }),
      );
    }
  } catch {
    // Non-fatal local read persistence guard
  }
  return requestAuthenticatedDevice(() => '/notifications/read-all', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    buildBody: id => ({ deviceId: id }),
  });
}

export async function fetchPublishedAppContent() {
  return requestMobileBackend('/content/published');
}

export async function fetchActiveLiveStreams() {
  const data = await requestMobileBackend('/live-streams/active');
  return Array.isArray(data?.streams) ? data.streams : [];
}

export async function fetchLiveStreamStatus(streamId) {
  if (!streamId) return null;
  const data = await requestMobileBackend(
    `/live-streams/${encodeURIComponent(streamId)}/status`,
  );
  return data?.status || null;
}

export async function submitUserFeedback({
  category = 'feedback',
  subject,
  message,
  contactEmail = '',
  appVersion = '1.0.0',
}) {
  const deviceId = await getOrCreateDeviceId();
  return requestMobileBackend('/feedback', {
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
  ensureAndroidNotificationPermission,
  registerDeviceWithBackend,
  displayForegroundPushNotice,
  notifyUnseenUnreadItems,
  fetchMobileNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  fetchPublishedAppContent,
  fetchActiveLiveStreams,
  fetchLiveStreamStatus,
  submitUserFeedback,
};
