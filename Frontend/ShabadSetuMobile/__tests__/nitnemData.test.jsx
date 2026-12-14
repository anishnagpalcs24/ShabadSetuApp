import {
  BUNDLED_BANIS_META,
  getBundledBaniData,
  getCoreNitnemBanis,
} from '../src/data/nitnem';
import { normalizeVerse, detectAshtpadis } from '../src/utils/gurbani';

describe('Bundled offline Nitnem & Sundar Gutka data', () => {
  test('exposes all 17 Banis and 7 core Nitnem Banis', () => {
    expect(BUNDLED_BANIS_META).toHaveLength(17);
    expect(getCoreNitnemBanis()).toHaveLength(7);
  });

  test('loads and normalizes Japji Sahib (Bani 1)', () => {
    const raw = getBundledBaniData(1);
    expect(raw).toBeTruthy();
    expect(raw.baniinfo.name).toBe('Japji Sahib');
    expect(raw.bani.length).toBe(385);

    const firstVerse = normalizeVerse(raw.bani[0]);
    expect(firstVerse.id).toBe('0NVY');
    expect(firstVerse.verse).toContain('ੴ ਸਤਿ ਨਾਮੁ');
    expect(firstVerse.translation).toContain('One Universal Creator God');
  });

  test.each(BUNDLED_BANIS_META)(
    'loads renderable verses for $english',
    ({ id }) => {
      const raw = getBundledBaniData(id);

      expect(Array.isArray(raw?.bani)).toBe(true);
      expect(raw.bani.length).toBeGreaterThan(0);
      expect(raw.bani.map(normalizeVerse).some(verse => verse.verse)).toBe(true);
    },
  );

  test('segments Sukhmani Sahib (Bani 8) into 24 Ashtpadis', () => {
    const raw = getBundledBaniData(8);
    expect(raw).toBeTruthy();
    const normalized = raw.bani.map(normalizeVerse);
    const sections = detectAshtpadis(normalized);
    expect(sections).toHaveLength(24);
  });
});
