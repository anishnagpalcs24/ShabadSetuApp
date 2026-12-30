import db, { withTransaction } from "../config/db.js";
import notificationService from "./notification.service.js";
import liveStreamService from "./liveStream.service.js";
import hukamnamaCache from "./hukamnamaCache.service.js";
import logger from "../utils/logger.js";

const DEFAULT_HUKAMNAMA_TITLE = "Today's Hukamnama is here 🙏";
const DEFAULT_HUKAMNAMA_BODY =
  "Begin your day with the blessings of Gurbani. Tap to read today's Hukamnama on ShabadSetu.";

export const HUKAMNAMA_ENDPOINTS = {
  baniDbToday: "https://api.banidb.com/v2/hukamnamas/today",
  gurbaniNowToday: "https://api.gurbaninow.com/v2/hukamnama/today",
};

export const getIstDateParts = (now = new Date()) => {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = {};
  for (const p of formatter.formatToParts(now)) {
    parts[p.type] = p.value;
  }
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hour = Number(parts.hour === "24" ? "0" : parts.hour);
  const minute = Number(parts.minute);
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;

  return { dateStr, year, month, day, hour, minute };
};

export const extractHukamnamaGregorianParts = (payload) => {
  const greg = payload?.date?.gregorian || {};
  const year = Number(greg.year);
  const month = Number(greg.monthno ?? greg.month);
  const day = Number(greg.date ?? greg.dayno ?? greg.day);
  return { year, month, day };
};

export const extractHukamnamaSummary = (payload, provider) => {
  if (!payload || typeof payload !== "object") return null;

  if (Array.isArray(payload.shabads) && payload.shabads.length > 0) {
    const firstVerse = payload.shabads[0]?.verses?.[0];
    const gurmukhi =
      firstVerse?.verse?.unicode || firstVerse?.verse?.gurmukhi || "";
    const angNumber = Number(
      payload.shabadInfo?.pageNo || firstVerse?.pageNo || 0
    ) || null;
    if (!gurmukhi) return null;
    return { provider, angNumber, preview: gurmukhi };
  }

  if (
    !payload.error &&
    Array.isArray(payload.hukamnama) &&
    payload.hukamnama.length > 0
  ) {
    const firstLine = payload.hukamnama[0]?.line || payload.hukamnama[0];
    const gurmukhi = firstLine?.gurmukhi?.unicode || "";
    const angNumber = Number(
      payload.hukamnamainfo?.pageno || firstLine?.pageno || 0
    ) || null;
    if (!gurmukhi) return null;
    return { provider, angNumber, preview: gurmukhi };
  }

  return null;
};

export const fetchVerifiedTodayHukamnama = async ({
  now = new Date(),
  fetchImpl = fetch,
} = {}) => {
  const ist = getIstDateParts(now);

  const candidates = [
    { name: "banidb", url: HUKAMNAMA_ENDPOINTS.baniDbToday },
    { name: "gurbaninow", url: HUKAMNAMA_ENDPOINTS.gurbaniNowToday },
  ];

  let lastReason = "Hukamnama endpoint unavailable";

  for (const source of candidates) {
    try {
      const res = await fetchImpl(`${source.url}?_=${Date.now()}`, {
        headers: {
          Accept: "application/json",
          "Cache-Control": "no-cache",
        },
      });
      if (!res.ok) {
        lastReason = `${source.name} returned HTTP ${res.status}`;
        continue;
      }
      const payload = await res.json();
      const actualDate = extractHukamnamaGregorianParts(payload);
      const matchesTodayIst =
        actualDate.year === ist.year &&
        actualDate.month === ist.month &&
        actualDate.day === ist.day;

      if (!matchesTodayIst) {
        lastReason = `${source.name} returned date ${actualDate.year}-${actualDate.month}-${actualDate.day}, waiting for ${ist.dateStr}`;
        continue;
      }

      const summary = extractHukamnamaSummary(payload, source.name);
      if (!summary) {
        lastReason = `${source.name} returned empty Hukamnama content for ${ist.dateStr}`;
        continue;
      }

      return {
        available: true,
        dateStr: ist.dateStr,
        ...summary,
        payload,
      };
    } catch (err) {
      lastReason = `${source.name} request failed: ${err.message}`;
    }
  }

  return {
    available: false,
    dateStr: ist.dateStr,
    reason: lastReason,
  };
};

export const getHukamnamaSchedulerConfig = async () => {
  try {
    const { rows } = await db.query(
      `SELECT setting_value FROM app_settings WHERE setting_key = 'hukamnama_scheduler' LIMIT 1`
    );
    return (
      rows[0]?.setting_value || {
        enabled: true,
        timezone: "Asia/Kolkata",
        checkStartHour: 4,
        checkStartMinute: 30,
        checkEndHour: 11,
        checkEndMinute: 0,
        notificationTitle: DEFAULT_HUKAMNAMA_TITLE,
        notificationBody: DEFAULT_HUKAMNAMA_BODY,
      }
    );
  } catch {
    return {
      enabled: true,
      timezone: "Asia/Kolkata",
      checkStartHour: 4,
      checkStartMinute: 30,
      checkEndHour: 11,
      checkEndMinute: 0,
      notificationTitle: DEFAULT_HUKAMNAMA_TITLE,
      notificationBody: DEFAULT_HUKAMNAMA_BODY,
    };
  }
};

