import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { FONTS, RADII, SPACING } from '../theme/tokens';

export const LoadingState = ({ message = 'Loading sacred scripture...' }) => {
  const { colors } = useUserPreferences();
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={[styles.message, { color: colors.textSecondary }]}>
        {message}
      </Text>
    </View>
  );
};

export const EmptyState = ({ title, message, actionLabel, onAction }) => {
  const { colors } = useUserPreferences();
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.title, { color: colors.heading }]}>{title}</Text>
      {Boolean(message) && (
        <Text style={[styles.message, { color: colors.textSecondary }]}>
          {message}
        </Text>
      )}
      {Boolean(actionLabel && onAction) && (
        <Pressable
          onPress={onAction}
          style={[styles.btn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.btnText, { color: colors.onPrimary }]}>
            {actionLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
};

export const ErrorState = ({ message = 'Something went wrong.', onRetry }) => {
  const { colors } = useUserPreferences();
  return (
    <View
      style={[
        styles.panel,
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
          style={[styles.btn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.btnText, { color: colors.onPrimary }]}>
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
    borderRadius: RADII.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: SPACING.base,
  },
  title: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  message: {
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  btn: {
    marginTop: SPACING.base,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADII.md,
  },
  btnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
});
