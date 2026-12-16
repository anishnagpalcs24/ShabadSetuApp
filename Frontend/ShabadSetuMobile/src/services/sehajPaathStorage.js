import AsyncStorage from '@react-native-async-storage/async-storage';

export const SEHAJ_PAATH_STORAGE_KEY = 'shabadsetu_sehaj_paath_v1';
export const TOTAL_ANGS = 1430;

/**
 * Returns local calendar date in YYYY-MM-DD format.
 * @param {Date} [date]
 * @returns {string}
 */
export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Validates and normalizes an Ang number within [1, TOTAL_ANGS].
 * Returns null if invalid.
 * @param {number|string} value
 * @returns {number|null}
 */
export function normalizeAng(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > TOTAL_ANGS) {
    return null;
  }
  return num;
}

/**
 * Returns a fresh normalized state object for a Sehaj Paath tracker.
 * @param {object} [partial]
 */
export function normalizeSehajPaathState(partial = {}) {
  const rawCompleted = Array.isArray(partial.completedAngs)
    ? partial.completedAngs
    : [];
  const completedSet = new Set();
  for (const ang of rawCompleted) {
    const valid = normalizeAng(ang);
    if (valid !== null) completedSet.add(valid);
  }
  const completedAngs = Array.from(completedSet).sort((a, b) => a - b);

  const dailyLogs = {};
  if (partial.dailyLogs && typeof partial.dailyLogs === 'object') {
    for (const [dateKey, list] of Object.entries(partial.dailyLogs)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Array.isArray(list)) {
        continue;
      }
      const daySet = new Set();
      for (const ang of list) {
        const valid = normalizeAng(ang);
        if (valid !== null) daySet.add(valid);
      }
      if (daySet.size > 0) {
        dailyLogs[dateKey] = Array.from(daySet).sort((a, b) => a - b);
      }
    }
  }

  const parsedCurrent = normalizeAng(partial.currentAng);
  const completedPaaths =
    Number.isInteger(Number(partial.completedPaaths)) &&
    Number(partial.completedPaaths) >= 0
      ? Number(partial.completedPaaths)
      : 0;

  return {
    startedAt:
      typeof partial.startedAt === 'string' && partial.startedAt
        ? partial.startedAt
        : null,
    lastActivityAt:
      typeof partial.lastActivityAt === 'string' && partial.lastActivityAt
        ? partial.lastActivityAt
        : null,
    completedDate:
      typeof partial.completedDate === 'string' && partial.completedDate
        ? partial.completedDate
        : null,
    currentAng: parsedCurrent || 1,
    completedAngs,
    dailyLogs,
    completedPaaths,
  };
}

/**
 * Computes derived statistics from a normalized Sehaj Paath state.
 * @param {object} state
 */
export function getSehajPaathStats(state) {
  const normalized = normalizeSehajPaathState(state);
  const completedSet = new Set(normalized.completedAngs);
  const completedCount = normalized.completedAngs.length;
  const remainingCount = TOTAL_ANGS - completedCount;
  const percentage = Math.round((completedCount / TOTAL_ANGS) * 1000) / 10;
  const isCompleted = completedCount >= TOTAL_ANGS;

  let nextUnreadAng = normalized.currentAng;
  if (completedSet.has(nextUnreadAng)) {
    nextUnreadAng = TOTAL_ANGS;
    for (let a = 1; a <= TOTAL_ANGS; a += 1) {
      if (!completedSet.has(a)) {
        nextUnreadAng = a;
        break;
      }
    }
  }

  const daysActive = Object.keys(normalized.dailyLogs).length;

  return {
    totalAngs: TOTAL_ANGS,
    completedCount,
    remainingCount,
    percentage,
    isCompleted,
    hasStarted: Boolean(normalized.startedAt) || completedCount > 0,
    nextUnreadAng,
    daysActive,
    completedPaaths: normalized.completedPaaths,
  };
}

/**
 * Loads the persisted Sehaj Paath state from AsyncStorage.
 */
export async function loadSehajPaathState() {
  try {
    const raw = await AsyncStorage.getItem(SEHAJ_PAATH_STORAGE_KEY);
    if (!raw) return normalizeSehajPaathState();
    return normalizeSehajPaathState(JSON.parse(raw));
  } catch {
    return normalizeSehajPaathState();
  }
}

