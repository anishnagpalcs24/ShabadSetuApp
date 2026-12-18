import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUserPreferences } from '../context/UserPreferencesContext';
import {
  getBookmarks,
  getCollections,
  getNotes,
  saveBookmarks,
  saveCollections,
  saveNotes,
} from '../services/libraryStorage';
import {
  IconBook,
  IconBookmark,
  IconCheck,
  IconChevronRight,
  IconClose,
  IconNote,
  IconPlus,
} from './Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

/**
 * VerseLibrarySheet
 * Triggered on double-tap (or long-press) of any Gurbani verse.
 * Provides Bookmarks, Collections, and Reflection Notes persisted locally.
 */
export const VerseLibrarySheet = ({
  verse,
  contextLabel = '',
  onClose,
  onOpenLibrary,
}) => {
  const { colors, isDark } = useUserPreferences();
  const insets = useSafeAreaInsets();
  const [activeSection, setActiveSection] = useState('menu');
  const [bookmarks, setBookmarks] = useState([]);
  const [collections, setCollections] = useState([]);
  const [noteContent, setNoteContent] = useState('');
  const [newColTitle, setNewColTitle] = useState('');
  const [showNewColInput, setShowNewColInput] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!verse) return;
    setActiveSection('menu');
    setNoteContent('');
    setNewColTitle('');
    setShowNewColInput(false);
    setFeedback('');
    getBookmarks().then(setBookmarks);
    getCollections().then(setCollections);
  }, [verse]);

  if (!verse) return null;

  const lineKey = String(verse.id || verse.verse);
  const isBookmarked = bookmarks.some(
    (b) =>
      String(b.lineId || b.id) === lineKey &&
      (b.route || '') === (verse.route || '')
  );

  const showTempFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((cur) => (cur === msg ? '' : cur));
    }, 2200);
  };

  const handleToggleBookmark = async () => {
    const current = await getBookmarks();
    let updated;
    if (isBookmarked) {
      updated = current.filter(
        (b) =>
          !(
            String(b.lineId || b.id) === lineKey &&
            (b.route || '') === (verse.route || '')
          )
      );
      showTempFeedback('Removed from Bookmarks');
    } else {
      const entry = {
        id: `bm_${Date.now()}`,
        type: 'line',
        source: verse.source || 'G',
        pageNumber: verse.pageNumber || '',
        baniId: verse.baniId || null,
        baniTitle: verse.baniTitle || '',
        route: verse.route || '',
        lineId: lineKey,
        shabadId: verse.shabadId || '',
        title: verse.verse,
        translation: verse.translation || '',
        createdAt: new Date().toISOString(),
      };
      updated = [entry, ...current];
      showTempFeedback('Saved to Bookmarks');
    }
    await saveBookmarks(updated);
    setBookmarks(updated);
  };

  const isInCollection = (col) => {
    const items = Array.isArray(col.items) ? col.items : [];
    return items.some(
      (item) =>
        String(item.lineId) === lineKey &&
        (item.route || '') === (verse.route || '')
    );
  };

  const handleToggleCollectionItem = async (collectionId) => {
    const current = await getCollections();
    const updated = current.map((col) => {
      if (col.id !== collectionId) return col;
      const items = Array.isArray(col.items) ? col.items : [];
      const exists = items.some(
        (item) =>
          String(item.lineId) === lineKey &&
          (item.route || '') === (verse.route || '')
      );
      const nextItems = exists
        ? items.filter(
            (item) =>
              !(
                String(item.lineId) === lineKey &&
                (item.route || '') === (verse.route || '')
              )
          )
        : [
            {
              lineId: lineKey,
              verse: verse.verse,
              translation: verse.translation || '',
              source: verse.source || 'G',
              pageNumber: verse.pageNumber || '',
              baniId: verse.baniId || null,
              baniTitle: verse.baniTitle || '',
              route: verse.route || '',
              shabadId: verse.shabadId || '',
              addedAt: new Date().toISOString(),
            },
            ...items,
          ];
      return {
        ...col,
        items: nextItems,
        items_count: nextItems.length,
        itemCount: nextItems.length,
      };
    });
    await saveCollections(updated);
    setCollections(updated);
    showTempFeedback('Collection updated');
  };

  const handleCreateAndAddCollection = async () => {
    const trimmed = newColTitle.trim();
    if (!trimmed) return;

    const current = await getCollections();
    const newCol = {
      id: `col_${Date.now()}`,
      title: trimmed,
      description: '',
      items: [
        {
          lineId: lineKey,
          verse: verse.verse,
          translation: verse.translation || '',
          source: verse.source || 'G',
          pageNumber: verse.pageNumber || '',
          baniId: verse.baniId || null,
          baniTitle: verse.baniTitle || '',
          route: verse.route || '',
          shabadId: verse.shabadId || '',
          addedAt: new Date().toISOString(),
        },
      ],
      items_count: 1,
      itemCount: 1,
      createdAt: new Date().toISOString(),
    };
    const updated = [newCol, ...current];
    await saveCollections(updated);
    setCollections(updated);
    setNewColTitle('');
    setShowNewColInput(false);
    showTempFeedback(`Added to "${trimmed}"`);
  };

  const handleSaveNote = async () => {
    const trimmed = noteContent.trim();
    if (!trimmed) return;
    const current = await getNotes();
    const nowIso = new Date().toISOString();
    const newNote = {
      id: `note_${Date.now()}`,
      content: trimmed,
      source: verse.source || 'G',
      pageNumber: verse.pageNumber || '',
      baniId: verse.baniId || null,
      baniTitle: verse.baniTitle || '',
      route: verse.route || '',
      shabadId: verse.shabadId || '',
      shabad_id: verse.shabadId || '',
      lineId: lineKey,
      verseText: verse.verse,
      createdAt: nowIso,
      created_at: nowIso,
    };
    await saveNotes([newNote, ...current]);
    setNoteContent('');
    setActiveSection('menu');
    showTempFeedback('Reflection note saved to My Library');
  };

  const darkGold = colors.accentGold || '#D6B364';
  const accentColor = isDark ? darkGold : colors.primary;
  const secondaryAccent = isDark ? darkGold : colors.accent;
  const sheetBg = isDark ? '#0B2343' : colors.surface;
  const rowBg = isDark ? '#112C52' : colors.surface;
  const rowBorder = isDark ? 'rgba(214, 179, 100, 0.24)' : colors.border;
  const iconBadgeBg = isDark ? 'rgba(214, 179, 100, 0.14)' : colors.primaryLight || colors.accentSoft;
  const iconBadgeBorder = isDark ? 'rgba(214, 179, 100, 0.34)' : 'transparent';

  return (
    <Modal
      visible={Boolean(verse)}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.backdrop,
          { backgroundColor: isDark ? 'rgba(2, 10, 24, 0.80)' : colors.modalBackdrop },
        ]}
      >
        <Pressable style={styles.backdropTouch} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: sheetBg,
              borderColor: isDark ? 'rgba(214, 179, 100, 0.34)' : colors.border,
              paddingBottom: Math.max(insets.bottom, SPACING.md) + SPACING.xs,
            },
          ]}
        >
          <View style={styles.handleWrap}>
            <View
              style={[
                styles.dragHandle,
                {
                  backgroundColor: isDark
                    ? 'rgba(214, 179, 100, 0.38)'
                    : colors.border_2 || colors.border,
                },
              ]}
            />
          </View>

          <View style={styles.header}>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: isDark
                    ? 'rgba(214, 179, 100, 0.14)'
                    : colors.accentSoft,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.40)'
                    : colors.accent,
                },
              ]}
            >
              <Text style={[styles.badgeText, { color: secondaryAccent }]}>
                {contextLabel || 'My Library Options'}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close sheet"
              style={[
                styles.closeCircleBtn,
                isDark && {
                  backgroundColor: '#133159',
                  borderColor: 'rgba(214, 179, 100, 0.28)',
                  borderWidth: 1,
                },
              ]}
            >
              <IconClose
                size={18}
                color={isDark ? darkGold : colors.textSecondary}
              />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            {/* Selected Verse Preview */}
            <View
              style={[
                styles.previewBox,
                {
                  backgroundColor: isDark ? '#071B37' : colors.surfaceHover,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.28)'
                    : colors.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  styles.previewGurmukhi,
                  { color: isDark ? colors.scripture || colors.text : colors.primary },
                ]}
              >
                {verse.verse}
              </Text>
              {Boolean(verse.translation) && (
                <Text
                  style={[
                    styles.previewTranslation,
                    { color: isDark ? colors.onDarkSubtext || colors.textSecondary : colors.textSecondary },
                  ]}
                >
                  {verse.translation}
                </Text>
              )}
            </View>

            {Boolean(feedback) && (
              <View
                style={[
                  styles.feedbackBox,
                  {
                    backgroundColor: isDark
                      ? 'rgba(52, 198, 154, 0.14)'
                      : colors.accentSoft,
                    borderColor: isDark
                      ? 'rgba(52, 198, 154, 0.34)'
                      : 'transparent',
                    borderWidth: isDark ? 1 : 0,
                  },
                ]}
              >
                <IconCheck
                  size={15}
                  color={isDark ? colors.success || '#34C69A' : colors.primary}
                />
                <Text
                  style={[
                    styles.feedbackText,
                    { color: isDark ? colors.success || '#34C69A' : colors.primary },
                  ]}
                >
                  {feedback}
                </Text>
              </View>
            )}

            {activeSection === 'menu' && (
              <View style={styles.menuGroup}>
                <Pressable
                  onPress={handleToggleBookmark}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      backgroundColor: isBookmarked
                        ? isDark
                          ? 'rgba(214, 179, 100, 0.20)'
                          : colors.primary
                        : rowBg,
                      borderColor: isBookmarked
                        ? isDark
                          ? 'rgba(214, 179, 100, 0.65)'
                          : colors.primary
                        : rowBorder,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.actionIconWrap,
                      {
                        backgroundColor: isBookmarked
                          ? isDark
                            ? darkGold
                            : 'rgba(255, 255, 255, 0.16)'
                          : iconBadgeBg,
                        borderColor: isBookmarked
                          ? 'transparent'
                          : iconBadgeBorder,
                        borderWidth: isDark ? 1 : 0,
                      },
                    ]}
                  >
                    <IconBookmark
                      size={17}
                      color={
                        isBookmarked
                          ? isDark
                            ? '#06162E'
                            : colors.onPrimary
                          : accentColor
                      }
                      filled={isBookmarked}
                    />
                  </View>
                  <Text
                    style={[
                      styles.actionText,
                      {
                        color:
                          isBookmarked && !isDark
                            ? colors.onPrimary
                            : colors.text,
                      },
                    ]}
                  >
                    {isBookmarked
                      ? 'Bookmarked in My Library (Tap to Remove)'
                      : 'Save to Bookmarks'}
                  </Text>
                  <IconChevronRight
                    size={16}
                    color={
                      isBookmarked && !isDark ? colors.onPrimary : accentColor
                    }
                  />
                </Pressable>

                <Pressable
                  onPress={() => setActiveSection('collection')}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      backgroundColor: rowBg,
                      borderColor: rowBorder,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.actionIconWrap,
                      {
                        backgroundColor: iconBadgeBg,
                        borderColor: iconBadgeBorder,
                        borderWidth: isDark ? 1 : 0,
                      },
                    ]}
                  >
                    <IconBook size={17} color={accentColor} />
                  </View>
                  <Text style={[styles.actionText, { color: colors.text }]}>
                    Add to Collection
                  </Text>
                  <IconChevronRight size={16} color={accentColor} />
                </Pressable>

                <Pressable
                  onPress={() => setActiveSection('note')}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      backgroundColor: rowBg,
                      borderColor: rowBorder,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.actionIconWrap,
                      {
                        backgroundColor: iconBadgeBg,
                        borderColor: iconBadgeBorder,
                        borderWidth: isDark ? 1 : 0,
                      },
                    ]}
                  >
                    <IconNote size={17} color={accentColor} />
                  </View>
                  <Text style={[styles.actionText, { color: colors.text }]}>
                    Write Reflection Note
                  </Text>
                  <IconChevronRight size={16} color={accentColor} />
                </Pressable>

                <View
                  style={[
                    styles.menuFooter,
                    {
                      borderTopColor: isDark
                        ? 'rgba(214, 179, 100, 0.18)'
                        : colors.borderSubtle,
                    },
                  ]}
                >
                  {onOpenLibrary ? (
                    <Pressable
                      onPress={() => {
                        onClose();
                        onOpenLibrary();
                      }}
                      hitSlop={8}
                    >
                      <Text style={[styles.linkText, { color: secondaryAccent }]}>
                        Open My Library →
                      </Text>
                    </Pressable>
                  ) : (
                    <View />
                  )}
                  <Pressable
                    onPress={onClose}
                    style={[
                      styles.donePillBtn,
                      isDark && {
                        backgroundColor: 'rgba(214, 179, 100, 0.14)',
                        borderColor: 'rgba(214, 179, 100, 0.34)',
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.doneText,
                        { color: isDark ? darkGold : colors.textSecondary },
                      ]}
                    >
                      Done
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {activeSection === 'collection' && (
              <View>
                <View style={styles.colHeader}>
                  <Text style={[styles.colTitle, { color: colors.text }]}>
                    Select Collection
                  </Text>
                  <Pressable
                    onPress={() => setShowNewColInput((p) => !p)}
                    style={styles.newColBtn}
                  >
                    <IconPlus size={14} color={accentColor} />
                    <Text style={[styles.newColText, { color: accentColor }]}>
                      New Collection
                    </Text>
                  </Pressable>
                </View>

                {showNewColInput && (
                  <View style={styles.newColForm}>
                    <TextInput
                      value={newColTitle}
                      onChangeText={setNewColTitle}
                      placeholder="Collection title..."
                      placeholderTextColor={colors.muted}
                      style={[
                        styles.input,
                        {
                          color: colors.text,
                          borderColor: rowBorder,
                          backgroundColor: isDark ? '#071B37' : colors.background,
                        },
                      ]}
                    />
                    <Pressable
                      onPress={handleCreateAndAddCollection}
                      style={[styles.smallBtn, { backgroundColor: accentColor }]}
                    >
                      <Text
                        style={[
                          styles.smallBtnText,
                          { color: isDark ? '#06162E' : colors.onPrimary },
                        ]}
                      >
                        Create
                      </Text>
                    </Pressable>
                  </View>
                )}

                {collections.length === 0 ? (
                  <Text
                    style={[styles.emptyHint, { color: colors.textSecondary }]}
                  >
                    No collections yet. Tap "New Collection" above to create one.
                  </Text>
                ) : (
                  <View style={styles.colList}>
                    {collections.map((col) => {
                      const added = isInCollection(col);
                      return (
                        <Pressable
                          key={col.id}
                          onPress={() => handleToggleCollectionItem(col.id)}
                          style={[
                            styles.colRow,
                            {
                              backgroundColor: added
                                ? isDark
                                  ? 'rgba(214, 179, 100, 0.20)'
                                  : colors.primary
                                : rowBg,
                              borderColor: added
                                ? isDark
                                  ? 'rgba(214, 179, 100, 0.60)'
                                  : colors.primary
                                : rowBorder,
                            },
                          ]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.colRowName,
                              {
                                color:
                                  added && !isDark
                                    ? colors.onPrimary
                                    : colors.text,
                              },
                            ]}
                          >
                            {col.title}
                          </Text>
                          <Text
                            style={[
                              styles.colRowStatus,
                              {
                                color: added
                                  ? isDark
                                    ? darkGold
                                    : colors.onPrimary
                                  : colors.textSecondary,
                              },
                            ]}
                          >
                            {added ? 'Saved ✓' : 'Add'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                <View style={styles.subFooter}>
                  <Pressable
                    onPress={() => setActiveSection('menu')}
                    style={[
                      styles.secondaryBtn,
                      { borderColor: rowBorder },
                    ]}
                  >
                    <Text style={{ color: colors.text }}>Back</Text>
                  </Pressable>
                  <Pressable
                    onPress={onClose}
                    style={[styles.smallBtn, { backgroundColor: accentColor }]}
                  >
                    <Text
                      style={{ color: isDark ? '#06162E' : colors.onPrimary }}
                    >
                      Done
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {activeSection === 'note' && (
              <View>
                <Text style={[styles.colTitle, { color: colors.text }]}>
                  Reflection Note
                </Text>
                <TextInput
                  multiline
                  numberOfLines={4}
                  value={noteContent}
                  onChangeText={setNoteContent}
                  placeholder="Write your reflection or meaning for this verse..."
                  placeholderTextColor={colors.muted}
                  textAlignVertical="top"
                  style={[
                    styles.textArea,
                    {
                      color: colors.text,
                      borderColor: rowBorder,
                      backgroundColor: isDark ? '#071B37' : colors.background,
                    },
                  ]}
                />
                <View style={styles.subFooter}>
                  <Pressable
                    onPress={() => setActiveSection('menu')}
                    style={[
                      styles.secondaryBtn,
                      { borderColor: rowBorder },
                    ]}
                  >
                    <Text style={{ color: colors.text }}>Back</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSaveNote}
                    style={[styles.smallBtn, { backgroundColor: accentColor }]}
                  >
                    <Text
                      style={{ color: isDark ? '#06162E' : colors.onPrimary }}
                    >
                      Save Note
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: SPACING.sm,
    paddingBottom: 2,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: RADII.full,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.sm,
  },
  badge: {
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  closeCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11.5,
  },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.xs,
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.base,
  },
  previewGurmukhi: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 19,
    lineHeight: 32,
    textAlign: 'center',
  },
  previewTranslation: {
    fontFamily: FONTS.editorialRegular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 4,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADII.md,
    marginBottom: SPACING.md,
  },
  feedbackText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  menuGroup: {
    gap: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
  },
  actionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    flex: 1,
    fontFamily: FONTS.uiMedium,
    fontSize: 14,
  },
  menuFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.xs,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  linkText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13.5,
  },
  donePillBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  doneText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13.5,
  },
  colHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  colTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 15,
    marginBottom: 6,
  },
  newColBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  newColText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  newColForm: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: SPACING.md,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 12,
    minHeight: 110,
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
    marginBottom: SPACING.md,
  },
  emptyHint: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    marginBottom: SPACING.md,
  },
  colList: {
    gap: 8,
    marginBottom: SPACING.md,
  },
  colRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  colRowName: {
    fontFamily: FONTS.uiMedium,
    fontSize: 14,
    flex: 1,
    marginRight: 8,
  },
  colRowStatus: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  subFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: SPACING.sm,
  },
  smallBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.sm,
    justifyContent: 'center',
  },
  smallBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  secondaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
});

export default VerseLibrarySheet;
