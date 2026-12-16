import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import messaging from '@react-native-firebase/messaging';
import notifee, { EventType } from '@notifee/react-native';
import {
  displayForegroundPushNotice,
  ensureAndroidNotificationPermission,
  fetchMobileNotifications,
  fetchPublishedAppContent,
  markAllNotificationsRead,
  markNotificationRead,
  notifyUnseenUnreadItems,
  registerDeviceWithBackend,
} from '../services/notificationsService';

const NotificationContext = createContext(null);

const TAB_ROUTES = {
  Home: 'MainTabs',
  Reader: 'MainTabs',
  Search: 'MainTabs',
  SundarGutka: 'MainTabs',
  AudioLibrary: 'MainTabs',
};

const TAB_TARGET = {
  Home: { screen: 'HomeTab' },
  Reader: { screen: 'ReaderTab' },
  Search: { screen: 'SearchTab' },
  SundarGutka: { screen: 'SundarGutkaTab' },
  AudioLibrary: { screen: 'AudioTab' },
};

export function navigateForNotification(
  navigationRef,
  actionRoute,
  actionParams = {},
) {
  if (!navigationRef) return;
  if (typeof navigationRef.isReady === 'function' && !navigationRef.isReady()) {
    return;
  }

  const route = String(actionRoute || 'Notifications').trim();

  if (TAB_ROUTES[route]) {
    const tabConfig = TAB_TARGET[route];
    navigationRef.navigate(TAB_ROUTES[route], {
      screen: tabConfig.screen,
      params: actionParams,
    });
    return;
  }

  const allowedStackRoutes = [
    'Notifications',
    'Hukamnama',
    'Seva',
    'Nitnem',
    'Library',
    'Progress',
    'Settings',
    'SimranCounter',
    'Feedback',
  ];

  if (allowedStackRoutes.includes(route)) {
    navigationRef.navigate(route, actionParams);
  } else {
    navigationRef.navigate('Notifications');
  }
}

export const NotificationProvider = ({ children, navigationRef }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [publishedContent, setPublishedContent] = useState([]);
  const [runtimeConfig, setRuntimeConfig] = useState({});

  const refreshNotifications = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
    setError('');
    try {
      const res = await fetchMobileNotifications();
      const items = res.items || [];
      setNotifications(items);
      setUnreadCount(Number(res.unreadCount ?? 0));
      if (!res.fromCache) {
        notifyUnseenUnreadItems(items).catch(() => {});
      }
    } catch (err) {
      if (!silent) {
        setError(
          'We could not refresh notifications right now. Please check your internet connection and try again.',
        );
      }
      if (__DEV__) {
        console.warn('Notification refresh error:', err.message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  const refreshPublishedContent = useCallback(async () => {
    try {
      const res = await fetchPublishedAppContent();
      setPublishedContent(Array.isArray(res?.items) ? res.items : []);
      setRuntimeConfig(res?.runtimeConfig || {});
    } catch {
      // Optional runtime content banner failure is silent
    }
  }, []);

  const handleOpenNotification = useCallback(
    async item => {
      if (!item) return;
      if (!item.is_read && item.id) {
        setNotifications(prev =>
          prev.map(n => (n.id === item.id ? { ...n, is_read: true } : n)),
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
        markNotificationRead(item.id).catch(() => {});
      }
      navigateForNotification(
        navigationRef,
        item.action_route || 'Hukamnama',
        item.action_params || {},
      );
    },
    [navigationRef],
  );

  const markAsRead = useCallback(async notificationId => {
    setNotifications(prev =>
      prev.map(n =>
        n.id === notificationId ? { ...n, is_read: true } : n,
      ),
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
    await markNotificationRead(notificationId).catch(() => {});
  }, []);

  const markAllAsRead = useCallback(async () => {
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await markAllNotificationsRead().catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribeFns = [];

    const bootstrap = async () => {
      await ensureAndroidNotificationPermission().catch(() => false);
      await registerDeviceWithBackend().catch(() => null);
      if (active) {
        refreshNotifications();
        refreshPublishedContent();
      }

      if (notifee?.onForegroundEvent) {
        const unsubNotifee = notifee.onForegroundEvent(({ type, detail }) => {
          if (type === EventType.PRESS && detail?.notification?.data) {
            const d = detail.notification.data;
            const nId = d.notificationId;
            if (nId) {
              markAsRead(String(nId)).catch(() => {});
            }
            navigateForNotification(
              navigationRef,
              d.action_route || d.actionRoute || 'Notifications',
            );
          }
        });
        if (typeof unsubNotifee === 'function') {
          unsubscribeFns.push(unsubNotifee);
        }
      }

      const apps = typeof getApps === 'function' ? getApps() : [];
      if (Array.isArray(apps) && apps.length > 0) {
        try {
          const msg = messaging();
          const unsubToken = msg.onTokenRefresh(() => {
            registerDeviceWithBackend().catch(() => {});
          });
          const unsubForeground = msg.onMessage(async remoteMessage => {
            await displayForegroundPushNotice(remoteMessage);
            refreshNotifications({ silent: true });
          });
          const unsubOpened = msg.onNotificationOpenedApp(remoteMessage => {
            const d = remoteMessage?.data || {};
            navigateForNotification(
              navigationRef,
              d.action_route || d.actionRoute || 'Hukamnama',
            );
            refreshNotifications({ silent: true });
          });
          msg
            .getInitialNotification()
            .then(initialMsg => {
              if (initialMsg?.data) {
                const d = initialMsg.data;
                setTimeout(() => {
                  navigateForNotification(
                    navigationRef,
                    d.action_route || d.actionRoute || 'Hukamnama',
                  );
                }, 400);
              }
            })
            .catch(() => {});

          unsubscribeFns.push(unsubToken, unsubForeground, unsubOpened);
        } catch {
          // Firebase initialization unavailable cleanly guarded
        }
      }
    };

    bootstrap();

    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refreshNotifications({ silent: true });
        refreshPublishedContent();
      }
    });

    const syncInterval = setInterval(() => {
      refreshNotifications({ silent: true });
    }, 20000);
    if (typeof syncInterval.unref === 'function') {
      syncInterval.unref();
    }

    return () => {
      active = false;
      clearInterval(syncInterval);
      appStateSub?.remove?.();
      unsubscribeFns.forEach(fn => {
        if (typeof fn === 'function') fn();
      });
    };
  }, [markAsRead, navigationRef, refreshNotifications, refreshPublishedContent]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      error,
      publishedContent,
      runtimeConfig,
      refreshNotifications,
      refreshPublishedContent,
      markAsRead,
      markAllAsRead,
      handleOpenNotification,
    }),
    [
      notifications,
      unreadCount,
      loading,
      error,
      publishedContent,
      runtimeConfig,
      refreshNotifications,
      refreshPublishedContent,
      markAsRead,
      markAllAsRead,
      handleOpenNotification,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    return {
      notifications: [],
      unreadCount: 0,
      loading: false,
      error: '',
      publishedContent: [],
      runtimeConfig: {},
      refreshNotifications: async () => {},
      refreshPublishedContent: async () => {},
      markAsRead: async () => {},
      markAllAsRead: async () => {},
      handleOpenNotification: async () => {},
    };
  }
  return ctx;
}

export default NotificationContext;
