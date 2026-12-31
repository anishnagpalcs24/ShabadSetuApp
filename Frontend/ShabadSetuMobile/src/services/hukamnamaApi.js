import { normalizeVerse } from '../utils/gurbani';
import { getMobileBackendBaseUrls } from '../config/sevaConfig';
import {
  getOnlineErrorMessage,
  logTechnicalError,
} from '../utils/onlineError';

export const HUKAMNAMA_ENDPOINTS = {
  baniDbToday: 'https://api.banidb.com/v2/hukamnamas/today',
  baniDbByDate: 'https://api.banidb.com/v2/hukamnamas',
  gurbaniNowToday: 'https://api.gurbaninow.com/v2/hukamnama/today',
  gurbaniNowByDate: 'https://api.gurbaninow.com/v2/hukamnama',
};

const PRIMARY_TIMEOUT_MS = 20000;
const FALLBACK_TIMEOUT_MS = 12000;

const WEEKDAYS_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const getAmritsarDateParts = (now = new Date()) => {
  const amritsarDate = new Date(now.getTime() + 330 * 60 * 1000);
  return {
    year: amritsarDate.getUTCFullYear(),
    month: amritsarDate.getUTCMonth() + 1,
    day: amritsarDate.getUTCDate(),
  };
};

const extractGregorianParts = payload => {
  const greg = payload?.date?.gregorian || {};
  const year = Number(greg.year);
  const month = Number(greg.monthno ?? greg.month);
  const day = Number(greg.date ?? greg.dayno);
  return { year, month, day };
};

const isPayloadForDate = (payload, expectedDate) => {
  const actual = extractGregorianParts(payload);
  return (
    actual.year === expectedDate.year &&
    actual.month === expectedDate.month &&
    actual.day === expectedDate.day
  );
};

const isBaniDbPayload = rawPayload =>
  Boolean(
    rawPayload &&
      Array.isArray(rawPayload.shabads) &&
      rawPayload.shabads.some(
        shabad => Array.isArray(shabad?.verses) && shabad.verses.length > 0,
      ),
  );

const isGurbaniNowPayload = rawPayload =>
  Boolean(
    rawPayload &&
      !rawPayload.error &&
      Array.isArray(rawPayload.hukamnama) &&
      rawPayload.hukamnama.length > 0,
  );

const isValidRawHukamnama = rawPayload =>
  isBaniDbPayload(rawPayload) || isGurbaniNowPayload(rawPayload);

const withCacheBuster = url => `${url}?_=${Date.now()}`;

const fetchJsonWithTimeout = async (url, timeoutMs = PRIMARY_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      const err = new Error(`HTTP ${response.status}`);
      err.status = response.status;
      throw err;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
};

const formatDateBlock = dateObj => {
  const greg = dateObj?.gregorian || {};
  const nanaEn = dateObj?.nanakshahi?.english || {};
  const nanaPa = dateObj?.nanakshahi?.punjabi || {};

  let weekdayName = typeof greg.day === 'string' ? greg.day : '';
  let monthName =
    typeof greg.month === 'string' && !/^\d+$/.test(greg.month)
      ? greg.month
      : '';
  const dayNum = Number(greg.date);
  const yearNum = Number(greg.year);
  const monthNum = Number(greg.monthno ?? greg.month);

  if (!monthName && monthNum >= 1 && monthNum <= 12) {
    monthName = MONTHS_EN[monthNum - 1];
  }
  if (!weekdayName && yearNum > 0 && monthNum >= 1 && dayNum >= 1) {
    const utcDate = new Date(Date.UTC(yearNum, monthNum - 1, dayNum));
    weekdayName = WEEKDAYS_EN[utcDate.getUTCDay()] || '';
  }

  const gregorianParts = [
    weekdayName,
    monthName && dayNum ? `${monthName} ${dayNum}` : monthName || dayNum || '',
    yearNum || '',
  ].filter(Boolean);

  const nanakshahiEnParts = [
    nanaEn.date,
    nanaEn.month,
    nanaEn.year ? `${nanaEn.year} Nanakshahi` : '',
  ].filter(Boolean);

  const nanakshahiPaParts = [
    nanaPa.day,
    nanaPa.date,
    nanaPa.month,
    nanaPa.year ? `${nanaPa.year} ਨਾਨਕਸ਼ਾਹੀ` : '',
  ].filter(Boolean);

  return {
    gregorianLabel: gregorianParts.join(', '),
    nanakshahiEnglish: nanakshahiEnParts.join(' '),
    nanakshahiPunjabi: nanakshahiPaParts.join(' · '),
  };
};

