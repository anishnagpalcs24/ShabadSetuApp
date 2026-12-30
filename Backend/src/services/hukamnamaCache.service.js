import db from "../config/db.js";
import logger from "../utils/logger.js";

const CACHE_PREFIX = "hukamnama_cache:";
const LATEST_CACHE_KEY = `${CACHE_PREFIX}latest`;
const MAX_MEMORY_ENTRIES = 60;
const DEFAULT_TODAY_MEMORY_TTL_MS = 60 * 60 * 1000; // 1 hour (re-checks DB after TTL, not external API)
const HISTORICAL_MEMORY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_RETRY_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes cooldown after unavailable/stale upstream response

const memoryCache = new Map();
const inFlightRequests = new Map();
const retryCooldownUntil = new Map();

export const getIstDateStr = (now = new Date()) => {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = {};
  for (const p of formatter.formatToParts(now)) {
    parts[p.type] = p.value;
  }
  return `${parts.year}-${parts.month}-${parts.day}`;
};

export const formatDateStr = (year, month, day) => {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return null;
  }
  if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) {
    return null;
  }
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

export const extractPayloadDateStr = (payload) => {
  const greg = payload?.date?.gregorian || {};
  return formatDateStr(greg.year, greg.monthno ?? greg.month, greg.date ?? greg.dayno ?? greg.day);
};

export const isValidHukamnamaPayload = (payload) => {
  if (!payload || typeof payload !== "object" || payload.error) {
    return false;
  }
  return (
    (Array.isArray(payload.hukamnama) && payload.hukamnama.length > 0) ||
    (Array.isArray(payload.shabads) && payload.shabads.length > 0) ||
    (Array.isArray(payload.lines) && payload.lines.length > 0)
  );
};

const getCacheKeyForDate = (dateStr) => `${CACHE_PREFIX}${dateStr}`;

const setMemoryEntry = (key, record, ttlMs) => {
  if (!record || !isValidHukamnamaPayload(record.payload)) return;
  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    record,
    expiresAt: Date.now() + ttlMs,
  });
};

const getMemoryEntry = (key) => {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.record;
};

export const clearHukamnamaMemoryCache = () => {
  memoryCache.clear();
  inFlightRequests.clear();
  retryCooldownUntil.clear();
};

export const isInRetryCooldown = (dateStr) => {
  const until = retryCooldownUntil.get(dateStr) || 0;
  if (until <= Date.now()) {
    retryCooldownUntil.delete(dateStr);
    return false;
  }
  return true;
};

export const markRetryCooldown = (dateStr, cooldownMs = DEFAULT_RETRY_COOLDOWN_MS) => {
  retryCooldownUntil.set(dateStr, Date.now() + cooldownMs);
};

export const clearRetryCooldown = (dateStr) => {
  retryCooldownUntil.delete(dateStr);
};

export const getStoredHukamnamaByDate = async (dateStr, { isToday = false } = {}) => {
  if (!dateStr) return null;
  const cacheKey = getCacheKeyForDate(dateStr);

  const mem = getMemoryEntry(cacheKey);
  if (mem) {
    return mem;
  }

  try {
    const { rows } = await db.query(
      `SELECT setting_value FROM app_settings WHERE setting_key = $1 LIMIT 1`,
      [cacheKey]
    );
    const value = rows[0]?.setting_value;
    if (value && isValidHukamnamaPayload(value.payload)) {
      setMemoryEntry(
        cacheKey,
        value,
        isToday ? DEFAULT_TODAY_MEMORY_TTL_MS : HISTORICAL_MEMORY_TTL_MS
      );
      return value;
    }
    return null;
  } catch (err) {
    logger.error(`Database failure while reading Hukamnama cache for ${dateStr}: ${err.message}`);
    return null;
  }
};

