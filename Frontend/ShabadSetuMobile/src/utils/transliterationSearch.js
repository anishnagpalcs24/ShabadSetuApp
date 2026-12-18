/**
 * Pure helpers for 3-language Gurbani search (Punjabi, Hindi, English),
 * script detection, Devanagari->Gurmukhi initial mapping, and result formatting.
 */

export const SEARCH_LANGUAGES = [
  {
    id: 'punjabi',
    label: 'ਪੰਜਾਬੀ',
    title: 'Punjabi',
    placeholder: 'ਪੰਕਤੀ ਦੇ ਸ਼ਬਦਾਂ ਦੇ ਪਹਿਲੇ ਅੱਖਰ ਟਾਈਪ ਕਰੋ',
  },
  {
    id: 'hindi',
    label: 'हिन्दी',
    title: 'Hindi',
    placeholder: 'पंक्ति के शब्दों के पहले अक्षर टाइप करें',
  },
  {
    id: 'english',
    label: 'English',
    title: 'English',
    placeholder: 'Type the first letters of the words in the line',
  },
];

export const isValidSearchLanguage = (lang) =>
  lang === 'punjabi' || lang === 'hindi' || lang === 'english';

export const detectQueryScript = (rawQuery = '') => {
  const text = String(rawQuery || '').trim();
  if (!text) return 'punjabi';
  if (/[\u0900-\u097F]/.test(text)) return 'hindi';
  if (/[a-zA-Z]/.test(text)) return 'english';
  return 'punjabi';
};

export const resolveSearchLanguageFromQuery = (rawQuery = '') =>
  detectQueryScript(rawQuery);

const DEVANAGARI_TO_GURMUKHI_CHAR = {
  'ੴ': 'ੴ',
  'अ': 'ਅ',
  'आ': 'ਅ',
  'इ': 'ੲ',
  'ई': 'ੲ',
  'उ': 'ੳ',
  'ऊ': 'ੳ',
  'ए': 'ੲ',
  'ऐ': 'ਅ',
  'ओ': 'ੳ',
  'औ': 'ਅ',
  'क': 'ਕ',
  'क़': 'ਕ',
  'ख': 'ਖ',
  'ख़': 'ਖ਼',
  'ग': 'ਗ',
  'ग़': 'ਗ਼',
  'घ': 'ਘ',
  'ङ': 'ਙ',
  'च': 'ਚ',
  'छ': 'ਛ',
  'ज': 'ਜ',
  'ज़': 'ਜ਼',
  'झ': 'ਝ',
  'ञ': 'ਞ',
  'ट': 'ਟ',
  'ठ': 'ਠ',
  'ड': 'ਡ',
  'ड़': 'ੜ',
  'ढ': 'ਢ',
  'ढ़': 'ਢ',
  'ण': 'ਣ',
  'त': 'ਤ',
  'थ': 'ਥ',
  'द': 'ਦ',
  'ध': 'ਧ',
  'न': 'ਨ',
  'प': 'ਪ',
  'फ': 'ਫ',
  'फ़': 'ਫ਼',
  'ब': 'ਬ',
  'भ': 'ਭ',
  'म': 'ਮ',
  'य': 'ਯ',
  'र': 'ਰ',
  'ल': 'ਲ',
  'ळ': 'ਲ਼',
  'व': 'ਵ',
  'श': 'ਸ਼',
  'ष': 'ਸ਼',
  'स': 'ਸ',
  'ह': 'ਹ',
};

/**
 * Maps Devanagari base characters to Gurmukhi base characters so Hindi
 * first-letter queries can also leverage the indexed `first_letters` column.
 */
export const devanagariToGurmukhiInitials = (text = '') => {
  const out = [];
  for (const ch of String(text || '')) {
    if (DEVANAGARI_TO_GURMUKHI_CHAR[ch]) {
      out.push(DEVANAGARI_TO_GURMUKHI_CHAR[ch]);
    }
  }
  return out.join('');
};

/**
 * Returns strictly the primary verse representation for the selected search language.
 * Never falls back to another language or translation.
 */
export const getVerseDisplayTextForLanguage = (item, language = 'punjabi') => {
  if (!item) return '';
  if (language === 'hindi') {
    return item.hindiTransliteration || '';
  }
  if (language === 'english') {
    return item.transliteration || '';
  }
  return item.verse || '';
};

export const getAngLabelForLanguage = (pageNumber, language = 'punjabi') => {
  const ang = pageNumber || '—';
  if (language === 'hindi') return `अंग ${ang}`;
  if (language === 'english') return `Ang ${ang}`;
  return `ਅੰਗ ${ang}`;
};

/**
 * Splits `text` into plain/highlighted segments matching `query` safely
 * without breaking Gurmukhi/Devanagari matra or halant grapheme clusters.
 */
const INDIC_TAIL_PATTERN =
  '(?:[\\u0A01-\\u0A03\\u0A3C\\u0A3E-\\u0A4C\\u0A51\\u0A70-\\u0A71\\u0A75\\u0900-\\u0903\\u093A-\\u094C\\u094E-\\u094F\\u0951-\\u0957\\u0962-\\u0963]|[\\u0A4D\\u094D][\\u0A05-\\u0A39\\u0A59-\\u0A5E\\u0904-\\u0939\\u0958-\\u095F])*';

export const splitHighlightSegments = (text = '', query = '') => {
  const str = String(text || '');
  const cleanQuery = String(query || '').trim();
  if (!str || !cleanQuery) {
    return [{ text: str, match: false }];
  }

  const terms = Array.from(
    new Set(
      cleanQuery
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0),
    ),
  ).sort((a, b) => b.length - a.length);

  if (terms.length === 0) {
    return [{ text: str, match: false }];
  }

  const escaped = terms.map((t) =>
    t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );
  const regex = new RegExp(
    `(?:${escaped.join('|')})${INDIC_TAIL_PATTERN}`,
    'gi',
  );

  const segments = [];
  let cursor = 0;
  let found = regex.exec(str);
  while (found) {
    const start = found.index;
    const end = start + found[0].length;
    if (start > cursor) {
      segments.push({ text: str.slice(cursor, start), match: false });
    }
    if (end > start) {
      segments.push({ text: str.slice(start, end), match: true });
    }
    cursor = end;
    found = regex.exec(str);
  }

  if (segments.length === 0) {
    return [{ text: str, match: false }];
  }

  if (cursor < str.length) {
    segments.push({ text: str.slice(cursor), match: false });
  }

  return segments;
};
