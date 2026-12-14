import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconBookOpen } from '../components/Icons';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { FONTS, RADII, SPACING } from '../theme/tokens';

export const ProgressScreen = () => {
  const { colors } = useUserPreferences();

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View style={styles.content}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}
          >
            <IconBookOpen size={30} color={colors.accent} />
          </View>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: colors.accentSoft,
                borderColor: colors.accent,
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: colors.accent }]}>
              COMING SOON
            </Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            Sehaj Paath Tracker
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            We&apos;re preparing a dedicated space to help you follow your Sehaj
            Paath journey. Please check back soon.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.base,
  },
  card: {
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  badge: {
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  badgeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 24,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
});

export default ProgressScreen;