export const getLatestStoredHukamnama = async () => {
  const mem = getMemoryEntry(LATEST_CACHE_KEY);
  if (mem) {
    return mem;
  }

  try {
    const { rows } = await db.query(
      `SELECT setting_value FROM app_settings WHERE setting_key = $1 LIMIT 1`,
      [LATEST_CACHE_KEY]
    );
    const value = rows[0]?.setting_value;
    if (value && isValidHukamnamaPayload(value.payload)) {
      setMemoryEntry(LATEST_CACHE_KEY, value, DEFAULT_TODAY_MEMORY_TTL_MS);
      return value;
    }
    return null;
  } catch (err) {
    logger.error(`Database failure while reading latest Hukamnama cache: ${err.message}`);
    return null;
  }
};

export const saveStoredHukamnama = async ({
  dateStr,
  payload,
  provider = "unknown",
  angNumber = null,
  updateLatest = false,
  overwriteExisting = false,
  isToday = false,
}) => {
  if (!dateStr || !isValidHukamnamaPayload(payload)) {
    return null;
  }

  const cacheKey = getCacheKeyForDate(dateStr);
  const resolvedAng =
    Number(
      angNumber ||
        payload?.hukamnamainfo?.pageno ||
        payload?.shabadInfo?.pageNo ||
        0
    ) || null;

  const record = {
    dateStr,
    provider,
    angNumber: resolvedAng,
    payload,
    syncedAt: new Date().toISOString(),
  };

  // Update memory cache immediately so concurrent/subsequent calls are fast even if DB blips
  setMemoryEntry(
    cacheKey,
    record,
    isToday ? DEFAULT_TODAY_MEMORY_TTL_MS : HISTORICAL_MEMORY_TTL_MS
  );
  clearRetryCooldown(dateStr);

  try {
    if (overwriteExisting) {
      await db.query(
        `
        INSERT INTO app_settings (setting_key, setting_value, updated_at)
        VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP)
        ON CONFLICT (setting_key) DO UPDATE SET
          setting_value = EXCLUDED.setting_value,
          updated_at = CURRENT_TIMESTAMP
        `,
        [cacheKey, JSON.stringify(record)]
      );
    } else {
      // Idempotent insert: avoids overwriting existing valid stored Hukamnama unnecessarily
      await db.query(
        `
        INSERT INTO app_settings (setting_key, setting_value, updated_at)
        VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP)
        ON CONFLICT (setting_key) DO NOTHING
        `,
        [cacheKey, JSON.stringify(record)]
      );
    }

    if (updateLatest) {
      const existingLatest = await db.query(
        `SELECT setting_value FROM app_settings WHERE setting_key = $1 LIMIT 1`,
        [LATEST_CACHE_KEY]
      );
      const currentLatestDate = existingLatest.rows[0]?.setting_value?.dateStr || "";
      if (!currentLatestDate || dateStr >= currentLatestDate) {
        await db.query(
          `
          INSERT INTO app_settings (setting_key, setting_value, updated_at)
          VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP)
          ON CONFLICT (setting_key) DO UPDATE SET
            setting_value = EXCLUDED.setting_value,
            updated_at = CURRENT_TIMESTAMP
          `,
          [LATEST_CACHE_KEY, JSON.stringify(record)]
        );
        setMemoryEntry(LATEST_CACHE_KEY, record, DEFAULT_TODAY_MEMORY_TTL_MS);
      }
    }
  } catch (err) {
    logger.error(`Database failure while saving Hukamnama cache for ${dateStr}: ${err.message}`);
  }

  return record;
};

/**
 * Deduplicates concurrent async operations sharing the same key within this process.
 */
export const runSingleFlight = (key, fn) => {
  if (inFlightRequests.has(key)) {
    logger.info(`Duplicate Hukamnama synchronization prevented for key "${key}" (reusing in-flight request)`);
    return inFlightRequests.get(key);
  }

  const promise = Promise.resolve()
    .then(fn)
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
};

export default {
  CACHE_PREFIX,
  LATEST_CACHE_KEY,
  getIstDateStr,
  formatDateStr,
  extractPayloadDateStr,
  isValidHukamnamaPayload,
  clearHukamnamaMemoryCache,
  isInRetryCooldown,
  markRetryCooldown,
  clearRetryCooldown,
  getStoredHukamnamaByDate,
  getLatestStoredHukamnama,
  saveStoredHukamnama,
  runSingleFlight,
};
