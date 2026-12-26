import gurbaninowService from "./gurbaninow.service.js";
import igranthService from "./igranth.service.js";
import gurbanisoulService from "./gurbanisoul.service.js";
import progressRepository from "../repositories/progress.repository.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

const isValidHukamnamaPayload = (payload) => {
  if (!payload || typeof payload !== "object" || payload.error) {
    return false;
  }
  const hasLines =
    (Array.isArray(payload.hukamnama) && payload.hukamnama.length > 0) ||
    (Array.isArray(payload.shabads) && payload.shabads.length > 0) ||
    (Array.isArray(payload.lines) && payload.lines.length > 0);
  return hasLines;
};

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

  // Daily Hukamnama: iGranth primary, Gurbani Soul secondary fallback (never GurbaniNow)
  async getHukamnamaToday() {
    if (typeof igranthService.getHukamnamaToday === "function") {
      try {
        const primary = await igranthService.getHukamnamaToday();
        if (isValidHukamnamaPayload(primary)) {
          return primary;
        }
        logger.warn("iGranth Hukamnama today returned invalid payload; falling back to Gurbani Soul");
      } catch (err) {
        logger.warn(`iGranth Hukamnama today failed (${err.message}); falling back to Gurbani Soul`);
      }
    }

    try {
      return await gurbanisoulService.getHukamnamaToday();
    } catch (fallbackErr) {
      logger.error(`Gurbani Soul Hukamnama today fallback failed: ${fallbackErr.message}`);
      throw new AppError(
        "Unable to fetch today's Hukamnama from primary or secondary provider",
        fallbackErr.statusCode || 502
      );
    }
  }

  // Historical Hukamnama: iGranth primary, Gurbani Soul secondary fallback (never GurbaniNow)
  async getHukamnamaByDate(year, month, day) {
    if (typeof igranthService.getHukamnamaByDate === "function") {
      try {
        const primary = await igranthService.getHukamnamaByDate(year, month, day);
        if (isValidHukamnamaPayload(primary)) {
          return primary;
        }
        logger.warn("iGranth Hukamnama by date returned invalid payload; falling back to Gurbani Soul");
      } catch (err) {
        logger.warn(`iGranth Hukamnama by date failed (${err.message}); falling back to Gurbani Soul`);
      }
    }

    try {
      return await gurbanisoulService.getHukamnamaByDate(year, month, day);
    } catch (fallbackErr) {
      logger.error(`Gurbani Soul Hukamnama by date fallback failed: ${fallbackErr.message}`);
      throw new AppError(
        "Unable to fetch Hukamnama for requested date from primary or secondary provider",
        fallbackErr.statusCode || 502
      );
    }
  }
}

export default new GurbaniService();
