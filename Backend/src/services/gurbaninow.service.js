import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

const DEFAULT_GURBANINOW_BASE_URL = "https://api.gurbaninow.com/v2";

const SOURCE_CODE_TO_ID = {
  G: 1,
  D: 2,
  B: 3,
  N: 4,
  A: 5,
  U: 6,
};

class MemoryTtlCache {
  constructor(defaultTtlMs = 10 * 60 * 1000, maxEntries = 1500) {
    this.cache = new Map();
    this.defaultTtlMs = defaultTtlMs;
    this.maxEntries = maxEntries;
  }

  get(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.data;
  }

  set(key, data, ttlMs = this.defaultTtlMs) {
    if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + ttlMs,
    });
  }
}

const normalizeLineTranslations = (line) => {
  if (!line || typeof line !== "object") return line;
  if (
    line.translation?.english?.default &&
    !line.translation.english.source_1
  ) {
    line.translation.english.source_1 = line.translation.english.default;
  }
  return line;
};

export class GurbaniNowService {
  constructor() {
    this.baseUrl = (
      process.env.GURBANINOW_BASE_URL || DEFAULT_GURBANINOW_BASE_URL
    ).replace(/\/+$/, "");
    this.cache = new MemoryTtlCache();
    this.inFlight = new Map();
    this.providerName = "gurbaninow";
  }

  async request(endpoint, queryParams = {}, options = {}) {
    const {
      useCache = true,
      cacheTtlMs = 10 * 60 * 1000,
      timeoutMs = 10000,
      maxTransientRetries = 1,
    } = options;

    const url = new URL(
      `${this.baseUrl}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`
    );

    for (const [key, value] of Object.entries(queryParams)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }

    const cacheKey = url.toString();
    if (useCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        return cached;
      }
    }

    if (this.inFlight.has(cacheKey)) {
      return this.inFlight.get(cacheKey);
    }

