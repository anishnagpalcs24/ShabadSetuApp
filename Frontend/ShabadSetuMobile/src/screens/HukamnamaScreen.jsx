import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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
    isDark,
    fontSize,
    setFontSize,
    gurbaniFontSize,
    showGurbani,
    setShowGurbani,
    larivaar,
    setLarivaar,
    punjlishFontSize,
    hindiTransliterationFontSize,
  } = useUserPreferences();
  const { navigateToAng } = useReader();

  const [hukamnama, setHukamnama] = useState(prefetched);
  const [loading, setLoading] = useState(!prefetched);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Daily Hukamnama always opens with Hindi Transliteration ON and English
  // Transliteration / translations OFF until toggled by the user.
  const [displayPrefs, setDisplayPrefs] = useState({
    hindiTransliteration: true,
    punjlish: false,
    englishTranslation: false,
    punjabiTeeka: false,
  });

  const handleDisplayOverrideChange = (key, value) => {
    if (key === 'showGurbani') {
      setShowGurbani(Boolean(value));
      return;
    }
    setDisplayPrefs(prev => ({ ...prev, [key]: Boolean(value) }));
  };

  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [selectedLibraryVerse, setSelectedLibraryVerse] = useState(null);

  const darkGold = colors.accentGold || '#D6B364';
  const themeAccent = isDark ? darkGold : colors.primary;
  const themeGold = isDark ? darkGold : colors.accent || '#9E7330';
  const subtleGoldBorder = isDark
    ? 'rgba(214, 179, 100, 0.28)'
    : 'rgba(158, 115, 48, 0.26)';
  const recessedSurface = isDark ? '#081C38' : '#FAF7F0';

  const activeShowGurbani = Boolean(showGurbani);
  const activeEnglishTranslit = displayPrefs.punjlish;
  const activeHindiTranslit = displayPrefs.hindiTransliteration;
  const activeEnglishTranslation = displayPrefs.englishTranslation;
  const activePunjabiTeeka = displayPrefs.punjabiTeeka;
  const settingsOverrides = { showGurbani: activeShowGurbani, ...displayPrefs };

  const handleToggleEnglishTranslit = () => {
    setDisplayPrefs(prev => ({ ...prev, punjlish: !prev.punjlish }));
  };

  const handleToggleHindiTranslit = () => {
    setDisplayPrefs(prev => ({
      ...prev,
      hindiTransliteration: !prev.hindiTransliteration,
    }));
  };

  const {
    englishColor,
    englishFontSize,
    hindiColor,
    hindiFontSize,
    englishAlone,
    hindiAlone,
  } = getStandaloneTransliterationDisplay({
    showGurbani: activeShowGurbani,
    punjlish: activeEnglishTranslit,
    hindiTransliteration: activeHindiTranslit,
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
          {
            backgroundColor: colors.surface,
            borderBottomColor: isDark
              ? 'rgba(214, 179, 100, 0.18)'
              : 'rgba(158, 115, 48, 0.20)',
          },
        ]}
      >
        <View style={styles.toolbarTopRow}>
          <View
            style={[
              styles.fontStrip,
              {
                backgroundColor: recessedSurface,
                borderColor: subtleGoldBorder,
              },
            ]}
          >
            {FONT_CONTROLS.map(ctrl => {
              const active = fontSize === ctrl.id;
              return (
                <Pressable
                  key={ctrl.id}
                  onPress={() => setFontSize(ctrl.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.fontBtn,
                    active && {
                      backgroundColor: themeAccent,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.fontBtnText,
                      active && styles.fontBtnTextActive,
                      {
                        color: active
                          ? isDark
                            ? '#06162E'
                            : '#FFFFFF'
                          : colors.textSecondary,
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
              accessibilityRole="button"
              accessibilityLabel="Refresh Hukamnama"
              style={({ pressed }) => [
                styles.iconPillBtn,
                {
                  backgroundColor: recessedSurface,
                  borderColor: subtleGoldBorder,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <IconRefresh size={15} color={themeAccent} />
            </Pressable>
            <Pressable
              onPress={() => setShowSettingsSheet(true)}
              accessibilityRole="button"
              accessibilityLabel="Reader settings"
              style={({ pressed }) => [
                styles.iconPillBtn,
                {
                  backgroundColor: recessedSurface,
                  borderColor: subtleGoldBorder,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <IconSettings size={16} color={themeAccent} />
            </Pressable>
          </View>
        </View>

        <View style={styles.toggleStrip}>
          <Pressable
            onPress={() => setLarivaar(!larivaar)}
            accessibilityRole="button"
            accessibilityState={{ selected: Boolean(larivaar) }}
            style={[
              styles.filterPill,
              {
                backgroundColor: larivaar ? themeAccent : recessedSurface,
                borderColor: larivaar
                  ? isDark
                    ? '#E8CC84'
                    : colors.primary
                  : subtleGoldBorder,
              },
            ]}
          >
            <Text
              style={[
                styles.filterPillText,
                larivaar && styles.filterPillTextActive,
                {
                  color: larivaar
                    ? isDark
                      ? '#06162E'
                      : '#FFFFFF'
                    : colors.textSecondary,
                },
              ]}
            >
              ਲੜੀਵਾਰ {larivaar ? 'On' : 'Off'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleToggleEnglishTranslit}
            accessibilityRole="button"
            accessibilityLabel="English transliteration"
            accessibilityState={{ selected: activeEnglishTranslit }}
            style={[
              styles.filterPill,
              {
                backgroundColor: activeEnglishTranslit
                  ? themeAccent
                  : recessedSurface,
                borderColor: activeEnglishTranslit
                  ? isDark
                    ? '#E8CC84'
                    : colors.primary
                  : subtleGoldBorder,
              },
            ]}
          >
            <Text
              style={[
                styles.filterPillText,
                activeEnglishTranslit && styles.filterPillTextActive,
                {
                  color: activeEnglishTranslit
                    ? isDark
                      ? '#06162E'
                      : '#FFFFFF'
                    : colors.textSecondary,
                },
              ]}
            >
              English
            </Text>
          </Pressable>

          <Pressable
            onPress={handleToggleHindiTranslit}
            accessibilityRole="button"
            accessibilityLabel="Hindi transliteration"
            accessibilityState={{ selected: activeHindiTranslit }}
            style={[
              styles.filterPill,
              {
                backgroundColor: activeHindiTranslit
                  ? themeAccent
                  : recessedSurface,
                borderColor: activeHindiTranslit
                  ? isDark
                    ? '#E8CC84'
                    : colors.primary
                  : subtleGoldBorder,
              },
            ]}
          >
            <Text
              style={[
                styles.filterPillText,
                activeHindiTranslit && styles.filterPillTextActive,
                {
                  color: activeHindiTranslit
                    ? isDark
                      ? '#06162E'
                      : '#FFFFFF'
                    : colors.textSecondary,
                },
              ]}
            >
              Hindi
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadHukamnama(true)}
            tintColor={themeAccent}
            colors={[themeAccent]}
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
            !isDark && styles.lightCardShadow,
            {
              backgroundColor: colors.surface,
              borderColor: isDark
                ? 'rgba(214, 179, 100, 0.34)'
                : 'rgba(158, 115, 48, 0.30)',
            },
          ]}
        >
          <Svg
            pointerEvents="none"
            width="100%"
            height="100%"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <LinearGradient
                id="hukamMetaSheen"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <Stop
                  offset="0%"
                  stopColor={isDark ? darkGold : '#D9BE87'}
                  stopOpacity={isDark ? 0.11 : 0.14}
                />
                <Stop
                  offset="62%"
                  stopColor={colors.surface}
                  stopOpacity={0}
                />
              </LinearGradient>
            </Defs>
            <Rect
              width="100%"
              height="100%"
              fill="url(#hukamMetaSheen)"
            />
          </Svg>

          <View style={styles.badgeRow}>
            <View
              style={[
                styles.goldBadge,
                {
                  backgroundColor: isDark
                    ? 'rgba(214, 179, 100, 0.14)'
                    : 'rgba(158, 115, 48, 0.10)',
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.44)'
                    : 'rgba(158, 115, 48, 0.34)',
                },
              ]}
            >
              <Text style={[styles.goldBadgeText, { color: themeGold }]}>
                ਮੁੱਖਵਾਕ · Sri Harmandir Sahib
              </Text>
            </View>
            {Boolean(hukamnama?.ang) && (
              <View
                style={[
                  styles.angBadge,
                  {
                    backgroundColor: recessedSurface,
                    borderColor: subtleGoldBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.angBadgeText,
                    { color: isDark ? '#F3DC9A' : colors.primary },
                  ]}
                >
                  ਅੰਗ {hukamnama.ang} · Ang {hukamnama.ang}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.dateBlock}>
            <View style={styles.dateRow}>
              <View
                style={[
                  styles.dateIconWrap,
                  {
                    backgroundColor: isDark
                      ? 'rgba(214, 179, 100, 0.12)'
                      : 'rgba(158, 115, 48, 0.10)',
                    borderColor: subtleGoldBorder,
                  },
                ]}
              >
                <IconCalendar size={14} color={themeGold} />
              </View>
              <Text
                style={[
                  styles.dateText,
                  { color: colors.heading || colors.text },
                ]}
              >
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
          </View>

          {Boolean(hukamnama?.ang) && (
            <Pressable
              onPress={handleOpenAngInReader}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.openAngBtn,
                {
                  backgroundColor: isDark
                    ? 'rgba(214, 179, 100, 0.14)'
                    : '#EDF4F0',
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.48)'
                    : 'rgba(30, 70, 57, 0.28)',
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <IconBookOpen
                size={15}
                color={isDark ? darkGold : colors.primary}
              />
              <Text
                style={[
                  styles.openAngText,
                  { color: isDark ? '#F5DF9E' : colors.primary },
                ]}
              >
                Open Ang {hukamnama.ang} in Reader
              </Text>
              <IconArrowRight
                size={14}
                color={isDark ? darkGold : colors.accent || '#9E7330'}
              />
            </Pressable>
          )}
        </View>

        {/* Hukamnama Verses Sanctuary Card */}
        <View
          style={[
            styles.scriptureCard,
            !isDark && styles.lightCardShadow,
            {
              backgroundColor: isDark ? '#081C38' : '#FFFEFA',
              borderColor: subtleGoldBorder,
            },
          ]}
        >
          <View style={styles.scriptureOrnamentRow}>
            <View
              style={[
                styles.ornamentLine,
                { backgroundColor: subtleGoldBorder },
              ]}
            />
            <Text style={[styles.ornamentMark, { color: themeGold }]}>
              ੴ
            </Text>
            <View
              style={[
                styles.ornamentLine,
                { backgroundColor: subtleGoldBorder },
              ]}
            />
          </View>

          <View style={styles.versesList}>
            {(hukamnama?.verses || []).map((verse, idx, arr) => {
              const gurmukhiLine = formatGurmukhiLine(verse, larivaar);
              const isLast = idx === arr.length - 1;
              return (
                <Pressable
                  key={verse.id}
                  onLongPress={() => setSelectedLibraryVerse(verse)}
                  style={({ pressed }) => [
                    styles.verseItem,
                    !isLast && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: isDark
                        ? 'rgba(214, 179, 100, 0.12)'
                        : 'rgba(158, 115, 48, 0.14)',
                    },
                    pressed && {
                      backgroundColor: isDark
                        ? 'rgba(214, 179, 100, 0.06)'
                        : 'rgba(158, 115, 48, 0.05)',
                    },
                  ]}
                >
                  {activeShowGurbani && (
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

                  {activeEnglishTranslit && Boolean(verse.transliteration) && (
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

                  {activeHindiTranslit &&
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

                  {activeEnglishTranslation &&
                    Boolean(verse.translation) && (
                    <Text style={[styles.englishText, { color: colors.text }]}>
                      {verse.translation}
                    </Text>
                  )}

                  {activePunjabiTeeka && Boolean(verse.teeka) && (
                    <Text style={[styles.punjabiText, { color: colors.teeka }]}>
                      {verse.teeka}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View
          style={[
            styles.footerHintPill,
            {
              backgroundColor: colors.surface,
              borderColor: subtleGoldBorder,
            },
          ]}
        >
          <Text style={[styles.footerNote, { color: colors.muted }]}>
            Long-press any line to bookmark or add a personal note
          </Text>
        </View>
      </ScrollView>

      <ReaderSettingsSheet
        visible={showSettingsSheet}
        onClose={() => setShowSettingsSheet(false)}
        displayOverrides={settingsOverrides}
        onOverrideChange={handleDisplayOverrideChange}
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
    gap: 9,
  },
  toolbarTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fontStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 3,
    gap: 2,
    flexShrink: 1,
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
  fontBtnTextActive: {
    fontFamily: FONTS.uiBold,
  },
  rightToolbarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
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
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  filterPillText: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 12,
  },
  filterPillTextActive: {
    fontFamily: FONTS.gurbaniSemiBold,
  },
  scrollContent: {
    padding: SPACING.base,
    paddingBottom: 96,
    gap: SPACING.base,
  },
  lightCardShadow: {
    elevation: 2,
    shadowColor: '#1E3A2F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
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
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.base,
    gap: 12,
    overflow: 'hidden',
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
    paddingVertical: 5,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  goldBadgeText: {
    fontFamily: FONTS.gurbaniSemiBold,
    fontSize: 11.5,
  },
  angBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  angBadgeText: {
    fontFamily: FONTS.gurbaniSemiBold,
    fontSize: 11.5,
  },
  dateBlock: {
    gap: 4,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  dateIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateText: {
    flex: 1,
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
  },
  nanaDate: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 13,
    paddingLeft: 37,
  },
  raagWriterText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
    paddingLeft: 37,
  },
  openAngBtn: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.lg,
    paddingVertical: 10,
    paddingHorizontal: SPACING.md,
  },
  openAngText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  scriptureCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  scriptureOrnamentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: SPACING.xs,
    paddingHorizontal: SPACING.sm,
  },
  ornamentLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  ornamentMark: {
    fontFamily: FONTS.gurbaniSemiBold,
    fontSize: 16,
  },
  versesList: {
    gap: 0,
  },
  verseItem: {
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderRadius: RADII.md,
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
  footerHintPill: {
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: SPACING.base,
    paddingVertical: 7,
    marginTop: 2,
  },
  footerNote: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
    textAlign: 'center',
  },
});

export default HukamnamaScreen;
