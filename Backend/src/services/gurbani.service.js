import gurbaninowService from "./gurbaninow.service.js";
import igranthService from "./igranth.service.js";
import gurbanisoulService from "./gurbanisoul.service.js";
import progressRepository from "../repositories/progress.repository.js";
import hukamnamaCache from "./hukamnamaCache.service.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

const {
  extractPayloadDateStr,
  formatDateStr,
  getIstDateStr,
  getLatestStoredHukamnama,
  getStoredHukamnamaByDate,
  isInRetryCooldown,
  isValidHukamnamaPayload,
  markRetryCooldown,
  runSingleFlight,
  saveStoredHukamnama,
} = hukamnamaCache;

export class GurbaniService {
  // Regular Gurbani Reader (Angs): GurbaniNow primary (never calls iGranth)
  async getAng(page, source = "G", userId = null) {
    const data = await gurbaninowService.getAng(page, source);

    if (userId && data) {
      try {
        await progressRepository.addReadingHistory(userId, {
          source,
          pageNumber: parseInt(page, 10),
        });
        await progressRepository.upsertProgress(userId, {
          source,
          currentPage: parseInt(page, 10),
        });
      } catch (err) {
        logger.debug("Background reading history tracking failed", err.message);
      }
    }

    return data;
  }

  // Shabad retrieval: GurbaniNow primary (never calls iGranth)
  async getShabad(id, userId = null) {
    const data = await gurbaninowService.getShabad(id);

    if (userId && data) {
      try {
        const pageNumber = data.page_no || data.shabadinfo?.pageno || null;
        const source = data.source || "G";
        if (pageNumber) {
          await progressRepository.addReadingHistory(userId, {
            source,
            pageNumber: parseInt(pageNumber, 10),
            shabadId: parseInt(id, 10),
          });
        }
      } catch (err) {
        logger.debug("Background shabad history tracking failed", err.message);
      }
    }

    return data;
  }

  // Line retrieval: GurbaniNow primary (never calls iGranth)
  async getLine(id) {
    return gurbaninowService.getLine(id);
  }

  async _fetchHukamnamaTodayFromProviders() {
    if (typeof igranthService.getHukamnamaToday === "function") {
      try {
        const primary = await igranthService.getHukamnamaToday();
        if (isValidHukamnamaPayload(primary)) {
          return { payload: primary, provider: "igranth" };
        }
        logger.warn("External API failure: iGranth Hukamnama today returned invalid payload; falling back to Gurbani Soul");
      } catch (err) {
        logger.warn(`External API failure: iGranth Hukamnama today failed (${err.message}); falling back to Gurbani Soul`);
      }
    }

    const fallback = await gurbanisoulService.getHukamnamaToday();
    if (!isValidHukamnamaPayload(fallback)) {
      throw new AppError("Gurbani Soul returned invalid Hukamnama payload", 502);
    }
    return { payload: fallback, provider: "gurbanisoul" };
  }

  async _fetchHukamnamaByDateFromProviders(year, month, day) {
    if (typeof igranthService.getHukamnamaByDate === "function") {
      try {
        const primary = await igranthService.getHukamnamaByDate(year, month, day);
        if (isValidHukamnamaPayload(primary)) {
          return { payload: primary, provider: "igranth" };
        }
        logger.warn(`External API failure: iGranth Hukamnama ${year}-${month}-${day} returned invalid payload; falling back to Gurbani Soul`);
      } catch (err) {
        logger.warn(`External API failure: iGranth Hukamnama ${year}-${month}-${day} failed (${err.message}); falling back to Gurbani Soul`);
      }
    }

    const fallback = await gurbanisoulService.getHukamnamaByDate(year, month, day);
    if (!isValidHukamnamaPayload(fallback)) {
      throw new AppError("Gurbani Soul returned invalid historical Hukamnama payload", 502);
    }
    return { payload: fallback, provider: "gurbanisoul" };
  }

