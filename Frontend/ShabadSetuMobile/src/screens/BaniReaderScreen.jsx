import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { BUNDLED_BANIS_META, getBundledBaniData } from '../data/nitnem';
import {
  getBaniReadingPosition,
  recordReadingHistory,
  saveBaniReadingPosition,
} from '../services/libraryStorage';
import { detectAshtpadis, normalizeVerse } from '../utils/gurbani';
import { VerseRow } from '../components/VerseRow';
import { ReaderSettingsSheet } from '../components/ReaderSettingsSheet';
import { VerseLibrarySheet } from '../components/VerseLibrarySheet';
import { EmptyState } from '../components/StateViews';
import {
  IconArrowLeft,
  IconArrowRight,
  IconBookOpen,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconHeadphones,
  IconMenu,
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

const BANI_AUDIO_SLUGS = {
  1: 'japji-sahib',
  2: 'jaap-sahib',
  3: 'tav-prasad-savaiye',
  4: 'chaupai-sahib',
  5: 'anand-sahib',
  6: 'rehras-sahib',
  7: 'kirtan-sohila',
  8: 'sukhmani-sahib',
};

const normalizeBaniId = baniId => {
  const numericId = Number(baniId);
  return BUNDLED_BANIS_META.some(bani => bani.id === numericId)
    ? numericId
    : 1;
};

export const BaniReaderScreen = ({ navigation, route }) => {
  const initialBaniId = normalizeBaniId(route?.params?.baniId);
  const fromSundarGutka = Boolean(route?.params?.fromSundarGutka);

  const [activeBaniId, setActiveBaniId] = useState(initialBaniId);
  const [activeAshtpadiNum, setActiveAshtpadiNum] = useState(1);
  const [showAllBanisSheet, setShowAllBanisSheet] = useState(false);
  const [showAshtpadiModal, setShowAshtpadiModal] = useState(false);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [selectedLibraryVerse, setSelectedLibraryVerse] = useState(null);
  const [resumePosition, setResumePosition] = useState(null);

  const listRef = useRef(null);
  const activeBaniIdRef = useRef(Number(initialBaniId));
  const activeAshtpadiRef = useRef(1);
  const currentPositionRef = useRef(null);
  const lastSavedPositionRef = useRef('');

  const {
    colors,
    isDark,
    fontSize,
    setFontSize,
    larivaar,
    setLarivaar,
    showGurbani,
    setShowGurbani,
    punjlish,
    hindiTransliteration,
    englishTranslation,
    punjabiTeeka,
  } = useUserPreferences();
  const { playlist, playTrack } = useAudioPlayer();
  activeBaniIdRef.current = Number(activeBaniId);
  activeAshtpadiRef.current = Number(activeAshtpadiNum);

  const baniMeta = useMemo(
    () =>
      BUNDLED_BANIS_META.find(b => b.id === Number(activeBaniId)) || {
        id: activeBaniId,
        name: `Bani #${activeBaniId}`,
        english: '',
      },
    [activeBaniId],
  );

  const rawData = useMemo(
    () => getBundledBaniData(activeBaniId),
    [activeBaniId],
  );

  const allVerses = useMemo(() => {
    const raw = Array.isArray(rawData?.bani) ? rawData.bani : [];
    return raw.map(normalizeVerse);
  }, [rawData]);

  const sections = useMemo(() => detectAshtpadis(allVerses), [allVerses]);

  const displayVerses = useMemo(() => {
    if (sections && sections.length > 0) {
      const sec = sections[activeAshtpadiNum - 1];
      return sec ? sec.verses : allVerses;
    }
    return allVerses;
  }, [sections, activeAshtpadiNum, allVerses]);

  const hasVisibleText =
    showGurbani ||
    punjlish ||
    hindiTransliteration ||
    englishTranslation ||
    punjabiTeeka;

  const audioSlug = BANI_AUDIO_SLUGS[Number(activeBaniId)] || null;

  useEffect(() => {
    let active = true;
    setResumePosition(null);
    getBaniReadingPosition(activeBaniId)
      .then(saved => {
        if (!active || !saved) return;
        if (
          sections.length > 0 &&
          saved.ashtpadiNum <= sections.length
        ) {
          setActiveAshtpadiNum(saved.ashtpadiNum);
        }
        setResumePosition({ ...saved, baniId: Number(activeBaniId) });
      })
      .catch(error => {
        console.warn('Unable to load saved Bani position.', error);
      });

    return () => {
      active = false;
    };
  }, [activeBaniId, sections]);

  useEffect(() => {
    if (
      resumePosition?.baniId !== Number(activeBaniId) ||
      !resumePosition?.verseId ||
      displayVerses.length === 0
    ) {
      return undefined;
    }
    const index = displayVerses.findIndex(
      verse => String(verse.id) === resumePosition.verseId,
    );
    if (index < 0) return undefined;

    const frame = requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({
        index,
        animated: false,
        viewPosition: 0,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeBaniId, displayVerses, resumePosition]);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    const firstVisible = viewableItems.find(
      item => item.isViewable && item.item?.id,
    );
    if (!firstVisible) return;
    currentPositionRef.current = {
      baniId: activeBaniIdRef.current,
      verseId: String(firstVisible.item.id),
      ashtpadiNum: activeAshtpadiRef.current,
    };
  }).current;

  const saveCurrentPosition = () => {
    const position = currentPositionRef.current;
    if (!position) return;
    const key = `${position.baniId}:${position.ashtpadiNum}:${position.verseId}`;
    if (key === lastSavedPositionRef.current) return;
    lastSavedPositionRef.current = key;
    saveBaniReadingPosition(
      position.baniId,
      position.verseId,
      position.ashtpadiNum,
    ).catch(error => {
      lastSavedPositionRef.current = '';
      console.warn('Unable to save Bani reading position.', error);
    });
  };

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 25,
  }).current;

  const handleScrollToIndexFailed = ({ index, averageItemLength }) => {
    listRef.current?.scrollToOffset({
      offset: averageItemLength * index,
      animated: false,
    });
    setTimeout(() => {
      listRef.current?.scrollToIndex({
        index,
        animated: false,
        viewPosition: 0,
      });
    }, 100);
  };

  useEffect(() => {
    if (baniMeta?.id) {
      recordReadingHistory({
        id: `bani_${baniMeta.id}`,
        baniId: Number(baniMeta.id),
        baniTitle: baniMeta.name,
        title: baniMeta.name,
        subtitle: baniMeta.english || 'Nitnem Bani',
      });
    }
  }, [baniMeta]);

  const handleSelectBani = id => {
    const validBaniId = normalizeBaniId(id);
    activeBaniIdRef.current = validBaniId;
    activeAshtpadiRef.current = 1;
    currentPositionRef.current = null;
    lastSavedPositionRef.current = '';
    setResumePosition(null);
    setActiveBaniId(validBaniId);
    setActiveAshtpadiNum(1);
    setShowAllBanisSheet(false);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const handleAshtpadiChange = num => {
    if (!sections || num < 1 || num > sections.length) return;
    activeAshtpadiRef.current = Number(num);
    setActiveAshtpadiNum(num);
    setShowAshtpadiModal(false);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      {fromSundarGutka ? (
        <View
          style={[
            styles.sgBannerCard,
            {
              backgroundColor: colors.headerCardBg,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.sgBannerTop}>
            <IconBookOpen size={30} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.sgBannerTitle,
                  { color: isDark ? colors.text : '#FFFFFF' },
                ]}
              >
                {baniMeta.name}
              </Text>
              <Text
                style={[
                  styles.sgBannerSub,
                  { color: isDark ? colors.textSecondary : '#E2D5BA' },
                ]}
              >
                {baniMeta.english}
              </Text>
            </View>
          </View>

          {sections && sections.length > 0 && (
            <View
              style={[
                styles.ashtpadiBar,
                {
                  borderTopColor: isDark
                    ? colors.border
                    : 'rgba(255,255,255,0.15)',
                },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.ashtpadiLabel,
                    {
                      color: isDark
                        ? colors.textSecondary
                        : 'rgba(255,255,255,0.7)',
                    },
                  ]}
                >
                  ASHTPADI
                </Text>
                <Pressable
                  onPress={() => setShowAshtpadiModal(true)}
                  style={[
                    styles.ashtpadiSelect,
                    isDark && {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.ashtpadiSelectText,
                      { color: isDark ? colors.text : colors.primary },
                    ]}
                    numberOfLines={1}
                  >
                    {activeAshtpadiNum}. ਅਸਟਪਦੀ {activeAshtpadiNum} (
                    {displayVerses.length} verses) ▾
                  </Text>
                </Pressable>
              </View>

              <View style={styles.ashtpadiArrows}>
                <Pressable
                  disabled={activeAshtpadiNum <= 1}
                  onPress={() => handleAshtpadiChange(activeAshtpadiNum - 1)}
                  style={[
                    styles.ashtpadiArrowBtn,
                    {
                      borderColor: isDark
                        ? colors.border
                        : 'rgba(255,255,255,0.35)',
                    },
                    { opacity: activeAshtpadiNum <= 1 ? 0.35 : 1 },
                  ]}
                >
                  <IconChevronLeft
                    size={16}
                    color={isDark ? colors.text : '#FFFFFF'}
                  />
                </Pressable>
                <Pressable
                  disabled={activeAshtpadiNum >= sections.length}
                  onPress={() => handleAshtpadiChange(activeAshtpadiNum + 1)}
                  style={[
                    styles.ashtpadiArrowBtn,
                    {
                      borderColor: isDark
                        ? colors.border
                        : 'rgba(255,255,255,0.35)',
                      opacity: activeAshtpadiNum >= sections.length ? 0.35 : 1,
                    },
                  ]}
                >
                  <IconChevronRight
                    size={16}
                    color={isDark ? colors.text : '#FFFFFF'}
                  />
                </Pressable>
              </View>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.nitnemTitleBlock}>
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
              ਨਿਤਨੇਮ ਬਾਣੀ
            </Text>
          </View>
          <Text style={[styles.baniMainTitle, { color: colors.heading }]}>
            {baniMeta.name}
          </Text>
          <Text style={[styles.baniMainSub, { color: colors.textSecondary }]}>
            {baniMeta.english}
          </Text>
        </View>
      )}

      {/* Gold Khanda Divider */}
      <View style={styles.khandaRow}>
        <View style={[styles.khandaLine, { backgroundColor: colors.border }]} />
        <Text style={[styles.khandaIcon, { color: colors.accent }]}>☬</Text>
        <View style={[styles.khandaLine, { backgroundColor: colors.border }]} />
      </View>
    </View>
  );

  const renderFooter = () => {
    if (!sections || sections.length === 0) return null;
    return (
      <View style={[styles.ashtpadiFooter, { borderTopColor: colors.border }]}>
        <Pressable
          disabled={activeAshtpadiNum <= 1}
          onPress={() => handleAshtpadiChange(activeAshtpadiNum - 1)}
          style={[
            styles.footerBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: activeAshtpadiNum <= 1 ? 0.4 : 1,
            },
          ]}
        >
          <IconArrowLeft size={14} color={colors.primary} />
          <Text style={[styles.footerBtnText, { color: colors.primary }]}>
            Previous
          </Text>
        </Pressable>

        <Text style={[styles.footerCounter, { color: colors.textSecondary }]}>
          Ashtpadi {activeAshtpadiNum} of {sections.length}
        </Text>

        {activeAshtpadiNum < sections.length ? (
          <Pressable
            onPress={() => handleAshtpadiChange(activeAshtpadiNum + 1)}
            style={[styles.footerBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.footerBtnText, { color: colors.onPrimary }]}>
              Next
            </Text>
            <IconArrowRight size={14} color={colors.onPrimary} />
          </Pressable>
        ) : (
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
              ਸੰਪੂਰਨ ਸਮਾਪਤ
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      {/* Top Toolbar */}
      <View
        style={[
          styles.toolbar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.toolbarRow}>
          <View style={styles.leftGroup}>
            {fromSundarGutka ? (
              <Pressable
                onPress={() => setShowAllBanisSheet(true)}
                style={[styles.pillBtn, { borderColor: colors.border }]}
              >
                <IconMenu size={15} color={colors.text} />
                <Text style={[styles.pillBtnText, { color: colors.text }]}>
                  All Banis
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => navigation.goBack()}
                style={[styles.pillBtn, { borderColor: colors.border }]}
              >
                <IconArrowLeft size={15} color={colors.text} />
                <Text style={[styles.pillBtnText, { color: colors.text }]}>
                  All Banis
                </Text>
              </Pressable>
            )}
          </View>

          <Text
            numberOfLines={1}
            style={[styles.toolbarTitle, { color: colors.heading }]}
          >
            {baniMeta.name}
          </Text>
        </View>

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
                    style={{
                      fontSize: 11.5,
                      color: active ? colors.onPrimary : colors.text,
                      fontFamily: active ? FONTS.uiBold : FONTS.uiMedium,
                    }}
                  >
                    {sz.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.larivaarWrap}>
            <Text style={[styles.larivaarLabel, { color: colors.text }]}>
              ਲੜੀਵਾਰ
            </Text>
            <Switch
              value={larivaar}
              onValueChange={setLarivaar}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={larivaar ? colors.onPrimary : colors.surface}
            />
          </View>

          {Boolean(audioSlug) && (
            <Pressable
              onPress={() => {
                const track = playlist.find(item => item.slug === audioSlug);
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
            style={[styles.settingsBtn, { borderColor: colors.border }]}
          >
            <IconSettings size={16} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {/* Scripture Stream */}
      <View style={[styles.body, { backgroundColor: colors.background }]}>
        {displayVerses.length === 0 ? (
          <View style={styles.padded}>
            <EmptyState title="No verses found for this Bani" />
          </View>
        ) : !hasVisibleText ? (
          <FlatList
            key="bani-hidden-list"
            data={[]}
            keyExtractor={(_, idx) => `empty-${idx}`}
            ListHeaderComponent={renderHeader}
            ListEmptyComponent={
              <View
                style={[
                  styles.hiddenScriptureNotice,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.hiddenScriptureTitle, { color: colors.text }]}>
                  Bani text is hidden
                </Text>
                <Text
                  style={[
                    styles.hiddenScriptureDescription,
                    { color: colors.textSecondary },
                  ]}
                >
                  All scripture display options are off. Turn on original Gurbani
                  to continue reading.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowGurbani(true)}
                  style={[
                    styles.showGurbaniButton,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.showGurbaniButtonText,
                      { color: colors.onPrimary },
                    ]}
                  >
                    Show original Gurbani
                  </Text>
                </Pressable>
              </View>
            }
            contentContainerStyle={styles.listContent}
          />
        ) : (
          <FlatList
            key="bani-verses-list"
            ref={listRef}
            data={displayVerses}
            onViewableItemsChanged={onViewableItemsChanged}
            onScrollEndDrag={saveCurrentPosition}
            onMomentumScrollEnd={saveCurrentPosition}
            onScrollToIndexFailed={handleScrollToIndexFailed}
            viewabilityConfig={viewabilityConfig}
            keyExtractor={(item, idx) => `${item.id || idx}`}
            ListHeaderComponent={renderHeader}
            ListFooterComponent={renderFooter}
            contentContainerStyle={styles.listContent}
            initialNumToRender={24}
            maxToRenderPerBatch={20}
            windowSize={11}
            renderItem={({ item }) => (
              <VerseRow
                verse={item}
                onDoubleTap={v =>
                  setSelectedLibraryVerse({
                    ...v,
                    source: fromSundarGutka ? 'SUNDARGUTKA' : 'NITNEM',
                    baniId: activeBaniId,
                    baniTitle: baniMeta.name,
                    route: `Bani:${activeBaniId}`,
                  })
                }
              />
            )}
          />
        )}
      </View>

      {/* Sundar Gutka All Banis Drawer Modal */}
      <Modal
        visible={showAllBanisSheet}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAllBanisSheet(false)}
      >
        <View
          style={[
            styles.modalBackdrop,
            { backgroundColor: colors.modalBackdrop },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowAllBanisSheet(false)}
          />
          <View
            style={[
              styles.baniSheet,
              {
                backgroundColor: isDark ? '#03152E' : colors.surface,
                borderColor: isDark ? '#334962' : colors.border,
              },
            ]}
          >
            <View style={styles.sheetHandleWrap}>
              <View
                style={[
                  styles.sheetHandle,
                  {
                    backgroundColor: isDark ? '#FFFFFF' : colors.textSecondary,
                  },
                ]}
              />
            </View>
            <View
              style={[
                styles.baniSheetHeader,
                {
                  borderBottomColor: isDark
                    ? '#334962'
                    : colors.borderSubtle,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowAllBanisSheet(false)}
                style={styles.sheetHeaderAction}
              >
                <Text style={[styles.sheetActionText, { color: colors.primary }]}>
                  Cancel
                </Text>
              </Pressable>
              <Text style={[styles.baniSheetTitle, { color: colors.heading }]}>
                All Banis
              </Text>
              <Text
                style={[
                  styles.sheetHeaderCount,
                  { color: colors.primary },
                ]}
              >
                {BUNDLED_BANIS_META.length}
              </Text>
            </View>
            <Text
              style={[
                styles.baniSheetHint,
                { color: colors.textSecondary },
              ]}
            >
              Tap a Bani to navigate
            </Text>
            <FlatList
              data={BUNDLED_BANIS_META}
              keyExtractor={b => String(b.id)}
              contentContainerStyle={styles.baniSheetList}
              renderItem={({ item }) => {
                const selected = item.id === Number(activeBaniId);
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Read ${item.english}`}
                    onPress={() => handleSelectBani(item.id)}
                    style={({ pressed }) => [
                      styles.baniSheetItem,
                      {
                        borderBottomColor: isDark
                          ? '#334962'
                          : colors.borderSubtle,
                        backgroundColor: pressed
                          ? isDark
                            ? '#0B2542'
                            : colors.surfaceHover
                          : 'transparent',
                      },
                    ]}
                  >
                    <View style={styles.baniSheetItemText}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.baniSheetItemEn,
                          { color: colors.text },
                        ]}
                      >
                        {item.english}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.baniSheetItemPa,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {item.name}
                      </Text>
                    </View>
                    <IconChevronRight
                      size={20}
                      color={isDark ? '#FFFFFF' : colors.textSecondary}
                    />
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      {/* Ashtpadi Picker Modal */}
      <Modal
        visible={showAshtpadiModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowAshtpadiModal(false)}
      >
        <View
          style={[
            styles.modalBackdrop,
            { backgroundColor: colors.modalBackdrop },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowAshtpadiModal(false)}
          />
          <View
            style={[
              styles.drawerCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.drawerHeader,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              <Text style={[styles.drawerTitle, { color: colors.heading }]}>
                Select Ashtpadi
              </Text>
              <Pressable onPress={() => setShowAshtpadiModal(false)}>
                <IconClose
                  size={20}
                  color={isDark ? '#FFFFFF' : colors.textSecondary}
                />
              </Pressable>
            </View>
            <FlatList
              data={sections || []}
              keyExtractor={s => String(s.number)}
              contentContainerStyle={styles.drawerList}
              renderItem={({ item }) => {
                const selected = item.number === activeAshtpadiNum;
                return (
                  <Pressable
                    onPress={() => handleAshtpadiChange(item.number)}
                    style={[
                      styles.drawerItem,
                      {
                        backgroundColor: selected
                          ? colors.selectedBg
                          : colors.surfaceHover,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.drawerItemEn,
                        { color: selected ? colors.primary : colors.text },
                      ]}
                    >
                      {item.number}. {item.title} ({item.verses.length} verses)
                    </Text>
                    {selected && <IconCheck size={16} color={colors.primary} />}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      <ReaderSettingsSheet
        visible={showSettingsSheet}
        onClose={() => setShowSettingsSheet(false)}
      />

      <VerseLibrarySheet
        verse={selectedLibraryVerse}
        contextLabel={`${baniMeta.name} • ${baniMeta.english}`}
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
    gap: 8,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  toolbarTitle: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 15,
    flexShrink: 1,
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
  larivaarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  larivaarLabel: {
    fontFamily: FONTS.gurbaniSemiBold,
    fontSize: 12,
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
  body: { flex: 1 },
  padded: { padding: SPACING.base },
  hiddenScriptureNotice: {
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
    padding: SPACING.base,
    borderWidth: 1,
    borderRadius: RADII.lg,
    gap: SPACING.sm,
  },
  hiddenScriptureTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 16,
  },
  hiddenScriptureDescription: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  showGurbaniButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.base,
    borderRadius: RADII.full,
    alignSelf: 'flex-start',
  },
  showGurbaniButtonText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  listContent: {
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.xxxl,
  },
  headerBlock: {
    paddingTop: SPACING.base,
  },
  nitnemTitleBlock: {
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  badge: {
    borderWidth: 1,
    borderRadius: RADII.xs,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 8,
  },
  badgeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  baniMainTitle: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 28,
    includeFontPadding: true,
  },
  baniMainSub: {
    fontFamily: FONTS.uiRegular,
    fontSize: 15,
    marginTop: 2,
  },
  sgBannerCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.base,
    marginBottom: SPACING.base,
  },
  sgBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sgBannerTitle: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 22,
    color: '#FFFFFF',
  },
  sgBannerSub: {
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
    color: '#E2D5BA',
  },
  ashtpadiBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
  },
  ashtpadiLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: 'rgba(255,255,255,0.7)',
    marginBottom: 4,
  },
  ashtpadiSelect: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  ashtpadiSelectText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
    color: '#24483D',
  },
  ashtpadiArrows: {
    flexDirection: 'row',
    gap: 6,
  },
  ashtpadiArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  khandaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    marginVertical: SPACING.md,
    paddingHorizontal: 32,
  },
  khandaLine: {
    flex: 1,
    height: 1,
  },
  khandaIcon: {
    fontSize: 20,
  },
  ashtpadiFooter: {
    marginTop: SPACING.xl,
    paddingTop: SPACING.base,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  footerBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12.5,
  },
  footerCounter: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12.5,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  baniSheet: {
    maxHeight: '88%',
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 8,
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: RADII.full,
  },
  baniSheetHeader: {
    minHeight: 56,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.base,
    borderBottomWidth: 1,
  },
  sheetHeaderAction: {
    width: 64,
  },
  sheetActionText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 14,
  },
  baniSheetTitle: {
    position: 'absolute',
    left: 80,
    right: 80,
    textAlign: 'center',
    fontFamily: FONTS.uiBold,
    fontSize: 17,
  },
  sheetHeaderCount: {
    width: 64,
    textAlign: 'right',
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
  },
  baniSheetHint: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.base,
    paddingBottom: SPACING.sm,
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },
  baniSheetList: {
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.xl,
  },
  baniSheetItem: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  baniSheetItemText: {
    flex: 1,
    marginRight: SPACING.md,
    gap: 3,
  },
  baniSheetItemEn: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 15,
  },
  baniSheetItemPa: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 13,
  },
  drawerCard: {
    maxHeight: '78%',
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderWidth: 1,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.base,
    borderBottomWidth: 1,
  },
  drawerTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 17,
  },
  drawerList: {
    padding: SPACING.base,
    gap: 8,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  drawerItemEn: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
  },
  drawerItemPa: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 13,
    marginTop: 2,
  },
});

export default BaniReaderScreen;
