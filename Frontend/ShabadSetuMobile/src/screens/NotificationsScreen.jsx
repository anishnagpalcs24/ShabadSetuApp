
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useUserPreferences } from '../context/UserPreferencesContext';
import {
  navigateForNotification,
  useNotifications,
} from '../context/NotificationContext';

import {
  IconBell,
  IconBookOpen,
  IconHeart,
  IconRefresh,
  IconSparkles,
} from '../components/Icons';

import { FONTS, RADII, SPACING } from '../theme/tokens';

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function formatCompactTime(iso) {
  if (!iso) return '';

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSec < 60 && diffSec >= 0) return 'Just now';
  if (diffSec < 3600 && diffSec >= 0)
    return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400 && diffSec >= 0)
    return `${Math.floor(diffSec / 3600)}h ago`;

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

function getDateGroup(iso) {
  if (!iso) return 'Earlier';

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Earlier';

  const now = new Date();

  return date.toDateString() === now.toDateString()
    ? 'Today'
    : 'Earlier';
}

function getTypeMeta(type) {
  switch (type) {
    case 'hukamnama':
      return { label: 'HUKAMNAMA', Icon: IconSparkles };

    case 'live_stream':
      return { label: 'LIVE STREAM', Icon: IconSparkles };

    case 'app_update':
      return { label: 'APP UPDATE', Icon: IconRefresh };

    case 'maintenance':
      return { label: 'SERVICE NOTICE', Icon: IconRefresh };

    case 'gurbani':
      return { label: 'GURBANI', Icon: IconBookOpen };

    case 'seva':
      return { label: 'SEVA', Icon: IconHeart };

    default:
      return { label: 'ANNOUNCEMENT', Icon: IconBell };
  }
}

function getDestinationHint(route, typeKey) {
  if (typeKey === 'live_stream') {
    return 'Watch Live in App';
  }
  switch (route) {
    case 'Hukamnama':
      return "Read Today's Hukamnama";
    case 'Reader':
      return 'Open Gurbani Reader';
    case 'Nitnem':
      return 'Open Daily Nitnem';
    case 'AudioLibrary':
      return 'Open Audio Paath';
    case 'Seva':
      return 'Open Seva';
    case 'Home':
      return 'Go to Home';
    default:
      return '';
  }
}

// --------------------------------------------------
// SCREEN
// --------------------------------------------------

