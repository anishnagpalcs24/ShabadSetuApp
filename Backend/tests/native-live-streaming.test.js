import test from "node:test";
import assert from "node:assert/strict";
import db from "../src/config/db.js";
import env from "../src/config/env.js";
import {
  buildIceServers,
  buildMediaPath,
  hashPublishCredential,
  liveStreamSessionService,
  timingSafeEqualHex,
  toPublicStreamDto,
} from "../src/services/liveStreamSession.service.js";
import liveStreamService from "../src/services/liveStream.service.js";

const SAMPLE_STREAM_ID = "11111111-2222-4333-8444-555555555555";
const SAMPLE_SESSION_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const SAMPLE_ADMIN = {
  id: "99999999-8888-4777-8666-555555555555",
  email: "admin@shabadsetu.in",
  role: "super_admin",
};

test("buildMediaPath and credential hashing work deterministically", () => {
  const path = buildMediaPath(SAMPLE_STREAM_ID);
  assert.equal(path, `shabadsetu/live/${SAMPLE_STREAM_ID}`);

  const h1 = hashPublishCredential("ss_rtmp_secret_123");
  const h2 = hashPublishCredential("ss_rtmp_secret_123");
  const h3 = hashPublishCredential("ss_rtmp_other");
  assert.equal(h1.length, 64);
  assert.equal(timingSafeEqualHex(h1, h2), true);
  assert.equal(timingSafeEqualHex(h1, h3), false);
  assert.equal(timingSafeEqualHex(h1, "not-hex"), false);
});

test("toPublicStreamDto strictly excludes private credentials and internal fields", () => {
  const dto = toPublicStreamDto({
    id: SAMPLE_STREAM_ID,
    title: "Evening Rehras Kirtan",
    description: "Live from Darbar Hall",
    source_type: "rtmp",
    playback_protocol: "hls",
    playback_url: "https://stream.shabadsetu.in/hls/shabadsetu/live/123/index.m3u8",
    media_path: `shabadsetu/live/${SAMPLE_STREAM_ID}`,
    credential_hash: "should_never_leak",
    streamKey: "secret_key",
    publishToken: "secret_token",
    active_session_id: SAMPLE_SESSION_ID,
    status: "live",
    is_featured: true,
  });

  assert.equal(dto.source_type, "rtmp");
  assert.equal(dto.playback_protocol, "hls");
  assert.equal(dto.credential_hash, undefined);
  assert.equal(dto.streamKey, undefined);
  assert.equal(dto.publishToken, undefined);
  assert.equal(dto.media_path, undefined);
  assert.equal(dto.active_session_id, undefined);
});

test("buildIceServers includes STUN and optional TURN configuration", () => {
  const prevTurn = env.TURN_SERVER_URLS;
  const prevUser = env.TURN_SERVER_USERNAME;
  const prevCred = env.TURN_SERVER_CREDENTIAL;

  env.TURN_SERVER_URLS = "turn:turn.shabadsetu.in:3478";
  env.TURN_SERVER_USERNAME = "turnuser";
  env.TURN_SERVER_CREDENTIAL = "turnpass";
  try {
    const servers = buildIceServers();
    assert.ok(servers.length >= 2);
    const turn = servers.find((s) => String(s.urls).includes("turn:"));
    assert.equal(turn.username, "turnuser");
    assert.equal(turn.credential, "turnpass");
  } finally {
    env.TURN_SERVER_URLS = prevTurn;
    env.TURN_SERVER_USERNAME = prevUser;
    env.TURN_SERVER_CREDENTIAL = prevCred;
  }
});

test("createStream never marks native WebRTC/RTMP stream LIVE directly", async () => {
  const origQuery = db.query;
  const queries = [];
  db.query = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes("INSERT INTO live_streams")) {
      return {
        rows: [
          {
            id: SAMPLE_STREAM_ID,
            title: params[0],
            description: params[1],
            source_type: params[2],
            playback_protocol: params[3],
            playback_url: params[4],
            status: params[9],
            is_featured: true,
          },
        ],
      };
    }
    if (sql.includes("UPDATE live_streams")) {
      return {
        rows: [
          {
            id: SAMPLE_STREAM_ID,
            title: "Morning Asa Ki Vaar",
            source_type: "webrtc",
            playback_protocol: "hls",
            media_path: params[1],
            playback_url: params[2],
            status: "starting",
            is_featured: true,
          },
        ],
      };
    }
    return { rows: [] };
  };

  try {
    const res = await liveStreamService.createStream(
      {
        title: "Morning Asa Ki Vaar",
        sourceType: "webrtc",
        status: "live", // Admin tried to pass live directly
      },
      { admin: SAMPLE_ADMIN }
    );
    assert.equal(res.stream.status, "starting");
    assert.equal(res.stream.source_type, "webrtc");
    assert.equal(res.stream.playback_protocol, "hls");
    assert.equal(res.notificationDispatch, null);
  } finally {
    db.query = origQuery;
  }
});

