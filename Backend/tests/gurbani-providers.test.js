import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import app from "../src/app.js";
import db from "../src/config/db.js";
import gurbaniService from "../src/services/gurbani.service.js";
import searchService from "../src/services/search.service.js";
import nitnemService from "../src/services/nitnem.service.js";
import gurbaninowService, { GurbaniNowService } from "../src/services/gurbaninow.service.js";
import gurbanisoulService, { GurbaniSoulService } from "../src/services/gurbanisoul.service.js";
import igranthService from "../src/services/igranth.service.js";
import hukamnamaCache from "../src/services/hukamnamaCache.service.js";

const originalFetch = global.fetch;
const originalDbQuery = db.query.bind(db);

beforeEach(() => {
  db.query = async () => ({ rows: [] });
  hukamnamaCache.clearHukamnamaMemoryCache();
});

afterEach(() => {
  global.fetch = originalFetch;
  db.query = originalDbQuery;
  gurbaninowService.cache.cache.clear();
  gurbaninowService.inFlight.clear();
  gurbanisoulService.cache.clear();
  gurbanisoulService.inFlight.clear();
  igranthService.cache.cache.clear();
  igranthService.inFlight.clear();
  hukamnamaCache.clearHukamnamaMemoryCache();
});

describe("Gurbani Provider Architecture (GurbaniNow Primary, iGranth + Gurbani Soul Hukamnama)", () => {
  test("1. Gurbani Reader (getAng) uses GurbaniNow and never calls iGranth", async () => {
    const calledUrls = [];
    global.fetch = async (url) => {
      calledUrls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          pageno: 1,
          source: { id: 1, english: "Sri Guru Granth Sahib Ji" },
          page: [
            {
              line: {
                id: "0NVY",
                gurmukhi: { unicode: "ੴ ਸਤਿ ਨਾਮੁ" },
                translation: { english: { default: "One Universal Creator" } },
              },
            },
          ],
        }),
      };
    };

    const res = await gurbaniService.getAng(1, "G");
    assert.equal(calledUrls.length, 1);
    assert.ok(calledUrls[0].startsWith("https://api.gurbaninow.com/v2/ang/1/1"));
    assert.ok(!calledUrls.some((u) => u.includes("igranth")));
    assert.equal(res.page[0].line.translation.english.source_1, "One Universal Creator");
  });

  test("2. Shabad and Line retrieval use GurbaniNow and never call iGranth", async () => {
    const calledUrls = [];
    global.fetch = async (url) => {
      calledUrls.push(String(url));
      if (String(url).includes("/shabad/")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            shabadinfo: { shabadid: "DMP", pageno: 1 },
            shabad: [
              {
                line: {
                  id: "0NVY",
                  gurmukhi: { unicode: "ੴ ਸਤਿ ਨਾਮੁ" },
                  translation: { english: { default: "One Universal Creator" } },
                },
              },
            ],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          line: {
            id: "0NVY",
            gurmukhi: { unicode: "ੴ ਸਤਿ ਨਾਮੁ" },
            translation: { english: { default: "One Universal Creator" } },
          },
        }),
      };
    };

    const shabad = await gurbaniService.getShabad("DMP");
    const line = await gurbaniService.getLine("0NVY");

    assert.equal(calledUrls.length, 2);
    assert.ok(calledUrls[0].startsWith("https://api.gurbaninow.com/v2/shabad/DMP"));
    assert.ok(calledUrls[1].startsWith("https://api.gurbaninow.com/v2/line/0NVY"));
    assert.ok(!calledUrls.some((u) => u.includes("igranth")));
    assert.equal(shabad.shabad[0].line.shabadid, "DMP");
    assert.equal(line.line.translation.english.source_1, "One Universal Creator");
  });

  test("3. Gurbani Search uses GurbaniNow, maps type=3 cleanly, and never falls back to iGranth", async () => {
    const calledUrls = [];
    global.fetch = async (url) => {
      calledUrls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          count: 1,
          shabads: [
            {
              shabad: {
                id: "L1",
                gurmukhi: { unicode: "ਸਤਿ ਨਾਮੁ" },
                translation: { english: { default: "True Name" } },
              },
            },
          ],
        }),
      };
    };

    const result = await searchService.search("satnam", { type: 3, source: "G", results: 10 });
    assert.equal(calledUrls.length, 1);
    const parsed = new URL(calledUrls[0]);
    assert.equal(parsed.hostname, "api.gurbaninow.com");
    assert.equal(parsed.searchParams.get("searchtype"), "4");
    assert.equal(parsed.searchParams.get("source"), "1");
    assert.equal(result.provider, "gurbaninow");
    assert.equal(result.results[0].line.translation.english.source_1, "True Name");
  });

  test("4. Gurbani Search handles 429 without retrying or calling iGranth", async () => {
    const calledUrls = [];
    global.fetch = async (url) => {
      calledUrls.push(String(url));
      return {
        ok: false,
        status: 429,
        json: async () => ({ error: "Rate limit" }),
      };
    };

    await assert.rejects(
      () => searchService.search("vhg", { type: 0 }),
      (err) => err.statusCode === 429
    );
    assert.equal(calledUrls.length, 1);
    assert.ok(!calledUrls.some((u) => u.includes("igranth")));
  });

  test("5. Nitnem getBani prefers GurbaniNow (/v2/banis) without calling iGranth", async () => {
    const calledUrls = [];
    global.fetch = async (url) => {
      calledUrls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => [{ id: 1, akhar: "jpu jI swihb", unicode: "ਜਪੁ ਜੀ ਸਾਹਿਬ", english: "Jap Ji Sahib" }],
      };
    };

    const res = await nitnemService.getBani();
    assert.equal(calledUrls.length, 1);
    assert.equal(calledUrls[0], "https://api.gurbaninow.com/v2/banis");
    assert.equal(res.banis[0].name, "Jap Ji Sahib");
  });

  test("6. Daily Hukamnama uses iGranth as primary and does NOT call Gurbani Soul or GurbaniNow on success", async () => {
    const calledUrls = [];
    global.fetch = async (url) => {
      calledUrls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          date: { gregorian: { year: 2026, monthno: 12, date: 26 } },
          hukamnamainfo: { pageno: 725 },
          hukamnama: [{ line: { gurmukhi: { unicode: "ਤਿਲੰਗ ਮਹਲਾ ੪ ॥" } } }],
        }),
      };
    };

    const res = await gurbaniService.getHukamnamaToday();
    assert.equal(calledUrls.length, 1);
    assert.ok(calledUrls[0].includes("api.igranth.net/hukamnama/today"));
    assert.ok(!calledUrls.some((u) => u.includes("gurbanisoul") || u.includes("gurbaninow")));
    assert.equal(res.hukamnamainfo.pageno, 725);
  });

  test("7. Daily Hukamnama falls back to Gurbani Soul ONLY when iGranth fails or returns invalid data (never GurbaniNow)", async () => {
    const calledUrls = [];
    global.fetch = async (url) => {
      const s = String(url);
      calledUrls.push(s);
      if (s.includes("igranth")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ error: "Invalid API format." }),
        };
      }
      if (s.includes("api.gurbanisoul.com/v1/hukamnama/today")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            amritsar_date: "2026-12-26",
            status: "published",
            ang: 725,
            raag: "ਤਿਲੰਗ",
            author: "Guru Ram Das Ji",
            attribution: "Gurbani Soul",
            lines: [
              {
                id: 31206,
                ang: 725,
                gurmukhi: "ਤਿਲੰਗ ਮਹਲਾ ੪ ॥",
                translit: "tilang mahalaa",
                is_heading: true,
                is_rahao: false,
              },
            ],
          }),
        };
      }
      throw new Error(`Unexpected URL called: ${s}`);
    };

    const res = await gurbaniService.getHukamnamaToday();
    assert.equal(calledUrls.length, 2);
    assert.ok(calledUrls[0].includes("api.igranth.net/hukamnama/today"));
    assert.equal(calledUrls[1], "https://api.gurbanisoul.com/v1/hukamnama/today");
    assert.ok(!calledUrls.some((u) => u.includes("gurbaninow")));
    assert.equal(res.provider, "gurbanisoul");
    assert.equal(res.hukamnamainfo.pageno, 725);
    assert.equal(res.hukamnama[0].line.gurmukhi.unicode, "ਤਿਲੰਗ ਮਹਲਾ ੪ ॥");
  });

  test("8. Historical Hukamnama uses iGranth primary and Gurbani Soul YYYY-MM-DD fallback", async () => {
    const calledUrls = [];
    global.fetch = async (url) => {
      const s = String(url);
      calledUrls.push(s);
      if (s.includes("igranth")) {
        return { ok: false, status: 502, json: async () => ({}) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          amritsar_date: "2026-12-25",
          ang: 700,
          lines: [{ id: 1, gurmukhi: "ਸੋਰਠਿ ਮਹਲਾ ੫ ॥", translit: "sorath mahalaa 5" }],
        }),
      };
    };

    const res = await gurbaniService.getHukamnamaByDate(2026, 12, 25);
    assert.ok(calledUrls[0].includes("/hukamnama/2026/12/25"));
    assert.equal(calledUrls[1], "https://api.gurbanisoul.com/v1/hukamnama/2026-12-25");
    assert.equal(res.date.gregorian.date, 25);
    assert.equal(res.provider, "gurbanisoul");
  });

  test("9. Invalid GurbaniNow and Gurbani Soul payloads are rejected cleanly", async () => {
    const gn = new GurbaniNowService();
    global.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ error: { message: "Bad query" } }),
    });
    await assert.rejects(() => gn.getAng(1, "G"), (e) => e.statusCode === 502);

    const gs = new GurbaniSoulService();
    global.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ amritsar_date: "2026-12-26", lines: [] }),
    });
    await assert.rejects(() => gs.getHukamnamaToday(), (e) => e.statusCode === 502);
  });

  test("10. In-flight request deduplication coalesces simultaneous identical calls", async () => {
    let fetchCount = 0;
    const gn = new GurbaniNowService();
    global.fetch = async () => {
      fetchCount += 1;
      await new Promise((r) => setTimeout(r, 20));
      return {
        ok: true,
        status: 200,
        json: async () => ({ pageno: 2, page: [] }),
      };
    };

    const [a, b] = await Promise.all([gn.getAng(2, "G"), gn.getAng(2, "G")]);
    assert.equal(fetchCount, 1);
    assert.equal(a.pageno, 2);
    assert.equal(b.pageno, 2);
  });

  test("11. HTTP API contracts remain compatible for Website, Mobile, and Admin", async () => {
    global.fetch = async (url, init) => {
      const s = String(url);
      if (s.startsWith("http://127.0.0.1:")) {
        return originalFetch(url, init);
      }
      if (s.includes("api.gurbaninow.com/v2/ang/")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ pageno: 1, page: [{ line: { id: "0NVY", gurmukhi: { unicode: "ੴ" } } }] }),
        };
      }
      if (s.includes("api.gurbaninow.com/v2/search/")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ count: 1, shabads: [{ shabad: { id: "S1", gurmukhi: { unicode: "ਸਤਿ" } } }] }),
        };
      }
      if (s.includes("api.igranth.net/hukamnama/today")) {
        return { ok: true, status: 200, json: async () => ({ error: "Invalid API format." }) };
      }
      if (s.includes("api.gurbanisoul.com/v1/hukamnama/today")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            amritsar_date: "2026-12-26",
            ang: 725,
            lines: [{ id: 1, gurmukhi: "ਤਿਲੰਗ ਮਹਲਾ ੪ ॥" }],
          }),
        };
      }
      if (s.includes("api.gurbaninow.com/v2/banis")) {
        return { ok: true, status: 200, json: async () => [{ id: 1, english: "Jap Ji Sahib", unicode: "ਜਪੁ ਜੀ ਸਾਹਿਬ" }] };
      }
      throw new Error(`Unexpected upstream call in HTTP contract test: ${s}`);
    };

    const server = http.createServer(app);
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    try {
      const { port } = server.address();
      const base = `http://127.0.0.1:${port}`;

      const angRes = await (await fetch(`${base}/api/v1/gurbani/ang/1/g/G`)).json();
      assert.equal(angRes.success, true);
      assert.equal(angRes.data.pageno, 1);

      const searchRes = await (await fetch(`${base}/api/v1/search/satnam?type=3`)).json();
      assert.equal(searchRes.success, true);
      assert.equal(searchRes.data.results.length, 1);

      const hukRes = await (await fetch(`${base}/api/v1/hukamnama/today`)).json();
      assert.equal(hukRes.success, true);
      assert.equal(hukRes.data.provider, "gurbanisoul");
      assert.equal(hukRes.data.hukamnamainfo.pageno, 725);

      const baniRes = await (await fetch(`${base}/api/v1/nitnem/bani`)).json();
      assert.equal(baniRes.success, true);
      assert.equal(baniRes.data.banis[0].name, "Jap Ji Sahib");
    } finally {
      await new Promise((r) => server.close(r));
    }
  });
});
