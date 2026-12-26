import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

const DEFAULT_GURBANISOUL_BASE_URL = "https://api.gurbanisoul.com";

export class GurbaniSoulService {
  constructor() {
    this.baseUrl = (
      process.env.GURBANISOUL_BASE_URL || DEFAULT_GURBANISOUL_BASE_URL
    ).replace(/\/+$/, "");
    this.inFlight = new Map();
    this.cache = new Map();
    this.providerName = "gurbanisoul";
  }

  getCached(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.data;
  }

  setCached(key, data, ttlMs) {
    if (this.cache.size > 100) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  }

  normalizeHukamnamaPayload(raw) {
    if (
      !raw ||
      typeof raw !== "object" ||
      raw.error ||
      !Array.isArray(raw.lines) ||
      raw.lines.length === 0
    ) {
      throw new AppError(
        raw?.error || "Invalid Hukamnama payload from Gurbani Soul",
        502
      );
    }

    const dateParts = String(raw.amritsar_date || "").split("-");
    const year = Number(dateParts[0]) || null;
    const monthno = Number(dateParts[1]) || null;
    const date = Number(dateParts[2]) || null;

    return {
      date: {
        gregorian: {
          year,
          monthno,
          date,
        },
      },
      hukamnamainfo: {
        pageno: raw.ang || null,
        raag: raw.raag || null,
        author: raw.author || null,
        source: "G",
        provider: this.providerName,
        attribution: raw.attribution || raw.credit || "Gurbani Soul",
      },
      hukamnama: raw.lines.map((item) => ({
        line: {
          id: item.id,
          pageno: item.ang ?? raw.ang ?? null,
          gurmukhi: {
            unicode: item.gurmukhi || "",
            akhar: item.gurmukhi || "",
          },
          transliteration: {
            english: {
              text: item.translit || "",
            },
          },
          is_heading: Boolean(item.is_heading),
          is_rahao: Boolean(item.is_rahao),
          author: item.author || raw.author || null,
        },
      })),
      provider: this.providerName,
    };
  }

  async requestHukamnama(endpoint, ttlMs = 30 * 60 * 1000, timeoutMs = 10000) {
    const url = `${this.baseUrl}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
    const cached = this.getCached(url);
    if (cached) return cached;

    if (this.inFlight.has(url)) {
      return this.inFlight.get(url);
    }

    const run = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(url, {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (!res.ok) {
          if (res.status === 429) {
            throw new AppError(
              "Gurbani Soul rate limit reached. Please try again shortly.",
              429
            );
          }
          if (res.status === 404) {
            throw new AppError("Hukamnama not found on Gurbani Soul", 404);
          }
          throw new AppError(
            `Gurbani Soul upstream error (${res.status})`,
            502
          );
        }

        const raw = await res.json();
        const normalized = this.normalizeHukamnamaPayload(raw);
        logger.info(`Gurbani Soul handled Hukamnama fallback (${endpoint})`);
        this.setCached(url, normalized, ttlMs);
        return normalized;
      } catch (err) {
        clearTimeout(timer);
        if (err instanceof AppError) throw err;
        if (err?.name === "AbortError") {
          throw new AppError("Gurbani Soul Hukamnama request timed out", 504);
        }
        throw new AppError(
          `Unable to communicate with Gurbani Soul: ${err.message}`,
          502
        );
      }
    })().finally(() => {
      this.inFlight.delete(url);
    });

    this.inFlight.set(url, run);
    return run;
  }

  async getHukamnamaToday() {
    return this.requestHukamnama("/v1/hukamnama/today", 30 * 60 * 1000);
  }

  async getHukamnamaByDate(year, month, day) {
    const yyyy = String(year).padStart(4, "0");
    const mm = String(month).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    return this.requestHukamnama(
      `/v1/hukamnama/${encodeURIComponent(`${yyyy}-${mm}-${dd}`)}`,
      24 * 60 * 60 * 1000
    );
  }
}

export default new GurbaniSoulService();
