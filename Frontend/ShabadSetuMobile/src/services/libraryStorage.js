import AsyncStorage from '@react-native-async-storage/async-storage';

export const LIBRARY_STORAGE_KEYS = {
  BOOKMARKS: 'shabadsetu_guest_bookmarks',
  COLLECTIONS: 'shabadsetu_guest_collections',
  NOTES: 'shabadsetu_guest_notes',
  HISTORY: 'shabadsetu_guest_history',
  BANI_POSITIONS: 'shabadsetu_guest_bani_positions',
};

export const readLibraryList = async (key) => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const writeLibraryList = async (key, list) => {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Ignore storage write failure
  }
};

export const getBookmarks = () => readLibraryList(LIBRARY_STORAGE_KEYS.BOOKMARKS);
export const saveBookmarks = (list) =>
  writeLibraryList(LIBRARY_STORAGE_KEYS.BOOKMARKS, list);

export const getCollections = () =>
  readLibraryList(LIBRARY_STORAGE_KEYS.COLLECTIONS);
export const saveCollections = (list) =>
  writeLibraryList(LIBRARY_STORAGE_KEYS.COLLECTIONS, list);

export const getNotes = () => readLibraryList(LIBRARY_STORAGE_KEYS.NOTES);
export const saveNotes = (list) =>
  writeLibraryList(LIBRARY_STORAGE_KEYS.NOTES, list);

export const getReadingHistory = () =>
  readLibraryList(LIBRARY_STORAGE_KEYS.HISTORY);
export const saveReadingHistory = (list) =>
  writeLibraryList(LIBRARY_STORAGE_KEYS.HISTORY, list);

export const recordReadingHistory = async (entry) => {
  if (!entry || !entry.id) return;
  const current = await getReadingHistory();
  const filtered = (Array.isArray(current) ? current : []).filter(
    (item) => item.id !== entry.id
  );
  const updated = [
    { ...entry, visitedAt: new Date().toISOString() },
    ...filtered,
  ].slice(0, 30);
  await saveReadingHistory(updated);
};

export const getBaniReadingPosition = async baniId => {
  const raw = await AsyncStorage.getItem(LIBRARY_STORAGE_KEYS.BANI_POSITIONS);
  if (!raw) return null;

  const positions = JSON.parse(raw);
  if (!positions || typeof positions !== 'object' || Array.isArray(positions)) {
    throw new Error('Saved Bani reading positions are invalid.');
  }
  const saved = positions[String(baniId)];
  if (!saved || typeof saved.verseId !== 'string') return null;
  return {
    verseId: saved.verseId,
    ashtpadiNum:
      Number.isInteger(saved.ashtpadiNum) && saved.ashtpadiNum > 0
        ? saved.ashtpadiNum
        : 1,
  };
};

export const saveBaniReadingPosition = async (
  baniId,
  verseId,
  ashtpadiNum = 1,
) => {
  if (!Number.isInteger(Number(baniId)) || Number(baniId) < 1 || !verseId) {
    throw new Error('A Bani and verse are required to save reading position.');
  }
  const raw = await AsyncStorage.getItem(LIBRARY_STORAGE_KEYS.BANI_POSITIONS);
  const positions = raw ? JSON.parse(raw) : {};
  if (!positions || typeof positions !== 'object' || Array.isArray(positions)) {
    throw new Error('Saved Bani reading positions are invalid.');
  }
  positions[String(baniId)] = {
    verseId: String(verseId),
    ashtpadiNum:
      Number.isInteger(ashtpadiNum) && ashtpadiNum > 0 ? ashtpadiNum : 1,
  };
  await AsyncStorage.setItem(
    LIBRARY_STORAGE_KEYS.BANI_POSITIONS,
    JSON.stringify(positions),
  );
};
