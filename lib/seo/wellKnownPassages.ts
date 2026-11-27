import { getSurahSlug } from '@/lib/seo/surahSlugs';

import type { UiLanguageCode } from '@/app/shared/i18n/languageRegistry';

/**
 * Verses people search for by a name ("Ayatul Kursi", "আয়াতুল কুরসি") or by a famous phrase
 * they contain ("Inna lillahi…"). Verse pages use these names in their title, description,
 * visible "Known as" line and JSON-LD; `proxy.ts` redirects the short alias URLs
 * (`/ayatul-kursi`) to the canonical verse page.
 *
 * Religious data: the project coordinator chose these entries and names from the cited sources
 * (see each `source`); they await a scholar's confirmation, tracked in
 * `quran-app-mobile/docs/scholar-review.md`. Do not add, remove or reword names without that
 * review, never add virtue (fazilat) text here, and never put Quran text in this table: verse
 * text comes from the API.
 * Phrase names in bn, ur and hi use the Arabic-script form only; local-script renderings of the
 * pronunciation need a scholar's review first.
 */

export type WellKnownPassageKind =
  /** The passage itself is known by this name (title, description and heading use it). */
  | 'name'
  /** A famous phrase found inside the verse (mentioned on the page; the title is unchanged). */
  | 'phrase';

export interface WellKnownPassageName {
  /** Display name in the language. */
  primary: string;
  /** Genuinely different names ("Throne Verse"), shown on the page. */
  aka?: ReadonlyArray<string>;
  /**
   * Spelling variants people search with ("Ayat ul Kursi"). Only in JSON-LD `alternateName`:
   * listing near-identical spellings on the page would read as keyword stuffing.
   */
  spellings?: ReadonlyArray<string>;
  /** Most-searched spelling, put before the display name in page titles when it differs. */
  titleLead?: string;
}

export interface WellKnownPassage {
  /** Stable kebab-case id. */
  id: string;
  surah: number;
  firstVerse: number;
  lastVerse: number;
  kind: WellKnownPassageKind;
  /** Names per UI language. Languages without an entry fall back to English. */
  names: Partial<Record<UiLanguageCode, WellKnownPassageName>>;
  /** Reference that attests the name. */
  source: string;
  /** Short URLs (`/ayatul-kursi`) that redirect to the first verse's page in the same language. */
  aliases?: ReadonlyArray<string>;
}

export const WELL_KNOWN_PASSAGES: ReadonlyArray<WellKnownPassage> = [
  {
    id: 'ayat-al-kursi',
    surah: 2,
    firstVerse: 255,
    lastVerse: 255,
    kind: 'name',
    names: {
      en: {
        primary: 'Ayat al-Kursi',
        titleLead: 'Ayatul Kursi',
        aka: ['Throne Verse'],
        spellings: ['Ayat Kursi', 'Ayat ul Kursi'],
      },
      ar: { primary: 'آية الكرسي' },
      bn: { primary: 'আয়াতুল কুরসি' },
      ur: { primary: 'آیت الکرسی' },
      hi: { primary: 'आयतुल कुर्सी' },
    },
    source: "Named in Sahih Muslim 810 and in Tafsir Ibn Kathir's heading for 2:255.",
    aliases: ['ayatul-kursi', 'ayat-al-kursi', 'ayat-ul-kursi'],
  },
  {
    id: 'baqarah-last-two',
    surah: 2,
    firstVerse: 285,
    lastVerse: 286,
    kind: 'name',
    names: {
      en: {
        primary: 'Last two verses of Surah Al-Baqarah',
        aka: ['Amana Rasul'],
        spellings: ['Amanar Rasul'],
      },
      ar: { primary: 'خواتيم سورة البقرة', aka: ['آمن الرسول'] },
      bn: { primary: 'সূরা বাকারার শেষ দুই আয়াত', aka: ['আমানার রাসূল'] },
      ur: { primary: 'سورۃ البقرہ کی آخری دو آیات', aka: ['آمن الرسول'] },
      hi: { primary: 'सूरह बक़रह की आख़िरी दो आयतें' },
    },
    source:
      '"The last two verses of Surat al-Baqarah", Sahih al-Bukhari 5009 / Sahih Muslim 807; opening words "Amana ar-Rasul".',
    aliases: ['amana-rasul'],
  },
  {
    id: 'ayat-e-karima',
    surah: 21,
    firstVerse: 87,
    lastVerse: 87,
    kind: 'name',
    names: {
      en: { primary: 'Ayat-e-Karima', aka: ['Dua of Yunus'], spellings: ['Ayat e Karima'] },
      ar: { primary: 'دعاء ذي النون' },
      bn: { primary: 'আয়াতে কারিমা' },
      ur: { primary: 'آیت کریمہ' },
      hi: { primary: 'आयत-ए-करीमा' },
    },
    source:
      'The supplication of Dhun-Nun (Yunus), Jami\' at-Tirmidhi 3505; "Ayat-e-Karima" is its common South Asian name.',
    aliases: ['ayat-e-karima'],
  },
  {
    id: 'ayat-an-nur',
    surah: 24,
    firstVerse: 35,
    lastVerse: 35,
    kind: 'name',
    names: {
      en: { primary: 'Ayat an-Nur', aka: ['Verse of Light'] },
      ar: { primary: 'آية النور' },
      bn: { primary: 'আয়াতুন নূর' },
      ur: { primary: 'آیت النور' },
      hi: { primary: 'आयतुन नूर' },
    },
    source: 'Commonly called the Verse of Light (Ayat an-Nur) in tafsir literature.',
    aliases: ['ayat-an-nur'],
  },
  phrase('bismillah', 1, 1, 'Bismillah', 'بسم الله الرحمن الرحيم'),
  phrase('inna-lillahi', 2, 156, "Inna lillahi wa inna ilayhi raji'un", 'إنا لله وإنا إليه راجعون'),
  phrase('rabbana-atina', 2, 201, 'Rabbana atina fid-dunya hasanah', 'ربنا آتنا في الدنيا حسنة'),
  phrase('hasbunallah', 3, 173, "Hasbunallahu wa ni'mal wakil", 'حسبنا الله ونعم الوكيل'),
  phrase('rabbi-zidni-ilma', 20, 114, 'Rabbi zidni ilma', 'رب زدني علما'),
];

