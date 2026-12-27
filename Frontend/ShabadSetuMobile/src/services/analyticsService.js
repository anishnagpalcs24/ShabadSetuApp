import { AppState, Platform } from 'react-native';
import { getMobileBackendBaseUrls } from '../config/sevaConfig';
import { getOrCreateDeviceId } from './notificationsService';

const SESSION_IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const FEATURE_THROTTLE_MS = 15000;
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 30000;

let activeSessionId = null;
let lastActivityAt = 0;
const lastRouteTrackedAt = new Map();

function getOrRotateSessionId() {
  const now = Date.now();
  if (!activeSessionId || now - lastActivityAt > SESSION_IDLE_TIMEOUT_MS) {
    activeSessionId = `sess_${now.toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 8)}`;
  }
  lastActivityAt = now;
  return activeSessionId;
}

function mapRouteToEventAndFeature(routeName) {
  const route = String(routeName || '').trim();
  if (!route) {
    return { eventType: 'app_open', featureName: 'Home' };
  }

  switch (route) {
    case 'HomeTab':
    case 'Home':
      return { eventType: 'feature_view', featureName: 'Home' };
    case 'ReaderTab':
    case 'Reader':
      return { eventType: 'gurbani_read', featureName: 'Gurbani Reader' };
    case 'SearchTab':
    case 'Search':
      return { eventType: 'search', featureName: 'Gurbani Search' };
    case 'Nitnem':
    case 'BaniReader':
      return { eventType: 'nitnem', featureName: 'Nitnem & Banis' };
    case 'SundarGutkaTab':
    case 'SundarGutka':
      return { eventType: 'feature_view', featureName: 'Sundar Gutka' };
    case 'AudioTab':
    case 'AudioLibrary':
    case 'AudioPlayer':
      return { eventType: 'audio_play', featureName: 'Audio Paath' };
    case 'Hukamnama':
      return { eventType: 'hukamnama', featureName: 'Daily Hukamnama' };
    case 'Seva':
      return { eventType: 'seva_open', featureName: 'Seva' };
    case 'Notifications':
      return { eventType: 'notification_open', featureName: 'Notifications' };
    case 'SimranCounter':
      return { eventType: 'feature_view', featureName: 'Simran Counter' };
    case 'Library':
      return { eventType: 'feature_view', featureName: 'My Library' };
    case 'Progress':
      return { eventType: 'feature_view', featureName: 'Sehaj Paath Tracker' };
    case 'Settings':
      return { eventType: 'feature_view', featureName: 'Settings' };
    case 'Feedback':
      return { eventType: 'feature_view', featureName: 'Feedback & Support' };
    default:
      return { eventType: 'feature_view', featureName: route };
  }
}

async function postActivityPayload(payload) {
  const candidates = getMobileBackendBaseUrls();
  for (const baseUrl of candidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${baseUrl}/analytics/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        return true;
      }
    } catch {
      // Try next candidate cleanly; telemetry never interrupts user UX
    }
  }
  return false;
}

export async function trackAppSessionEvent(eventType = 'app_open', featureName = 'Home') {
  try {
    const deviceId = await getOrCreateDeviceId();
    const sessionId = getOrRotateSessionId();
    return await postActivityPayload({
      deviceId,
      sessionId,
      eventType,
      featureName,
      platform: Platform.OS,
      appVersion: '1.0.0',
    });
  } catch {
    return false;
  }
}

export async function trackRouteVisit(routeName) {
  try {
    const mapped = mapRouteToEventAndFeature(routeName);
    const now = Date.now();
    const lastTs = lastRouteTrackedAt.get(mapped.featureName) || 0;
    if (now - lastTs < FEATURE_THROTTLE_MS) {
      return false;
    }
    lastRouteTrackedAt.set(mapped.featureName, now);
    return await trackAppSessionEvent(mapped.eventType, mapped.featureName);
  } catch {
    return false;
  }
}

export function attachAppLifecycleAnalytics({
  heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
} = {}) {
  const safeIntervalMs = Math.max(Number(heartbeatIntervalMs) || DEFAULT_HEARTBEAT_INTERVAL_MS, 10000);
  let heartbeatTimer = null;
  let disposed = false;

  const stopHeartbeat = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  const startHeartbeat = () => {
    if (disposed || heartbeatTimer) {
      return;
    }
    heartbeatTimer = setInterval(() => {
      if (disposed || AppState.currentState !== 'active') {
        return;
      }
      trackAppSessionEvent('heartbeat', 'Home').catch(() => {});
    }, safeIntervalMs);
  };

  trackAppSessionEvent('session_start', 'Home').catch(() => {});
  if (AppState.currentState === 'active') {
    startHeartbeat();
  }

  let previousState = AppState.currentState;
  const sub = AppState.addEventListener('change', nextState => {
    if (disposed) {
      return;
    }
    if (
      (previousState === 'background' || previousState === 'inactive') &&
      nextState === 'active'
    ) {
      trackAppSessionEvent('app_open', 'Home').catch(() => {});
      startHeartbeat();
    } else if (
      previousState === 'active' &&
      (nextState === 'background' || nextState === 'inactive')
    ) {
      stopHeartbeat();
      trackAppSessionEvent('app_background', 'Home').catch(() => {});
    }
    previousState = nextState;
  });

  return () => {
    disposed = true;
    stopHeartbeat();
    sub?.remove?.();
    trackAppSessionEvent('session_end', 'Home').catch(() => {});
  };
}

export default {
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  trackAppSessionEvent,
  trackRouteVisit,
  attachAppLifecycleAnalytics,
};