const inFlightDailyChecks = new Map();

export const runDailyHukamnamaCheck = async ({
  now = new Date(),
  fetchImpl = fetch,
  forceWindow = false,
  triggeredByAdminId = null,
} = {}) => {
  const ist = getIstDateParts(now);

  if (inFlightDailyChecks.has(ist.dateStr)) {
    logger.info(
      `Duplicate Hukamnama synchronization prevented for ${ist.dateStr} (reusing in-flight daily check)`
    );
    return inFlightDailyChecks.get(ist.dateStr);
  }

  const runPromise = (async () => {
    const config = await getHukamnamaSchedulerConfig();

    if (!config.enabled && !forceWindow) {
      logger.info(`Hukamnama sync skipped: scheduler disabled for ${ist.dateStr}`);
      return { status: "disabled", dateStr: ist.dateStr };
    }

    // Respect configurable IST window on scheduled ticks (manual admin checks pass forceWindow=true)
    if (!forceWindow) {
      const nowMinutes = ist.hour * 60 + ist.minute;
      const startMinutes =
        (Number(config.checkStartHour) || 4) * 60 +
        (Number(config.checkStartMinute) || 0);
      if (nowMinutes < startMinutes) {
        return {
          status: "before_window",
          dateStr: ist.dateStr,
          istTime: `${String(ist.hour).padStart(2, "0")}:${String(ist.minute).padStart(2, "0")}`,
        };
      }
    }

    let existing;
    try {
      existing = await db.query(
        `SELECT * FROM hukamnama_dispatch_logs WHERE hukamnama_date = $1 LIMIT 1`,
        [ist.dateStr]
      );
    } catch (dbErr) {
      logger.error(`Database failure while checking Hukamnama dispatch log for ${ist.dateStr}: ${dbErr.message}`);
      throw dbErr;
    }

    if (existing.rows[0]?.status === "sent") {
      logger.info(`Hukamnama sync skipped: already synced and dispatched for ${ist.dateStr}`);
      return {
        status: "already_sent",
        dateStr: ist.dateStr,
        log: existing.rows[0],
      };
    }

    logger.info(`Hukamnama synchronization started for ${ist.dateStr}`);
    const verified = await fetchVerifiedTodayHukamnama({ now, fetchImpl });

    if (!verified.available) {
      logger.warn(`External API failure during Hukamnama sync for ${ist.dateStr}: ${verified.reason}`);
      await db.query(
        `
        INSERT INTO hukamnama_dispatch_logs (
          hukamnama_date, source_provider, status, attempts, last_error, checked_at
        )
        VALUES ($1, 'banidb/gurbaninow', 'unavailable', 1, $2, CURRENT_TIMESTAMP)
        ON CONFLICT (hukamnama_date) DO UPDATE SET
          attempts = hukamnama_dispatch_logs.attempts + 1,
          last_error = EXCLUDED.last_error,
          checked_at = CURRENT_TIMESTAMP,
          status = CASE
            WHEN hukamnama_dispatch_logs.status = 'sent' THEN 'sent'
            ELSE 'unavailable'
          END
        `,
        [ist.dateStr, verified.reason]
      );

      return {
        status: "unavailable",
        dateStr: ist.dateStr,
        reason: verified.reason,
      };
    }

    // Persist verified full Hukamnama payload for reuse across restarts & serverless instances
    if (verified.payload) {
      await hukamnamaCache.saveStoredHukamnama({
        dateStr: ist.dateStr,
        payload: verified.payload,
        provider: verified.provider,
        angNumber: verified.angNumber,
        updateLatest: true,
        isToday: true,
      });
    }

    // Atomically claim the dispatch slot for today's IST date to prevent parallel duplicate sends
    const claimed = await withTransaction(async (client) => {
      await client.query(
        `
        INSERT INTO hukamnama_dispatch_logs (
          hukamnama_date, ang_number, source_provider, status, payload_preview, attempts, checked_at
        )
        VALUES ($1, $2, $3, 'pending', $4, 1, CURRENT_TIMESTAMP)
        ON CONFLICT (hukamnama_date) DO UPDATE SET
          ang_number = EXCLUDED.ang_number,
          source_provider = EXCLUDED.source_provider,
          payload_preview = EXCLUDED.payload_preview,
          attempts = hukamnama_dispatch_logs.attempts + 1,
          checked_at = CURRENT_TIMESTAMP
        `,
        [ist.dateStr, verified.angNumber, verified.provider, verified.preview]
      );

      const { rows } = await client.query(
        `
        SELECT * FROM hukamnama_dispatch_logs
        WHERE hukamnama_date = $1
        FOR UPDATE
        `,
        [ist.dateStr]
      );
      const lockRow = rows[0];
      if (lockRow.status === "sent") {
        return { alreadySent: true, log: lockRow };
      }
      return { alreadySent: false, log: lockRow };
    });

    if (claimed.alreadySent) {
      logger.info(`Duplicate Hukamnama synchronization prevented for ${ist.dateStr} (already sent)`);
      return {
        status: "already_sent",
        dateStr: ist.dateStr,
        log: claimed.log,
      };
    }

    const dedupeKey = `hukamnama:${ist.dateStr}`;
    const title = config.notificationTitle || DEFAULT_HUKAMNAMA_TITLE;
    const body = `${config.notificationBody || DEFAULT_HUKAMNAMA_BODY} (${ist.dateStr}${verified.angNumber ? ` · Ang ${verified.angNumber}` : ""})`;

    const dispatchOutcome = await notificationService.createAndDispatch({
      title,
      body,
      type: "hukamnama",
      targetAudience: "hukamnama_opted_in",
      actionRoute: "Hukamnama",
      actionParams: {
        date: ist.dateStr,
        angNumber: verified.angNumber,
        sourceProvider: verified.provider,
      },
      hukamnamaDate: ist.dateStr,
      dedupeKey,
      createdBy: triggeredByAdminId,
    });

    if (dispatchOutcome.duplicate) {
      logger.info(`Duplicate Hukamnama notification prevented for ${ist.dateStr}`);
      return {
        status: "already_sent",
        dateStr: ist.dateStr,
      };
    }

    const { rows: updatedLogs } = await db.query(
      `
      UPDATE hukamnama_dispatch_logs
      SET
        status = 'sent',
        notification_id = $2,
        dispatched_at = CURRENT_TIMESTAMP,
        last_error = NULL
      WHERE hukamnama_date = $1
      RETURNING *
      `,
      [ist.dateStr, dispatchOutcome.notification?.id || null]
    );

    logger.info(
      `Hukamnama synchronization successful for ${ist.dateStr} (${verified.provider}, Ang ${verified.angNumber || "n/a"})`
    );

    return {
      status: "sent",
      dateStr: ist.dateStr,
      log: updatedLogs[0],
      notification: dispatchOutcome.notification,
      fcm: dispatchOutcome.fcm,
    };
  })().finally(() => {
    inFlightDailyChecks.delete(ist.dateStr);
  });

  inFlightDailyChecks.set(ist.dateStr, runPromise);
  return runPromise;
};

