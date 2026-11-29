let mockUiLanguage = 'en';

jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  notFound: () => {
    throw Object.assign(new Error('NEXT_HTTP_ERROR_FALLBACK;404'), {
      digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
    });
  },
}));

/** Page params as Next passes them: `lang` is the `[lang]` segment `proxy.ts` routes the URL to. */
const routeParams = <T extends object>(params: T): Promise<T & { lang: string }> =>
  Promise.resolve({ ...params, lang: mockUiLanguage });

const CHAPTERS = [
  { id: 1, name_simple: 'Al-Fatihah', name_arabic: 'الفاتحة', verses_count: 7 },
  { id: 2, name_simple: 'Al-Baqarah', name_arabic: 'البقرة', verses_count: 286 },
];
let mockVerseText: string | undefined = 'Allāh - there is no deity except Him, the Ever-Living';

jest.mock('@/lib/api/server', () => ({
  getJuzInitialDataServer: jest.fn(),
  getChaptersServer: async () => CHAPTERS,
  toVerseCounts: (chapters: typeof CHAPTERS) => chapters.map((c) => c.verses_count),
  getVersePageVersesServer: async (input: {
    verseKey: string;
    globalVerseId: number;
    translationIds: number[];
  }) => {
    if (mockVerseText === undefined) throw new Error('upstream down');
    const verse = {
      id: input.globalVerseId,
      verseKey: input.verseKey,
      arabic: 'ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ',
      translations: input.translationIds.map((resourceId) => ({ resourceId, html: mockVerseText })),
    };
    return { verse, context: [verse] };
  },
  getTafsirVersePageDataServer: async ({ verseKey }: { verseKey: string }) => ({
    verse: { verse_key: verseKey, text_uthmani: 'ٱللَّهُ', translations: [] },
    tafsirHtml: '<p>Tafsir</p>',
    tafsirResource: undefined,
  }),
  getVersePageTafsirServer: async () => undefined,
  // Plain function: the Jest config resets `jest.fn` implementations between tests.
  getChapterServer: async (id: number) => ({
    id,
    name_simple: 'Ya-Sin',
    name_arabic: 'يس',
    revelation_place: 'makkah',
    verses_count: 83,
    translated_name: { name: 'Ya Sin' },
  }),
}));

import { generateMetadata as generateAboutMetadata } from '@/app/[lang]/(features)/about/page';
import { generateMetadata as generateJuzMetadata } from '@/app/[lang]/(features)/juz/[juzId]/page';
import { generateMetadata as generateJuzIndexMetadata } from '@/app/[lang]/(features)/juz/page';
import { generateMetadata as generateVerseMetadata } from '@/app/[lang]/(features)/surah/[surahId]/[verseId]/page';
import { generateMetadata as generateSurahMetadata } from '@/app/[lang]/(features)/surah/[surahId]/page';
import TafsirVersePage, {
  generateMetadata as generateTafsirMetadata,
} from '@/app/[lang]/(features)/tafsir/[surahId]/[ayahId]/page';
import {
  DEFAULT_UI_LANGUAGE,
  INDEXABLE_LANGUAGES,
  LANGUAGE_REGISTRY,
  RTL_LANGUAGE_CODES,
  getLanguageDefinition,
} from '@/app/shared/i18n/languageRegistry';
import {
  SEO_LAST_MODIFIED,
  SITEMAP_CHILD_IDS,
  buildSitemapChild,
  sitemapChildLastModified,
  sitemapChildUrl,
} from '@/lib/seo/sitemapEntries';
import { renderSitemapIndexXml, renderSitemapXml } from '@/lib/seo/sitemapXml';

const BASE = 'http://localhost:3000';

const surahMetadata = (surahId: string) =>
  generateSurahMetadata({ params: routeParams({ surahId }) });