test("verifyMediaMtxAuth blocks admin actions and verifies hashed publish tokens", async () => {
  const origQuery = db.query;
  const validToken = "ss_whip_valid_test_token_1234567890";
  const validHash = hashPublishCredential(validToken);

  db.query = async (sql) => {
    if (sql.includes("FROM live_stream_sessions")) {
      return {
        rows: [
          {
            id: SAMPLE_SESSION_ID,
            stream_id: SAMPLE_STREAM_ID,
            credential_hash: validHash,
            session_status: "starting",
            expires_at: new Date(Date.now() + 60_000).toISOString(),
          },
        ],
      };
    }
    if (sql.includes("FROM live_streams")) {
      return { rows: [{ id: SAMPLE_STREAM_ID, status: "live" }] };
    }
    return { rows: [] };
  };

  try {
    // Forbidden MediaMTX internal actions
    for (const action of ["api", "metrics", "pprof", "playback"]) {
      const denied = await liveStreamSessionService.verifyMediaMtxAuth({
        action,
        path: `shabadsetu/live/${SAMPLE_STREAM_ID}`,
      });
      assert.equal(denied.allowed, false);
      assert.equal(denied.statusCode, 403);
    }

    // Missing token
    const missing = await liveStreamSessionService.verifyMediaMtxAuth({
      action: "publish",
      path: `shabadsetu/live/${SAMPLE_STREAM_ID}`,
    });
    assert.equal(missing.allowed, false);
    assert.equal(missing.statusCode, 401);

    // Wrong token
    const wrong = await liveStreamSessionService.verifyMediaMtxAuth({
      action: "publish",
      path: `shabadsetu/live/${SAMPLE_STREAM_ID}`,
      query: "token=ss_whip_wrong_token",
    });
    assert.equal(wrong.allowed, false);
    assert.equal(wrong.statusCode, 401);

    // Valid token via query string
    const ok = await liveStreamSessionService.verifyMediaMtxAuth({
      action: "publish",
      path: `shabadsetu/live/${SAMPLE_STREAM_ID}`,
      query: `token=${validToken}`,
      ip: "203.0.113.10",
    });
    assert.equal(ok.allowed, true);
    assert.equal(ok.statusCode, 200);

    // Public read on active stream
    const readOk = await liveStreamSessionService.verifyMediaMtxAuth({
      action: "read",
      path: `shabadsetu/live/${SAMPLE_STREAM_ID}`,
    });
    assert.equal(readOk.allowed, true);
  } finally {
    db.query = origQuery;
  }
});

test("handleMediaMtxEvent verifies secret and transitions stream status truthfully", async () => {
  const origQuery = db.query;
  const prevSecret = env.MEDIAMTX_WEBHOOK_SECRET;
  env.MEDIAMTX_WEBHOOK_SECRET = "test_webhook_secret_at_least_32_characters_long";

  let currentStatus = "starting";
  let liveNotified = false;
  let endExpired = false;

  db.query = async (sql, params) => {
    if (sql.includes("SELECT * FROM live_streams")) {
      return {
        rows: [
          {
            id: SAMPLE_STREAM_ID,
            title: "Test Live Kirtan",
            source_type: "rtmp",
            playback_protocol: "hls",
            media_path: `shabadsetu/live/${SAMPLE_STREAM_ID}`,
            status: currentStatus,
          },
        ],
      };
    }
    if (sql.includes("UPDATE live_streams") && sql.includes("status = 'live'")) {
      currentStatus = "live";
      return {
        rows: [{ id: SAMPLE_STREAM_ID, title: "Test Live Kirtan", source_type: "rtmp", status: "live" }],
      };
    }
    if (sql.includes("SELECT id FROM live_stream_sessions")) {
      return { rows: [{ id: SAMPLE_SESSION_ID }] };
    }
    if (sql.includes("UPDATE live_streams") && sql.includes("SET status = $2")) {
      currentStatus = params[1];
      return {
        rows: [{ id: SAMPLE_STREAM_ID, title: "Test Live Kirtan", source_type: "rtmp", status: currentStatus }],
      };
    }
    if (sql.includes("status = 'failed'")) {
      currentStatus = "failed";
      return { rows: [] };
    }
    return { rows: [] };
  };

  try {
    // Reject bad secret
    await assert.rejects(
      () =>
        liveStreamSessionService.handleMediaMtxEvent(
          { event: "ready", path: `shabadsetu/live/${SAMPLE_STREAM_ID}` },
          { providedSecret: "wrong_secret" }
        ),
      /Unauthorized/
    );

    // Confirm LIVE on ready event
    const liveRes = await liveStreamSessionService.handleMediaMtxEvent(
      { event: "ready", path: `shabadsetu/live/${SAMPLE_STREAM_ID}` },
      {
        providedSecret: env.MEDIAMTX_WEBHOOK_SECRET,
        onStreamWentLive: async () => {
          liveNotified = true;
        },
      }
    );
    assert.equal(liveRes.status, "live");
    assert.equal(liveNotified, true);

    // Transition to reconnecting on unexpected disconnect while session unexpired
    const reconnRes = await liveStreamSessionService.handleMediaMtxEvent(
      { event: "not_ready", path: `shabadsetu/live/${SAMPLE_STREAM_ID}` },
      { providedSecret: env.MEDIAMTX_WEBHOOK_SECRET }
    );
    assert.equal(reconnRes.status, "reconnecting");

    // Transition to failed on error
    const failRes = await liveStreamSessionService.handleMediaMtxEvent(
      { event: "error", path: `shabadsetu/live/${SAMPLE_STREAM_ID}`, reason: "Codec error" },
      {
        providedSecret: env.MEDIAMTX_WEBHOOK_SECRET,
        onStreamEnded: async () => {
          endExpired = true;
        },
      }
    );
    assert.equal(failRes.status, "failed");
    assert.equal(endExpired, true);
  } finally {
    db.query = origQuery;
    env.MEDIAMTX_WEBHOOK_SECRET = prevSecret;
  }
});