/**
 * A famous phrase inside one verse: the Latin transliteration in English, the Arabic-script form
 * in Arabic, Bengali, Urdu and Hindi. No aliases.
 */
function phrase(
  id: string,
  surah: number,
  verse: number,
  latin: string,
  arabic: string
): WellKnownPassage {
  const arabicName = { primary: arabic };
  return {
    id,
    surah,
    firstVerse: verse,
    lastVerse: verse,
    kind: 'phrase',
    names: {
      en: { primary: latin },
      ar: arabicName,
      bn: arabicName,
      ur: arabicName,
      hi: arabicName,
    },
    source: `Well-known phrase quoted from ${surah}:${verse}.`,
  };
}

/** Every entry, in table order (for listings such as the home page). */
export function getWellKnownPassages(): ReadonlyArray<WellKnownPassage> {
  return WELL_KNOWN_PASSAGES;
}

/** The entries of one kind. */
export function getWellKnownPassagesByKind(
  kind: WellKnownPassageKind
): ReadonlyArray<WellKnownPassage> {
  return WELL_KNOWN_PASSAGES.filter((passage) => passage.kind === kind);
}

/** Entries whose range includes the verse (ranges do not overlap, so at most one). */
export function getPassagesForVerse(surah: number, verse: number): ReadonlyArray<WellKnownPassage> {
  return WELL_KNOWN_PASSAGES.filter(
    (passage) =>
      passage.surah === surah && verse >= passage.firstVerse && verse <= passage.lastVerse
  );
}

/** The entry for a verse key such as `2:255`, if any. */
export function getPassageForVerseKey(verseKey: string): WellKnownPassage | undefined {
  const [surah, verse] = verseKey.split(':').map(Number);
  if (!surah || !verse) return undefined;
  return getPassagesForVerse(surah, verse)[0];
}

/** Names of the passage in `locale`, falling back to English. */
export function getPassageNames(
  passage: WellKnownPassage,
  locale: UiLanguageCode
): WellKnownPassageName {
  return passage.names[locale] ?? passage.names.en ?? { primary: passage.id };
}

/** Names shown on the page: the display name, the title lead when it differs, then `aka`. */
export function getPassageVisibleNames(
  passage: WellKnownPassage,
  locale: UiLanguageCode
): ReadonlyArray<string> {
  const { primary, titleLead, aka = [] } = getPassageNames(passage, locale);
  return [...new Set([primary, ...(titleLead ? [titleLead] : []), ...aka])];
}

/** Every name and search spelling, without duplicates (JSON-LD `alternateName`). */
export function getPassageAllNames(
  passage: WellKnownPassage,
  locale: UiLanguageCode
): ReadonlyArray<string> {
  const { spellings = [] } = getPassageNames(passage, locale);
  return [...new Set([...getPassageVisibleNames(passage, locale), ...spellings])];
}

/** Canonical (unprefixed) path of the passage's first verse, e.g. `/surah/al-baqarah/255`. */
export function getPassagePath(passage: WellKnownPassage): string {
  return `/surah/${getSurahSlug(passage.surah)}/${passage.firstVerse}`;
}

let aliasIndex: ReadonlyMap<string, WellKnownPassage> | null = null;

/** The passage a short alias slug (`ayatul-kursi`) points to, if any. */
export function getPassageByAlias(slug: string): WellKnownPassage | undefined {
  aliasIndex ??= new Map(
    WELL_KNOWN_PASSAGES.flatMap((passage) =>
      (passage.aliases ?? []).map((alias) => [alias, passage] as const)
    )
  );
  return aliasIndex.get(slug.toLowerCase());
}
