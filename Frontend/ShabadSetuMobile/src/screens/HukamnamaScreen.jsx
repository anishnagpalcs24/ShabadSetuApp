import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { useReader } from '../context/ReaderContext';
import { fetchTodayHukamnama } from '../services/hukamnamaApi';
import {
  formatGurmukhiLine,
  getStandaloneTransliterationDisplay,
} from '../utils/gurbani';
import { getOnlineErrorMessage } from '../utils/onlineError';
import { ReaderSettingsSheet } from '../components/ReaderSettingsSheet';
import { VerseLibrarySheet } from '../components/VerseLibrarySheet';
import { ErrorState, LoadingState } from '../components/StateViews';
import {
  IconArrowRight,
  IconBookOpen,
  IconCalendar,
  IconRefresh,
  IconSettings,
} from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const FONT_CONTROLS = [
  { id: 'small', label: 'A-' },
  { id: 'medium', label: 'A' },
  { id: 'large', label: 'A+' },
  { id: 'xlarge', label: 'A++' },
];

export const HukamnamaScreen = ({ navigation, route }) => {
  const prefetched = route?.params?.prefetchedHukamnama || null;

  const {
    colors,
    fontSize,
    setFontSize,
    gurbaniFontSize,
    showGurbani,
    larivaar,
    setLarivaar,
    punjlish,
    hindiTransliteration,
    englishTranslation,
    punjabiTeeka,
    punjlishFontSize,
    hindiTransliterationFontSize,
  } = useUserPreferences();
  const { navigateToAng } = useReader();

  const [hukamnama, setHukamnama] = useState(prefetched);
  const [loading, setLoading] = useState(!prefetched);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [showEnglish, setShowEnglish] = useState(true);
  const [showPunjabi, setShowPunjabi] = useState(true);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [selectedLibraryVerse, setSelectedLibraryVerse] = useState(null);

  const {
    englishColor,
    englishFontSize,
    hindiColor,
    hindiFontSize,
    englishAlone,
    hindiAlone,
  } = getStandaloneTransliterationDisplay({
    showGurbani,
    punjlish,
    hindiTransliteration,
    gurbaniFontSize,
    punjlishFontSize,
    hindiTransliterationFontSize,
    colors,
  });

  const loadHukamnama = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const fresh = await fetchTodayHukamnama();
      setHukamnama(fresh);
    } catch (err) {
      setError(getOnlineErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!prefetched) {
      loadHukamnama(false);
    }
  }, [prefetched, loadHukamnama]);

  const handleOpenAngInReader = () => {
    if (!hukamnama?.ang) return;
    navigateToAng('G', hukamnama.ang);
    navigation.navigate('MainTabs', {
      screen: 'ReaderTab',
      params: { source: 'G', ang: hukamnama.ang },
    });
  };

  if (loading && !hukamnama) {
    return (
      <SafeAreaView
        edges={['bottom']}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <LoadingState message="Fetching today's Hukamnama from Sri Harmandir Sahib..." />
      </SafeAreaView>
    );
  }

  if (error && !hukamnama) {
    return (
      <SafeAreaView
        edges={['bottom']}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <ScrollView contentContainerStyle={styles.errorScroll}>
          <ErrorState
            title="Daily Hukamnama Unavailable"
            message={error}
            onRetry={() => loadHukamnama(false)}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      {/* Top Toolbar */}
      <View
        style={[
          styles.toolbar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.toolbarTopRow}>
          <View style={styles.fontStrip}>
            {FONT_CONTROLS.map(ctrl => {
              const active = fontSize === ctrl.id;
              return (
                <Pressable
                  key={ctrl.id}
                  onPress={() => setFontSize(ctrl.id)}
                  style={[
                    styles.fontBtn,
                    active && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.fontBtnText,
                      {
                        color: active ? colors.onPrimary : colors.textSecondary,
                      },
                    ]}
                  >
                    {ctrl.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.rightToolbarGroup}>
            <Pressable
              onPress={() => loadHukamnama(true)}
              accessibilityLabel="Refresh Hukamnama"
              style={[
                styles.iconPillBtn,
                {
                  backgroundColor: colors.surfaceHover,
                  borderColor: colors.border,
                },
              ]}
            >
              <IconRefresh size={15} color={colors.primary} />
            </Pressable>
            <Pressable
              onPress={() => setShowSettingsSheet(true)}
              accessibilityLabel="Reader settings"
              style={[
                styles.iconPillBtn,
                {
                  backgroundColor: colors.surfaceHover,
                  borderColor: colors.border,
                },
              ]}
            >
              <IconSettings size={16} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.toggleStrip}>
          <Pressable
            onPress={() => setLarivaar(!larivaar)}
            style={[
              styles.filterPill,
              {
                backgroundColor: larivaar
                  ? colors.primary
                  : colors.surfaceHover,
                borderColor: larivaar ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.filterPillText,
                { color: larivaar ? colors.onPrimary : colors.textSecondary },
              ]}
            >
              ਲੜੀਵਾਰ {larivaar ? 'On' : 'Off'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setShowEnglish(prev => !prev)}
            style={[
              styles.filterPill,
              {
                backgroundColor: showEnglish
                  ? colors.primary
                  : colors.surfaceHover,
                borderColor: showEnglish ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.filterPillText,
                {
                  color: showEnglish ? colors.onPrimary : colors.textSecondary,
                },
              ]}
            >
              English
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setShowPunjabi(prev => !prev)}
            style={[
              styles.filterPill,
              {
                backgroundColor: showPunjabi
                  ? colors.primary
                  : colors.surfaceHover,
                borderColor: showPunjabi ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.filterPillText,
                {
                  color: showPunjabi ? colors.onPrimary : colors.textSecondary,
                },
              ]}
            >
              ਪੰਜਾਬੀ ਟੀਕਾ
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadHukamnama(true)}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {Boolean(error) && (
          <View
            style={[
              styles.inlineErrorBanner,
              {
                backgroundColor: colors.surfaceHover,
                borderColor: colors.error,
              },
            ]}
          >
            <Text style={[styles.inlineErrorText, { color: colors.error }]}>
              {error}
            </Text>
          </View>
        )}

        {hukamnama?.isLatestPublishedDate === false &&
          Boolean(hukamnama?.date?.gregorianLabel) && (
            <View
              style={[
                styles.inlineErrorBanner,
                {
                  backgroundColor: colors.surfaceHover,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text
                style={[styles.inlineErrorText, { color: colors.textSecondary }]}
              >
                Showing latest published Hukamnama (
                {hukamnama.date.gregorianLabel}).
              </Text>
            </View>
          )}

        {/* Metadata Header Card */}
        <View
          style={[
            styles.metaCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.badgeRow}>
            <View
              style={[styles.goldBadge, { backgroundColor: colors.accentSoft }]}
            >
              <Text style={[styles.goldBadgeText, { color: colors.accent }]}>
                ਮੁੱਖਵਾਕ · Sri Harmandir Sahib
              </Text>
            </View>
            {Boolean(hukamnama?.ang) && (
              <View
                style={[
                  styles.angBadge,
                  {
                    backgroundColor: colors.surfaceHover,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.angBadgeText, { color: colors.primary }]}>
                  ਅੰਗ {hukamnama.ang} · Ang {hukamnama.ang}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.dateRow}>
            <IconCalendar size={15} color={colors.accent} />
            <Text style={[styles.dateText, { color: colors.text }]}>
              {hukamnama?.date?.gregorianLabel || 'Today'}
            </Text>
          </View>

          {Boolean(hukamnama?.date?.nanakshahiEnglish) && (
            <Text style={[styles.nanaDate, { color: colors.textSecondary }]}>
              {hukamnama.date.nanakshahiEnglish}
              {hukamnama?.date?.nanakshahiPunjabi
                ? ` · ${hukamnama.date.nanakshahiPunjabi}`
                : ''}
            </Text>
          )}

          {(Boolean(hukamnama?.raag) || Boolean(hukamnama?.writer)) && (
            <Text style={[styles.raagWriterText, { color: colors.muted }]}>
              {[hukamnama.raag, hukamnama.writer].filter(Boolean).join(' · ')}
            </Text>
          )}

          {Boolean(hukamnama?.ang) && (
            <Pressable
              onPress={handleOpenAngInReader}
              style={[
                styles.openAngBtn,
                {
                  backgroundColor: colors.surfaceHover,
                  borderColor: colors.border,
                },
              ]}
            >
              <IconBookOpen size={15} color={colors.primary} />
              <Text style={[styles.openAngText, { color: colors.primary }]}>
                Open Ang {hukamnama.ang} in Reader
              </Text>
              <IconArrowRight size={14} color={colors.accent} />
            </Pressable>
          )}
        </View>

        {/* Hukamnama Verses */}
        <View style={styles.versesList}>
          {(hukamnama?.verses || []).map(verse => {
            const gurmukhiLine = formatGurmukhiLine(verse, larivaar);
            return (
              <Pressable
                key={verse.id}
                onLongPress={() => setSelectedLibraryVerse(verse)}
                style={styles.verseItem}
              >
                {showGurbani && (
                  <Text
                    style={[
                      styles.gurmukhiText,
                      {
                        color: colors.scripture,
                        fontSize: gurbaniFontSize,
                        lineHeight: Math.round(gurbaniFontSize * 1.8),
                      },
                    ]}
                  >
                    {gurmukhiLine}
                  </Text>
                )}

                {Boolean(punjlish) && Boolean(verse.transliteration) && (
                  <Text
                    style={[
                      styles.translitText,
                      {
                        color: englishColor,
                        fontSize: englishFontSize,
                        lineHeight: Math.round(
                          englishFontSize * (englishAlone ? 1.55 : 1.5),
                        ),
                      },
                    ]}
                  >
                    {verse.transliteration}
                  </Text>
                )}

                {Boolean(hindiTransliteration) &&
                  Boolean(verse.hindiTransliteration) && (
                    <Text
                      style={[
                        styles.hindiText,
                        {
                          color: hindiColor,
                          fontSize: hindiFontSize,
                          lineHeight: Math.round(
                            hindiFontSize * (hindiAlone ? 1.65 : 1.55),
                          ),
                        },
                      ]}
                    >
                      {verse.hindiTransliteration}
                    </Text>
                  )}

                {showEnglish &&
                  englishTranslation &&
                  Boolean(verse.translation) && (
                  <Text style={[styles.englishText, { color: colors.text }]}>
                    {verse.translation}
                  </Text>
                )}

                {showPunjabi && punjabiTeeka && Boolean(verse.teeka) && (
                  <Text style={[styles.punjabiText, { color: colors.teeka }]}>
                    {verse.teeka}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.footerNote, { color: colors.muted }]}>
          Long-press any line to bookmark or add a personal note
        </Text>
      </ScrollView>

      <ReaderSettingsSheet
        visible={showSettingsSheet}
        onClose={() => setShowSettingsSheet(false)}
      />

      <VerseLibrarySheet
        verse={selectedLibraryVerse}
        contextLabel={`Daily Hukamnama · Ang ${hukamnama?.ang || '—'}`}
        onClose={() => setSelectedLibraryVerse(null)}
        onOpenLibrary={() => navigation.navigate('Library')}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  errorScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.base,
  },
  toolbar: {
    borderBottomWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 8,
  },
  toolbarTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fontStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  fontBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
  },
  fontBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  rightToolbarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconPillBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  filterPillText: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 12,
  },
  scrollContent: {
    padding: SPACING.base,
    paddingBottom: 90,
    gap: SPACING.base,
  },
  inlineErrorBanner: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.sm,
  },
  inlineErrorText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },
  metaCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.base,
    gap: SPACING.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  goldBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  goldBadgeText: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 12,
  },
  angBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  angBadgeText: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 12,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  dateText: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
  },
  nanaDate: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 13,
  },
  raagWriterText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },
  openAngBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 9,
    paddingHorizontal: SPACING.md,
  },
  openAngText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  versesList: {
    gap: SPACING.md,
  },
  verseItem: {
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    gap: 6,
  },
  gurmukhiText: {
    fontFamily: FONTS.gurbaniRegular,
    textAlign: 'center',
  },
  translitText: {
    fontFamily: FONTS.editorialItalic,
    textAlign: 'center',
  },
  hindiText: {
    fontFamily: FONTS.uiRegular,
    textAlign: 'center',
  },
  englishText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  punjabiText: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  footerNote: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
});

export default HukamnamaScreen;