test("issuePublishingSession atomically revokes old session, hashes secret, and updates active_session_id", async () => {
  const origQuery = db.query;
  const origWithTx = db.withTransaction;
  const txSteps = [];
  let insertedHash = null;

  db.query = async (sql) => {
    if (sql.includes("SELECT * FROM live_streams")) {
      return {
        rows: [
          {
            id: SAMPLE_STREAM_ID,
            title: "Samagam Live",
            source_type: "rtmp",
            media_path: null,
            status: "scheduled",
          },
        ],
      };
    }
    return { rows: [] };
  };

  db.withTransaction = async (cb) => {
    const client = {
      query: async (sql, params) => {
        if (sql.includes("UPDATE live_stream_sessions")) {
          txSteps.push("revoke_old");
          return { rows: [] };
        }
        if (sql.includes("INSERT INTO live_stream_sessions")) {
          txSteps.push("insert_new");
          insertedHash = params[3];
          return {
            rows: [
              {
                id: SAMPLE_SESSION_ID,
                stream_id: SAMPLE_STREAM_ID,
                source_type: params[1],
                media_path: params[2],
                credential_hash: params[3],
                credential_prefix: params[4],
                session_status: "starting",
                expires_at: params[6],
                created_at: new Date().toISOString(),
              },
            ],
          };
        }
        if (sql.includes("UPDATE live_streams")) {
          txSteps.push("update_stream");
          return {
            rows: [
              {
                id: SAMPLE_STREAM_ID,
                source_type: params[1],
                media_path: params[2],
                playback_protocol: "hls",
                playback_url: params[3],
                status: "starting",
                active_session_id: params[4],
              },
            ],
          };
        }
        return { rows: [] };
      },
    };
    return cb(client);
  };

  try {
    const result = await liveStreamSessionService.issuePublishingSession(
      SAMPLE_STREAM_ID,
      { admin: SAMPLE_ADMIN, requestedSourceType: "rtmp" }
    );
    assert.deepEqual(txSteps, ["revoke_old", "insert_new", "update_stream"]);
    assert.equal(result.stream.status, "starting");
    assert.equal(result.stream.active_session_id, SAMPLE_SESSION_ID);
    assert.equal(result.session.credential_hash, undefined);
    assert.ok(result.publishConfig.streamKey.includes("?token=ss_rtmp_"));
    const rawToken = result.publishConfig.streamKey.split("?token=")[1];
    assert.equal(insertedHash, hashPublishCredential(rawToken));
  } finally {
    db.query = origQuery;
    db.withTransaction = origWithTx;
  }
});

test("migration 012 defines additive up and clean down SQL without dropping live_streams", async () => {
  const mig = await import("../migrations/012_native_live_streaming.js");
  assert.equal(typeof mig.up, "function");
  assert.equal(typeof mig.down, "function");

  let upSql = "";
  let downSql = "";
  mig.up({ sql: (s) => { upSql += s; } });
  mig.down({ sql: (s) => { downSql += s; } });

  assert.match(upSql, /ADD COLUMN IF NOT EXISTS source_type/);
  assert.match(upSql, /ADD COLUMN IF NOT EXISTS media_path/);
  assert.match(upSql, /ADD COLUMN IF NOT EXISTS playback_url/);
  assert.match(upSql, /ADD COLUMN IF NOT EXISTS playback_protocol/);
  assert.match(upSql, /ADD COLUMN IF NOT EXISTS last_publisher_seen_at/);
  assert.match(upSql, /ADD COLUMN IF NOT EXISTS error_reason/);
  assert.match(upSql, /ADD COLUMN IF NOT EXISTS active_session_id/);
  assert.match(upSql, /chk_live_streams_source_type/);
  assert.match(upSql, /chk_live_streams_playback_protocol/);
  assert.match(upSql, /chk_live_streams_status/);
  assert.match(upSql, /fk_live_streams_active_session/);
  assert.match(upSql, /idx_live_stream_sessions_one_active/);
  assert.match(upSql, /CREATE TABLE IF NOT EXISTS live_stream_sessions/);
  assert.doesNotMatch(upSql, /DROP TABLE/i);
  assert.doesNotMatch(upSql, /DELETE FROM/i);
  assert.match(downSql, /DROP CONSTRAINT IF EXISTS fk_live_streams_active_session/);
});
