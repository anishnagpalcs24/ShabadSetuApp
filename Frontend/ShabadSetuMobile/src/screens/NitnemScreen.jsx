import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { getCoreNitnemBanis } from '../data/nitnem';
import { FONTS, RADII, SPACING } from '../theme/tokens';

export const NitnemScreen = ({ navigation }) => {
  const { colors, isDark } = useUserPreferences();
  const coreBanis = getCoreNitnemBanis();

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: colors.background },
      ]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View
          style={[
            styles.header,
            { borderBottomColor: colors.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.invocation,
              { color: isDark ? colors.textSecondary : colors.primary },
            ]}
          >
            ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ ॥
          </Text>

          <Text
            style={[
              styles.headerTitle,
              { color: colors.heading },
            ]}
          >
            ਨਿਤਨੇਮ
          </Text>

          <Text
            style={[
              styles.headerSubtitle,
              { color: isDark ? colors.textSecondary : '#2D5245' },
            ]}
          >
            Daily Nitnem Prayers
          </Text>
        </View>

        {/* All Banis Tab */}
        <View
          style={[
            styles.tabs,
            { borderBottomColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.activeTab}>
            <Text
              style={[
                styles.tabText,
                { color: isDark ? colors.accent : colors.primary },
              ]}
            >
              All Banis
            </Text>

            <View
              style={[
                styles.activeIndicator,
                { backgroundColor: isDark ? colors.accent : colors.primary },
              ]}
            />
          </View>
        </View>

        {/* Bani List */}
        <View style={styles.baniList}>
          {coreBanis.map((bani) => (
            <Pressable
              key={bani.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${bani.english}`}
              onPress={() =>
                navigation.navigate('BaniReader', {
                  baniId: bani.id,
                  fromSundarGutka: false,
                })
              }
              style={({ pressed }) => [
                styles.baniRow,
                {
                  borderBottomColor: colors.borderSubtle,
                  backgroundColor: pressed
                    ? colors.surfaceHover
                    : 'transparent',
                },
              ]}
            >
              <View style={styles.baniDetails}>
                <Text
                  style={[
                    styles.baniName,
                    { color: colors.scripture },
                  ]}
                  numberOfLines={2}
                >
                  {bani.name}
                </Text>

                <Text
                  style={[
                    styles.baniEnglish,
                    { color: colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {bani.english}
                </Text>
              </View>

              <View style={styles.rowRight}>
                <Text
                  style={[
                    styles.baniTime,
                    { color: colors.muted },
                  ]}
                >
                  {bani.time}
                </Text>

                <Text
                  style={[
                    styles.arrow,
                    { color: colors.muted },
                  ]}
                >
                  ›
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.xxxl,
  },

  // Header
  header: {
    alignItems: 'center',
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  invocation: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 15,
    marginBottom: 12,
  },

  headerTitle: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 29,
    textAlign: 'center',
  },

  headerSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    marginTop: 6,
  },

  // All Banis Tab
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginBottom: 4,
  },

  activeTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    position: 'relative',
  },

  tabText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },

  activeIndicator: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 2,
  },

  // Bani List
  baniList: {
    width: '100%',
  },

  baniRow: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 9,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: RADII.xs,
  },

  baniDetails: {
    flex: 1,
    marginRight: 10,
  },

  baniName: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 19,
    lineHeight: 30,
    includeFontPadding: true,
  },

  baniEnglish: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
    marginTop: 3,
  },

  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },

  baniTime: {
    fontFamily: FONTS.uiMedium,
    fontSize: 10,
  },

  arrow: {
    fontSize: 25,
    lineHeight: 27,
    fontWeight: '300',
  },
});

export default NitnemScreen;