export const normalizeHukamnamaPayload = (rawPayload, sourceApi) => {
  if (!isValidRawHukamnama(rawPayload)) {
    throw new Error('Daily Hukamnama payload is unavailable.');
  }

  const fromBaniDb = isBaniDbPayload(rawPayload);
  const resolvedSourceApi =
    sourceApi || (fromBaniDb ? 'BaniDB API' : 'GurbaniNow API');

  let rawItems = [];
  let info = {};
  let sourceObj = {};
  let writerObj = {};
  let raagObj = {};
  let parsedAng = NaN;
  let shabadId = '';

  if (fromBaniDb) {
    const firstShabad = rawPayload.shabads[0] || {};
    info = firstShabad.shabadInfo || {};
    sourceObj = info.source || {};
    writerObj = info.writer || {};
    raagObj = info.raag || {};
    parsedAng = parseInt(info.pageNo ?? sourceObj.pageNo, 10);
    shabadId = String(
      info.shabadId ?? rawPayload.shabadIds?.[0] ?? '',
    );
    rawItems = rawPayload.shabads.flatMap(shabad =>
      Array.isArray(shabad?.verses) ? shabad.verses : [],
    );
  } else {
    info = rawPayload.hukamnamainfo || {};
    sourceObj = info.source || {};
    writerObj = info.writer || {};
    raagObj = info.raag || {};
    parsedAng = parseInt(info.pageno, 10);
    shabadId = Array.isArray(info.shabadid)
      ? info.shabadid[0] || ''
      : info.shabadid || '';
    rawItems = rawPayload.hukamnama;
  }

  const ang = !Number.isNaN(parsedAng) && parsedAng > 0 ? parsedAng : null;

  const verses = rawItems
    .map((item, idx) => {
      const normalized = normalizeVerse(item);
      return {
        ...normalized,
        id: normalized.id || `hukam_${idx}`,
        pageNumber: normalized.pageNumber || (ang ? String(ang) : ''),
        source: 'G',
      };
    })
    .filter(v => Boolean(v.verse));

  if (verses.length === 0) {
    throw new Error('No verses found in daily Hukamnama response.');
  }

  const previewCandidate =
    verses.find(
      (v, idx) =>
        idx > 0 && Number(v.lineNumber || idx + 1) > 1 && v.translation,
    ) ||
    verses.find((v, idx) => idx > 0 && v.translation) ||
    verses.find(v => v.translation) ||
    verses[0];

  const dates = formatDateBlock(rawPayload.date);

  return {
    date: dates,
    ang,
    raag:
      typeof raagObj === 'string'
        ? raagObj
        : raagObj.english || raagObj.unicode || '',
    raagUnicode: typeof raagObj === 'string' ? raagObj : raagObj.unicode || '',
    writer:
      typeof writerObj === 'string'
        ? writerObj
        : writerObj.english ||
          writerObj.unicode ||
          (typeof info.author === 'string' ? info.author : ''),
    writerUnicode:
      typeof writerObj === 'string' ? writerObj : writerObj.unicode || '',
    sourceName:
      typeof sourceObj === 'string'
        ? sourceObj === 'G'
          ? 'Sri Guru Granth Sahib Ji'
          : sourceObj
        : sourceObj.english || 'Sri Guru Granth Sahib Ji',
    shabadId,
    lineCount: verses.length,
    sourceApi: resolvedSourceApi,
    verses,
    previewVerse: previewCandidate
      ? {
          verse: previewCandidate.verse,
          translation: previewCandidate.translation,
        }
      : null,
  };
};

/**
 * Fetches Sri Harmandir Sahib Daily Hukamnama online only for the current Amritsar date.
 * Prefers BaniDB (current-date /v2/hukamnamas/:year/:month/:day then /today), and
 * falls back cleanly to GurbaniNow if BaniDB is unavailable.
 */
export const fetchTodayHukamnama = async () => {
  try {
    const expectedDate = getAmritsarDateParts();
    const { year, month, day } = expectedDate;

    const backendUrls = getMobileBackendBaseUrls().map(base => ({
      url: `${base}/hukamnama/today`,
      sourceApi: 'ShabadSetu Backend',
      timeoutMs: FALLBACK_TIMEOUT_MS,
      unwrapData: true,
    }));

    const candidateUrls = [
      ...backendUrls,
      {
        url: `${HUKAMNAMA_ENDPOINTS.baniDbByDate}/${year}/${month}/${day}`,
        sourceApi: 'BaniDB API',
        timeoutMs: PRIMARY_TIMEOUT_MS,
      },
      {
        url: HUKAMNAMA_ENDPOINTS.baniDbToday,
        sourceApi: 'BaniDB API',
        timeoutMs: FALLBACK_TIMEOUT_MS,
      },
      {
        url: `${HUKAMNAMA_ENDPOINTS.gurbaniNowByDate}/${year}/${month}/${day}`,
        sourceApi: 'GurbaniNow API',
        timeoutMs: FALLBACK_TIMEOUT_MS,
      },
      {
        url: HUKAMNAMA_ENDPOINTS.gurbaniNowToday,
        sourceApi: 'GurbaniNow API',
        timeoutMs: PRIMARY_TIMEOUT_MS,
      },
    ];

    let bestPayload = null;
    let bestSourceApi = 'ShabadSetu Backend';
    let lastError = null;

    for (let i = 0; i < candidateUrls.length; i += 1) {
      const candidate = candidateUrls[i];
      try {
        const rawJson = await fetchJsonWithTimeout(
          withCacheBuster(candidate.url),
          candidate.timeoutMs,
        );
        const json = candidate.unwrapData ? rawJson?.data ?? rawJson : rawJson;
        if (isValidRawHukamnama(json)) {
          if (isPayloadForDate(json, expectedDate)) {
            const normalized = normalizeHukamnamaPayload(
              json,
              candidate.sourceApi,
            );
            return {
              ...normalized,
              isLatestPublishedDate: true,
            };
          }
          if (!bestPayload) {
            bestPayload = json;
            bestSourceApi = candidate.sourceApi;
          }
        }
      } catch (err) {
        lastError = err;
        logTechnicalError(`hukamnamaApi:${candidate.sourceApi}`, err);
      }
    }

    if (bestPayload) {
      const normalized = normalizeHukamnamaPayload(bestPayload, bestSourceApi);
      return {
        ...normalized,
        isLatestPublishedDate: false,
      };
    }

    if (lastError) {
      throw lastError;
    }

    const emptyErr = new Error('Nothing is available right now.');
    emptyErr.status = 404;
    throw emptyErr;
  } catch (err) {
    logTechnicalError('hukamnamaApi:fetchTodayHukamnama', err);
    throw new Error(getOnlineErrorMessage(err));
  }
};

export default {
  HUKAMNAMA_ENDPOINTS,
  getAmritsarDateParts,
  normalizeHukamnamaPayload,
  fetchTodayHukamnama,
};
