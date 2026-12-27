import db from "../config/db.js";
import AppError from "../utils/app-error.js";

const IST_TZ = "Asia/Kolkata";

const ALLOWED_EVENTS = new Set([
  "app_open",
  "session_start",
  "session_end",
  "app_background",
  "heartbeat",
  "registration",
  "feature_view",
  "gurbani_read",
  "search",
  "nitnem",
  "hukamnama",
  "audio_play",
  "seva_open",
  "notification_open",
]);

const DEFAULT_LIVE_USER_TTL_SECONDS = Math.min(
  Math.max(Number(process.env.LIVE_USER_TTL_SECONDS) || 90, 30),
  600
);

function formatIstYmd(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addDaysYmd(ymd, deltaDays) {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getMondayOfWeekYmd(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return addDaysYmd(ymd, diffToMonday);
}

function getFirstOfMonthYmd(ymd) {
  return `${ymd.slice(0, 8)}01`;
}

function getPrevMonthRangeYmd(todayYmd) {
  const [y, m] = todayYmd.split("-").map(Number);
  const firstCurr = new Date(Date.UTC(y, m - 1, 1));
  const lastPrev = new Date(firstCurr.getTime() - 86400000);
  const firstPrev = new Date(
    Date.UTC(lastPrev.getUTCFullYear(), lastPrev.getUTCMonth(), 1)
  );
  return {
    startDate: firstPrev.toISOString().slice(0, 10),
    endDate: lastPrev.toISOString().slice(0, 10),
  };
}

function diffDaysInclusive(startYmd, endYmd) {
  const [sy, sm, sd] = startYmd.split("-").map(Number);
  const [ey, em, ed] = endYmd.split("-").map(Number);
  const s = Date.UTC(sy, sm - 1, sd);
  const e = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

export function resolveIstDateRange({
  range = "last_30_days",
  startDate = "",
  endDate = "",
  now = new Date(),
} = {}) {
  const todayIst = formatIstYmd(now);
  const preset = String(range || "last_30_days").trim().toLowerCase();

  let resolvedStart = addDaysYmd(todayIst, -29);
  let resolvedEnd = todayIst;

  switch (preset) {
    case "today":
      resolvedStart = todayIst;
      resolvedEnd = todayIst;
      break;
    case "yesterday": {
      const yest = addDaysYmd(todayIst, -1);
      resolvedStart = yest;
      resolvedEnd = yest;
      break;
    }
    case "last_7_days":
      resolvedStart = addDaysYmd(todayIst, -6);
      resolvedEnd = todayIst;
      break;
    case "last_30_days":
      resolvedStart = addDaysYmd(todayIst, -29);
      resolvedEnd = todayIst;
      break;
    case "this_week":
      resolvedStart = getMondayOfWeekYmd(todayIst);
      resolvedEnd = todayIst;
      break;
    case "this_month":
      resolvedStart = getFirstOfMonthYmd(todayIst);
      resolvedEnd = todayIst;
      break;
    case "last_month": {
      const prevM = getPrevMonthRangeYmd(todayIst);
      resolvedStart = prevM.startDate;
      resolvedEnd = prevM.endDate;
      break;
    }
    case "custom": {
      const ymdRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!ymdRegex.test(startDate) || !ymdRegex.test(endDate)) {
        throw new AppError(
          "Custom date range requires valid YYYY-MM-DD startDate and endDate.",
          400
        );
      }
      if (startDate > endDate) {
        throw new AppError("Start date cannot be after end date.", 400);
      }
      resolvedStart = startDate;
      resolvedEnd = endDate;
      break;
    }
    default:
      resolvedStart = addDaysYmd(todayIst, -29);
      resolvedEnd = todayIst;
      break;
  }

  const daysCount = Math.min(diffDaysInclusive(resolvedStart, resolvedEnd), 366);
  const prevEndDate = addDaysYmd(resolvedStart, -1);
  const prevStartDate = addDaysYmd(prevEndDate, -(daysCount - 1));

  return {
    preset,
    todayIst,
    weekStartIst: getMondayOfWeekYmd(todayIst),
    monthStartIst: getFirstOfMonthYmd(todayIst),
    startDate: resolvedStart,
    endDate: resolvedEnd,
    prevStartDate,
    prevEndDate,
    daysCount,
  };
}

export function computeGrowthPercent(current, previous) {
  const cur = Number(current || 0);
  const prev = Number(previous || 0);
  if (prev === 0) {
    return cur > 0 ? 100 : 0;
  }
  return Number((((cur - prev) / prev) * 100).toFixed(1));
}

export const analyticsService = {
  resolveIstDateRange,
  computeGrowthPercent,

  async trackActivity({
    userId = null,
    deviceId = null,
    eventType = "app_open",
    featureName = null,
    sessionId = null,
    platform = "android",
    appVersion = null,
  }) {
    const cleanDeviceId = deviceId ? String(deviceId).trim() : null;
    if (!cleanDeviceId && !userId) {
      throw new AppError("deviceId or authenticated user is required.", 400);
    }

    const cleanEvent = ALLOWED_EVENTS.has(String(eventType || "").trim())
      ? String(eventType).trim()
      : "feature_view";

    const cleanFeature = featureName
      ? String(featureName).trim().slice(0, 64)
      : null;
    const cleanSession = sessionId
      ? String(sessionId).trim().slice(0, 80)
      : null;

    const actorKey = userId ? `user:${userId}` : `device:${cleanDeviceId}`;
    const isAnonymous = !userId;

    const ops = [
      db.query(
        `
        INSERT INTO user_activity_events (
          actor_key, user_id, device_id, is_anonymous,
          event_type, feature_name, session_id, platform, app_version,
          occurred_at, ist_date
        )
        VALUES (
          $1, $2::uuid, $3, $4,
          $5, $6, $7, $8, $9,
          CURRENT_TIMESTAMP, (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
        )
        RETURNING id, actor_key, is_anonymous, event_type, feature_name, ist_date, occurred_at
        `,
        [
          actorKey,
          userId || null,
          cleanDeviceId,
          isAnonymous,
          cleanEvent,
          cleanFeature,
          cleanSession,
          platform || "android",
          appVersion || null,
        ]
      ),
    ];

    if (cleanDeviceId) {
      ops.push(
        db.query(
          `
          INSERT INTO mobile_devices (device_id, user_id, platform, app_version, last_seen_at)
          VALUES ($1, $2::uuid, $3, $4, CURRENT_TIMESTAMP)
          ON CONFLICT (device_id) DO UPDATE SET
            user_id = COALESCE(EXCLUDED.user_id, mobile_devices.user_id),
            platform = EXCLUDED.platform,
            app_version = COALESCE(EXCLUDED.app_version, mobile_devices.app_version),
            last_seen_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
          `,
          [cleanDeviceId, userId || null, platform || "android", appVersion || null]
        )
      );
    }

    if (userId) {
      ops.push(
        db.query(
          `UPDATE users SET last_active_at = CURRENT_TIMESTAMP WHERE id = $1::uuid`,
          [userId]
        )
      );
    }

    const [insertRes] = await Promise.all(ops);
    return insertRes.rows[0];
  },

  async getLiveUsersSummary({ ttlSeconds = DEFAULT_LIVE_USER_TTL_SECONDS } = {}) {
    const ttl = Math.min(Math.max(Number(ttlSeconds) || DEFAULT_LIVE_USER_TTL_SECONDS, 30), 600);
    const { rows } = await db.query(
      `
      WITH recent_events AS (
        SELECT DISTINCT ON (
          COALESCE(NULLIF(BTRIM(e.device_id), ''), e.actor_key),
          COALESCE(NULLIF(BTRIM(e.session_id), ''), 'default')
        )
          e.actor_key,
          e.user_id,
          NULLIF(BTRIM(e.device_id), '') AS device_id,
          e.event_type,
          e.occurred_at
        FROM user_activity_events e
        WHERE e.occurred_at >= CURRENT_TIMESTAMP - ($1 || ' seconds')::interval
        ORDER BY
          COALESCE(NULLIF(BTRIM(e.device_id), ''), e.actor_key),
          COALESCE(NULLIF(BTRIM(e.session_id), ''), 'default'),
          e.occurred_at DESC,
          e.id DESC
      ),
      active_sessions AS (
        SELECT
          re.actor_key,
          COALESCE(re.user_id, md.user_id) AS resolved_user_id,
          COALESCE(re.device_id, re.actor_key) AS device_key
        FROM recent_events re
        LEFT JOIN mobile_devices md
          ON re.device_id IS NOT NULL AND md.device_id = re.device_id
        WHERE re.event_type NOT IN ('app_background', 'session_end')
      )
      SELECT
        COUNT(DISTINCT COALESCE('user:' || resolved_user_id::text, 'device:' || device_key))::int AS live_users,
        COUNT(DISTINCT device_key)::int AS active_devices,
        (SELECT COUNT(*)::int FROM mobile_devices) AS total_registered_devices
      FROM active_sessions
      `,
      [ttl]
    );
    const row = rows[0] || {};
    return {
      liveUsers: Number(row.live_users || 0),
      activeDevices: Number(row.active_devices || 0),
      totalRegisteredDevices: Number(row.total_registered_devices || 0),
      ttlSeconds: ttl,
      lastUpdated: new Date().toISOString(),
    };
  },

  async getLiveUsersNow({ ttlSeconds = DEFAULT_LIVE_USER_TTL_SECONDS } = {}) {
    const summary = await this.getLiveUsersSummary({ ttlSeconds });
    return summary.liveUsers;
  },

  async getOverviewSnapshots(now = new Date()) {
    const todayIst = formatIstYmd(now);
    const weekStartIst = getMondayOfWeekYmd(todayIst);
    const monthStartIst = getFirstOfMonthYmd(todayIst);
    const wauStartIst = addDaysYmd(todayIst, -6);
    const mauStartIst = addDaysYmd(todayIst, -29);
    const prevWeekEndIst = addDaysYmd(weekStartIst, -1);
    const prevWeekStartIst = addDaysYmd(prevWeekEndIst, -6);

    const [usersRes, activityRes, deviceFallbackRes, liveSummary] = await Promise.all([
      db.query(
        `
        SELECT
          COUNT(*)::int AS total_registered_users,
          COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date)::int AS new_today,
          COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $2::date AND $1::date)::int AS new_this_week,
          COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $3::date AND $1::date)::int AS new_this_month,
          COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $4::date AND $5::date)::int AS new_prev_week
        FROM users
        `,
        [todayIst, weekStartIst, monthStartIst, prevWeekStartIst, prevWeekEndIst]
      ),
      db.query(
        `
        SELECT
          COUNT(DISTINCT actor_key) FILTER (WHERE ist_date = $1::date)::int AS dau,
          COUNT(DISTINCT actor_key) FILTER (WHERE ist_date BETWEEN $2::date AND $1::date)::int AS wau,
          COUNT(DISTINCT actor_key) FILTER (WHERE ist_date BETWEEN $3::date AND $1::date)::int AS mau,
          COUNT(DISTINCT actor_key)::int AS total_active_ever,
          COUNT(DISTINCT actor_key) FILTER (WHERE is_anonymous = FALSE AND ist_date BETWEEN $3::date AND $1::date)::int AS mau_registered,
          COUNT(DISTINCT actor_key) FILTER (WHERE is_anonymous = TRUE AND ist_date BETWEEN $3::date AND $1::date)::int AS mau_anonymous
        FROM user_activity_events
        `,
        [todayIst, wauStartIst, mauStartIst]
      ),
      db.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE (last_seen_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date)::int AS dev_today,
          COUNT(*) FILTER (WHERE (last_seen_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $2::date AND $1::date)::int AS dev_7d,
          COUNT(*) FILTER (WHERE (last_seen_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $3::date AND $1::date)::int AS dev_30d,
          COUNT(*)::int AS dev_total
        FROM mobile_devices
        `,
        [todayIst, wauStartIst, mauStartIst]
      ),
      this.getLiveUsersSummary().catch(() => ({
        liveUsers: 0,
        activeDevices: 0,
        totalRegisteredDevices: 0,
        ttlSeconds: DEFAULT_LIVE_USER_TTL_SECONDS,
        lastUpdated: new Date().toISOString(),
      })),
    ]);

    const u = usersRes.rows[0] || {};
    const a = activityRes.rows[0] || {};
    const d = deviceFallbackRes.rows[0] || {};

    const dau = Math.max(Number(a.dau || 0), Number(d.dev_today || 0));
    const wau = Math.max(Number(a.wau || 0), Number(d.dev_7d || 0));
    const mau = Math.max(Number(a.mau || 0), Number(d.dev_30d || 0));
    const totalActiveUsers = Math.max(Number(a.total_active_ever || 0), Number(d.dev_total || 0));

    return {
      timezone: IST_TZ,
      todayIst,
      liveUsersNow: Number(liveSummary?.liveUsers || 0),
      activeDevices: Number(liveSummary?.activeDevices || 0),
      liveUsersLastUpdated: liveSummary?.lastUpdated || new Date().toISOString(),
      totalRegisteredUsers: Number(u.total_registered_users || 0),
      totalActiveUsers,
      dau,
      wau,
      mau,
      registeredMau: Number(a.mau_registered || 0),
      anonymousMau: Math.max(Number(a.mau_anonymous || 0), Number(d.dev_30d || 0) - Number(a.mau_registered || 0)),
      newUsersToday: Number(u.new_today || 0),
      newUsersThisWeek: Number(u.new_this_week || 0),
      newUsersThisMonth: Number(u.new_this_month || 0),
      weeklyGrowthPercent: computeGrowthPercent(u.new_this_week || 0, u.new_prev_week || 0),
    };
  },

  async getDetailedAnalytics({ range = "last_30_days", startDate = "", endDate = "" } = {}) {
    const window = resolveIstDateRange({ range, startDate, endDate });

    const [
      snapshots,
      periodMetricsRes,
      returningSplitRes,
      dailySeriesRes,
      weeklySeriesRes,
      monthlySeriesRes,
      retentionRes,
      featureEngagementRes,
    ] = await Promise.all([
      this.getOverviewSnapshots(),

      // Period vs Previous Period registrations & active users
      db.query(
        `
        SELECT
          (SELECT COUNT(*)::int FROM users WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date) AS curr_new_users,
          (SELECT COUNT(*)::int FROM users WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $3::date AND $4::date) AS prev_new_users,
          (SELECT COUNT(DISTINCT actor_key)::int FROM user_activity_events WHERE ist_date BETWEEN $1::date AND $2::date) AS curr_active_users,
          (SELECT COUNT(DISTINCT actor_key)::int FROM user_activity_events WHERE ist_date BETWEEN $3::date AND $4::date) AS prev_active_users,
          (SELECT COUNT(DISTINCT actor_key)::int FROM user_activity_events WHERE ist_date BETWEEN $1::date AND $2::date AND is_anonymous = FALSE) AS curr_registered_active,
          (SELECT COUNT(DISTINCT actor_key)::int FROM user_activity_events WHERE ist_date BETWEEN $1::date AND $2::date AND is_anonymous = TRUE) AS curr_anonymous_active,
          (SELECT COUNT(DISTINCT COALESCE(session_id, id::text))::int FROM user_activity_events WHERE ist_date BETWEEN $1::date AND $2::date) AS curr_sessions,
          (SELECT COUNT(DISTINCT COALESCE(session_id, id::text))::int FROM user_activity_events WHERE ist_date BETWEEN $3::date AND $4::date) AS prev_sessions,
          (SELECT COUNT(*)::int FROM user_activity_events WHERE ist_date BETWEEN $1::date AND $2::date) AS curr_events
        `,
        [window.startDate, window.endDate, window.prevStartDate, window.prevEndDate]
      ),

      // Returning vs New Active Users within period
      db.query(
        `
        WITH first_seen AS (
          SELECT actor_key, MIN(ist_date) AS first_date
          FROM user_activity_events
          GROUP BY actor_key
        ),
        period_actors AS (
          SELECT DISTINCT u.actor_key, u.is_anonymous, fs.first_date
          FROM user_activity_events u
          JOIN first_seen fs ON fs.actor_key = u.actor_key
          WHERE u.ist_date BETWEEN $1::date AND $2::date
        )
        SELECT
          COUNT(*) FILTER (WHERE first_date < $1::date)::int AS returning_users,
          COUNT(*) FILTER (WHERE first_date >= $1::date)::int AS new_active_users,
          COUNT(*) FILTER (WHERE first_date < $1::date AND is_anonymous = FALSE)::int AS returning_registered,
          COUNT(*) FILTER (WHERE first_date < $1::date AND is_anonymous = TRUE)::int AS returning_anonymous,
          COUNT(*) FILTER (WHERE first_date >= $1::date AND is_anonymous = FALSE)::int AS new_registered_active,
          COUNT(*) FILTER (WHERE first_date >= $1::date AND is_anonymous = TRUE)::int AS new_anonymous_active
        FROM period_actors
        `,
        [window.startDate, window.endDate]
      ),

      // Daily Series across selected date range (IST)
      db.query(
        `
        WITH days AS (
          SELECT generate_series($1::date, $2::date, interval '1 day')::date AS day
        ),
        first_seen AS (
          SELECT actor_key, MIN(ist_date) AS first_date
          FROM user_activity_events
          GROUP BY actor_key
        )
        SELECT
          to_char(d.day, 'YYYY-MM-DD') AS date,
          (SELECT COUNT(*)::int FROM users u WHERE (u.created_at AT TIME ZONE 'Asia/Kolkata')::date = d.day) AS new_users,
          COALESCE(ev.active_users, 0)::int AS active_users,
          COALESCE(ev.registered_active, 0)::int AS registered_active,
          COALESCE(ev.anonymous_active, 0)::int AS anonymous_active,
          COALESCE(ev.returning_users, 0)::int AS returning_users,
          COALESCE(ev.sessions, 0)::int AS sessions,
          COALESCE(ev.events, 0)::int AS events
        FROM days d
        LEFT JOIN (
          SELECT
            u.ist_date,
            COUNT(DISTINCT u.actor_key)::int AS active_users,
            COUNT(DISTINCT u.actor_key) FILTER (WHERE u.is_anonymous = FALSE)::int AS registered_active,
            COUNT(DISTINCT u.actor_key) FILTER (WHERE u.is_anonymous = TRUE)::int AS anonymous_active,
            COUNT(DISTINCT u.actor_key) FILTER (WHERE fs.first_date < u.ist_date)::int AS returning_users,
            COUNT(DISTINCT COALESCE(u.session_id, u.id::text))::int AS sessions,
            COUNT(*)::int AS events
          FROM user_activity_events u
          JOIN first_seen fs ON fs.actor_key = u.actor_key
          WHERE u.ist_date BETWEEN $1::date AND $2::date
          GROUP BY u.ist_date
        ) ev ON ev.ist_date = d.day
        ORDER BY d.day ASC
        `,
        [window.startDate, window.endDate]
      ),

      // Weekly Series (last 12 IST weeks up to window endDate)
      db.query(
        `
        WITH weeks AS (
          SELECT generate_series(
            date_trunc('week', $1::date - interval '77 days')::date,
            date_trunc('week', $1::date)::date,
            interval '1 week'
          )::date AS week_start
        )
        SELECT
          to_char(w.week_start, 'YYYY-MM-DD') AS week_start,
          (
            SELECT COUNT(*)::int FROM users u
            WHERE (u.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN w.week_start AND (w.week_start + 6)
          ) AS new_users,
          (
            SELECT COUNT(DISTINCT actor_key)::int FROM user_activity_events e
            WHERE e.ist_date BETWEEN w.week_start AND (w.week_start + 6)
          ) AS active_users,
          (
            SELECT COUNT(DISTINCT COALESCE(session_id, id::text))::int FROM user_activity_events e
            WHERE e.ist_date BETWEEN w.week_start AND (w.week_start + 6)
          ) AS sessions
        FROM weeks w
        ORDER BY w.week_start ASC
        `,
        [window.endDate]
      ),

      // Monthly Series (last 6 IST months up to window endDate)
      db.query(
        `
        WITH months AS (
          SELECT generate_series(
            date_trunc('month', $1::date - interval '5 months')::date,
            date_trunc('month', $1::date)::date,
            interval '1 month'
          )::date AS month_start
        )
        SELECT
          to_char(m.month_start, 'YYYY-MM') AS month,
          (
            SELECT COUNT(*)::int FROM users u
            WHERE date_trunc('month', (u.created_at AT TIME ZONE 'Asia/Kolkata')::date) = m.month_start
          ) AS new_users,
          (
            SELECT COUNT(DISTINCT actor_key)::int FROM user_activity_events e
            WHERE date_trunc('month', e.ist_date) = m.month_start
          ) AS active_users,
          (
            SELECT COUNT(DISTINCT COALESCE(session_id, id::text))::int FROM user_activity_events e
            WHERE date_trunc('month', e.ist_date) = m.month_start
          ) AS sessions
        FROM months m
        ORDER BY m.month_start ASC
        `,
        [window.endDate]
      ),

      // Cohort Retention (Day 1, Day 7, Day 30)
      db.query(
        `
        WITH first_seen AS (
          SELECT actor_key, MIN(ist_date) AS cohort_date
          FROM user_activity_events
          GROUP BY actor_key
        )
        SELECT
          COUNT(*) FILTER (WHERE cohort_date <= ($1::date - 1))::int AS d1_cohort_size,
          COUNT(*) FILTER (
            WHERE cohort_date <= ($1::date - 1)
              AND EXISTS (
                SELECT 1 FROM user_activity_events e
                WHERE e.actor_key = fs.actor_key AND e.ist_date = fs.cohort_date + 1
              )
          )::int AS d1_retained,
          COUNT(*) FILTER (WHERE cohort_date <= ($1::date - 7))::int AS d7_cohort_size,
          COUNT(*) FILTER (
            WHERE cohort_date <= ($1::date - 7)
              AND EXISTS (
                SELECT 1 FROM user_activity_events e
                WHERE e.actor_key = fs.actor_key AND e.ist_date BETWEEN fs.cohort_date + 1 AND fs.cohort_date + 7
              )
          )::int AS d7_retained,
          COUNT(*) FILTER (WHERE cohort_date <= ($1::date - 30))::int AS d30_cohort_size,
          COUNT(*) FILTER (
            WHERE cohort_date <= ($1::date - 30)
              AND EXISTS (
                SELECT 1 FROM user_activity_events e
                WHERE e.actor_key = fs.actor_key AND e.ist_date BETWEEN fs.cohort_date + 8 AND fs.cohort_date + 30
              )
          )::int AS d30_retained
        FROM first_seen fs
        `,
        [window.todayIst]
      ),

      // Feature Engagement & Activity Breakdown for selected period
      db.query(
        `
        SELECT
          COALESCE(NULLIF(feature_name, ''), event_type) AS feature_name,
          COUNT(DISTINCT actor_key)::int AS unique_users,
          COUNT(DISTINCT actor_key) FILTER (WHERE is_anonymous = FALSE)::int AS registered_users,
          COUNT(DISTINCT actor_key) FILTER (WHERE is_anonymous = TRUE)::int AS anonymous_users,
          COUNT(*)::int AS total_events
        FROM user_activity_events
        WHERE ist_date BETWEEN $1::date AND $2::date
        GROUP BY 1
        ORDER BY total_events DESC, unique_users DESC
        LIMIT 15
        `,
        [window.startDate, window.endDate]
      ),
    ]);

    const pm = periodMetricsRes.rows[0] || {};
    const retSplit = returningSplitRes.rows[0] || {};
    const coh = retentionRes.rows[0] || {};

    const toRate = (retained, cohortSize) =>
      cohortSize > 0 ? Number(((retained / cohortSize) * 100).toFixed(1)) : 0;

    return {
      window,
      snapshots,
      periodComparison: {
        newUsers: Number(pm.curr_new_users || 0),
        previousNewUsers: Number(pm.prev_new_users || 0),
        userGrowthPercent: computeGrowthPercent(pm.curr_new_users, pm.prev_new_users),
        activeUsers: Number(pm.curr_active_users || 0),
        previousActiveUsers: Number(pm.prev_active_users || 0),
        activeGrowthPercent: computeGrowthPercent(pm.curr_active_users, pm.prev_active_users),
        registeredActive: Number(pm.curr_registered_active || 0),
        anonymousActive: Number(pm.curr_anonymous_active || 0),
        sessions: Number(pm.curr_sessions || 0),
        previousSessions: Number(pm.prev_sessions || 0),
        sessionsGrowthPercent: computeGrowthPercent(pm.curr_sessions, pm.prev_sessions),
        totalEvents: Number(pm.curr_events || 0),
      },
      returningVsNew: {
        returningUsers: Number(retSplit.returning_users || 0),
        newActiveUsers: Number(retSplit.new_active_users || 0),
        returningRegistered: Number(retSplit.returning_registered || 0),
        returningAnonymous: Number(retSplit.returning_anonymous || 0),
        newRegisteredActive: Number(retSplit.new_registered_active || 0),
        newAnonymousActive: Number(retSplit.new_anonymous_active || 0),
      },
      retention: {
        day1: {
          ratePercent: toRate(coh.d1_retained, coh.d1_cohort_size),
          retained: Number(coh.d1_retained || 0),
          cohortSize: Number(coh.d1_cohort_size || 0),
        },
        day7: {
          ratePercent: toRate(coh.d7_retained, coh.d7_cohort_size),
          retained: Number(coh.d7_retained || 0),
          cohortSize: Number(coh.d7_cohort_size || 0),
        },
        day30: {
          ratePercent: toRate(coh.d30_retained, coh.d30_cohort_size),
          retained: Number(coh.d30_retained || 0),
          cohortSize: Number(coh.d30_cohort_size || 0),
        },
      },
      dailySeries: dailySeriesRes.rows,
      weeklySeries: weeklySeriesRes.rows,
      monthlySeries: monthlySeriesRes.rows,
      featureEngagement: featureEngagementRes.rows,
    };
  },
};

export default analyticsService;
