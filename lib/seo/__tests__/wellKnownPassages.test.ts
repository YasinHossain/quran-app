/**
 * @jest-environment node
 */
import { readdirSync } from 'fs';
import path from 'path';

import { INDEXABLE_LANGUAGES, LANGUAGE_REGISTRY } from '@/app/shared/i18n/languageRegistry';
import { getCanonicalQuranPath } from '@/lib/seo/canonicalQuranPath';
import {
  COMMON_SPELLINGS,
  SURAH_SEARCH_SPELLINGS,
  SURAH_SLUGS,
  SURAH_VERSE_COUNTS,
  getSurahSearchSpelling,
  resolveSurahParam,
} from '@/lib/seo/surahSlugs';
import {
  WELL_KNOWN_PASSAGES,
  getPassageAllNames,
  getPassageByAlias,
  getPassageForVerseKey,
  getPassagesForVerse,
  getPassageVisibleNames,
} from '@/lib/seo/wellKnownPassages';

const ROOT = path.resolve(__dirname, '../../..');

/** Route segments reachable at the top level of a URL: `app/*`, `app/[lang]/*`, feature folders. */
function topLevelRouteSegments(): Set<string> {
  const segments = new Set<string>();
  const addFolder = (dir: string): void => {
    for (const entry of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const name = entry.name.replace(/\.[^.]+$/, '');
      if (/^[a-z]/.test(name)) segments.add(name);
    }
  };
  addFolder('app');
  addFolder('app/[lang]');
  addFolder('app/[lang]/(features)');
  return segments;
}