describe('SEO routes', () => {
  afterEach(() => {
    mockUiLanguage = 'en';
    mockVerseText = 'Allāh - there is no deity except Him, the Ever-Living';
  });

  it('keeps juz routes indexable with descriptive metadata', async () => {
    const indexMetadata = await generateJuzIndexMetadata({ params: routeParams({}) });
    expect(indexMetadata.robots).toBeUndefined();

    const metadata = await generateJuzMetadata({
      params: routeParams({ juzId: '1' }),
    });

    expect(metadata.robots).toBeUndefined();
    expect(metadata.description).toContain('Juz 1');
    expect(metadata.description).toContain('Al-Faatiha');
    expect(metadata.alternates?.canonical).toBe(`${BASE}/juz/1`);
  });

  it('gives English pages an unprefixed self canonical and hreflang for every language', async () => {
    const metadata = await surahMetadata('ya-sin');

    expect(metadata.title).toBe(
      'Surah Ya-Sin (Yaseen, Yasin) 36 – Arabic, English Translation & Audio'
    );
    expect(metadata.alternates?.canonical).toBe(`${BASE}/surah/ya-sin`);
    expect(metadata.alternates?.languages).toEqual({
      en: `${BASE}/surah/ya-sin`,
      bn: `${BASE}/bn/surah/ya-sin`,
      ar: `${BASE}/ar/surah/ya-sin`,
      ur: `${BASE}/ur/surah/ya-sin`,
      hi: `${BASE}/hi/surah/ya-sin`,
      'x-default': `${BASE}/surah/ya-sin`,
    });
  });

  it('mentions the transliteration in English meta only where the surah page shows it', async () => {
    // Al-Mursalat (77) is the last surah before Juz 30.
    for (const slug of ['al-baqarah', 'ya-sin', 'al-mursalat']) {
      const longSurah = await surahMetadata(slug);
      expect(longSurah.title).not.toMatch(/transliteration/i);
      expect(longSurah.description).not.toMatch(/transliteration/i);
    }

    for (const slug of ['al-fatihah', 'an-naba', 'al-alaq', 'an-nas']) {
      const shortSurah = await surahMetadata(slug);
      expect(shortSurah.title).toMatch(/ – Arabic, Transliteration & English Translation$/);
      expect(shortSurah.description).toContain('Arabic text with transliteration and translation');
    }

    // Surahs without a curated search spelling keep the plain name (the mock names every surah
    // Ya-Sin; matching names are covered in lib/seo/__tests__/wellKnownPassages.test.ts).
    expect((await surahMetadata('al-mursalat')).title).toBe(
      'Surah Ya-Sin 77 – Arabic, English Translation & Audio'
    );
    expect((await surahMetadata('an-naba')).title).toBe(
      'Surah Ya-Sin 78 – Arabic, Transliteration & English Translation'
    );
    expect((await surahMetadata('al-fatihah')).title).toBe(
      'Surah Ya-Sin (Fatiha) 1 – Arabic, Transliteration & English Translation'
    );

    // Localized titles are unchanged (no English wording falls through).
    mockUiLanguage = 'bn';
    const bengali = await surahMetadata('al-alaq');
    expect(bengali.title).toMatch(/^সূরা .+ \(96\) – আরবি, বাংলা অনুবাদ ও অডিও$/);

    // Arabic names the Latin transliteration only where the page shows it.
    mockUiLanguage = 'ar';
    expect((await surahMetadata('al-fatihah')).title).toMatch(
      /^سورة .+ مكتوبة بالتشكيل وبالحروف اللاتينية \(1\)$/
    );
    expect((await surahMetadata('al-baqarah')).title).not.toMatch(/اللاتينية/);
  });

  it.each([
    ['bn', 'সূরা {name} (36) – আরবি, বাংলা অনুবাদ ও অডিও', 'মাক্কী'],
    ['ur', 'سورۃ {name} (36) – عربی متن، اردو ترجمہ اور آڈیو', 'مکی'],
    ['ar', 'سورة {name} مكتوبة كاملة بالتشكيل (36) – قراءة واستماع', 'مكية'],
    ['hi', 'सूरह {name} (36) – अरबी, हिंदी अनुवाद और ऑडियो', 'मक्की'],
  ])(
    'gives /%s pages a self canonical and localized title',
    async (code, titlePattern, revelation) => {
      mockUiLanguage = code;
      const metadata = await surahMetadata('ya-sin');
      const { surah_names: surahNames } = (await import(`@/public/locales/${code}/common.json`))
        .default as { surah_names: Record<string, string> };
      const title = titlePattern.replace('{name}', surahNames['36'] ?? '');

      expect(metadata.alternates?.canonical).toBe(`${BASE}/${code}/surah/ya-sin`);
      expect(metadata.alternates?.canonical).not.toContain('__uiLanguage');
      expect(Object.keys(metadata.alternates?.languages ?? {})).toHaveLength(
        INDEXABLE_LANGUAGES.length + 1
      );
      expect(metadata.title).toBe(title);
      expect(metadata.description).toContain(revelation);
      expect(metadata.openGraph?.url).toBe(`${BASE}/${code}/surah/ya-sin`);
    }
  );

  it('keeps the site social image, with size and alt, on surah, verse and tafsir pages', async () => {
    const pages = {
      surah: await surahMetadata('al-baqarah'),
      verse: await generateVerseMetadata({
        params: routeParams({ surahId: 'al-baqarah', verseId: '255' }),
      }),
      tafsir: await generateTafsirMetadata({
        params: routeParams({ surahId: 'al-baqarah', ayahId: '255' }),
      }),
    };

    for (const metadata of Object.values(pages)) {
      expect(metadata.openGraph?.images).toEqual([
        expect.objectContaining({
          url: '/opengraph-image',
          width: 1200,
          height: 630,
          alt: expect.any(String),
        }),
      ]);
      expect(metadata.twitter).toMatchObject({
        card: 'summary_large_image',
        images: [expect.objectContaining({ url: '/twitter-image' })],
      });
      // The page's own text still wins over the root layout's.
      expect(metadata.openGraph?.url).toContain('/al-baqarah');
    }
  });

  it.each(INDEXABLE_LANGUAGES.map((language) => language.code))(
    'gives the About page a self canonical, hreflang and localized title in %s',
    async (code) => {
      mockUiLanguage = code;
      const metadata = await generateAboutMetadata({ params: routeParams({}) });
      const prefix = code === 'en' ? '' : `/${code}`;

      expect(metadata.robots).toBeUndefined();
      expect(metadata.alternates?.canonical).toBe(`${BASE}${prefix}/about`);
      expect(metadata.alternates?.languages).toMatchObject({
        en: `${BASE}/about`,
        bn: `${BASE}/bn/about`,
        'x-default': `${BASE}/about`,
      });
      expect(Object.keys(metadata.alternates?.languages ?? {})).toHaveLength(
        INDEXABLE_LANGUAGES.length + 1
      );
      expect(metadata.title).toBeTruthy();
      expect(metadata.title).not.toBe('about_page_title');
      expect(metadata.description).toContain('Al Quran');
    }
  );

  it('lists core pages in every language with hreflang alternates', () => {
    const entries = buildSitemapChild('core', []) ?? [];
    const urls = entries.map((entry) => entry.url);

    // 263 localized routes (5 indexes, 114 surahs, 114 surah overviews, 30 juz) x languages + 2
    // English-only legal pages.
    expect(entries).toHaveLength(263 * INDEXABLE_LANGUAGES.length + 2);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls).toEqual(
      expect.arrayContaining([
        `${BASE}/juz`,
        `${BASE}/bn/surah/ya-sin`,
        `${BASE}/about`,
        ...INDEXABLE_LANGUAGES.filter((l) => l.code !== 'en').map((l) => `${BASE}/${l.code}/about`),
        `${BASE}/surah/al-alaq/about`,
        `${BASE}/ur/surah/at-tawbah/about`,
      ])
    );
    expect(urls).not.toContain(`${BASE}/bn/privacy`);

    const bnSurah = entries.find((entry) => entry.url === `${BASE}/bn/surah/ya-sin`);
    expect(bnSurah?.alternates?.languages).toMatchObject({
      en: `${BASE}/surah/ya-sin`,
      ur: `${BASE}/ur/surah/ya-sin`,
      'x-default': `${BASE}/surah/ya-sin`,
    });
  });

  it('dates each page by its own last change, and each child by its latest page', () => {
    const core = buildSitemapChild('core', []) ?? [];
    const dateOf = (path: string) => core.find(({ url }) => url === `${BASE}${path}`)?.lastModified;
    expect(dateOf('/about')).toBe(SEO_LAST_MODIFIED.base);
    expect(dateOf('/bn/surah/ya-sin')).toBe(SEO_LAST_MODIFIED.surah);
    expect(dateOf('/ur/tafsir')).toBe(SEO_LAST_MODIFIED.surahAndTafsirIndex);

    // 2:255 (Ayatul Kursi) changed with the passage names; its neighbour did not.
    const verses = buildSitemapChild('verses-en', [7, 286]) ?? [];
    expect(verses[7 + 253]?.lastModified).toBe(SEO_LAST_MODIFIED.base);
    expect(verses[7 + 254]?.lastModified).toBe(SEO_LAST_MODIFIED.passageVerse);

    for (const id of SITEMAP_CHILD_IDS) {
      // Every verse count, so that each passage verse is included.
      const entries = buildSitemapChild(id, Array<number>(114).fill(286)) ?? [];
      const newest = Math.max(...entries.map(({ lastModified }) => Number(lastModified)));
      expect(Number(sitemapChildLastModified(id))).toBe(newest);
    }
  });

  it('splits the sitemap into core, per-language verse and per-language tafsir children', () => {
    expect(SITEMAP_CHILD_IDS).toEqual([
      'core',
      'verses-en',
      'verses-bn',
      'verses-ar',
      'verses-ur',
      'verses-hi',
      // Hindi uses the English tafsir, so its tafsir pages are not listed.
      'tafsir-en',
      'tafsir-bn',
      'tafsir-ar',
      'tafsir-ur',
    ]);

    const verseCounts = [7, 286];
    const verses = buildSitemapChild('verses-bn', verseCounts) ?? [];
    expect(verses).toHaveLength(293);
    expect(verses[7]?.url).toBe(`${BASE}/bn/surah/al-baqarah/1`);
    expect(verses.at(-1)?.alternates?.languages).toMatchObject({
      en: `${BASE}/surah/al-baqarah/286`,
      'x-default': `${BASE}/surah/al-baqarah/286`,
    });

    const tafsir = buildSitemapChild('tafsir-ur', verseCounts) ?? [];
    expect(tafsir).toHaveLength(293);
    expect(tafsir[0]?.url).toBe(`${BASE}/ur/tafsir/al-fatihah/1`);
    // Hindi tafsir pages duplicate the English text, so they are not an alternate.
    expect(tafsir[0]?.alternates?.languages).toEqual({
      en: `${BASE}/tafsir/al-fatihah/1`,
      bn: `${BASE}/bn/tafsir/al-fatihah/1`,
      ar: `${BASE}/ar/tafsir/al-fatihah/1`,
      ur: `${BASE}/ur/tafsir/al-fatihah/1`,
      'x-default': `${BASE}/tafsir/al-fatihah/1`,
    });
    expect(renderSitemapXml(buildSitemapChild('tafsir-en', [7]) ?? [])).not.toContain(
      'hreflang="hi"'
    );

    expect(buildSitemapChild('tafsir-hi', verseCounts)).toBeNull();
    expect(buildSitemapChild('verses-fr', verseCounts)).toBeNull();
  });

  it('serves a sitemap index of the children and valid child XML', () => {
    const index = renderSitemapIndexXml(
      SITEMAP_CHILD_IDS.map((id) => ({ url: sitemapChildUrl(id) }))
    );
    expect(index).toContain('<sitemapindex');
    expect(index.match(/<sitemap>/g)).toHaveLength(SITEMAP_CHILD_IDS.length);
    expect(index).toContain(`<loc>${BASE}/sitemaps/verses-hi.xml</loc>`);

    const child = renderSitemapXml(buildSitemapChild('verses-en', [7]) ?? []);
    expect(child.match(/<url>/g)).toHaveLength(7);
    expect(child).toContain(
      `<xhtml:link rel="alternate" hreflang="bn" href="${BASE}/bn/surah/al-fatihah/7" />`
    );
  });

  describe('verse pages', () => {
    const verseMetadata = (surahId: string, verseId: string) =>
      generateVerseMetadata({ params: routeParams({ surahId, verseId }) });

    it('leads the title with the translation and self-canonicalizes', async () => {
      const metadata = await verseMetadata('al-baqarah', '254');

      expect(metadata.title).toBe('Surah Al-Baqarah 2:254 – Allāh - there is no deity except Him…');
      expect(metadata.description).toMatch(/^Allāh - there is no deity except Him/);
      expect(metadata.alternates?.canonical).toBe(`${BASE}/surah/al-baqarah/254`);
      expect(metadata.alternates?.languages).toMatchObject({
        bn: `${BASE}/bn/surah/al-baqarah/254`,
        'x-default': `${BASE}/surah/al-baqarah/254`,
      });
      expect(Object.keys(metadata.alternates?.languages ?? {})).toHaveLength(
        INDEXABLE_LANGUAGES.length + 1
      );
    });

    it('leads a named verse with its name and keeps the canonical', async () => {
      const metadata = await verseMetadata('al-baqarah', '255');
      expect(metadata.title).toBe('Ayatul Kursi (Ayat al-Kursi) – Surah Al-Baqarah 2:255');
      expect(metadata.description).toMatch(/^Ayatul Kursi \(Ayat al-Kursi\) – Allāh/);
      expect(metadata.alternates?.canonical).toBe(`${BASE}/surah/al-baqarah/255`);

      mockUiLanguage = 'ur';
      const urdu = await verseMetadata('al-baqarah', '255');
      expect(urdu.title).toMatch(/^آیت الکرسی – سورۃ .+ ۲:۲۵۵ \(2:255\)$/);
      expect(urdu.alternates?.canonical).toBe(`${BASE}/ur/surah/al-baqarah/255`);
    });

    it('localizes the title and canonical', async () => {
      mockUiLanguage = 'bn';
      const metadata = await verseMetadata('al-baqarah', '254');

      expect(metadata.title).toMatch(/^সূরা .+ ২:২৫৪ \(2:254\) – Allāh/);
      expect(metadata.alternates?.canonical).toBe(`${BASE}/bn/surah/al-baqarah/254`);
    });

    it('fails (5xx, not cached) instead of a generic title when the verse cannot be loaded', async () => {
      mockVerseText = undefined;
      await expect(verseMetadata('al-fatihah', '7')).rejects.toThrow('upstream down');
    });

    it.each([
      ['al-baqarah', '287'],
      ['al-baqarah', '0'],
      ['ali-imran', '1'], // not in the mocked chapter data
      ['al-baqarah', 'abc'],
      ['not-a-surah', '1'],
    ])('404s for %s:%s', async (surahId, verseId) => {
      await expect(verseMetadata(surahId, verseId)).rejects.toMatchObject({
        digest: expect.stringContaining('404'),
      });
    });
  });

  describe('tafsir pages', () => {
    const tafsirParams = (surahId: string, ayahId: string) => ({
      params: routeParams({ surahId, ayahId }),
    });

    it('is indexable with hreflang for the languages that have their own tafsir', async () => {
      const metadata = await generateTafsirMetadata(tafsirParams('al-baqarah', '255'));

      expect(metadata.robots).toBeUndefined();
      expect(metadata.alternates?.canonical).toBe(`${BASE}/tafsir/al-baqarah/255`);
      expect(Object.keys(metadata.alternates?.languages ?? {})).toEqual([
        'en',
        'bn',
        'ar',
        'ur',
        'x-default',
      ]);
    });

    it('keeps /hi tafsir pages (English tafsir text) out of the index', async () => {
      mockUiLanguage = 'hi';
      const metadata = await generateTafsirMetadata(tafsirParams('al-baqarah', '255'));

      expect(metadata.robots).toEqual({ index: false, follow: true });
      expect(metadata.alternates?.languages).not.toHaveProperty('hi');
    });

    it.each([
      ['al-baqarah', '999'],
      ['al-baqarah', '287'],
      ['al-baqarah', '0'],
      ['al-baqarah', 'abc'],
      ['al-baqarah', '02'],
      ['not-a-surah', '1'],
    ])('404s for %s:%s', async (surahId, ayahId) => {
      const notFound = { digest: expect.stringContaining('404') };
      await expect(generateTafsirMetadata(tafsirParams(surahId, ayahId))).rejects.toMatchObject(
        notFound
      );
      await expect(TafsirVersePage(tafsirParams(surahId, ayahId))).rejects.toMatchObject(notFound);
    });
  });
  describe('an enabled language that is not indexable yet', () => {
    // Launch state of a new language: Urdu (which has its own tafsir) set to `indexable: false`.
    type Modules = {
      uiLanguages: typeof import('@/app/shared/i18n/uiLanguages');
      sitemap: typeof import('@/lib/seo/sitemapEntries');
      surah: typeof import('@/app/[lang]/(features)/surah/[surahId]/page');
      tafsir: typeof import('@/app/[lang]/(features)/tafsir/[surahId]/[ayahId]/page');
      llms: typeof import('@/lib/seo/llmsTxt');
    };
    let modules: Modules;

    beforeAll(() => {
      jest.isolateModules(() => {
        jest.doMock('@/app/shared/i18n/languageRegistry', () => {
          const actual = jest.requireActual<typeof import('@/app/shared/i18n/languageRegistry')>(
            '@/app/shared/i18n/languageRegistry'
          );
          const registry = actual.LANGUAGE_REGISTRY.map((language) =>
            language.code === 'ur' ? { ...language, indexable: false } : language
          );
          const enabled = registry.filter((language) => language.enabled);
          return {
            ...actual,
            LANGUAGE_REGISTRY: registry,
            ENABLED_LANGUAGES: enabled,
            ENABLED_LANGUAGE_CODES: enabled.map((language) => language.code),
            INDEXABLE_LANGUAGES: registry.filter(actual.isIndexableLanguage),
            TAFSIR_LANGUAGES: registry.filter(actual.hasIndexableTafsir),
          };
        });
        modules = {
          uiLanguages: require('@/app/shared/i18n/uiLanguages'),
          sitemap: require('@/lib/seo/sitemapEntries'),
          surah: require('@/app/[lang]/(features)/surah/[surahId]/page'),
          tafsir: require('@/app/[lang]/(features)/tafsir/[surahId]/[ayahId]/page'),
          llms: require('@/lib/seo/llmsTxt'),
        };
      });
    });

    afterAll(() => {
      jest.dontMock('@/app/shared/i18n/languageRegistry');
    });

    it('is still routed and offered in the language pickers', () => {
      expect(modules.uiLanguages.isUiLanguageCode('ur')).toBe(true);
      expect(modules.uiLanguages.resolveUiLanguageTag('ur-PK')).toBe('ur');
      expect(modules.uiLanguages.UI_LANGUAGES.map((language) => language.code)).toContain('ur');
    });

    it('serves its pages noindex with a self canonical, outside every hreflang set', async () => {
      const params = () => ({ params: routeParams({ surahId: 'ya-sin' }) });
      mockUiLanguage = 'ur';
      const own = await modules.surah.generateMetadata(params());
      expect(own.robots).toEqual({ index: false, follow: true });
      expect(own.alternates?.canonical).toBe(`${BASE}/ur/surah/ya-sin`);
      expect(own.alternates?.languages).not.toHaveProperty('ur');

      mockUiLanguage = 'bn';
      const other = await modules.surah.generateMetadata(params());
      expect(other.robots).toBeUndefined();
      expect(Object.keys(other.alternates?.languages ?? {})).toEqual([
        'en',
        'bn',
        'ar',
        'hi',
        'x-default',
      ]);
    });

    it('keeps its tafsir pages noindex even though it has its own tafsir', async () => {
      mockUiLanguage = 'ur';
      const metadata = await modules.tafsir.generateMetadata({
        params: routeParams({ surahId: 'al-baqarah', ayahId: '255' }),
      });
      expect(metadata.robots).toEqual({ index: false, follow: true });

      mockUiLanguage = 'en';
      const english = await modules.tafsir.generateMetadata({
        params: routeParams({ surahId: 'al-baqarah', ayahId: '255' }),
      });
      expect(Object.keys(english.alternates?.languages ?? {})).toEqual([
        'en',
        'bn',
        'ar',
        'x-default',
      ]);
    });

    it('is left out of the sitemap and llms.txt', () => {
      const { SITEMAP_CHILD_IDS: ids, buildSitemapChild: buildChild } = modules.sitemap;
      expect(ids).not.toContain('verses-ur');
      expect(ids).not.toContain('tafsir-ur');
      expect(buildChild('verses-ur', [7])).toBeNull();
      expect(buildChild('tafsir-ur', [7])).toBeNull();

      const xml = renderSitemapXml([
        ...(buildChild('core', []) ?? []),
        ...(buildChild('verses-en', [7]) ?? []),
        ...(buildChild('tafsir-en', [7]) ?? []),
      ]);
      expect(xml).toContain(`<loc>${BASE}/bn/surah/ya-sin</loc>`);
      expect(xml).not.toContain('/ur/');
      expect(xml).not.toContain('hreflang="ur"');

      const llms = modules.llms.buildLlmsTxt(new Map());
      expect(llms).not.toContain('Urdu');
      expect(llms).not.toContain('`/ur`');
    });
  });

  it('keeps the default language (the x-default target) indexable', () => {
    expect(getLanguageDefinition(DEFAULT_UI_LANGUAGE).indexable).toBe(true);
  });

  it('gives every language a unique URL prefix and hreflang', () => {
    const codes = LANGUAGE_REGISTRY.map((language) => language.code);
    const hreflangs = LANGUAGE_REGISTRY.map((language) => language.hreflang);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(hreflangs).size).toBe(hreflangs.length);
  });

  it('lays out the Arabic-script languages right to left', () => {
    expect([...RTL_LANGUAGE_CODES].sort()).toEqual(['ar', 'fa', 'ur']);
  });
});