export const NotificationsScreen = ({ navigation }) => {
  const { colors, isDark } = useUserPreferences();

  const {
    notifications,
    unreadCount,
    loading,
    error,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const [filterMode, setFilterMode] = useState('all');

  // Theme colors: bluish/white only in Dark Mode; Forest Green palette in Light Mode.
  const C = isDark
    ? {
        background: colors.background,
        surface: colors.surface,
        elevated: colors.surface_2 || colors.surface,
        heading: colors.heading || colors.text,
        text: colors.text,
        secondary: colors.textSecondary,
        muted: colors.muted,
        border: colors.borderSubtle || colors.border,
        gold: colors.accent || '#568DE8',
        goldSoft:
          colors.accentSoft || 'rgba(86, 141, 232, 0.13)',
        accent: colors.accent || '#568DE8',
        iconGlyph: '#FFFFFF',
        activeTabBg: colors.accentSoft || 'rgba(86, 141, 232, 0.13)',
        activeTabBorder: colors.accentBorder || 'rgba(86, 141, 232, 0.28)',
        activeTabText: '#FFFFFF',
        footerBorder: 'rgba(150,150,150,0.12)',
        error: colors.error,
      }
    : {
        background: colors.background,
        surface: colors.surface,
        elevated: colors.surfaceElevated || '#FFFEFA',
        heading: colors.heading || '#142C24',
        text: colors.text,
        secondary: colors.textSecondary,
        muted: colors.muted,
        border: colors.border || '#E4DDD0',
        gold: colors.primary || '#1E4639',
        goldSoft: colors.primaryLight || '#E5EFEA',
        accent: colors.accent || '#9E7330',
        iconGlyph: colors.primary || '#1E4639',
        activeTabBg: colors.primary || '#1E4639',
        activeTabBorder: colors.primary || '#1E4639',
        activeTabText: colors.onPrimary || '#FFFFFF',
        footerBorder: colors.borderSubtle || '#EFE9DE',
        error: colors.error,
      };

  const visibleNotifications = useMemo(() => {
    const supported = notifications.filter(item => {
      const t = item.type || item.notification_type;
      return t === 'hukamnama' || t === 'live_stream';
    });
    if (filterMode === 'unread') {
      return supported.filter(item => !item.is_read);
    }
    return supported;
  }, [filterMode, notifications]);

  const sections = useMemo(() => {
    const today = [];
    const earlier = [];

    visibleNotifications.forEach(item => {
      const group = getDateGroup(
        item.created_at || item.sent_at,
      );

      if (group === 'Today') today.push(item);
      else earlier.push(item);
    });

    return [
      ...(today.length ? [{ title: 'TODAY', items: today }] : []),
      ...(earlier.length
        ? [{ title: 'EARLIER', items: earlier }]
        : []),
    ];
  }, [visibleNotifications]);

  const onPressNotification = async item => {
    if (!item.is_read) {
      await markAsRead(item.id);
    }

    const typeKey = item.type || item.notification_type;
    const streamUrl =
      item.action_params?.youtubeUrl || item.action_params?.streamUrl;
    if (typeKey === 'live_stream' && (streamUrl || item.action_params?.streamId)) {
      navigateForNotification(navigation, 'LiveStreamPlayer', {
        ...(item.action_params || {}),
        title: item.action_params?.title || item.title,
        description: item.action_params?.description || item.message || item.body,
        thumbnailUrl: item.action_params?.thumbnailUrl || item.image_url,
        ...(streamUrl ? { youtubeUrl: String(streamUrl) } : {}),
      });
      return;
    }

    const route =
      item.action_route ||
      (typeKey === 'hukamnama'
        ? 'Hukamnama'
        : null);

    if (route && route !== 'Notifications') {
      navigateForNotification(
        navigation,
        route,
        item.action_params || {},
      );
    }
  };

  // --------------------------------------------------
  // NOTIFICATION CARD
  // --------------------------------------------------

  const renderNotification = (item, isLast) => {
    const unread = !item.is_read;

    const typeKey =
      item.type || item.notification_type || 'announcement';

    const meta = getTypeMeta(typeKey);
    const TypeIcon = meta.Icon;

    const message = item.message || item.body || '';

    const destination =
      typeKey === 'live_stream' ||
      (item.action_route && item.action_route !== 'Notifications')
        ? getDestinationHint(item.action_route, typeKey)
        : '';

    const isSacredHighlight =
      !isDark && (typeKey === 'hukamnama' || typeKey === 'seva');
    const lightIconBg = isSacredHighlight
      ? colors.accentSoft || 'rgba(158, 115, 48, 0.12)'
      : C.goldSoft;
    const lightIconColor = isSacredHighlight
      ? colors.accent || '#9E7330'
      : C.iconGlyph;

    return (
      <Pressable
        key={String(item.id)}
        accessibilityRole="button"
        onPress={() => onPressNotification(item)}
        style={({ pressed }) => [
          styles.notificationCard,
          !isDark && styles.lightCardShadow,
          {
            backgroundColor: unread
              ? (isDark ? C.elevated : C.surface)
              : C.surface,
            borderColor: unread
              ? (isDark ? C.gold + '45' : colors.border_2 || C.border)
              : C.border,
            borderWidth: isDark ? StyleSheet.hairlineWidth : 1,
            opacity: pressed ? 0.75 : 1,
          },
          !isLast && styles.cardSpacing,
        ]}
      >
        <View style={styles.cardHeader}>
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: isDark ? C.goldSoft : lightIconBg },
            ]}
          >
            <TypeIcon
              size={19}
              color={isDark ? C.iconGlyph : lightIconColor}
            />
          </View>

          <View style={styles.notificationContent}>
            <View style={styles.titleRow}>
              <Text
                numberOfLines={2}
                style={[
                  styles.notificationTitle,
                  {
                    color: C.heading,
                    fontFamily: unread
                      ? FONTS.uiBold
                      : FONTS.uiSemiBold,
                  },
                ]}
              >
                {item.title}
              </Text>

              {unread && (
                <View
                  style={[
                    styles.unreadIndicator,
                    { backgroundColor: C.gold },
                  ]}
                />
              )}
            </View>

            <Text style={[styles.timestamp, { color: C.muted }]}>
              {formatCompactTime(item.created_at || item.sent_at)}
            </Text>
          </View>
        </View>

        {message ? (
          <Text
            style={[
              styles.notificationMessage,
              { color: C.secondary },
            ]}
          >
            {message}
          </Text>
        ) : null}

        {item.image_url ? (
          <Image
            source={{ uri: item.image_url }}
            style={styles.attachmentImage}
            resizeMode="cover"
          />
        ) : null}

        <View
          style={[
            styles.cardFooter,
            { borderTopColor: C.footerBorder },
          ]}
        >
          <Text
            style={[
              styles.category,
              {
                color:
                  !isDark && (typeKey === 'hukamnama' || typeKey === 'seva')
                    ? C.accent
                    : C.gold,
              },
            ]}
          >
            {meta.label}
          </Text>

          {destination ? (
            <Text
              style={[
                styles.destination,
                { color: isDark ? C.muted : C.gold },
              ]}
            >
              {destination}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  };

  // --------------------------------------------------
  // EMPTY STATE
  // --------------------------------------------------

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View
        style={[
          styles.emptyIcon,
          { backgroundColor: C.goldSoft },
        ]}
      >
        <IconBell size={28} color={C.iconGlyph} />
      </View>

      <Text style={[styles.emptyTitle, { color: C.heading }]}>
        {filterMode === 'unread'
          ? 'All caught up'
          : "You're all caught up"}
      </Text>

      <Text style={[styles.emptyMessage, { color: C.muted }]}>
        {filterMode === 'unread'
          ? 'You have no unread notifications right now.'
          : 'Your important ShabadSetu updates and daily Hukamnama alerts will appear here.'}
      </Text>

      <Pressable
        onPress={() => refreshNotifications()}
        style={({ pressed }) => [
          styles.refreshButton,
          {
            backgroundColor: isDark ? 'transparent' : C.surface,
            borderColor: C.border,
            opacity: pressed ? 0.65 : 1,
          },
        ]}
      >
        <IconRefresh size={15} color={isDark ? C.iconGlyph : C.gold} />
        <Text style={[styles.refreshText, { color: C.gold }]}>
          Refresh
        </Text>
      </Pressable>
    </View>
  );

  // --------------------------------------------------
  // MAIN UI
  // --------------------------------------------------

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: C.background },
      ]}
    >
      {/* HEADER */}

      <View style={styles.header}>
        <View>
          <Text style={[styles.eyebrow, { color: C.gold }]}>
            STAY CONNECTED
          </Text>

          <View style={styles.headingRow}>
            <Text style={[styles.heading, { color: C.heading }]}>
              Notifications
            </Text>

            {unreadCount > 0 && (
              <View
                style={[
                  styles.headerBadge,
                  { backgroundColor: C.goldSoft },
                ]}
              >
                <Text style={[styles.headerBadgeText, { color: C.gold }]}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.headerSubtitle, { color: C.muted }]}>
            Important updates, all in one place.
          </Text>
        </View>
      </View>

      {/* FILTER BAR */}

      <View style={styles.filterSection}>
        <View
          style={[
            styles.filterContainer,
            {
              backgroundColor: C.surface,
              borderColor: C.border,
            },
          ]}
        >
          {['all', 'unread'].map(mode => {
            const active = filterMode === mode;

            return (
              <Pressable
                key={mode}
                onPress={() => setFilterMode(mode)}
                style={[
                  styles.filterButton,
                  active && {
                    backgroundColor: C.activeTabBg,
                    borderColor: C.activeTabBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    {
                      color: active ? C.activeTabText : C.muted,
                      fontFamily: active
                        ? FONTS.uiSemiBold
                        : FONTS.uiMedium,
                    },
                  ]}
                >
                  {mode === 'all' ? 'All' : 'Unread'}
                </Text>

                {mode === 'unread' && unreadCount > 0 && (
                  <Text
                    style={[
                      styles.filterCount,
                      { color: active ? C.activeTabText : C.muted },
                    ]}
                  >
                    {unreadCount}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>

        {unreadCount > 0 && (
          <Pressable
            onPress={markAllAsRead}
            hitSlop={8}
          >
            <Text style={[styles.markAllText, { color: C.gold }]}>
              Mark all read
            </Text>
          </Pressable>
        )}
      </View>

      {/* ERROR */}

      {error ? (
        <View
          style={[
            styles.errorContainer,
            {
              backgroundColor: C.surface,
              borderColor: C.border,
            },
          ]}
        >
          <Text style={[styles.errorText, { color: C.error }]}>
            {error}
          </Text>

          <Pressable onPress={() => refreshNotifications()}>
            <Text style={[styles.retryText, { color: C.gold }]}>
              Retry
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* CONTENT */}

      {loading && notifications.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={C.gold} />
          <Text style={[styles.loadingText, { color: C.muted }]}>
            Loading notifications...
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => refreshNotifications()}
              tintColor={C.gold}
              colors={[C.gold]}
            />
          }
        >
          {sections.length === 0 ? (
            renderEmptyState()
          ) : (
            sections.map(section => (
              <View
                key={section.title}
                style={styles.section}
              >
                <View style={styles.sectionHeader}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { color: C.muted },
                    ]}
                  >
                    {section.title}
                  </Text>

                  <View
                    style={[
                      styles.sectionLine,
                      { backgroundColor: C.border },
                    ]}
                  />
                </View>

                {section.items.map((item, index) =>
                  renderNotification(
                    item,
                    index === section.items.length - 1,
                  ),
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
};

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  header: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
  },

  eyebrow: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10,
    letterSpacing: 1.8,
    marginBottom: 7,
  },

  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  heading: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 27,
    letterSpacing: -0.5,
  },

  headerBadge: {
    minWidth: 23,
    height: 23,
    borderRadius: 12,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerBadgeText: {
    fontFamily: FONTS.uiBold,
    fontSize: 11,
  },

  headerSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    marginTop: 5,
  },

  filterSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    gap: 8,
  },

  filterContainer: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },

  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 17,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 6,
  },

  filterText: {
    fontSize: 12.5,
  },

  filterCount: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
  },

  markAllText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11.5,
  },

  scrollContent: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl,
    flexGrow: 1,
  },

  section: {
    marginBottom: SPACING.lg,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: SPACING.md,
    paddingHorizontal: 2,
  },

  sectionTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10.5,
    letterSpacing: 1.5,
  },

  sectionLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },

  notificationCard: {
    borderRadius: RADII.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    marginBottom: 10,
  },

  lightCardShadow: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  cardSpacing: {
    marginBottom: 10,
  },

  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  notificationContent: {
    flex: 1,
    gap: 4,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  notificationTitle: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },

  unreadIndicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  timestamp: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },

  notificationMessage: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12.5,
    lineHeight: 19,
    marginTop: 11,
  },

  attachmentImage: {
    width: '100%',
    height: 145,
    borderRadius: RADII.md,
    marginTop: 12,
  },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 13,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(150,150,150,0.12)',
  },

  category: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 9.5,
    letterSpacing: 1,
  },

  destination: {
    fontFamily: FONTS.uiMedium,
    fontSize: 10.5,
  },

  emptyContainer: {
    flex: 1,
    minHeight: 340,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },

  emptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },

  emptyTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 20,
    textAlign: 'center',
  },

  emptyMessage: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 280,
  },

  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 22,
  },

  refreshText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },

  loadingText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },

  errorContainer: {
    marginHorizontal: SPACING.base,
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  errorText: {
    flex: 1,
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },

  retryText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
});

export default NotificationsScreen;