describe('well-known passages table', () => {
  it('has unique kebab-case ids and verse ranges that exist', () => {
    const ids = WELL_KNOWN_PASSAGES.map((passage) => passage.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const passage of WELL_KNOWN_PASSAGES) {
      expect(passage.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      const count = SURAH_VERSE_COUNTS[passage.surah - 1] ?? 0;
      expect(passage.firstVerse).toBeGreaterThanOrEqual(1);
      expect(passage.firstVerse).toBeLessThanOrEqual(passage.lastVerse);
      expect(passage.lastVerse).toBeLessThanOrEqual(count);
      expect(passage.source.length).toBeGreaterThan(10);
    }
  });

  it('has no overlapping ranges', () => {
    const owners = new Map<string, string>();
    for (const passage of WELL_KNOWN_PASSAGES) {
      for (let verse = passage.firstVerse; verse <= passage.lastVerse; verse += 1) {
        const key = `${passage.surah}:${verse}`;
        expect(owners.get(key)).toBeUndefined();
        owners.set(key, passage.id);
      }
    }
  });

  it('names every passage in every indexable language', () => {
    for (const passage of WELL_KNOWN_PASSAGES) {
      for (const language of INDEXABLE_LANGUAGES) {
        expect(passage.names[language.code]?.primary).toBeTruthy();
      }
    }
  });

  it('keeps phrases free of aliases and Latin-script names outside English', () => {
    for (const passage of WELL_KNOWN_PASSAGES.filter((p) => p.kind === 'phrase')) {
      expect(passage.aliases ?? []).toHaveLength(0);
      for (const code of ['ar', 'bn', 'ur', 'hi'] as const) {
        expect(passage.names[code]?.primary).toMatch(/^[؀-ۿ\s]+$/);
      }
    }
  });

  it('has unique alias slugs that collide with no surah, spelling, locale or route', () => {
    const aliases = WELL_KNOWN_PASSAGES.flatMap((passage) => passage.aliases ?? []);
    expect(new Set(aliases).size).toBe(aliases.length);

    const reserved = new Set<string>([
      ...SURAH_SLUGS,
      ...Object.keys(COMMON_SPELLINGS),
      ...LANGUAGE_REGISTRY.map((language) => language.code),
      ...topLevelRouteSegments(),
    ]);
    // Sanity: the route scan sees the real routes.
    for (const route of ['about', 'juz', 'surah', 'tafsir', 'search', 'api', 'sitemaps']) {
      expect(reserved.has(route)).toBe(true);
    }

    for (const alias of aliases) {
      expect(alias).toMatch(/^[a-z]+(?:-[a-z]+)*$/);
      expect(reserved.has(alias)).toBe(false);
      expect(resolveSurahParam(alias)).toBeNull();
    }
  });
});

describe('well-known passage lookups', () => {
  it('finds the passage of a verse, including inside a range', () => {
    expect(getPassageForVerseKey('2:255')?.id).toBe('ayat-al-kursi');
    expect(getPassageForVerseKey('2:286')?.id).toBe('baqarah-last-two');
    expect(getPassagesForVerse(2, 284)).toHaveLength(0);
    expect(getPassageForVerseKey('nope')).toBeUndefined();
  });

  it('shows distinct names on the page and keeps spelling variants for JSON-LD only', () => {
    const kursi = getPassageByAlias('ayatul-kursi');
    const karima = getPassageByAlias('ayat-e-karima');
    const lastTwo = getPassageByAlias('amana-rasul');
    expect(kursi && getPassageVisibleNames(kursi, 'en')).toEqual([
      'Ayat al-Kursi',
      'Ayatul Kursi',
      'Throne Verse',
    ]);
    expect(kursi && getPassageAllNames(kursi, 'en')).toEqual([
      'Ayat al-Kursi',
      'Ayatul Kursi',
      'Throne Verse',
      'Ayat Kursi',
      'Ayat ul Kursi',
    ]);
    expect(karima && getPassageVisibleNames(karima, 'en')).toEqual([
      'Ayat-e-Karima',
      'Dua of Yunus',
    ]);
    expect(karima && getPassageAllNames(karima, 'en')).toContain('Ayat e Karima');
    expect(lastTwo && getPassageVisibleNames(lastTwo, 'bn')).toEqual([
      'সূরা বাকারার শেষ দুই আয়াত',
      'আমানার রাসূল',
    ]);
    // Non-indexable languages fall back to English.
    expect(kursi && getPassageAllNames(kursi, 'fr')[0]).toBe('Ayat al-Kursi');
  });

  it.each([
    ['/ayatul-kursi', '/surah/al-baqarah/255'],
    ['/ayat-ul-kursi', '/surah/al-baqarah/255'],
    ['/Ayatul-Kursi', '/surah/al-baqarah/255'],
    ['/amana-rasul', '/surah/al-baqarah/285'],
    ['/ayat-e-karima', '/surah/al-anbya/87'],
    ['/ayat-an-nur', '/surah/an-nur/35'],
    ['/bismillah', null],
    ['/about', null],
    ['/ayatul-kursi/1', null],
  ])('maps the alias path %s to %s', (input, expected) => {
    expect(getCanonicalQuranPath(input)).toBe(expected);
  });
});

describe('surah search spellings', () => {
  it('resolves every curated spelling to its own surah', () => {
    for (const [id, entry] of Object.entries(SURAH_SEARCH_SPELLINGS)) {
      for (const spelling of typeof entry === 'string' ? [entry] : entry) {
        expect(resolveSurahParam(spelling)?.id).toBe(Number(id));
      }
    }
  });

  it.each([
    [36, 'Ya-Sin', 'Yaseen, Yasin'],
    [1, 'Al-Fatihah', 'Fatiha'],
    [108, 'Al-Kawthar', 'Kausar'],
    [56, "Al-Waqi'ah", 'Waqiah'],
    [96, "Al-'Alaq", 'Alaq'],
    [67, 'Al-Mulk', undefined],
    [112, 'Al-Ikhlas', undefined],
    [55, 'Ar-Rahman', undefined],
    [3, "Ali 'Imran", undefined],
  ])('surah %i shown as %s adds %s', (id, name, expected) => {
    expect(getSurahSearchSpelling(id, name)).toBe(expected);
  });
});
