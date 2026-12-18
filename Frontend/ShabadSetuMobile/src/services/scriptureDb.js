import AsyncStorage from '@react-native-async-storage/async-storage';
import { moveAssetsDatabase, open } from '@op-engineering/op-sqlite';
import {
  detectQueryScript,
  devanagariToGurmukhiInitials,
} from '../utils/transliterationSearch';

const DB_FILENAME = 'shabadsetu_gurbani.sqlite';
const DB_VERSION_KEY = 'shabadsetu_sqlite_version';
const CURRENT_DB_VERSION = '1';

let dbInstance = null;
let initPromise = null;

/**
 * Ensures the bundled SQLite scripture database is copied from Android assets
 * to writable storage and opened once.
 */
export const initScriptureDb = async () => {
  if (dbInstance) {
    return dbInstance;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const storedVersion = await AsyncStorage.getItem(DB_VERSION_KEY).catch(
      () => null
    );
    const shouldOverwrite = storedVersion !== CURRENT_DB_VERSION;

    // Ensure the Android databases directory exists before copying asset
    if (shouldOverwrite) {
      try {
        const prep = open({ name: '_dir_init.sqlite' });
        prep.delete();
      } catch {
        // Ignore directory init errors
      }
    }

    const moved = await moveAssetsDatabase({
      filename: DB_FILENAME,
      overwrite: shouldOverwrite,
    });

    if (!moved) {
      throw new Error('Unable to initialize offline scripture database');
    }

    if (shouldOverwrite) {
      await AsyncStorage.setItem(DB_VERSION_KEY, CURRENT_DB_VERSION).catch(
        () => {}
      );
    }

    dbInstance = open({ name: DB_FILENAME });
    return dbInstance;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
};

const mapRowToVerse = (row) => ({
  id: row.id || '',
  shabadId: row.shabad_id || '',
  verse: row.gurmukhi || '',
  larivaar: row.larivaar || '',
  translation: row.english || '',
  transliteration: row.translit_en || '',
  hindiTransliteration: row.translit_hi || '',
  teeka: row.teeka || '',
  writer: row.writer || '',
  raag: row.raag || '',
  pageNumber: String(row.page || ''),
  lineNumber: String(row.line_no || ''),
  firstLetters: row.first_letters || '',
  source: row.source || 'G',
});

export const getOfflineAngVerses = async (page = 1, source = 'G') => {
  const db = await initScriptureDb();
  const pageNum = parseInt(page, 10) || 1;
  const src = String(source || 'G').toUpperCase();

  const res = await db.execute(
    `SELECT id, source, page, line_no, shabad_id, gurmukhi, larivaar, english, teeka,
            translit_en, translit_hi, first_letters, writer, raag
     FROM verses
     WHERE source = ? AND page = ?
     ORDER BY seq ASC`,
    [src, pageNum]
  );

  const rows = res?.rows || [];
  return rows.map(mapRowToVerse);
};

export const getOfflineRaags = async (source = 'G') => {
  const db = await initScriptureDb();
  const result = await db.execute(
    `SELECT DISTINCT raag
     FROM verses
     WHERE source = ? AND (raag LIKE 'Raag %' OR raag = 'Siree Raag')
     ORDER BY raag ASC`,
    [String(source || 'G').toUpperCase()],
  );
  return (result?.rows || [])
    .map(row => row.raag)
    .filter(raag => typeof raag === 'string' && raag.trim().length > 0);
};

export const getOfflineDbStats = async () => {
  const db = await initScriptureDb();
  const res = await db.execute(
    'SELECT source, COUNT(*) as count, MAX(page) as max_page FROM verses GROUP BY source'
  );
  return res?.rows || [];
};

export const getAvailableOfflineSources = async () => {
  try {
    const rows = await getOfflineDbStats();
    const map = {};
    rows.forEach((r) => {
      if (r?.source) {
        map[String(r.source).toUpperCase()] = {
          available: Number(r.count || 0) > 0,
          count: Number(r.count || 0),
          maxPage: Number(r.max_page || 0),
        };
      }
    });
    return map;
  } catch {
    return {};
  }
};

export const searchOfflineScripture = async ({
  query = '',
  searchType = 0,
  source = 'G',
  ang = '',
  limit = 25,
  offset = 0,
}) => {
  const trimmed = (query || '').trim();
  if (!trimmed) {
    return { results: [], total: 0 };
  }

  const db = await initScriptureDb();
  const conditions = [];
  const params = [];

  if (source) {
    conditions.push('source = ?');
    params.push(String(source).toUpperCase());
  }

  const parsedAng = parseInt(ang, 10);
  if (!isNaN(parsedAng) && parsedAng > 0) {
    conditions.push('page = ?');
    params.push(parsedAng);
  }

  const cleanNoSpaces = trimmed.replace(/\s+/g, '');
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const isAscii = /^[a-zA-Z0-9\s]+$/.test(trimmed);

  switch (Number(searchType)) {
    case 0: {
      // First Letter (Start)
      if (isAscii) {
        conditions.push('first_letters_roman LIKE ?');
        params.push(`${cleanNoSpaces.toLowerCase()}%`);
      } else {
        conditions.push('first_letters LIKE ?');
        params.push(`${cleanNoSpaces}%`);
      }
      break;
    }
    case 1: {
      // First Letter (Anywhere)
      if (isAscii) {
        conditions.push('first_letters_roman LIKE ?');
        params.push(`%${cleanNoSpaces.toLowerCase()}%`);
      } else {
        conditions.push('first_letters LIKE ?');
        params.push(`%${cleanNoSpaces}%`);
      }
      break;
    }
    case 2: {
      // Full Gurmukhi Word/Line
      conditions.push('gurmukhi LIKE ?');
      params.push(`%${trimmed}%`);
      break;
    }
    case 3: {
      // English Translation phrase
      conditions.push('LOWER(english) LIKE ?');
      params.push(`%${trimmed.toLowerCase()}%`);
      break;
    }
    case 4: {
      // All Gurmukhi Words
      tokens.forEach((word) => {
        conditions.push('gurmukhi LIKE ?');
        params.push(`%${word}%`);
      });
      break;
    }
    case 5: {
      // All English Words
      tokens.forEach((word) => {
        conditions.push('LOWER(english) LIKE ?');
        params.push(`%${word.toLowerCase()}%`);
      });
      break;
    }
    case 6: {
      // Any Gurmukhi Words
      if (tokens.length > 0) {
        const orClause = tokens.map(() => 'gurmukhi LIKE ?').join(' OR ');
        conditions.push(`(${orClause})`);
        tokens.forEach((word) => params.push(`%${word}%`));
      }
      break;
    }
    case 7: {
      // Any English Words
      if (tokens.length > 0) {
        const orClause = tokens.map(() => 'LOWER(english) LIKE ?').join(' OR ');
        conditions.push(`(${orClause})`);
        tokens.forEach((word) => params.push(`%${word.toLowerCase()}%`));
      }
      break;
    }
    case 8: {
      // Raag name
      conditions.push('raag LIKE ?');
      params.push(`%${trimmed}%`);
      break;
    }
    default: {
      conditions.push('gurmukhi LIKE ?');
      params.push(`%${trimmed}%`);
      break;
    }
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await db.execute(
    `SELECT COUNT(*) as total FROM verses ${whereSql}`,
    params
  );
  const total = countRes?.rows?.[0]?.total || 0;

  const listRes = await db.execute(
    `SELECT id, source, page, line_no, shabad_id, gurmukhi, larivaar, english, teeka,
            translit_en, translit_hi, first_letters, writer, raag
     FROM verses
     ${whereSql}
     ORDER BY page ASC, seq ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    total,
    results: (listRes?.rows || []).map(mapRowToVerse),
  };
};

/**
 * Language-first real-time scripture search supporting Punjabi (Gurmukhi),
 * Hindi (Devanagari transliteration), and English (Roman transliteration),
 * starting from the first entered character.
 */
export const searchOfflineByLanguage = async ({
  query = '',
  language = 'punjabi',
  source = 'G',
  limit = 25,
  offset = 0,
}) => {
  const trimmed = String(query || '').trim();
  if (!trimmed) {
    return { results: [], total: 0 };
  }

  const db = await initScriptureDb();
  const conditions = [];
  const params = [];

  if (source) {
    conditions.push('source = ?');
    params.push(String(source).toUpperCase());
  }

  if (language === 'hindi') {
    conditions.push("translit_hi IS NOT NULL AND translit_hi != ''");
  } else if (language === 'english') {
    conditions.push("translit_en IS NOT NULL AND translit_en != ''");
  } else {
    conditions.push("gurmukhi IS NOT NULL AND gurmukhi != ''");
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const cleanNoSpaces = trimmed.replace(/\s+/g, '');
  const queryScript = detectQueryScript(trimmed);

  let rankSql = '0';
  const rankParams = [];

  if (queryScript === 'english') {
    const cleanLower = cleanNoSpaces.toLowerCase();
    const trimmedLower = trimmed.toLowerCase();
    if (tokens.length <= 1) {
      conditions.push(
        '(first_letters_roman LIKE ? OR LOWER(translit_en) LIKE ?)',
      );
      params.push(`${cleanLower}%`, `%${trimmedLower}%`);
      rankSql =
        'CASE WHEN first_letters_roman LIKE ? THEN 0 WHEN LOWER(translit_en) LIKE ? THEN 1 WHEN LOWER(translit_en) LIKE ? THEN 2 ELSE 3 END';
      rankParams.push(`${cleanLower}%`, `${trimmedLower}%`, `% ${trimmedLower}%`);
    } else {
      const wordClauses = tokens
        .map(() => 'LOWER(translit_en) LIKE ?')
        .join(' AND ');
      conditions.push(`(first_letters_roman LIKE ? OR (${wordClauses}))`);
      params.push(`${cleanLower}%`, ...tokens.map((w) => `%${w.toLowerCase()}%`));
      rankSql =
        'CASE WHEN LOWER(translit_en) LIKE ? THEN 0 WHEN first_letters_roman LIKE ? THEN 1 ELSE 2 END';
      rankParams.push(`%${trimmedLower}%`, `${cleanLower}%`);
    }
  } else if (queryScript === 'hindi') {
    const mappedGurmukhi = devanagariToGurmukhiInitials(cleanNoSpaces);
    if (tokens.length <= 1) {
      if (mappedGurmukhi) {
        conditions.push('(translit_hi LIKE ? OR first_letters LIKE ?)');
        params.push(`%${trimmed}%`, `${mappedGurmukhi}%`);
        rankSql =
          'CASE WHEN translit_hi LIKE ? THEN 0 WHEN translit_hi LIKE ? THEN 1 WHEN first_letters LIKE ? THEN 2 ELSE 3 END';
        rankParams.push(`${trimmed}%`, `% ${trimmed}%`, `${mappedGurmukhi}%`);
      } else {
        conditions.push('translit_hi LIKE ?');
        params.push(`%${trimmed}%`);
        rankSql =
          'CASE WHEN translit_hi LIKE ? THEN 0 WHEN translit_hi LIKE ? THEN 1 ELSE 2 END';
        rankParams.push(`${trimmed}%`, `% ${trimmed}%`);
      }
    } else {
      const wordClauses = tokens.map(() => 'translit_hi LIKE ?').join(' AND ');
      if (mappedGurmukhi) {
        conditions.push(`(first_letters LIKE ? OR (${wordClauses}))`);
        params.push(`${mappedGurmukhi}%`, ...tokens.map((w) => `%${w}%`));
        rankSql =
          'CASE WHEN translit_hi LIKE ? THEN 0 WHEN first_letters LIKE ? THEN 1 ELSE 2 END';
        rankParams.push(`%${trimmed}%`, `${mappedGurmukhi}%`);
      } else {
        conditions.push(`(${wordClauses})`);
        params.push(...tokens.map((w) => `%${w}%`));
        rankSql = 'CASE WHEN translit_hi LIKE ? THEN 0 ELSE 1 END';
        rankParams.push(`%${trimmed}%`);
      }
    }
  } else {
    if (tokens.length <= 1) {
      conditions.push('(first_letters LIKE ? OR gurmukhi LIKE ?)');
      params.push(`${cleanNoSpaces}%`, `%${trimmed}%`);
      rankSql =
        'CASE WHEN first_letters LIKE ? THEN 0 WHEN gurmukhi LIKE ? THEN 1 WHEN gurmukhi LIKE ? THEN 2 ELSE 3 END';
      rankParams.push(`${cleanNoSpaces}%`, `${trimmed}%`, `% ${trimmed}%`);
    } else {
      const wordClauses = tokens.map(() => 'gurmukhi LIKE ?').join(' AND ');
      conditions.push(`(first_letters LIKE ? OR (${wordClauses}))`);
      params.push(`${cleanNoSpaces}%`, ...tokens.map((w) => `%${w}%`));
      rankSql =
        'CASE WHEN gurmukhi LIKE ? THEN 0 WHEN first_letters LIKE ? THEN 1 ELSE 2 END';
      rankParams.push(`%${trimmed}%`, `${cleanNoSpaces}%`);
    }
  }

  const whereSql =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await db.execute(
    `SELECT COUNT(*) as total FROM verses ${whereSql}`,
    params,
  );
  const total = countRes?.rows?.[0]?.total || 0;

  const listRes = await db.execute(
    `SELECT id, source, page, line_no, shabad_id, gurmukhi, larivaar, english, teeka,
            translit_en, translit_hi, first_letters, writer, raag
     FROM verses
     ${whereSql}
     ORDER BY ${rankSql}, page ASC, seq ASC
     LIMIT ? OFFSET ?`,
    [...params, ...rankParams, limit, offset],
  );

  return {
    total,
    results: (listRes?.rows || []).map(mapRowToVerse),
  };
};
