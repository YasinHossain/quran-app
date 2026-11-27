import { SITE_NAME } from '@/lib/seo/site';
import { cleanTranslationText, trimOnWordBoundary } from '@/lib/seo/tafsirMetadata';
import { getPassageNames, type WellKnownPassage } from '@/lib/seo/wellKnownPassages';
import { localizeDigits } from '@/lib/text/localizeNumbers';

import type { UiLanguageCode } from '@/app/shared/i18n/languageRegistry';

const MAX_DESCRIPTION_LENGTH = 155;
const TITLE_SNIPPET_LENGTH = 40;
const TAFSIR_EXCERPT_LENGTH = 450;
/** Titles led by a passage name stay around this length (before the site-name suffix). */
const NAMED_TITLE_LENGTH = 65;

/**
 * Localisable wording for verse page titles/descriptions. Placeholders: `{{surah}}` (e.g.
 * "Surah Al-Baqarah"), `{{verseKey}}`, `{{snippet}}`, `{{siteName}}`, `{{name}}` (a well-known
 * passage name) and `{{phrase}}`. The English defaults match the `seo_verse_*` locale keys.
 */
export interface VerseMetadataTemplates {
  title: string;
  titleFallback: string;
  descriptionFallback: string;
  tail: string;
  tailShort: string;
  /** Title of a verse inside a named passage: `{{name}} – {{surah}} {{verseKey}}`. */
  titleNamed: string;
  /** Description opener for a verse that contains a famous phrase. */
  descriptionPhrase: string;
}

export const DEFAULT_VERSE_METADATA_TEMPLATES: VerseMetadataTemplates = {
  title: '{{surah}} {{verseKey}} – {{snippet}}',
  titleFallback: '{{surah}} {{verseKey}}',
  descriptionFallback:
    'Read {{surah}} {{verseKey}} with Arabic text, transliteration, translation and tafsir on {{siteName}}.',
  tail: '{{surah}} {{verseKey}} with Arabic text, transliteration and tafsir.',
  tailShort: '{{surah}} {{verseKey}}.',
  titleNamed: '{{name}} – {{surah}} {{verseKey}}',
  descriptionPhrase: 'Contains the phrase “{{phrase}}”.',
};

/** What a well-known passage adds to a verse's title and description. */
export interface VersePassageHints {
  /** Names to lead the title with, most preferred first; the first that fits is used. */
  titleNames?: ReadonlyArray<string>;
  /** Text placed before the translation in the description. */
  descriptionPrefix?: string;
}

/**
 * Title and description hints for a verse inside `passage`. A named passage leads both with its
 * name in the page language (English adds the most-searched spelling first: "Ayatul Kursi (Ayat
 * al-Kursi)"); a phrase is only mentioned in the description.
 */
export function getVersePassageHints(
  passage: WellKnownPassage | undefined,
  locale: UiLanguageCode,
  templates: VerseMetadataTemplates = DEFAULT_VERSE_METADATA_TEMPLATES
): VersePassageHints | undefined {
  if (!passage) return undefined;
  const { primary, titleLead } = getPassageNames(passage, locale);
  if (passage.kind === 'phrase') {
    return { descriptionPrefix: fill(templates.descriptionPhrase, { phrase: primary }) };
  }
  const lead = titleLead && titleLead !== primary ? `${titleLead} (${primary})` : primary;
  return {
    titleNames: titleLead && titleLead !== primary ? [lead, titleLead] : [primary],
    descriptionPrefix: `${lead} –`,
  };
}

const fill = (template: string, vars: Record<string, string>): string =>
  template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name: string) => vars[name] ?? match);

/**
 * The verse key as it reads in the page language. Where the locale has its own digits the
 * Western key follows once (`২:২৫৫ (2:255)`), since people search with either form.
 */
export function buildSearchableVerseKey(verseKey: string, locale: string | undefined): string {
  const localized = locale ? localizeDigits(verseKey, locale) : verseKey;
  return localized === verseKey ? verseKey : `${localized} (${verseKey})`;
}

/**
 * Title `Surah Al-Baqarah 2:255 – Allāh - there is no deity except Him…` and a description led by
 * the verse's translation (or the Arabic text where the page has no translation). With a `locale`
 * that has its own digits, the key is localized and the Western key is added once
 * (`সূরা আল-বাকারা ২:২৫৫ (2:255) – …`).
 */
export function buildVerseMetadataText(input: {
  surahName: string;
  verseKey: string;
  /** Translation HTML/text that leads the snippet; the Arabic text for Arabic pages. */
  leadText?: string | undefined;
  templates?: VerseMetadataTemplates | undefined;
  /** UI language of the page; decides the digits of the verse key. */
  locale?: string | undefined;
  /** Well-known passage name or phrase (`getVersePassageHints`). */
  passage?: VersePassageHints | undefined;
}): { title: string; description: string } {
  const templates = input.templates ?? DEFAULT_VERSE_METADATA_TEMPLATES;
  const translation = cleanTranslationText(input.leadText);
  const prefix = input.passage?.descriptionPrefix;
  const lead = translation && prefix ? `${prefix} ${translation}` : translation;
  const verseKey = buildSearchableVerseKey(input.verseKey, input.locale);
  const vars = { surah: input.surahName, verseKey, siteName: SITE_NAME };
  // The added Western key comes out of the snippet so titles keep their length.
  const snippetLength = TITLE_SNIPPET_LENGTH - (verseKey.length - input.verseKey.length);

  // A passage name replaces the translation snippet in the title.
  const titleNames = input.passage?.titleNames ?? [];
  const namedTitles = titleNames.map((name) => fill(templates.titleNamed, { ...vars, name }));
  const namedTitle =
    namedTitles.find((title) => title.length <= NAMED_TITLE_LENGTH) ?? namedTitles.at(-1);

  if (!lead) {
    const fallback = fill(templates.descriptionFallback, vars);
    return {
      title: namedTitle ?? fill(templates.titleFallback, vars),
      description: prefix ? `${prefix} ${fallback}` : fallback,
    };
  }

  const title =
    namedTitle ??
    fill(templates.title, {
      ...vars,
      snippet: trimOnWordBoundary(translation, snippetLength),
    });
  const tail = ` ${fill(templates.tail, vars)}`;
  const shortTail = ` ${fill(templates.tailShort, vars)}`;
  const description =
    lead.length + tail.length <= MAX_DESCRIPTION_LENGTH + 5
      ? `${lead}${tail}`
      : `${trimOnWordBoundary(lead, MAX_DESCRIPTION_LENGTH - shortTail.length)}${shortTail}`;

  return { title, description };
}

// Block-level tags become spaces so a heading does not run into the next paragraph.
const BLOCK_TAG = /<\/?(?:p|div|h[1-6]|li|ul|ol|br|blockquote|section)\b[^>]*>/gi;

/**
 * Plain-text excerpt of tafsir HTML for the verse page: tags and footnotes removed, entities
 * decoded, cut on a word boundary. Rendered as text (never as HTML), so it cannot inject markup.
 */
export function buildTafsirExcerpt(
  html: string | undefined,
  maxLength = TAFSIR_EXCERPT_LENGTH
): string {
  if (!html) return '';
  const text = cleanTranslationText(html.replace(BLOCK_TAG, ' '))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));
  return trimOnWordBoundary(text, maxLength);
}