    const executeFetch = async () => {
      let attempt = 0;
      while (true) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
          const response = await fetch(cacheKey, {
            method: "GET",
            headers: { Accept: "application/json" },
            signal: controller.signal,
          });
          clearTimeout(timer);

          if (!response.ok) {
            if (response.status === 429) {
              logger.warn("GurbaniNow rate limit reached (429)");
              throw new AppError(
                "Gurbani data service is busy. Please try again shortly.",
                429
              );
            }
            if (response.status === 404) {
              throw new AppError("The requested Gurbani resource was not found", 404);
            }
            if (
              response.status >= 500 &&
              attempt < maxTransientRetries
            ) {
              attempt += 1;
              await new Promise((r) => setTimeout(r, 250 * attempt));
              continue;
            }
            throw new AppError(
              `Upstream GurbaniNow provider error (${response.status})`,
              502
            );
          }

          const data = await response.json();
          if (
            data &&
            typeof data === "object" &&
            !Array.isArray(data) &&
            data.error &&
            typeof data.error !== "boolean"
          ) {
            const errMsg =
              typeof data.error === "string"
                ? data.error
                : data.error?.message || "Invalid response from GurbaniNow";
            throw new AppError(errMsg, 502);
          }

          logger.debug(`GurbaniNow handled ${endpoint}`);
          if (useCache) {
            this.cache.set(cacheKey, data, cacheTtlMs);
          }
          return data;
        } catch (err) {
          clearTimeout(timer);
          if (err instanceof AppError) throw err;

          const isTimeout = err?.name === "AbortError";
          if (attempt < maxTransientRetries) {
            attempt += 1;
            await new Promise((r) => setTimeout(r, 250 * attempt));
            continue;
          }

          if (isTimeout) {
            logger.error(`GurbaniNow request timed out for ${endpoint}`);
            throw new AppError("Upstream Gurbani service timed out", 504);
          }

          logger.error(`GurbaniNow request failed: ${err.message}`);
          throw new AppError(
            "Unable to communicate with Gurbani data provider",
            502
          );
        }
      }
    };

    const promise = executeFetch().finally(() => {
      this.inFlight.delete(cacheKey);
    });
    this.inFlight.set(cacheKey, promise);
    return promise;
  }

  async getAng(page, source = "G") {
    const safePage = encodeURIComponent(page);
    const upper = String(source || "G").toUpperCase();
    const sourceId = SOURCE_CODE_TO_ID[upper] || source || 1;
    const raw = await this.request(
      `/ang/${safePage}/${encodeURIComponent(sourceId)}`,
      {},
      { useCache: true, cacheTtlMs: 15 * 60 * 1000 }
    );

    if (raw && Array.isArray(raw.page)) {
      raw.page = raw.page.map((item) => {
        const line = normalizeLineTranslations(item.line || item);
        return { line };
      });
    }
    return raw;
  }

  async getShabad(id) {
    const safeId = encodeURIComponent(id);
    const raw = await this.request(
      `/shabad/${safeId}`,
      {},
      { useCache: true, cacheTtlMs: 15 * 60 * 1000 }
    );

    if (raw && Array.isArray(raw.shabad)) {
      raw.shabad = raw.shabad.map((item) => {
        const line = normalizeLineTranslations(item.line || item);
        if (!line.shabadid && raw.shabadinfo?.shabadid) {
          line.shabadid = raw.shabadinfo.shabadid;
        }
        if (!line.pageno && raw.shabadinfo?.pageno) {
          line.pageno = raw.shabadinfo.pageno;
        }
        return { line };
      });
    } else if (raw && Array.isArray(raw.verses)) {
      raw.shabad = raw.verses.map((item) => {
        const line = normalizeLineTranslations(item.line || item);
        if (!line.shabadid) line.shabadid = id;
        return { line };
      });
    }
    return raw;
  }

  async getLine(id) {
    const safeId = encodeURIComponent(id);
    const raw = await this.request(
      `/line/${safeId}`,
      {},
      { useCache: true, cacheTtlMs: 15 * 60 * 1000 }
    );
    if (raw?.line) {
      normalizeLineTranslations(raw.line);
    }
    return raw;
  }

  async search(query, params = {}) {
    const safeQuery = encodeURIComponent(query);
    const queryParams = {};

    const rawType = params.type !== undefined ? params.type : params.searchtype;
    if (rawType !== undefined) {
      const numericType = Number(rawType);
      // GurbaniNow v2 throws 500 on searchtype=3 ("English Translation Seaching not Supported");
      // map to Romanized transliteration search (4) so English-letter queries succeed cleanly.
      queryParams.searchtype = numericType === 3 ? 4 : numericType;
    }

    if (params.source !== undefined && params.source !== "") {
      const upper = String(params.source).toUpperCase();
      queryParams.source = SOURCE_CODE_TO_ID[upper] || params.source;
    }

    if (params.ang) queryParams.ang = params.ang;
    if (params.writer) queryParams.writer = params.writer;
    if (params.raag) queryParams.raag = params.raag;

    const resultsLimit = params.results
      ? Math.min(Math.max(parseInt(params.results, 10), 1), 100)
      : 50;
    queryParams.results = resultsLimit;

    if (params.skip !== undefined) {
      queryParams.skip = Math.max(parseInt(params.skip, 10), 0);
    }

    const raw = await this.request(`/search/${safeQuery}`, queryParams, {
      useCache: true,
      cacheTtlMs: 10 * 60 * 1000,
    });

    const rawList = Array.isArray(raw?.shabads)
      ? raw.shabads
      : Array.isArray(raw?.results)
      ? raw.results
      : [];

    const results = rawList.map((item) => {
      const v = normalizeLineTranslations(item.shabad || item.line || item);
      return { ...v, line: v };
    });

    return {
      count: raw?.count ?? results.length,
      total: raw?.count ?? raw?.total ?? results.length,
      results,
      provider: this.providerName,
    };
  }

  async getBani() {
    const raw = await this.request(
      "/banis",
      {},
      { useCache: true, cacheTtlMs: 30 * 60 * 1000 }
    );
    if (Array.isArray(raw)) {
      return {
        banis: raw.map((b) => ({
          id: b.id,
          name: b.english || b.name || `Bani #${b.id}`,
          gurmukhiUni: b.unicode || b.gurmukhiUni || "",
          akhar: b.akhar || "",
          english: b.english || "",
        })),
        provider: this.providerName,
      };
    }
    return raw;
  }

  async getBaniById(id) {
    const safeId = encodeURIComponent(id);
    const raw = await this.request(
      `/banis/${safeId}`,
      {},
      { useCache: true, cacheTtlMs: 30 * 60 * 1000 }
    );
    if (raw && Array.isArray(raw.bani)) {
      raw.bani = raw.bani.map((item) => ({
        ...item,
        line: normalizeLineTranslations(item.line || item),
      }));
    }
    return raw;
  }
}

export default new GurbaniNowService();
