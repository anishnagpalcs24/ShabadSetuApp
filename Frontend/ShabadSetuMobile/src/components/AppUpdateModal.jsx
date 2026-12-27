import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { FONTS, RADII, SPACING } from '../theme/tokens';

export const AppUpdateModal = ({
  visible,
  message = '',
  busy = false,
  onUpdateNow,
  onLater,
}) => {
  const { colors, isDark } = useUserPreferences();

  const bodyText =
    String(message || '').trim() ||
    'A new version of ShabadSetu is available.\n\nUpdate now to enjoy the latest improvements and features.';

  const accentBg = isDark ? colors.accentGold || '#D6B364' : colors.primary;
  const accentText = isDark ? '#06162E' : '#FFFFFF';

  return (
    <Modal
      visible={Boolean(visible)}
      transparent
      animationType="fade"
      onRequestClose={onLater}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: isDark
                ? 'rgba(214, 179, 100, 0.32)'
                : colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.badge,
              {
                backgroundColor: isDark
                  ? 'rgba(214, 179, 100, 0.14)'
                  : 'rgba(30, 70, 57, 0.10)',
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                {
                  color: isDark
                    ? colors.accentGold || '#D6B364'
                    : colors.primary,
                },
              ]}
            >
              GOOGLE PLAY UPDATE
            </Text>
          </View>

          <Text style={[styles.title, { color: colors.heading || colors.text }]}>
            New Update Available!
          </Text>

          <Text style={[styles.body, { color: colors.textSecondary }]}>
            {bodyText}
          </Text>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Later"
              disabled={busy}
              onPress={onLater}
              style={({ pressed }) => [
                styles.secondaryBtn,
                {
                  borderColor: colors.border,
                  opacity: pressed || busy ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[styles.secondaryText, { color: colors.text }]}>
                Later
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Update Now"
              disabled={busy}
              onPress={onUpdateNow}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: accentBg,
                  opacity: pressed || busy ? 0.85 : 1,
                },
              ]}
            >
              {busy ? (
                <ActivityIndicator size="small" color={accentText} />
              ) : (
                <Text style={[styles.primaryText, { color: accentText }]}>
                  Update Now
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 12, 24, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.lg,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADII.full,
    marginBottom: SPACING.sm,
  },
  badgeText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 10.5,
    letterSpacing: 0.7,
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 19,
    marginBottom: SPACING.sm,
  },
  body: {
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: SPACING.lg,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  primaryBtn: {
    flex: 1.35,
    minHeight: 44,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
});

export default AppUpdateModal;