let schedulerInterval = null;
let lastSyncCheckAt = 0;
let syncPromise = null;

export const ensureTodayHukamnamaSynced = async ({
  now = new Date(),
  minIntervalMs = 3 * 60 * 1000,
} = {}) => {
  if (syncPromise) {
    logger.info("Duplicate Hukamnama sync prevented (reusing in-flight ensureTodayHukamnamaSynced)");
    return syncPromise;
  }

  const nowMs = Date.now();
  if (lastSyncCheckAt > 0 && nowMs - lastSyncCheckAt < minIntervalMs) {
    return { skipped: true, reason: "recent_sync" };
  }

  syncPromise = (async () => {
    try {
      await Promise.allSettled([
        notificationService.processScheduledNotifications(),
        liveStreamService.syncEndedYouTubeStreams({ minIntervalMs: 25000 }),
      ]);
      const result = await runDailyHukamnamaCheck({ now });
      lastSyncCheckAt = Date.now();
      return result;
    } catch (err) {
      logger.warn("Hukamnama sync warning:", err.message);
      return { skipped: false, error: err.message };
    } finally {
      syncPromise = null;
    }
  })();

  return syncPromise;
};

export const startBackgroundSchedulers = () => {
  if (schedulerInterval || process.env.VERCEL) {
    return null;
  }

  const pollMinutes = Math.max(
    parseInt(process.env.HUKAMNAMA_POLL_MINUTES || "5", 10) || 5,
    1
  );

  const tick = async () => {
    try {
      await ensureTodayHukamnamaSynced({ minIntervalMs: 0 });
    } catch (err) {
      logger.warn("Background scheduler tick warning:", err.message);
    }
  };

  schedulerInterval = setInterval(tick, pollMinutes * 60 * 1000);
  if (typeof schedulerInterval.unref === "function") {
    schedulerInterval.unref();
  }
  void tick();
  logger.info(
    `Hukamnama & notification scheduler active (every ${pollMinutes}m, timezone Asia/Kolkata)`
  );
  return schedulerInterval;
};

export default {
  getIstDateParts,
  extractHukamnamaGregorianParts,
  extractHukamnamaSummary,
  fetchVerifiedTodayHukamnama,
  getHukamnamaSchedulerConfig,
  runDailyHukamnamaCheck,
  ensureTodayHukamnamaSynced,
  startBackgroundSchedulers,
};