  // Daily Hukamnama: DB-first (Asia/Kolkata date), single-flight dedupe, iGranth -> Gurbani Soul fallback (never GurbaniNow)
  async getHukamnamaToday({ now = new Date(), forceRefresh = false } = {}) {
    const todayStr = getIstDateStr(now);

    if (!forceRefresh) {
      const storedToday = await getStoredHukamnamaByDate(todayStr, { isToday: true });
      if (storedToday) {
        logger.info(`Hukamnama sync skipped: already synced for ${todayStr} (serving stored cache)`);
        return storedToday.payload;
      }

      if (isInRetryCooldown(todayStr)) {
        const latestFallback = await getLatestStoredHukamnama();
        if (latestFallback) {
          logger.info(`Hukamnama external fetch in cooldown for ${todayStr}; serving latest stored Hukamnama (${latestFallback.dateStr})`);
          return latestFallback.payload;
        }
      }
    }

    return runSingleFlight(`today:${todayStr}`, async () => {
      // Double-check cache inside lock in case a preceding request just populated it
      if (!forceRefresh) {
        const storedAfterWait = await getStoredHukamnamaByDate(todayStr, { isToday: true });
        if (storedAfterWait) {
          logger.info(`Hukamnama sync skipped after lock wait: already synced for ${todayStr}`);
          return storedAfterWait.payload;
        }
      }

      logger.info(`Hukamnama synchronization started for ${todayStr}`);

      try {
        const { payload, provider } = await this._fetchHukamnamaTodayFromProviders();
        const actualDateStr = extractPayloadDateStr(payload);
        const matchesToday = actualDateStr === todayStr;

        if (matchesToday) {
          await saveStoredHukamnama({
            dateStr: todayStr,
            payload,
            provider,
            updateLatest: true,
            isToday: true,
          });
          logger.info(`Hukamnama synchronization successful for ${todayStr} (${provider})`);
        } else {
          // Upstream hasn't rolled over to today's IST Hukamnama yet — store under actual date, never pollute today's key
          if (actualDateStr) {
            await saveStoredHukamnama({
              dateStr: actualDateStr,
              payload,
              provider,
              updateLatest: true,
              isToday: false,
            });
          }
          markRetryCooldown(todayStr);
          logger.info(
            `Hukamnama upstream returned earlier date (${actualDateStr || "unknown"}) while waiting for ${todayStr}; applying short retry cooldown`
          );
        }

        return payload;
      } catch (err) {
        markRetryCooldown(todayStr);
        logger.error(`External API failure while fetching today's Hukamnama (${todayStr}): ${err.message}`);

        const latestFallback = await getLatestStoredHukamnama();
        if (latestFallback) {
          logger.warn(
            `External API unavailable for ${todayStr}; serving latest valid stored Hukamnama (${latestFallback.dateStr})`
          );
          return latestFallback.payload;
        }

        throw new AppError(
          "Unable to fetch today's Hukamnama from primary or secondary provider",
          err.statusCode || 502
        );
      }
    });
  }

  // Historical Hukamnama: DB-first immutable cache, single-flight dedupe, iGranth -> Gurbani Soul fallback (never GurbaniNow)
  async getHukamnamaByDate(year, month, day) {
    const dateStr = formatDateStr(year, month, day);

    if (dateStr) {
      const stored = await getStoredHukamnamaByDate(dateStr, { isToday: false });
      if (stored) {
        logger.info(`Hukamnama sync skipped: historical date ${dateStr} served from stored cache`);
        return stored.payload;
      }
    }

    const lockKey = `date:${dateStr || `${year}-${month}-${day}`}`;
    return runSingleFlight(lockKey, async () => {
      if (dateStr) {
        const storedAfterWait = await getStoredHukamnamaByDate(dateStr, { isToday: false });
        if (storedAfterWait) {
          return storedAfterWait.payload;
        }
      }

      logger.info(`Hukamnama synchronization started for historical date ${dateStr || `${year}-${month}-${day}`}`);

      try {
        const { payload, provider } = await this._fetchHukamnamaByDateFromProviders(year, month, day);
        const targetDate = dateStr || extractPayloadDateStr(payload);
        if (targetDate) {
          await saveStoredHukamnama({
            dateStr: targetDate,
            payload,
            provider,
            updateLatest: false,
            isToday: false,
          });
          logger.info(`Hukamnama synchronization successful for historical date ${targetDate} (${provider})`);
        }
        return payload;
      } catch (fallbackErr) {
        logger.error(
          `External API failure while fetching Hukamnama for ${dateStr || `${year}-${month}-${day}`}: ${fallbackErr.message}`
        );
        throw new AppError(
          "Unable to fetch Hukamnama for requested date from primary or secondary provider",
          fallbackErr.statusCode || 502
        );
      }
    });
  }
}

export default new GurbaniService();