async function saveSehajPaathState(state) {
  const normalized = normalizeSehajPaathState(state);
  await AsyncStorage.setItem(SEHAJ_PAATH_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

/**
 * Starts a Sehaj Paath session (or preserves existing started state if already active).
 * @param {{ startAng?: number }} [options]
 */
export async function startSehajPaath(options = {}) {
  const state = await loadSehajPaathState();
  const startAng = normalizeAng(options.startAng) || state.currentAng || 1;
  const nowIso = new Date().toISOString();

  return saveSehajPaathState({
    ...state,
    startedAt: state.startedAt || nowIso,
    lastActivityAt: nowIso,
    currentAng: startAng,
  });
}

/**
 * Marks a single Ang complete (or toggles it off) with strict deduplication
 * and local-date history tracking.
 * @param {number} ang
 * @param {boolean} [completed=true]
 * @param {Date} [date=new Date()]
 */
export async function toggleAngCompleted(
  ang,
  completed = true,
  date = new Date(),
) {
  const validAng = normalizeAng(ang);
  if (validAng === null) {
    throw new Error(`Invalid Ang number: ${ang}. Must be between 1 and ${TOTAL_ANGS}.`);
  }

  const state = await loadSehajPaathState();
  const completedSet = new Set(state.completedAngs);
  const dailyLogs = { ...state.dailyLogs };
  const dateKey = getLocalDateKey(date);
  const nowIso = date.toISOString();

  if (completed) {
    completedSet.add(validAng);
    const daySet = new Set(Array.isArray(dailyLogs[dateKey]) ? dailyLogs[dateKey] : []);
    daySet.add(validAng);
    dailyLogs[dateKey] = Array.from(daySet).sort((a, b) => a - b);
  } else {
    completedSet.delete(validAng);
    for (const [k, list] of Object.entries(dailyLogs)) {
      const filtered = list.filter((item) => item !== validAng);
      if (filtered.length > 0) {
        dailyLogs[k] = filtered;
      } else {
        delete dailyLogs[k];
      }
    }
  }

  const nextCompleted = Array.from(completedSet).sort((a, b) => a - b);
  let nextCurrent = validAng;
  if (completed && nextCompleted.length < TOTAL_ANGS) {
    for (let candidate = validAng + 1; candidate <= TOTAL_ANGS; candidate += 1) {
      if (!completedSet.has(candidate)) {
        nextCurrent = candidate;
        break;
      }
    }
    if (completedSet.has(nextCurrent)) {
      for (let candidate = 1; candidate <= TOTAL_ANGS; candidate += 1) {
        if (!completedSet.has(candidate)) {
          nextCurrent = candidate;
          break;
        }
      }
    }
  }

  const reachedSampooran = nextCompleted.length >= TOTAL_ANGS;

  return saveSehajPaathState({
    ...state,
    startedAt: state.startedAt || nowIso,
    lastActivityAt: nowIso,
    completedDate: reachedSampooran ? state.completedDate || dateKey : null,
    currentAng: nextCurrent,
    completedAngs: nextCompleted,
    dailyLogs,
  });
}

/**
 * Updates the active reading cursor Ang without marking it completed.
 * @param {number} ang
 */
export async function updateCurrentSehajAng(ang) {
  const validAng = normalizeAng(ang);
  if (validAng === null) return loadSehajPaathState();
  const state = await loadSehajPaathState();
  return saveSehajPaathState({
    ...state,
    startedAt: state.startedAt || new Date().toISOString(),
    lastActivityAt: new Date().toISOString(),
    currentAng: validAng,
  });
}

/**
 * Resets current Sehaj Paath progress cleanly, optionally archiving a Sampooran completion.
 * @param {{ archiveCompleted?: boolean }} [options]
 */
export async function resetSehajPaath(options = {}) {
  const state = await loadSehajPaathState();
  const wasSampooran = state.completedAngs.length >= TOTAL_ANGS;
  const shouldIncrement =
    options.archiveCompleted !== undefined
      ? Boolean(options.archiveCompleted)
      : wasSampooran;

  return saveSehajPaathState({
    startedAt: null,
    lastActivityAt: null,
    completedDate: null,
    currentAng: 1,
    completedAngs: [],
    dailyLogs: {},
    completedPaaths: state.completedPaaths + (shouldIncrement ? 1 : 0),
  });
}
