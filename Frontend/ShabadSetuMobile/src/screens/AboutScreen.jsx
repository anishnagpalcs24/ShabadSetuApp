import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { getAvailableOfflineSources } from '../services/scriptureDb';
import { IconCheck, IconInfo } from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const logoImg = require('../assets/images/logo.png');

export const AboutScreen = () => {
  const { colors, isDark } = useUserPreferences();
  const cardLightShadow = !isDark ? styles.lightCardShadow : null;
  const [sourceSummary, setSourceSummary] = useState(null);

  useEffect(() => {
    getAvailableOfflineSources()
      .then((map) => setSourceSummary(map))
      .catch(() => setSourceSummary(null));
  }, []);

  const offlineItems = [
    {
      code: 'G',
      name: 'Sri Guru Granth Sahib Ji',
      detail: sourceSummary?.G
        ? `${sourceSummary.G.maxPage} Angs · ${sourceSummary.G.count.toLocaleString()} verses`
        : '1,430 Angs offline',
    },
    {
      code: 'D',
      name: 'Sri Dasam Granth Sahib Ji',
      detail: sourceSummary?.D
        ? `${sourceSummary.D.maxPage} Angs · ${sourceSummary.D.count.toLocaleString()} verses`
        : '1,428 Angs offline',
    },
    {
      code: 'B',
      name: 'Vaaran Bhai Gurdas Ji',
      detail: sourceSummary?.B
        ? `${sourceSummary.B.maxPage} Vaars · ${sourceSummary.B.count.toLocaleString()} verses`
        : '40 Vaars offline',
    },
    {
      code: 'N',
      name: 'Bhai Nand Lal Ji',
      detail: sourceSummary?.N
        ? `${sourceSummary.N.maxPage} Pages · ${sourceSummary.N.count.toLocaleString()} verses`
        : '65 Pages offline',
    },
  ];

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Identity Card */}
        <View
          style={[
            styles.card,
            styles.centerCard,
            cardLightShadow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Image source={logoImg} style={styles.logo} resizeMode="cover" />
          <Text style={[styles.brandTitle, { color: colors.heading }]}>
            ShabadSetu
          </Text>
          <Text style={[styles.brandPunjabi, { color: colors.accent }]}>
            ਸ਼ਬਦ ਸੇਤੁ · Digital Gurbani Sanctuary
          </Text>
          <View
            style={[styles.versionPill, { backgroundColor: colors.accentSoft }]}
          >
            <Text style={[styles.versionText, { color: colors.accent }]}>
              Version 1.0 (Build 0.0.1)
            </Text>
          </View>
          <Text style={[styles.missionText, { color: colors.textSecondary }]}>
            ShabadSetu is designed around spiritual simplicity, respectful
            Gurbani presentation, and distraction-free offline reading of Sikh
            scriptures, Nitnem, and Sundar Gutka.
          </Text>
        </View>

        {/* Bundled Scriptures */}
        <View
          style={[
            styles.card,
            cardLightShadow,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.sectionHeader}>
            <IconInfo size={17} color={colors.accent} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Bundled Offline Scriptures
            </Text>
          </View>
          <View style={styles.rowsList}>
            {offlineItems.map((item) => (
              <View
                key={item.code}
                style={[
                  styles.offlineRow,
                  {
                    backgroundColor: colors.surfaceHover,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <IconCheck size={15} color={colors.success} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowName, { color: colors.text }]}>
                    {item.name}
                  </Text>
                  <Text style={[styles.rowDetail, { color: colors.muted }]}>
                    {item.detail}
                  </Text>
                </View>
              </View>
            ))}
            <View
              style={[
                styles.offlineRow,
                {
                  backgroundColor: colors.surfaceHover,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <IconCheck size={15} color={colors.success} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowName, { color: colors.text }]}>
                  Daily Nitnem & Sundar Gutka
                </Text>
                <Text style={[styles.rowDetail, { color: colors.muted }]}>
                  All 17 Banis bundled locally with Sukhmani Sahib Ashtpadis
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Audio & Credits */}
        <View
          style={[
            styles.card,
            cardLightShadow,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Audio Streaming & Data Preservation
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            • Scripture text, Larivaar, English translations, and Prof. Sahib
            Singh Teeka are stored locally without altering original Gurbani
            Unicode text.
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            • Audio Paath streams directly from ShabadSetu&apos;s ImageKit
            catalogue using native Android background playback and media
            notification controls (requires internet connection).
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            • Bookmarks, collections, personal notes, and reading preferences
            stay private on your device.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  lightCardShadow: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  scrollContent: {
    padding: SPACING.base,
    paddingBottom: 60,
    gap: SPACING.base,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.base,
    gap: SPACING.sm,
  },
  centerCard: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 15,
    overflow: 'hidden',
    marginBottom: 4,
  },
  brandTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 26,
  },
  brandPunjabi: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 15,
  },
  versionPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADII.full,
    marginVertical: 4,
  },
  versionText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  missionText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 17,
  },
  rowsList: {
    gap: SPACING.sm,
    marginTop: 4,
  },
  offlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  rowName: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13.5,
  },
  rowDetail: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    marginTop: 1,
  },
  bodyText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 20,
  },
});

export default AboutScreen;
