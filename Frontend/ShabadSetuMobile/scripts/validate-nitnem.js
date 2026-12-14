const fs = require('node:fs');
const path = require('node:path');

const NITNEM_DIR = path.resolve(__dirname, '../src/data/nitnem');

const EXPECTED_COUNTS = {
  1: 385,
  2: 801,
  3: 43,
  4: 103,
  5: 210,
  6: 339,
  7: 54,
  8: 2027,
  9: 734,
  10: 103,
  11: 18,
  12: 117,
  13: 301,
  14: 63,
  15: 27,
  16: 129,
  17: 406,
};

let allPassed = true;

for (let id = 1; id <= 17; id += 1) {
  const filePath = path.join(NITNEM_DIR, `bani_${id}.json`);
  if (!fs.existsSync(filePath)) {
    console.error(`FAIL: Missing bani_${id}.json`);
    allPassed = false;
    continue;
  }

  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const lines = Array.isArray(parsed.bani) ? parsed.bani : [];
  const seenIds = new Set();
  let duplicates = 0;
  let emptyGurmukhi = 0;

  for (const item of lines) {
    const line = item.line || item;
    if (line.id) {
      if (seenIds.has(line.id)) {
        duplicates += 1;
      }
      seenIds.add(line.id);
    }
    const text = line.gurmukhi?.unicode || '';
    if (!text.trim()) {
      emptyGurmukhi += 1;
    }
  }

  const expected = EXPECTED_COUNTS[id];
  const passed =
    lines.length >= expected && duplicates === 0 && emptyGurmukhi === 0;
  if (!passed) {
    allPassed = false;
  }

  console.log(
    `Bani ${String(id).padStart(2, '0')} (${parsed.baniinfo?.name || 'Unknown'}): ` +
      `${lines.length}/${expected} lines, ${duplicates} duplicates, ${emptyGurmukhi} empty => ${passed ? 'PASS' : 'FAIL'}`
  );
}

if (!allPassed) {
  process.exit(1);
}
