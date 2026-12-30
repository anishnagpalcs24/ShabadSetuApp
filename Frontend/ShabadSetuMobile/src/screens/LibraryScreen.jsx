import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { useReader } from '../context/ReaderContext';
import {
  getBookmarks,
  getCollections,
  getNotes,
  getReadingHistory,
  saveBookmarks,
  saveCollections,
  saveNotes,
  saveReadingHistory,
} from '../services/libraryStorage';
import { EmptyState, LoadingState } from '../components/StateViews';
import {
  IconArrowRight,
  IconBookmark,
  IconClock,
  IconClose,
  IconFolder,
  IconNote,
  IconPlus,
  IconTrash,
} from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const TABS = [
  { id: 'bookmarks', label: 'Bookmarks', icon: IconBookmark },
  { id: 'collections', label: 'Collections', icon: IconFolder },
  { id: 'notes', label: 'Notes', icon: IconNote },
  { id: 'history', label: 'History', icon: IconClock },
];

export const LibraryScreen = ({ navigation, route }) => {
  const { colors, isDark } = useUserPreferences();
  const { navigateToAng } = useReader();

  const [activeTab, setActiveTab] = useState(
    TABS.some(tab => tab.id === route?.params?.initialTab)
      ? route.params.initialTab
      : 'bookmarks',
  );
  const [bookmarks, setBookmarks] = useState([]);
  const [collections, setCollections] = useState([]);
  const [notes, setNotes] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const [expandedColId, setExpandedColId] = useState(null);
  const [showCreateColModal, setShowCreateColModal] = useState(false);
  const [colTitle, setColTitle] = useState('');
  const [colDesc, setColDesc] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bm, col, nt, hist] = await Promise.all([
        getBookmarks(),
        getCollections(),
        getNotes(),
        getReadingHistory(),
      ]);
      setBookmarks(Array.isArray(bm) ? bm : []);
      setCollections(Array.isArray(col) ? col : []);
      setNotes(Array.isArray(nt) ? nt : []);
      setHistory(Array.isArray(hist) ? hist : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (TABS.some(tab => tab.id === route?.params?.initialTab)) {
      setActiveTab(route.params.initialTab);
    }
  }, [route?.params?.initialTab]);

  const handleOpenSavedVerse = (item) => {
    if (item?.baniId) {
      navigation.navigate('Nitnem', {
        screen: 'BaniReader',
        params: { baniId: item.baniId, title: item.baniTitle || '' },
      });
      return;
    }
    const sourceCode = item?.source || 'G';
    const pageNumber = parseInt(item?.pageNumber || item?.page_number, 10) || 1;
    const lineId = item?.lineId || item?.line_id;
    navigateToAng(sourceCode, pageNumber);
    navigation.navigate('MainTabs', {
      screen: 'ReaderTab',
      params: {
        source: sourceCode,
        ang: pageNumber,
        highlight: lineId,
      },
    });
  };

  const handleDeleteBookmark = async (id, lineId) => {
    const updated = bookmarks.filter(
      (b) => !(b.id === id || (lineId && b.lineId === lineId))
    );
    await saveBookmarks(updated);
    setBookmarks(updated);
  };

  const handleCreateCollection = async () => {
    if (!colTitle.trim()) return;
    const newCol = {
      id: `col_${Date.now()}`,
      title: colTitle.trim(),
      description: colDesc.trim(),
      items: [],
      createdAt: new Date().toISOString(),
    };
    const updated = [newCol, ...collections];
    await saveCollections(updated);
    setCollections(updated);
    setColTitle('');
    setColDesc('');
    setShowCreateColModal(false);
  };

  const handleDeleteCollection = async (colId) => {
    const updated = collections.filter((c) => c.id !== colId);
    await saveCollections(updated);
    setCollections(updated);
  };

  const handleRemoveCollectionItem = async (colId, lineId, itemRoute) => {
    const updated = collections.map((c) => {
      if (c.id !== colId) return c;
      const items = Array.isArray(c.items) ? c.items : [];
      return {
        ...c,
        items: items.filter(
          (item) =>
            !(
              String(item.lineId) === String(lineId) &&
              (item.route || '') === (itemRoute || '')
            )
        ),
      };
    });
    await saveCollections(updated);
    setCollections(updated);
  };

  const handleDeleteNote = async (noteId) => {
    const updated = notes.filter((n) => n.id !== noteId);
    await saveNotes(updated);
    setNotes(updated);
  };

  const handleClearHistory = async () => {
    await saveReadingHistory([]);
    setHistory([]);
  };

  const getTabCount = (id) => {
    if (id === 'bookmarks') return bookmarks.length;
    if (id === 'collections') return collections.length;
    if (id === 'notes') return notes.length;
    return history.length;
  };

  const darkGold = colors.accentGold || '#D6B364';
  const themeAccent = isDark ? darkGold : colors.accent || '#9E7330';
  const primaryAccent = isDark ? darkGold : colors.primary;
  const primaryFg = isDark ? colors.heroStart || '#06162E' : colors.onPrimary;
  const cardBorder = isDark
    ? 'rgba(214, 179, 100, 0.26)'
    : 'rgba(158, 115, 48, 0.20)';
  const subtleGoldBg = isDark ? 'rgba(214, 179, 100, 0.14)' : colors.accentSoft;
  const subtleGoldBorder = isDark
    ? 'rgba(214, 179, 100, 0.36)'
    : colors.accentBorder || 'rgba(158, 115, 48, 0.28)';

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      <View style={styles.eyebrowRow}>
        <View
          style={[
            styles.badgeGold,
            {
              backgroundColor: subtleGoldBg,
              borderColor: subtleGoldBorder,
              borderWidth: 1,
            },
          ]}
        >
          <Text style={[styles.badgeGoldText, { color: themeAccent }]}>
            ਮੇਰੀ ਲਾਇਬ੍ਰੇਰੀ
          </Text>
        </View>
        <View
          style={[styles.eyebrowAccentBar, { backgroundColor: themeAccent }]}
        />
      </View>

      <Text style={[styles.title, { color: colors.heading || colors.text }]}>
        My Library
      </Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Saved verses, custom study collections, and personal notes stored locally on your device.
      </Text>

      <View
        style={[
          styles.tabsTrack,
          {
            backgroundColor: isDark ? '#071B37' : colors.surface_2,
            borderColor: isDark ? 'rgba(214, 179, 100, 0.22)' : colors.border,
          },
        ]}
      >
        {TABS.map((t) => {
          const isActive = activeTab === t.id;
          const TabIcon = t.icon;
          const count = getTabCount(t.id);

          return (
            <Pressable
              key={t.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => setActiveTab(t.id)}
              style={({ pressed }) => [
                styles.tabSegment,
                isActive && {
                  backgroundColor: isDark
                    ? 'rgba(214, 179, 100, 0.16)'
                    : colors.primary,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.55)'
                    : colors.primary,
                },
                !isActive && pressed && { opacity: 0.78 },
              ]}
            >
              <View style={styles.tabTopLine}>
                <TabIcon
                  size={14}
                  color={
                    isActive
                      ? isDark
                        ? darkGold
                        : colors.onPrimary
                      : colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.tabCountText,
                    {
                      color: isActive
                        ? isDark
                          ? darkGold
                          : colors.onPrimary
                        : colors.muted,
                    },
                  ]}
                >
                  {count}
                </Text>
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
                style={[
                  styles.tabSegmentLabel,
                  {
                    color: isActive
                      ? isDark
                        ? darkGold
                        : colors.onPrimary
                      : colors.textSecondary,
                  },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderHeader()}

        {loading ? (
          <LoadingState message="Loading your library..." />
        ) : activeTab === 'bookmarks' ? (
          bookmarks.length === 0 ? (
            <EmptyState
              icon={IconBookmark}
              title="No bookmarks saved yet"
              message="Double-tap any verse in the Gurbani Reader or Gutka to bookmark verses here for contemplation."
              actionLabel="Open Gurbani Reader"
              onAction={() => navigation.navigate('MainTabs', { screen: 'ReaderTab' })}
            />
          ) : (
            <View style={styles.listCol}>
              {bookmarks.map((b, idx) => (
                <View
                  key={b.id || `${b.lineId}_${idx}`}
                  style={[
                    styles.card,
                    !isDark && styles.lightElevation,
                    { backgroundColor: colors.surface, borderColor: cardBorder },
                  ]}
                >
                  <View style={styles.cardTopRow}>
                    <View
                      style={[
                        styles.sourceTag,
                        {
                          backgroundColor: subtleGoldBg,
                          borderColor: subtleGoldBorder,
                          borderWidth: isDark ? 1 : 0,
                        },
                      ]}
                    >
                      <Text style={[styles.sourceTagText, { color: primaryAccent }]}>
                        {b.baniTitle
                          ? b.baniTitle
                          : `Ang ${b.pageNumber || b.page_number || '—'}`}
                      </Text>
                    </View>
                    <View style={styles.cardActions}>
                      <Pressable
                        onPress={() => handleOpenSavedVerse(b)}
                        style={[
                          styles.readBtn,
                          {
                            backgroundColor: isDark ? '#081C38' : colors.surfaceHover,
                            borderColor: isDark
                              ? 'rgba(214, 179, 100, 0.30)'
                              : colors.border,
                          },
                        ]}
                      >
                        <Text style={[styles.readBtnText, { color: colors.text }]}>
                          Read
                        </Text>
                        <IconArrowRight size={13} color={themeAccent} />
                      </Pressable>
                      <Pressable
                        onPress={() => handleDeleteBookmark(b.id, b.lineId)}
                        hitSlop={8}
                        accessibilityLabel="Remove bookmark"
                        style={styles.trashBtn}
                      >
                        <IconTrash size={16} color={colors.error} />
                      </Pressable>
                    </View>
                  </View>
                  <Text style={[styles.gurbaniLine, { color: colors.scripture }]}>
                    {b.title || b.verse || 'Sacred Verse'}
                  </Text>
                  {Boolean(b.translation) && (
                    <Text style={[styles.translationLine, { color: colors.textSecondary }]}>
                      {b.translation}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          )
        ) : activeTab === 'collections' ? (
          <View style={styles.listCol}>
            <View style={styles.sectionToolbar}>
              <Text style={[styles.toolbarHint, { color: colors.textSecondary }]}>
                Organize verses into thematic collections.
              </Text>
              <Pressable
                onPress={() => setShowCreateColModal(true)}
                style={[styles.primarySmallBtn, { backgroundColor: primaryAccent }]}
              >
                <IconPlus size={14} color={primaryFg} />
                <Text style={[styles.primarySmallBtnText, { color: primaryFg }]}>
                  New Collection
                </Text>
              </Pressable>
            </View>

            {collections.length === 0 ? (
              <EmptyState
                icon={IconFolder}
                title="No collections created yet"
                message="Group shabads for Amritvela simran, Anand Karaj, or specific spiritual themes."
                actionLabel="Create First Collection"
                onAction={() => setShowCreateColModal(true)}
              />
            ) : (
              collections.map((c) => {
                const items = Array.isArray(c.items) ? c.items : [];
                const isExpanded = expandedColId === c.id;
                return (
                  <View
                    key={c.id}
                    style={[
                      styles.card,
                      !isDark && styles.lightElevation,
                      { backgroundColor: colors.surface, borderColor: cardBorder },
                    ]}
                  >
                    <View style={styles.cardTopRow}>
                      <View style={styles.colTitleWrap}>
                        <IconFolder size={18} color={themeAccent} />
                        <Text style={[styles.colTitle, { color: colors.text }]}>
                          {c.title}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleDeleteCollection(c.id)}
                        hitSlop={8}
                        style={styles.trashBtn}
                      >
                        <IconTrash size={15} color={colors.error} />
                      </Pressable>
                    </View>
                    {Boolean(c.description) && (
                      <Text style={[styles.colDesc, { color: colors.textSecondary }]}>
                        {c.description}
                      </Text>
                    )}

                    {isExpanded && items.length > 0 && (
                      <View style={styles.expandedList}>
                        {items.map((item, iIdx) => (
                          <View
                            key={`${item.lineId}_${iIdx}`}
                            style={[
                              styles.nestedItem,
                              {
                                backgroundColor: isDark ? '#081C38' : colors.surfaceHover,
                                borderColor: cardBorder,
                              },
                            ]}
                          >
                            <Pressable
                              onPress={() => handleOpenSavedVerse(item)}
                              style={styles.nestedItemBody}
                            >
                              <Text
                                numberOfLines={2}
                                style={[styles.nestedVerse, { color: colors.scripture }]}
                              >
                                {item.verse}
                              </Text>
                              <Text style={[styles.nestedMeta, { color: colors.muted }]}>
                                {item.baniTitle ||
                                  (item.pageNumber ? `Ang ${item.pageNumber}` : 'Gurbani')}
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() =>
                                handleRemoveCollectionItem(c.id, item.lineId, item.route)
                              }
                              hitSlop={8}
                            >
                              <IconTrash size={14} color={colors.error} />
                            </Pressable>
                          </View>
                        ))}
                      </View>
                    )}

                    <View
                      style={[
                        styles.colFooter,
                        {
                          borderTopColor: isDark
                            ? 'rgba(214, 179, 100, 0.16)'
                            : colors.borderSubtle,
                        },
                      ]}
                    >
                      <Text style={[styles.colCount, { color: colors.muted }]}>
                        {items.length} {items.length === 1 ? 'Verse' : 'Verses'} saved
                      </Text>
                      {items.length > 0 && (
                        <Pressable
                          onPress={() => setExpandedColId(isExpanded ? null : c.id)}
                        >
                          <Text style={[styles.expandLink, { color: primaryAccent }]}>
                            {isExpanded ? 'Hide' : 'View'}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        ) : activeTab === 'notes' ? (
          notes.length === 0 ? (
            <EmptyState
              icon={IconNote}
              title="No notes written yet"
              message="Double-tap any verse while reading to save personal contemplation notes."
              actionLabel="Explore Reader"
              onAction={() => navigation.navigate('MainTabs', { screen: 'ReaderTab' })}
            />
          ) : (
            <View style={styles.listCol}>
              {notes.map((n) => {
                const dateVal = n.createdAt || n.created_at;
                const formatted = dateVal
                  ? new Date(dateVal).toLocaleDateString()
                  : 'Recently';
                return (
                  <View
                    key={n.id}
                    style={[
                      styles.card,
                      !isDark && styles.lightElevation,
                      { backgroundColor: colors.surface, borderColor: cardBorder },
                    ]}
                  >
                    <View style={styles.cardTopRow}>
                      <View
                        style={[
                          styles.badgeGold,
                          {
                            backgroundColor: subtleGoldBg,
                            borderColor: subtleGoldBorder,
                            borderWidth: 1,
                          },
                        ]}
                      >
                        <Text style={[styles.badgeGoldText, { color: themeAccent }]}>
                          {n.baniTitle
                            ? n.baniTitle
                            : n.pageNumber
                            ? `Ang ${n.pageNumber}`
                            : 'Verse Note'}
                        </Text>
                      </View>
                      <View style={styles.cardActions}>
                        {Boolean(n.baniId || n.pageNumber) && (
                          <Pressable
                            onPress={() => handleOpenSavedVerse(n)}
                            style={[
                              styles.readBtn,
                              {
                                backgroundColor: isDark ? '#081C38' : colors.surfaceHover,
                                borderColor: isDark
                                  ? 'rgba(214, 179, 100, 0.30)'
                                  : colors.border,
                              },
                            ]}
                          >
                            <Text style={[styles.readBtnText, { color: colors.text }]}>
                              Read
                            </Text>
                            <IconArrowRight size={13} color={themeAccent} />
                          </Pressable>
                        )}
                        <Pressable
                          onPress={() => handleDeleteNote(n.id)}
                          hitSlop={8}
                          style={styles.trashBtn}
                        >
                          <IconTrash size={15} color={colors.error} />
                        </Pressable>
                      </View>
                    </View>

                    {Boolean(n.verseText) && (
                      <View
                        style={[
                          styles.noteVerseBox,
                          { backgroundColor: isDark ? '#081C38' : colors.surfaceHover },
                        ]}
                      >
                        <Text style={[styles.noteVerseText, { color: colors.scripture }]}>
                          {n.verseText}
                        </Text>
                      </View>
                    )}

                    <Text style={[styles.noteContent, { color: colors.text }]}>
                      {n.content}
                    </Text>
                    <Text style={[styles.dateText, { color: colors.muted }]}>
                      Saved on {formatted}
                    </Text>
                  </View>
                );
              })}
            </View>
          )
        ) : (
          <View style={styles.listCol}>
            {history.length > 0 && (
              <View style={styles.sectionToolbar}>
                <Text style={[styles.toolbarHint, { color: colors.textSecondary }]}>
                  Recent scripture & Bani sessions
                </Text>
                <Pressable onPress={handleClearHistory}>
                  <Text style={[styles.clearText, { color: colors.error }]}>
                    Clear History
                  </Text>
                </Pressable>
              </View>
            )}

            {history.length === 0 ? (
              <EmptyState
                icon={IconClock}
                title="No reading history recorded"
                message="Your recently opened Angs and Nitnem Banis will appear here for easy resumption."
                actionLabel="Start Reading"
                onAction={() => navigation.navigate('MainTabs', { screen: 'ReaderTab' })}
              />
            ) : (
              history.map((h, idx) => (
                <Pressable
                  key={h.id || `${idx}`}
                  onPress={() => handleOpenSavedVerse(h)}
                  style={[
                    styles.card,
                    !isDark && styles.lightElevation,
                    { backgroundColor: colors.surface, borderColor: cardBorder },
                  ]}
                >
                  <View style={styles.cardTopRow}>
                    <View style={styles.colTitleWrap}>
                      <IconClock size={16} color={themeAccent} />
                      <Text style={[styles.colTitle, { color: colors.text }]}>
                        {h.baniTitle || h.title || `Ang ${h.pageNumber || 1}`}
                      </Text>
                    </View>
                    <IconArrowRight size={15} color={themeAccent} />
                  </View>
                  {Boolean(h.subtitle) && (
                    <Text style={[styles.colDesc, { color: colors.textSecondary }]}>
                      {h.subtitle}
                    </Text>
                  )}
                </Pressable>
              ))
            )}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={showCreateColModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCreateColModal(false)}
      >
        <Pressable
          style={[
            styles.modalBackdrop,
            { backgroundColor: colors.dialogBackdrop },
          ]}
          onPress={() => setShowCreateColModal(false)}
        >
          <Pressable
            onPress={() => {}}
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: cardBorder,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Create Collection
              </Text>
              <Pressable onPress={() => setShowCreateColModal(false)}>
                <IconClose size={18} color={themeAccent} />
              </Pressable>
            </View>

            <TextInput
              value={colTitle}
              onChangeText={setColTitle}
              placeholder="Collection title (e.g. Amritvela)"
              placeholderTextColor={colors.muted}
              style={[
                styles.modalInput,
                {
                  backgroundColor: isDark ? '#071B37' : colors.surfaceHover,
                  borderColor: cardBorder,
                  color: colors.text,
                },
              ]}
            />
            <TextInput
              value={colDesc}
              onChangeText={setColDesc}
              placeholder="Description (optional)"
              placeholderTextColor={colors.muted}
              multiline
              style={[
                styles.modalInput,
                styles.modalTextarea,
                {
                  backgroundColor: isDark ? '#071B37' : colors.surfaceHover,
                  borderColor: cardBorder,
                  color: colors.text,
                },
              ]}
            />

            <Pressable
              onPress={handleCreateCollection}
              style={[styles.modalSaveBtn, { backgroundColor: primaryAccent }]}
            >
              <Text style={[styles.modalSaveText, { color: primaryFg }]}>
                Create Collection
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.base,
    paddingBottom: 110,
  },
  headerBlock: {
    marginBottom: SPACING.base,
    gap: SPACING.sm,
  },
  lightElevation: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eyebrowAccentBar: {
    width: 22,
    height: 2,
    borderRadius: RADII.full,
    opacity: 0.85,
  },
  badgeGold: {
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  badgeGoldText: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 12,
  },
  title: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 25,
  },
  subtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  tabsTrack: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 4,
    gap: 4,
    marginTop: SPACING.xs,
  },
  tabSegment: {
    flex: 1,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingVertical: 7,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tabCountText: {
    fontFamily: FONTS.uiBold,
    fontSize: 11.5,
  },
  tabSegmentLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11.5,
    textAlign: 'center',
  },
  listCol: {
    gap: SPACING.md,
  },
  sectionToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  toolbarHint: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    flex: 1,
  },
  primarySmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADII.md,
  },
  primarySmallBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.base,
    gap: SPACING.sm,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  sourceTag: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADII.sm,
  },
  sourceTagText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  readBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  readBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  trashBtn: {
    padding: 4,
  },
  gurbaniLine: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 19,
    lineHeight: 32,
  },
  translationLine: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  colTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  colTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 17,
  },
  colDesc: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
  },
  expandedList: {
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  nestedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  nestedItemBody: {
    flex: 1,
    gap: 2,
  },
  nestedVerse: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 16,
    lineHeight: 26,
  },
  nestedMeta: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },
  colFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: SPACING.sm,
    marginTop: SPACING.xs,
  },
  colCount: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },
  expandLink: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  noteVerseBox: {
    padding: SPACING.md,
    borderRadius: RADII.sm,
  },
  noteVerseText: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 17,
    lineHeight: 28,
  },
  noteContent: {
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
    lineHeight: 21,
  },
  dateText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },
  clearText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.base,
    gap: SPACING.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
  },
  modalTextarea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  modalSaveBtn: {
    borderRadius: RADII.md,
    paddingVertical: SPACING.md,
    alignItems: 'center',
  },
  modalSaveText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
  },
});

export default LibraryScreen;
