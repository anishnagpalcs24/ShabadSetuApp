import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useReader } from '../context/ReaderContext';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { getOfflineAngVerses } from '../services/scriptureDb';
import { recordReadingHistory } from '../services/libraryStorage';
import {
  loadSehajPaathState,
  toggleAngCompleted,
} from '../services/sehajPaathStorage';
import { GRANTH_SOURCES } from '../utils/sources';
import { VerseRow } from '../components/VerseRow';
import { ReaderSettingsSheet } from '../components/ReaderSettingsSheet';
import { VerseLibrarySheet } from '../components/VerseLibrarySheet';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import {
  IconArrowLeft,
  IconArrowRight,
  IconBookOpen,
  IconCheck,
  IconClose,
  IconHeadphones,
  IconPlay,
  IconSettings,
} from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const FONT_SIZE_BUTTONS = [
  { id: 'small', label: 'A-' },
  { id: 'medium', label: 'A' },
  { id: 'large', label: 'A+' },
  { id: 'xlarge', label: 'A++' },
];

export const ReaderScreen = ({ navigation, route }) => {
  const {
    source,
    sourceInfo,
    page,
    maxPage,
    setSource,
    setPage,
    navigateToAng,
    nextPage,
    prevPage,
  } = useReader();

  const { colors, isDark, fontSize, setFontSize, larivaar, setLarivaar } =
    useUserPreferences();
  const insets = useSafeAreaInsets();
  const { playlist, playTrack } = useAudioPlayer();

  const paramAng = route?.params?.ang;
  const paramSource = route?.params?.source;
  const paramHighlight = route?.params?.highlight;
  const paramLineNo = route?.params?.lineno;
  const paramSearchLanguage = route?.params?.searchLanguage;

  const [verses, setVerses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pageInput, setPageInput] = useState(String(page));
  const [showSourcePicker, setShowSourcePicker] = useState(false);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [selectedLibraryVerse, setSelectedLibraryVerse] = useState(null);
  const [sehajCompleted, setSehajCompleted] = useState(false);
  const [activeHighlight, setActiveHighlight] = useState(
    paramHighlight || paramLineNo || null,
  );
  const [scriptFilter, setScriptFilter] = useState(
    paramSearchLanguage || null,
  );

  const flatListRef = useRef(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const visibleIndicesRef = useRef(new Set());

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 20 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    visibleIndicesRef.current = new Set(
      viewableItems.map(item => item.index).filter(Number.isInteger),
    );
  }).current;

  useEffect(() => {
    if (paramSource || paramAng) {
      navigateToAng(paramSource || sourceRef.current, paramAng || 1);
      setScriptFilter(paramSearchLanguage || null);
    } else if (paramSearchLanguage !== undefined) {
      setScriptFilter(paramSearchLanguage || null);
    }
    if (paramHighlight || paramLineNo) {
      setActiveHighlight(paramHighlight || paramLineNo);
    }
  }, [
    paramAng,
    paramSource,
    paramHighlight,
    paramLineNo,
    paramSearchLanguage,
    navigateToAng,
  ]);

  useEffect(() => {
    setPageInput(String(page));
  }, [page]);

  const refreshSehajStatus = useCallback(async () => {
    if (source !== 'G') {
      setSehajCompleted(false);
      return;
    }
    const state = await loadSehajPaathState();
    setSehajCompleted(state.completedAngs.includes(page));
  }, [page, source]);

  useEffect(() => {
    refreshSehajStatus();
  }, [refreshSehajStatus]);

  useFocusEffect(
    useCallback(() => {
      refreshSehajStatus();
    }, [refreshSehajStatus]),
  );

  const handleToggleSehajAng = useCallback(async () => {
    if (source !== 'G') return;
    const nextDone = !sehajCompleted;
    setSehajCompleted(nextDone);
    const updated = await toggleAngCompleted(page, nextDone);
    setSehajCompleted(updated.completedAngs.includes(page));
  }, [page, sehajCompleted, source]);

  const loadAng = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await getOfflineAngVerses(page, source);
      setVerses(rows);
      if (rows.length > 0) {
        recordReadingHistory({
          id: `ang_${source}_${page}`,
          source,
          pageNumber: page,
          title: `${sourceInfo.name} • Ang ${page}`,
          subtitle: rows[0]?.verse || '',
        });
      }
    } catch (err) {
      setError(err.message || 'Unable to load offline Ang.');
      setVerses([]);
    } finally {
      setLoading(false);
    }
  }, [page, source, sourceInfo.name]);

  useEffect(() => {
    loadAng();
  }, [loadAng]);

  const matchedIndex = useMemo(() => {
    if (!activeHighlight && !paramLineNo) return -1;
    if (activeHighlight) {
      const idx = verses.findIndex(
        v => v.id && String(v.id) === String(activeHighlight),
      );
      if (idx >= 0) return idx;
    }
    if (paramLineNo) {
      return verses.findIndex(
        v => v.lineNumber && String(v.lineNumber) === String(paramLineNo),
      );
    }
    return -1;
  }, [verses, activeHighlight, paramLineNo]);

  const activeHighlightIndex = matchedIndex;

  useEffect(() => {
    if (
      !loading &&
      activeHighlightIndex >= 0 &&
      flatListRef.current &&
      !visibleIndicesRef.current.has(activeHighlightIndex)
    ) {
      const timer = setTimeout(() => {
        try {
          flatListRef.current?.scrollToIndex({
            index: activeHighlightIndex,
            viewPosition: 0.4,
            animated: true,
          });
        } catch {
          // Ignore out of range on initial layout
        }
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [loading, activeHighlightIndex]);

  const currentAngAudioBani = useMemo(() => {
    if (source !== 'G') return null;
    const p = Number(page);
    if (p >= 1 && p <= 8) {
      return { slug: 'japji-sahib', name: 'Japji Sahib' };
    }
    if (p >= 8 && p <= 12) {
      return { slug: 'rehras-sahib', name: 'Rehras Sahib' };
    }
    if (p >= 12 && p <= 13) {
      return { slug: 'kirtan-sohila', name: 'Kirtan Sohila' };
    }
    if (p >= 262 && p <= 296) {
      return { slug: 'sukhmani-sahib', name: 'Sukhmani Sahib' };
    }
    return null;
  }, [source, page]);

  const handlePageSubmit = () => {
    const parsed = parseInt(pageInput, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= maxPage) {
      setPage(parsed);
      setActiveHighlight(null);
    } else {
      setPageInput(String(page));
    }
  };

  const renderHeader = () => (
    <View style={styles.angHeader}>
      <View
        style={[
          styles.sourceBadge,
          {
            backgroundColor: colors.accentSoft,
            borderColor: colors.accent,
          },
        ]}
      >
        <Text style={[styles.sourceBadgeText, { color: colors.accent }]}>
          {sourceInfo.name}
        </Text>
      </View>
      <Text style={[styles.angTitle, { color: colors.heading }]}>
        {scriptFilter === 'hindi'
          ? `अंग ${page}`
          : scriptFilter === 'english'
          ? `Ang ${page}`
          : scriptFilter === 'punjabi'
          ? `ਅੰਗ ${page}`
          : `ਅੰਗ ${page} • Ang ${page}`}
      </Text>
      <Text style={[styles.angSub, { color: colors.muted }]}>
        {scriptFilter === 'hindi'
          ? `पन्ना ${page} / ${maxPage}`
          : scriptFilter === 'english'
          ? `Page ${page} of ${maxPage}`
          : `ਪੰਨਾ ${page} / ${maxPage}`}
      </Text>
      {Boolean(scriptFilter) && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setScriptFilter(null)}
          style={[
            styles.scriptModeChip,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.scriptModeText, { color: colors.accent }]}>
            {scriptFilter === 'hindi'
              ? 'हिन्दी मात्र · Show all'
              : scriptFilter === 'english'
              ? 'English only · Show all'
              : 'ਪੰਜਾਬੀ ਸਿਰਫ਼ · ਸਭ ਦਿਖਾਓ'}
          </Text>
        </Pressable>
      )}
    </View>
  );

  const renderFooter = () => (
    <View style={styles.footerWrap}>
      {source === 'G' ? (
        <Pressable
          onPress={handleToggleSehajAng}
          style={[
            styles.sehajMarkBtn,
            {
              backgroundColor: sehajCompleted
                ? colors.accentSoft
                : colors.surface,
              borderColor: sehajCompleted
                ? colors.accent
                : colors.border,
            },
          ]}
        >
          <IconCheck
            size={15}
            color={sehajCompleted ? colors.accent : colors.muted}
          />
          <Text
            style={[
              styles.sehajMarkText,
              { color: sehajCompleted ? colors.accent : colors.text },
            ]}
          >
            {sehajCompleted
              ? `Ang ${page} Completed in Sehaj Paath`
              : `Mark Ang ${page} Complete in Sehaj Paath`}
          </Text>
        </Pressable>
      ) : null}
      <View style={[styles.footerNav, { borderTopColor: colors.border }]}>
        <Pressable
          disabled={page <= 1}
          onPress={() => {
            setActiveHighlight(null);
            prevPage();
          }}
          style={[
            styles.pageBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: page <= 1 ? 0.45 : 1,
            },
          ]}
        >
          <IconArrowLeft size={15} color={colors.primary} />
          <Text style={[styles.pageBtnText, { color: colors.primary }]}>
            Prev ({page > 1 ? page - 1 : 1})
          </Text>
        </Pressable>

        <Text style={[styles.footerMeta, { color: colors.muted }]}>
          Ang {page} of {maxPage}
        </Text>

        <Pressable
          disabled={page >= maxPage}
          onPress={() => {
            setActiveHighlight(null);
            nextPage();
          }}
          style={[
            styles.pageBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: page >= maxPage ? 0.45 : 1,
            },
          ]}
        >
          <Text style={[styles.pageBtnText, { color: colors.primary }]}>
            Next ({page < maxPage ? page + 1 : maxPage})
          </Text>
          <IconArrowRight size={15} color={colors.primary} />
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      {/* Reader Control Bar */}
      <View
        style={[
          styles.toolbar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        {/* Row 1: Source & Ang Navigator */}
        <View style={styles.toolbarRow}>
          <Pressable
            onPress={() => setShowSourcePicker(true)}
            style={[
              styles.sourceSelect,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.sourceSelectText, { color: colors.text }]}
            >
              {sourceInfo.name} ▾
            </Text>
          </Pressable>

          <View style={styles.angControls}>
            <Pressable
              disabled={page <= 1}
              onPress={() => {
                setActiveHighlight(null);
                prevPage();
              }}
              style={[
                styles.angArrowBtn,
                {
                  borderColor: colors.border,
                  opacity: page <= 1 ? 0.4 : 1,
                },
              ]}
            >
              <IconArrowLeft size={14} color={colors.text} />
            </Pressable>

            <View
              style={[
                styles.angPill,
                {
                  backgroundColor: colors.surfaceHover,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.angPillLabel, { color: colors.muted }]}>
                Ang
              </Text>
              <TextInput
                value={pageInput}
                onChangeText={setPageInput}
                onSubmitEditing={handlePageSubmit}
                onBlur={handlePageSubmit}
                keyboardType="number-pad"
                returnKeyType="go"
                style={[
                  styles.angInput,
                  {
                    color: colors.primary,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              />
              <Text style={[styles.angPillLabel, { color: colors.muted }]}>
                of {maxPage}
              </Text>
            </View>

            <Pressable
              disabled={page >= maxPage}
              onPress={() => {
                setActiveHighlight(null);
                nextPage();
              }}
              style={[
                styles.angArrowBtn,
                {
                  borderColor: colors.border,
                  opacity: page >= maxPage ? 0.4 : 1,
                },
              ]}
            >
              <IconArrowRight size={14} color={colors.text} />
            </Pressable>
          </View>
        </View>

        {/* Row 2: Font Size, Larivaar, Audio Listen, Settings */}
        <View style={styles.toolbarRow}>
          <View style={[styles.fontSizePill, { borderColor: colors.border }]}>
            {FONT_SIZE_BUTTONS.map(sz => {
              const active = fontSize === sz.id;
              return (
                <Pressable
                  key={sz.id}
                  onPress={() => setFontSize(sz.id)}
                  style={[
                    styles.fontSizeBtn,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.fontSizeBtnText,
                      {
                        color: active ? colors.onPrimary : colors.text,
                        fontFamily: active ? FONTS.uiBold : FONTS.uiMedium,
                      },
                    ]}
                  >
                    {sz.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => setLarivaar(!larivaar)}
            style={[
              styles.larivaarBtn,
              {
                backgroundColor: larivaar ? colors.primary : colors.surface,
                borderColor: larivaar ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.larivaarText,
                { color: larivaar ? colors.onPrimary : colors.text },
              ]}
            >
              ਲੜੀਵਾਰ {larivaar ? 'On' : 'Off'}
            </Text>
          </Pressable>

          {Boolean(currentAngAudioBani) && (
            <Pressable
              onPress={() => {
                const track = playlist.find(
                  item => item.slug === currentAngAudioBani.slug,
                );
                if (track) playTrack(track);
              }}
              style={[
                styles.listenBtn,
                {
                  backgroundColor: colors.surfaceHover,
                  borderColor: colors.border,
                },
              ]}
            >
              <IconHeadphones size={14} color={colors.accent} />
              <View
                style={[styles.playDot, { backgroundColor: colors.primary }]}
              >
                <IconPlay size={9} color={colors.onPrimary} />
              </View>
              <Text style={[styles.listenText, { color: colors.text }]}>
                Listen
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => setShowSettingsSheet(true)}
            style={[
              styles.settingsBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            accessibilityLabel="Reader settings"
          >
            <IconSettings size={16} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {/* Main Scripture Body */}
      <View style={[styles.body, { backgroundColor: colors.background }]}>
        {loading ? (
          <LoadingState message={`Opening Ang ${page}...`} />
        ) : error ? (
          <View style={styles.padded}>
            <ErrorState message={error} onRetry={loadAng} />
          </View>
        ) : verses.length === 0 ? (
          <View style={styles.padded}>
            <EmptyState
              title={`No offline verses loaded for ${sourceInfo.name} (Ang ${page})`}
              message="Bundled Granth data for this page is not yet present."
            />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={verses}
            keyExtractor={(item, idx) => `${item.id || idx}`}
            ListHeaderComponent={renderHeader}
            ListFooterComponent={renderFooter}
            contentContainerStyle={[
              styles.listContent,
              Platform.OS === 'ios' && {
                paddingBottom: Math.max(insets.bottom, 10) + 92,
              },
            ]}
            initialNumToRender={20}
            windowSize={10}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            onScrollToIndexFailed={() => {}}
            renderItem={({ item, index }) => {
              const isMatch = index === matchedIndex;
              return (
                <VerseRow
                  verse={item}
                  isSearchMatch={isMatch}
                  onlyScriptLanguage={scriptFilter}
                  onDismissHighlight={() => setActiveHighlight(null)}
                  onDoubleTap={v =>
                    setSelectedLibraryVerse({
                      ...v,
                      source,
                      pageNumber: page,
                      route: `Reader:${source}:${page}:${v.id}`,
                    })
                  }
                />
              );
            }}
          />
        )}
      </View>

      {/* Source Picker Modal */}
      <Modal
        visible={showSourcePicker}
        animationType="fade"
        transparent={true}
        statusBarTranslucent
        onRequestClose={() => setShowSourcePicker(false)}
      >
        <View
          style={[
            styles.modalBackdrop,
            { backgroundColor: colors.modalBackdrop },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowSourcePicker(false)}
            accessibilityRole="button"
            accessibilityLabel="Close scripture source picker"
          />
          <View
            style={[
              styles.modalCard,
              !isDark && styles.modalCardLightShadow,
              {
                backgroundColor: colors.surface,
                borderColor: isDark
                  ? 'rgba(214, 179, 100, 0.28)'
                  : 'rgba(158, 115, 48, 0.28)',
              },
            ]}
          >
            <View
              style={[
                styles.modalHeader,
                {
                  borderBottomColor: isDark
                    ? 'rgba(214, 179, 100, 0.16)'
                    : 'rgba(158, 115, 48, 0.18)',
                },
              ]}
            >
              <View style={styles.modalHeaderLeft}>
                <View
                  style={[
                    styles.modalHeaderIcon,
                    {
                      backgroundColor: isDark
                        ? 'rgba(214, 179, 100, 0.14)'
                        : colors.primaryLight,
                      borderColor: isDark
                        ? 'rgba(214, 179, 100, 0.36)'
                        : 'rgba(30, 70, 57, 0.18)',
                    },
                  ]}
                >
                  <IconBookOpen
                    size={18}
                    color={
                      isDark ? colors.accentGold || '#D6B364' : colors.primary
                    }
                  />
                </View>

                <View style={styles.modalHeaderText}>
                  <Text style={[styles.modalTitle, { color: colors.heading }]}>
                    Select Scripture Source
                  </Text>
                  <Text style={[styles.modalSubtitle, { color: colors.muted }]}>
                    Choose sacred Granth or Bani collection
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => setShowSourcePicker(false)}
                accessibilityRole="button"
                accessibilityLabel="Close modal"
                hitSlop={8}
                style={[
                  styles.modalCloseBtn,
                  {
                    backgroundColor: isDark
                      ? colors.surface_2
                      : colors.primaryLight,
                    borderColor: isDark
                      ? 'rgba(214, 179, 100, 0.24)'
                      : 'rgba(30, 70, 57, 0.16)',
                  },
                ]}
              >
                <IconClose
                  size={16}
                  color={isDark ? colors.text : colors.primary}
                />
              </Pressable>
            </View>

            <View style={styles.sourceOptionsList}>
              {GRANTH_SOURCES.map(s => {
                const active = s.code === source;
                const darkGold = colors.accentGold || '#D6B364';
                return (
                  <Pressable
                    key={s.code}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setActiveHighlight(null);
                      setSource(s.code);
                      setShowSourcePicker(false);
                    }}
                    style={({ pressed }) => [
                      styles.sourceOption,
                      {
                        backgroundColor: active
                          ? isDark
                            ? 'rgba(214, 179, 100, 0.12)'
                            : '#EDF4F0'
                          : isDark
                            ? '#081C38'
                            : '#FAF7F0',
                        borderColor: active
                          ? isDark
                            ? 'rgba(214, 179, 100, 0.68)'
                            : 'rgba(30, 70, 57, 0.55)'
                          : isDark
                            ? 'rgba(214, 179, 100, 0.20)'
                            : 'rgba(158, 115, 48, 0.22)',
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.sourceIconBadge,
                        {
                          backgroundColor: active
                            ? isDark
                              ? darkGold
                              : colors.primary
                            : isDark
                              ? 'rgba(214, 179, 100, 0.10)'
                              : '#FFFFFF',
                          borderColor: active
                            ? isDark
                              ? '#E8CC84'
                              : 'rgba(158, 115, 48, 0.45)'
                            : isDark
                              ? 'rgba(214, 179, 100, 0.28)'
                              : 'rgba(158, 115, 48, 0.26)',
                        },
                      ]}
                    >
                      <IconBookOpen
                        size={17}
                        color={
                          active
                            ? isDark
                              ? '#06162E'
                              : '#F2D68B'
                            : isDark
                              ? darkGold
                              : colors.primary
                        }
                      />
                    </View>

                    <View style={styles.sourceTextWrap}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.sourceOptionTitle,
                          {
                            color: active
                              ? isDark
                                ? '#F8E6B0'
                                : colors.primary
                              : colors.heading || colors.text,
                          },
                        ]}
                      >
                        {s.name}
                      </Text>

                      <Text
                        numberOfLines={2}
                        style={[
                          styles.sourceOptionSub,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {s.description}
                      </Text>

                      <View
                        style={[
                          styles.sourcePagesPill,
                          {
                            backgroundColor: isDark
                              ? 'rgba(214, 179, 100, 0.10)'
                              : 'rgba(158, 115, 48, 0.10)',
                            borderColor: isDark
                              ? 'rgba(214, 179, 100, 0.26)'
                              : 'rgba(158, 115, 48, 0.24)',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sourcePagesText,
                            {
                              color: isDark ? darkGold : colors.accent || '#9E7330',
                            },
                          ]}
                        >
                          {s.totalPages.toLocaleString()} pages
                        </Text>
                      </View>
                    </View>

                    {active ? (
                      <View
                        style={[
                          styles.sourceCheckCircle,
                          {
                            backgroundColor: isDark ? darkGold : colors.primary,
                            borderColor: isDark
                              ? '#E8CC84'
                              : 'rgba(158, 115, 48, 0.45)',
                          },
                        ]}
                      >
                        <IconCheck
                          size={13}
                          color={isDark ? '#06162E' : '#FFFFFF'}
                        />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      <ReaderSettingsSheet
        visible={showSettingsSheet}
        onClose={() => setShowSettingsSheet(false)}
      />

      <VerseLibrarySheet
        verse={selectedLibraryVerse}
        contextLabel={`Ang ${page} • ${sourceInfo.name}`}
        onClose={() => setSelectedLibraryVerse(null)}
        onOpenLibrary={() => navigation.navigate('Library')}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  toolbar: {
    borderBottomWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 8,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  sourceSelect: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sourceSelectText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12.5,
  },
  angControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  angArrowBtn: {
    width: 28,
    height: 30,
    borderWidth: 1,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  angPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  angPillLabel: {
    fontFamily: FONTS.uiMedium,
    fontSize: 11.5,
  },
  angInput: {
    width: 46,
    textAlign: 'center',
    borderWidth: 1,
    borderRadius: 4,
    paddingVertical: 2,
    paddingHorizontal: 4,
    fontFamily: FONTS.uiBold,
    fontSize: 12.5,
  },
  fontSizePill: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.sm,
    overflow: 'hidden',
  },
  fontSizeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  fontSizeBtnText: {
    fontSize: 11.5,
  },
  larivaarBtn: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  larivaarText: {
    fontFamily: FONTS.gurbaniSemiBold,
    fontSize: 11.5,
  },
  listenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  playDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listenText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11.5,
  },
  settingsBtn: {
    width: 32,
    height: 30,
    borderWidth: 1,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
  },
  padded: {
    padding: SPACING.base,
  },
  listContent: {
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.xxxl,
  },
  angHeader: {
    alignItems: 'center',
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  sourceBadge: {
    borderWidth: 1,
    borderRadius: RADII.xs,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 8,
  },
  sourceBadgeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  angTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 23,
  },
  angSub: {
    fontFamily: FONTS.editorialItalic,
    fontSize: 13,
    marginTop: 2,
  },
  scriptModeChip: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  scriptModeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11.5,
  },
  footerWrap: {
    marginTop: SPACING.xl,
    gap: SPACING.sm,
  },
  sehajMarkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  sehajMarkText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  footerNav: {
    paddingTop: SPACING.base,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pageBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12.5,
  },
  footerMeta: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.md,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: RADII.xl,
    overflow: 'hidden',
  },
  modalCardLightShadow: {
    elevation: 6,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalHeaderIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderText: {
    flex: 1,
    gap: 2,
  },
  modalTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 16.5,
  },
  modalSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceOptionsList: {
    padding: SPACING.base,
    gap: 10,
  },
  sourceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    gap: 12,
  },
  sourceIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceTextWrap: {
    flex: 1,
    gap: 3,
  },
  sourceOptionTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
  },
  sourceOptionSub: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11.5,
    lineHeight: 16,
  },
  sourcePagesPill: {
    alignSelf: 'flex-start',
    marginTop: 3,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  sourcePagesText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10,
    letterSpacing: 0.3,
  },
  sourceCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ReaderScreen;
