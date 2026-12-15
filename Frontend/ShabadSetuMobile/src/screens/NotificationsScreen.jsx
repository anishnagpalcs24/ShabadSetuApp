import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useUserPreferences } from '../context/UserPreferencesContext';
import {
  navigateForNotification,
  useNotifications,
} from '../context/NotificationContext';
import { IconArrowRight, IconBell } from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

function formatNotificationDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getTypeLabel(type) {
  switch (type) {
    case 'hukamnama':
      return 'Daily Hukamnama';
    case 'app_update':
      return 'App Update';
    case 'maintenance':
      return 'Maintenance';
    case 'gurbani':
      return 'Gurbani';
    default:
      return 'Announcement';
  }
}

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

  const onPressNotification = async item => {
    if (!item.is_read) {
      await markAsRead(item.id);
    }
    const route = item.action_route || (item.notification_type === 'hukamnama' ? 'Hukamnama' : null);
    if (route && route !== 'Notifications') {
      navigateForNotification(navigation, route, item.action_params || {});
    }
  };

  const renderItem = ({ item }) => {
    const unread = !item.is_read;
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => onPressNotification(item)}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: unread
              ? isDark
                ? colors.surface_2 || colors.surface
                : colors.surfaceWarm || '#FBF8F0'
              : colors.surface,
            borderColor: unread
              ? colors.accentGold || colors.accent
              : colors.borderSubtle || colors.border,
            opacity: pressed ? 0.88 : 1,
          },
        ]}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.badgeRow}>
            {unread ? (
              <View
                style={[
                  styles.unreadDot,
                  { backgroundColor: colors.accentGold || colors.accent },
                ]}
              />
            ) : null}
            <Text
              style={[
                styles.typeText,
                { color: isDark ? colors.accent : colors.primary },
              ]}
            >
              {getTypeLabel(item.notification_type)}
            </Text>
          </View>
          <Text style={[styles.dateText, { color: colors.textMuted }]}>
            {formatNotificationDate(item.sent_at || item.created_at)}
          </Text>
        </View>

        <Text
          style={[
            styles.titleText,
            { color: colors.heading || colors.text },
          ]}
        >
          {item.title}
        </Text>

        <Text
          style={[
            styles.bodyText,
            { color: colors.textSecondary },
          ]}
        >
          {item.body}
        </Text>

        {item.action_route && item.action_route !== 'Notifications' ? (
          <View style={styles.actionHintRow}>
            <Text
              style={[
                styles.actionHintText,
                { color: colors.accentGold || colors.accent },
              ]}
            >
              Tap to open
            </Text>
            <IconArrowRight
              size={14}
              color={colors.accentGold || colors.accent}
            />
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.headerBar,
          { borderBottomColor: colors.borderSubtle || colors.border },
        ]}
      >
        <Text style={[styles.unreadSummary, { color: colors.textSecondary }]}>
          {unreadCount > 0
            ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}`
            : 'All notifications read'}
        </Text>
        {unreadCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={markAllAsRead}
            style={({ pressed }) => [
              styles.markAllBtn,
              {
                borderColor: colors.border_2 || colors.border,
                backgroundColor: colors.surface,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.markAllText,
                { color: isDark ? colors.accent : colors.primary },
              ]}
            >
              Mark all as read
            </Text>
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={[styles.errorText, { color: colors.error }]}>
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={refreshNotifications}
            style={[
              styles.retryBtn,
              { backgroundColor: colors.primary },
            ]}
          >
            <Text style={[styles.retryText, { color: colors.onPrimary }]}>
              Retry
            </Text>
          </Pressable>
        </View>
      ) : null}

      {loading && notifications.length === 0 ? (
        <View style={styles.centerState}>
          <ActivityIndicator
            size="small"
            color={isDark ? colors.accent : colors.primary}
          />
          <Text style={[styles.stateText, { color: colors.textMuted }]}>
            Loading notifications...
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={item => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={refreshNotifications}
              tintColor={isDark ? colors.accent : colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.centerState}>
              <View
                style={[
                  styles.emptyIconWrap,
                  { backgroundColor: colors.iconBg },
                ]}
              >
                <IconBell
                  size={24}
                  color={colors.cardIcon || colors.primary}
                />
              </View>
              <Text
                style={[
                  styles.emptyTitle,
                  { color: colors.heading || colors.text },
                ]}
              >
                No notifications yet
              </Text>
              <Text
                style={[styles.stateText, { color: colors.textMuted }]}
              >
                Daily Hukamnama alerts and important ShabadSetu announcements will
                appear here.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
  },
  unreadSummary: {
    fontFamily: FONTS.uiMedium,
    fontSize: 13,
  },
  markAllBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  markAllText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  listContent: {
    padding: SPACING.base,
    gap: SPACING.md,
    flexGrow: 1,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.base,
    gap: 6,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  typeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11.5,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  dateText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },
  titleText: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 16,
    lineHeight: 22,
  },
  bodyText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13.5,
    lineHeight: 20,
  },
  actionHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  actionHintText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12.5,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: 64,
    gap: SPACING.sm,
  },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
  },
  stateText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
  },
  errorBox: {
    margin: SPACING.base,
    padding: SPACING.md,
    borderRadius: RADII.md,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  errorText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.full,
  },
  retryText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
});

export default NotificationsScreen;
