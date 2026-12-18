import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { FONTS, RADII, SPACING } from '../theme/tokens';

export const LoadingState = ({ message = 'Loading sacred scripture...' }) => {
  const { colors, isDark } = useUserPreferences();
  return (
    <View style={styles.container}>
      <ActivityIndicator
        size="large"
        color={isDark ? colors.accentGold || '#D6B364' : colors.accent}
      />
      <Text style={[styles.message, { color: colors.textSecondary }]}>
        {message}
      </Text>
    </View>
  );
};

export const EmptyState = ({ title, message, actionLabel, onAction, icon: IconComp }) => {
  const { colors, isDark } = useUserPreferences();
  const darkGold = colors.accentGold || '#D6B364';
  const btnBg = isDark ? darkGold : colors.primary;
  const btnFg = isDark ? colors.heroStart || '#06162E' : colors.onPrimary;

  return (
    <View
      style={[
        styles.panel,
        !isDark && styles.lightElevation,
        {
          backgroundColor: colors.surface,
          borderColor: isDark ? 'rgba(214, 179, 100, 0.28)' : colors.border,
        },
      ]}
    >
      {IconComp ? (
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: isDark
                ? 'rgba(214, 179, 100, 0.14)'
                : colors.primaryLight,
              borderColor: isDark
                ? 'rgba(214, 179, 100, 0.36)'
                : 'rgba(30, 70, 57, 0.16)',
            },
          ]}
        >
          <IconComp size={22} color={isDark ? darkGold : colors.primary} />
        </View>
      ) : null}
      <Text style={[styles.title, { color: colors.heading }]}>{title}</Text>
      {Boolean(message) && (
        <Text style={[styles.message, { color: colors.textSecondary }]}>
          {message}
        </Text>
      )}
      {Boolean(actionLabel && onAction) && (
        <Pressable
          onPress={onAction}
          style={({ pressed }) => [
            styles.btn,
            { backgroundColor: btnBg, opacity: pressed ? 0.88 : 1 },
          ]}
        >
          <Text style={[styles.btnText, { color: btnFg }]}>
            {actionLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
};

export const ErrorState = ({ message = 'Something went wrong.', onRetry }) => {
  const { colors, isDark } = useUserPreferences();
  const darkGold = colors.accentGold || '#D6B364';
  const btnBg = isDark ? darkGold : colors.primary;
  const btnFg = isDark ? colors.heroStart || '#06162E' : colors.onPrimary;

  return (
    <View
      style={[
        styles.panel,
        !isDark && styles.lightElevation,
        { backgroundColor: colors.surface, borderColor: colors.error },
      ]}
    >
      <Text style={[styles.title, { color: colors.error }]}>
        Unable to Load Content
      </Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>
        {message}
      </Text>
      {Boolean(onRetry) && (
        <Pressable
          onPress={onRetry}
          style={({ pressed }) => [
            styles.btn,
            { backgroundColor: btnBg, opacity: pressed ? 0.88 : 1 },
          ]}
        >
          <Text style={[styles.btnText, { color: btnFg }]}>
            Try Again
          </Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: SPACING.xxxl,
    paddingHorizontal: SPACING.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    borderWidth: 1,
    borderRadius: RADII.xl,
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: SPACING.sm,
  },
  lightElevation: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  message: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  btn: {
    marginTop: SPACING.base,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 3,
    borderRadius: RADII.lg,
  },
  btnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13.5,
  },
});
