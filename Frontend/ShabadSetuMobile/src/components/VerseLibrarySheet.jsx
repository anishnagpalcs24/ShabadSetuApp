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
  const { colors } = useUserPreferences();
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

  return (
    <Modal
      visible={Boolean(verse)}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
        <Pressable style={styles.backdropTouch} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.header}>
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
                {contextLabel || 'My Library Options'}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <IconClose size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            {/* Selected Verse Preview */}
            <View
              style={[
                styles.previewBox,
                {
                  backgroundColor: colors.surfaceHover,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <Text style={[styles.previewGurmukhi, { color: colors.primary }]}>
                {verse.verse}
              </Text>
              {Boolean(verse.translation) && (
                <Text
                  style={[
                    styles.previewTranslation,
                    { color: colors.textSecondary },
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
                  { backgroundColor: colors.accentSoft },
                ]}
              >
                <IconCheck size={15} color={colors.primary} />
                <Text style={[styles.feedbackText, { color: colors.primary }]}>
                  {feedback}
                </Text>
              </View>
            )}

            {activeSection === 'menu' && (
              <View style={styles.menuGroup}>
                <Pressable
                  onPress={handleToggleBookmark}
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: isBookmarked
                        ? colors.primary
                        : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <IconBookmark
                    size={18}
                    color={isBookmarked ? colors.onPrimary : colors.primary}
                    filled={isBookmarked}
                  />
                  <Text
                    style={[
                      styles.actionText,
                      {
                        color: isBookmarked ? colors.onPrimary : colors.text,
                      },
                    ]}
                  >
                    {isBookmarked
                      ? 'Bookmarked in My Library (Tap to Remove)'
                      : 'Save to Bookmarks'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setActiveSection('collection')}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <IconBook size={18} color={colors.primary} />
                  <Text style={[styles.actionText, { color: colors.text }]}>
                    Add to Collection
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setActiveSection('note')}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <IconNote size={18} color={colors.primary} />
                  <Text style={[styles.actionText, { color: colors.text }]}>
                    Write Reflection Note
                  </Text>
                </Pressable>

                <View
                  style={[
                    styles.menuFooter,
                    { borderTopColor: colors.borderSubtle },
                  ]}
                >
                  {onOpenLibrary ? (
                    <Pressable
                      onPress={() => {
                        onClose();
                        onOpenLibrary();
                      }}
                    >
                      <Text style={[styles.linkText, { color: colors.accent }]}>
                        Open My Library →
                      </Text>
                    </Pressable>
                  ) : (
                    <View />
                  )}
                  <Pressable onPress={onClose}>
                    <Text style={[styles.doneText, { color: colors.textSecondary }]}>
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
                    <IconPlus size={14} color={colors.primary} />
                    <Text style={[styles.newColText, { color: colors.primary }]}>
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
                          borderColor: colors.border,
                          backgroundColor: colors.background,
                        },
                      ]}
                    />
                    <Pressable
                      onPress={handleCreateAndAddCollection}
                      style={[styles.smallBtn, { backgroundColor: colors.primary }]}
                    >
                      <Text
                        style={[styles.smallBtnText, { color: colors.onPrimary }]}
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
                                ? colors.primary
                                : colors.surface,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.colRowName,
                              { color: added ? colors.onPrimary : colors.text },
                            ]}
                          >
                            {col.title}
                          </Text>
                          <Text
                            style={[
                              styles.colRowStatus,
                              {
                                color: added
                                  ? colors.onPrimary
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
                      { borderColor: colors.border },
                    ]}
                  >
                    <Text style={{ color: colors.text }}>Back</Text>
                  </Pressable>
                  <Pressable
                    onPress={onClose}
                    style={[styles.smallBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={{ color: colors.onPrimary }}>Done</Text>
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
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                    },
                  ]}
                />
                <View style={styles.subFooter}>
                  <Pressable
                    onPress={() => setActiveSection('menu')}
                    style={[
                      styles.secondaryBtn,
                      { borderColor: colors.border },
                    ]}
                  >
                    <Text style={{ color: colors.text }}>Back</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSaveNote}
                    style={[styles.smallBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={{ color: colors.onPrimary }}>Save Note</Text>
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
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderWidth: 1,
    paddingBottom: SPACING.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.base,
    paddingBottom: SPACING.sm,
  },
  badge: {
    borderWidth: 1,
    borderRadius: RADII.xs,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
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
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.base,
    paddingVertical: 13,
  },
  actionText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 14,
  },
  menuFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.sm,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  linkText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
  },
  doneText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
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
