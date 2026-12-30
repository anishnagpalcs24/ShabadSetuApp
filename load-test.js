/**
 * ShabadSetu — Grafana k6 Load Testing Script
 *
 * Models traffic for ~100,000 total users (5,000–10,000 concurrent VUs)
 * against the ShabadSetu Shared Backend API (/api/v1).
 *
 * SAFETY:
 *   - Default target is http://localhost:3000/api/v1 (safe local smoke test).
 *   - NEVER run the 5,000–10,000 VU cloud profile directly against production
 *     without explicit approval, staging isolation, and upstream API caching.
 *   - Local rate-limit note: Backend/src/middleware/rate-limiter.js enforces
 *     apiLimiter (120 req/min/IP), authLimiter (20 req/15m/IP), and
 *     analytics trackLimiter (120 req/min/IP). Running >120 req/min from a
 *     single IP (localhost) will legitimately trigger HTTP 429 responses.
 *     This script tracks 429s separately in `rate_limited_429_rate`.
 *
 * Quick local smoke test (default: 20 VUs / 30s):
 *   k6 run load-test.js
 *
 * Authenticated local smoke test (logs in ONCE in setup()):
 *   k6 run -e BASE_URL=http://localhost:3000/api/v1 -e TEST_EMAIL=you@example.com -e TEST_PASSWORD=yourpass load-test.js
 *
 * Pure read-only smoke test (no analytics/DB writes):
 *   k6 run -e ENABLE_ANALYTICS_WRITES=false -e ENABLE_LIBRARY_WRITES=false load-test.js
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// -----------------------------------------------------------------------------
// Configuration (override via `k6 run -e KEY=VALUE load-test.js`)
// -----------------------------------------------------------------------------
const BASE_URL = (__ENV.BASE_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, '');
const TEST_EMAIL = __ENV.TEST_EMAIL || '';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || '';
const PRESET_ACCESS_TOKEN = __ENV.ACCESS_TOKEN || '';

const ENABLE_ANALYTICS_WRITES = (__ENV.ENABLE_ANALYTICS_WRITES || 'true').toLowerCase() === 'true';
const ENABLE_LIBRARY_WRITES = (__ENV.ENABLE_LIBRARY_WRITES || 'true').toLowerCase() === 'true';
// Disabled by default so load tests never flood the Admin Portal support-ticket inbox
const ENABLE_FEEDBACK_WRITES = (__ENV.ENABLE_FEEDBACK_WRITES || 'false').toLowerCase() === 'true';

// -----------------------------------------------------------------------------
// Realistic Sample Data
// -----------------------------------------------------------------------------
const BANI_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
const AUDIO_SLUGS = [
  'japji-sahib',
  'jaap-sahib',
  'tav-prasad-savaiye',
  'chaupai-sahib',
  'anand-sahib',
  'rehras-sahib',
  'kirtan-sohila',
  'sukhmani-sahib',
  'mool-mantar',
];
const SEARCH_QUERIES = [
  { q: 'Waheguru', type: 3 },
  { q: 'Creator', type: 3 },
  { q: 'peace', type: 3 },
  { q: 'nanak', type: 3 },
  { q: 'ਸਤਿ', type: 0 },
  { q: 'ਗੁਰੁ', type: 2 },
];
const FEATURE_NAMES = ['home', 'reader', 'nitnem', 'sundargutka', 'hukamnama', 'audio', 'search'];

// -----------------------------------------------------------------------------
// Custom Metrics
// -----------------------------------------------------------------------------
const apiErrorRate = new Rate('api_error_rate');
const rateLimited429Count = new Counter('rate_limited_429_total');
const rateLimited429Rate = new Rate('rate_limited_429_rate');
const server5xxCount = new Counter('server_5xx_total');

const hukamnamaTrend = new Trend('endpoint_hukamnama_ms', true);
const angReaderTrend = new Trend('endpoint_ang_reader_ms', true);
const searchTrend = new Trend('endpoint_search_ms', true);
const baniTrend = new Trend('endpoint_bani_ms', true);
const audioTrend = new Trend('endpoint_audio_ms', true);
const notificationsTrend = new Trend('endpoint_notifications_ms', true);
const analyticsTrend = new Trend('endpoint_analytics_ms', true);

// -----------------------------------------------------------------------------
// Staged Ramping Options & Thresholds
// -----------------------------------------------------------------------------
export const options = {
  // ACTIVE: Safe local smoke test (20 VUs for 30s)
  stages: [
    { duration: '5s', target: 20 },  // Ramp up to 20 VUs
    { duration: '20s', target: 20 }, // Hold steady at 20 VUs
    { duration: '5s', target: 0 },   // Ramp down cleanly
  ],

  // ---------------------------------------------------------------------------
  // FULL-SCALE CLOUD / STAGING TEST — 100,000 Total Users (5,000–10,000 VUs)
  // Uncomment ONLY on an isolated staging environment or Grafana k6 Cloud
  // with distributed load generators, Redis/CDN caching, and raised rate limits.
  // ---------------------------------------------------------------------------
  // stages: [
  //   { duration: '2m', target: 500 },    // Warm-up & cache priming
  //   { duration: '3m', target: 2000 },   // Normal morning Nitnem / Hukamnama load
  //   { duration: '5m', target: 5000 },   // Sustained peak (5,000 concurrent VUs)
  //   { duration: '3m', target: 5000 },   // Hold 5,000 VUs steady
  //   { duration: '2m', target: 7500 },   // Gurpurab / Amritvela spike test
  //   { duration: '2m', target: 10000 },  // Extreme burst (10,000 concurrent VUs)
  //   { duration: '3m', target: 10000 },  // Hold burst
  //   { duration: '3m', target: 0 },      // Graceful cooldown & recovery check
  // ],
  //
  // cloud: {
  //   projectID: Number(__ENV.K6_CLOUD_PROJECT_ID) || 0,
  //   name: 'ShabadSetu 100k Users (5k-10k Concurrent VUs)',
  //   distribution: {
  //     'amazon:in:mumbai': { loadZone: 'amazon:in:mumbai', percent: 70 },
  //     'amazon:gb:london': { loadZone: 'amazon:gb:london', percent: 15 },
  //     'amazon:us:ashburn': { loadZone: 'amazon:us:ashburn', percent: 15 },
  //   },
  // },

  thresholds: {
    // Primary SLOs
    http_req_duration: ['p(95)<500', 'p(99)<1200'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],

    // Custom error & rate-limit tracking
    api_error_rate: ['rate<0.01'],
    rate_limited_429_rate: ['rate<0.05'],

    // Per-endpoint latency budgets (read-heavy Gurbani APIs)
    endpoint_hukamnama_ms: ['p(95)<600'],
    endpoint_bani_ms: ['p(95)<500'],
    endpoint_audio_ms: ['p(95)<500'],
    endpoint_ang_reader_ms: ['p(95)<800'],
    endpoint_search_ms: ['p(95)<900'],
    endpoint_notifications_ms: ['p(95)<500'],
    endpoint_analytics_ms: ['p(95)<500'],
  },

  // Prevent accidentally reusing stale TLS/connections across different tests
  discardResponseBodies: false,
  userAgent: 'ShabadSetu-k6-LoadTest/1.0',
};

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomThinkTime(minSec = 1, maxSec = 3) {
  sleep(minSec + Math.random() * (maxSec - minSec));
}

function buildDeviceId(vu) {
  // Valid deterministic pseudo-UUIDv4 per virtual user
  const vuHex = String(vu).padStart(12, '0').slice(-12);
  return `11111111-2222-4333-8444-${vuHex}`;
}

function buildHeaders(token = '', extra = {}) {
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...extra,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function safeJson(res) {
  try {
    return res.json();
  } catch {
    return null;
  }
}

function recordOutcome(res, trend, endpointName, expectedStatuses = [200]) {
  if (trend) {
    trend.add(res.timings.duration);
  }
  const is429 = res.status === 429;
  const is5xx = res.status >= 500;
  const ok = expectedStatuses.includes(res.status);

  rateLimited429Rate.add(is429);
  if (is429) rateLimited429Count.add(1);
  if (is5xx) server5xxCount.add(1);
  apiErrorRate.add(!ok);

  const checksOk = check(res, {
    [`${endpointName}: status in [${expectedStatuses.join(',')}]`]: (r) =>
      expectedStatuses.includes(r.status),
  });

  return checksOk && ok;
}

// -----------------------------------------------------------------------------
// Setup: Verify health & log in ONCE to respect authLimiter (20 req/15m/IP)
// -----------------------------------------------------------------------------
export function setup() {
  const healthRes = http.get(`${BASE_URL}/health`, {
    headers: buildHeaders(),
    tags: { endpoint: 'health' },
    timeout: '10s',
  });

  const healthOk = check(healthRes, {
    'setup health: status is 200': (r) => r.status === 200,
    'setup health: database connected': (r) => {
      const body = safeJson(r);
      return body?.data?.database === 'connected';
    },
  });

  if (!healthOk) {
    console.warn(
      `[setup] Health check returned HTTP ${healthRes.status}. Verify server & DB before load testing: ${BASE_URL}/health`
    );
  }

  let accessToken = PRESET_ACCESS_TOKEN;

  if (!accessToken && TEST_EMAIL && TEST_PASSWORD) {
    const loginRes = http.post(
      `${BASE_URL}/auth/login`,
      JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
      {
        headers: buildHeaders(),
        tags: { endpoint: 'auth_login' },
        timeout: '10s',
      }
    );

    const loginBody = safeJson(loginRes);
    const gotToken = check(loginRes, {
      'setup login: status is 200': (r) => r.status === 200,
      'setup login: accessToken present': () => Boolean(loginBody?.data?.accessToken),
    });

    if (gotToken) {
      accessToken = loginBody.data.accessToken;
    } else {
      console.warn(
        `[setup] Login failed (HTTP ${loginRes.status}). Authenticated write steps will be skipped.`
      );
    }
  }

  return { accessToken };
}

// -----------------------------------------------------------------------------
// User Journeys (Weighted distribution mirroring real ShabadSetu traffic)
//   55% — Reader & Daily Nitnem / Hukamnama
//   25% — Search, Audio Paath & Live Streams
//   20% — Notifications, Published Content & Authenticated Library Actions
// -----------------------------------------------------------------------------
function journeyReaderAndNitnem(token, deviceId, sessionId) {
  group('Journey 1: Daily Hukamnama, Nitnem & Gurbani Reader', () => {
    const headers = buildHeaders(token);

    // 1. Daily Hukamnama (primary morning traffic spike)
    const hukamRes = http.get(`${BASE_URL}/hukamnama/today`, {
      headers,
      tags: { endpoint: 'hukamnama' },
      timeout: '10s',
    });
    recordOutcome(hukamRes, hukamnamaTrend, 'hukamnama/today', [200]);
    randomThinkTime(1, 2.5);

    // 2. Browse Nitnem list and open a Bani (Japji Sahib..Sidh Gosht)
    const listRes = http.get(`${BASE_URL}/nitnem/bani`, {
      headers,
      tags: { endpoint: 'nitnem_list' },
      timeout: '10s',
    });
    recordOutcome(listRes, baniTrend, 'nitnem/bani', [200]);

    const baniId = pickRandom(BANI_IDS);
    const baniRes = http.get(`${BASE_URL}/nitnem/bani/${baniId}`, {
      headers,
      tags: { endpoint: 'nitnem_bani' },
      timeout: '10s',
    });
    recordOutcome(baniRes, baniTrend, `nitnem/bani/${baniId}`, [200]);
    randomThinkTime(1.5, 3.5);

    // 3. Open an Ang in Sri Guru Granth Sahib Ji Reader (1–1430)
    const ang = randomInt(1, 1430);
    const angRes = http.get(`${BASE_URL}/gurbani/ang/${ang}`, {
      headers,
      tags: { endpoint: 'ang_reader' },
      timeout: '12s',
    });
    recordOutcome(angRes, angReaderTrend, 'gurbani/ang', [200]);

    // 4. Optional mobile heartbeat / reading telemetry write
    if (ENABLE_ANALYTICS_WRITES) {
      const hbRes = http.post(
        `${BASE_URL}/analytics/heartbeat`,
        JSON.stringify({
          deviceId,
          sessionId,
          eventType: 'heartbeat',
          featureName: 'reader',
          platform: 'android',
          appVersion: '1.0.0',
        }),
        {
          headers,
          tags: { endpoint: 'analytics_heartbeat' },
          timeout: '10s',
        }
      );
      recordOutcome(hbRes, analyticsTrend, 'analytics/heartbeat', [200, 201]);
    }
  });
}

function journeySearchAndAudio(token, deviceId, sessionId) {
  group('Journey 2: Gurbani Search, Audio Paath & Live Streams', () => {
    const headers = buildHeaders(token);

    // 1. Audio catalog + track detail
    const catalogRes = http.get(`${BASE_URL}/audio`, {
      headers,
      tags: { endpoint: 'audio_catalog' },
      timeout: '10s',
    });
    recordOutcome(catalogRes, audioTrend, 'audio', [200]);

    const slug = pickRandom(AUDIO_SLUGS);
    const trackRes = http.get(`${BASE_URL}/audio/${slug}`, {
      headers,
      tags: { endpoint: 'audio_detail' },
      timeout: '10s',
    });
    recordOutcome(trackRes, audioTrend, 'audio/slug', [200, 404]);
    randomThinkTime(1, 2.5);

    // 2. Gurbani Search (English + Gurmukhi queries)
    const sample = pickRandom(SEARCH_QUERIES);
    const encodedQuery = encodeURIComponent(sample.q);
    const searchRes = http.get(
      `${BASE_URL}/search/${encodedQuery}?searchtype=${sample.type}&results=20&skip=0`,
      {
        headers,
        tags: { endpoint: 'search' },
        timeout: '12s',
      }
    );
    recordOutcome(searchRes, searchTrend, 'search', [200]);
    randomThinkTime(1, 2);

    // 3. Active Live Streams check
    const liveRes = http.get(`${BASE_URL}/live-streams/active`, {
      headers,
      tags: { endpoint: 'live_streams' },
      timeout: '10s',
    });
    recordOutcome(liveRes, null, 'live-streams/active', [200]);

    // 4. Optional analytics event
    if (ENABLE_ANALYTICS_WRITES) {
      const evRes = http.post(
        `${BASE_URL}/analytics/track`,
        JSON.stringify({
          deviceId,
          sessionId,
          eventType: 'search',
          featureName: pickRandom(FEATURE_NAMES),
          platform: 'android',
          appVersion: '1.0.0',
        }),
        {
          headers,
          tags: { endpoint: 'analytics_track' },
          timeout: '10s',
        }
      );
      recordOutcome(evRes, analyticsTrend, 'analytics/track', [200, 201]);
    }
  });
}

function journeyNotificationsAndActions(token, deviceId, sessionId) {
  group('Journey 3: Notifications, Content & Authenticated Actions', () => {
    const headers = buildHeaders(token);

    // 1. In-App Notifications inbox fetch
    const notifRes = http.get(
      `${BASE_URL}/notifications?deviceId=${encodeURIComponent(deviceId)}&limit=20`,
      {
        headers,
        tags: { endpoint: 'notifications' },
        timeout: '10s',
      }
    );
    recordOutcome(notifRes, notificationsTrend, 'notifications', [200]);

    // 2. Published dynamic app content
    const contentRes = http.get(`${BASE_URL}/content/published`, {
      headers,
      tags: { endpoint: 'content_published' },
      timeout: '10s',
    });
    recordOutcome(contentRes, null, 'content/published', [200]);
    randomThinkTime(0.8, 2);

    // 3. Authenticated User Library actions (requires TEST_EMAIL/PASSWORD or ACCESS_TOKEN)
    if (token) {
      const profileRes = http.get(`${BASE_URL}/users/profile`, {
        headers,
        tags: { endpoint: 'user_profile' },
        timeout: '10s',
      });
      recordOutcome(profileRes, null, 'users/profile', [200]);

      const bookmarksRes = http.get(`${BASE_URL}/users/bookmarks`, {
        headers,
        tags: { endpoint: 'user_bookmarks' },
        timeout: '10s',
      });
      recordOutcome(bookmarksRes, null, 'users/bookmarks', [200]);

      if (ENABLE_LIBRARY_WRITES) {
        // Save Sehaj Paath / Reader progress
        const ang = randomInt(1, 1430);
        const progressRes = http.post(
          `${BASE_URL}/users/progress`,
          JSON.stringify({
            source: 'G',
            currentPage: ang,
            totalPages: 1430,
          }),
          {
            headers,
            tags: { endpoint: 'user_progress_write' },
            timeout: '10s',
          }
        );
        recordOutcome(progressRes, null, 'POST users/progress', [200, 201]);

        // Self-cleaning bookmark create -> delete round-trip
        const createBmRes = http.post(
          `${BASE_URL}/users/bookmarks`,
          JSON.stringify({
            type: 'ang',
            source: 'G',
            pageNumber: ang,
            title: `k6 Load Test Ang ${ang}`,
          }),
          {
            headers,
            tags: { endpoint: 'user_bookmark_create' },
            timeout: '10s',
          }
        );
        const created = recordOutcome(createBmRes, null, 'POST users/bookmarks', [200, 201]);
        const bookmarkId = created ? safeJson(createBmRes)?.data?.bookmark?.id : null;
        if (bookmarkId) {
          const delRes = http.del(`${BASE_URL}/users/bookmarks/${bookmarkId}`, null, {
            headers,
            tags: { endpoint: 'user_bookmark_delete' },
            timeout: '10s',
          });
          recordOutcome(delRes, null, 'DELETE users/bookmarks', [200]);
        }
      }
    } else if (ENABLE_ANALYTICS_WRITES) {
      // Guest fallback write action
      const appOpenRes = http.post(
        `${BASE_URL}/analytics/track`,
        JSON.stringify({
          deviceId,
          sessionId,
          eventType: 'app_open',
          featureName: 'home',
          platform: 'android',
          appVersion: '1.0.0',
        }),
        {
          headers,
          tags: { endpoint: 'analytics_track' },
          timeout: '10s',
        }
      );
      recordOutcome(appOpenRes, analyticsTrend, 'analytics/track (guest)', [200, 201]);
    }

    // 4. Optional feedback form submission (off by default to protect admin inbox)
    if (ENABLE_FEEDBACK_WRITES) {
      const fbRes = http.post(
        `${BASE_URL}/feedback`,
        JSON.stringify({
          deviceId,
          category: 'feedback',
          subject: 'k6 load test probe',
          message: 'Automated load test submission — safe to delete.',
          appVersion: '1.0.0',
        }),
        {
          headers,
          tags: { endpoint: 'feedback_submit' },
          timeout: '10s',
        }
      );
      recordOutcome(fbRes, null, 'POST feedback', [200, 201]);
    }
  });
}

// -----------------------------------------------------------------------------
// Default VU Entrypoint
// -----------------------------------------------------------------------------
export default function (data) {
  const token = data?.accessToken || '';
  const deviceId = buildDeviceId(__VU);
  const sessionId = `k6-${__VU}-${__ITER}`;

  const roll = Math.random();
  if (roll < 0.55) {
    journeyReaderAndNitnem(token, deviceId, sessionId);
  } else if (roll < 0.8) {
    journeySearchAndAudio(token, deviceId, sessionId);
  } else {
    journeyNotificationsAndActions(token, deviceId, sessionId);
  }

  // Realistic pause between user journeys (prevents tight machine-gun loops)
  randomThinkTime(2, 5);
}

// -----------------------------------------------------------------------------
// Cleanup / Summary Hook
// -----------------------------------------------------------------------------
export function teardown(data) {
  if (data?.accessToken && TEST_EMAIL && TEST_PASSWORD) {
    http.post(`${BASE_URL}/auth/logout`, null, {
      headers: buildHeaders(data.accessToken),
      timeout: '5s',
    });
  }
}
