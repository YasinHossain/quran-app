import { notFound } from 'next/navigation';

import { TAFSIR_LANGUAGES } from '@/app/shared/i18n/languageRegistry';
import {
  getPageUiLanguage,
  getServerReaderDefaults,
  getServerTranslator,
  getTafsirMetadataTemplates,
} from '@/app/shared/i18n/serverLocale';
import { buildTafsirRoute } from '@/app/shared/navigation/routes';
import {
  getNextVerse,
  getPreviousVerse,
  parseVerseAddress,
  type VerseAddress,
} from '@/app/shared/navigation/verseNavigation';
import { getChaptersServer, getTafsirVersePageDataServer, toVerseCounts } from '@/lib/api/server';
import { buildBreadcrumbListJsonLd, buildVerseBreadcrumbItems } from '@/lib/seo/breadcrumbs';
import { buildLocalizedPageMetadata, localizedUrl } from '@/lib/seo/localizedMetadata';
import { resolveSurahParam } from '@/lib/seo/surahSlugs';
import { buildTafsirMetadataText } from '@/lib/seo/tafsirMetadata';
import { localizeDigits } from '@/lib/text/localizeNumbers';

import TafsirVersePageClient from './components/TafsirVersePageClient';

import type { UiLanguageCode } from '@/app/shared/i18n/uiLanguages';
import type { Metadata } from 'next';

// Rendered on first request (verses x languages are not pre-built), then cached for a day (ISR).
export const revalidate = 604800; // 7 days

/** None at build time; defining it (even empty) makes the route ISR instead of per request. */
export function generateStaticParams(): Array<{ surahId: string; ayahId: string }> {
  return [];
}

interface TafsirVersePageProps {
  params: Promise<{ lang: string; surahId: string; ayahId: string }>;
}

/**
 * The surah segment is the slug (`al-baqarah`); unknown surahs and verses that do not exist
 * (`/tafsir/al-baqarah/999`, `/tafsir/al-baqarah/abc`) 404, validated like the verse page.
 */
async function resolveTafsirParams(params: TafsirVersePageProps['params']): Promise<{
  surahId: number;
  ayahId: number;
  chapter: Awaited<ReturnType<typeof getChaptersServer>>[number];
  address: VerseAddress;
  previous: VerseAddress | null;
  next: VerseAddress | null;
}> {
  const { surahId, ayahId } = await params;
  const surah = resolveSurahParam(surahId);
  if (!surah) notFound();
  const chapters = await getChaptersServer();
  const verseCounts = toVerseCounts(chapters);
  const address = parseVerseAddress(String(surah.id), ayahId, verseCounts);
  const chapter = address && chapters.find((c) => c.id === address.surahId);
  if (!address || !chapter) notFound();
  return {
    surahId: address.surahId,
    ayahId: address.verseId,
    chapter,
    address,
    previous: getPreviousVerse(address, verseCounts),
    next: getNextVerse(address, verseCounts),
  };
}

/** Same arguments for metadata and page body, so the cached server fetches are shared. */
const getPageData = (verseKey: string, locale: UiLanguageCode) => {
  const { translationIds, wordLang, tafsirId } = getServerReaderDefaults(locale);
  return getTafsirVersePageDataServer({
    verseKey,
    tafsirId,
    translationIds,
    wordLang,
    tajweed: false,
  });
};

export async function generateMetadata({ params }: TafsirVersePageProps): Promise<Metadata> {
  const { surahId, ayahId, chapter } = await resolveTafsirParams(params);
  const path = buildTafsirRoute(surahId, ayahId);
  const verseKey = `${surahId}:${ayahId}`;

  const locale = await getPageUiLanguage(params);
  const { translationIds } = getServerReaderDefaults(locale);
  const [translator, pageData] = await Promise.all([
    getServerTranslator(locale),
    // Throws on upstream failure, so no fallback title is cached with the page (ISR).
    getPageData(verseKey, locale),
  ]);
  const chapterName = translator.chapterName(chapter);

  const translations = pageData?.verse.translations;
  const translationText = translationIds.length
    ? (translations?.find((t) => t.resource_id === translationIds[0])?.text ??
      translations?.[0]?.text)
    : // Arabic UI renders no translation; the verse itself leads the snippet.
      pageData?.verse.text_uthmani;

  const { title, description } = buildTafsirMetadataText({
    chapterName,
    verseKey,
    translationText,
    templates: getTafsirMetadataTemplates(translator),
  });

  // Languages without their own tafsir (Hindi) serve another language's text, and non-indexable
  // languages stay out of search: both are noindex, and not an hreflang alternate.
  return buildLocalizedPageMetadata({
    path,
    locale,
    title,
    description,
    languages: TAFSIR_LANGUAGES,
  });
}

const toNavTarget = (address: VerseAddress | null) =>
  address ? { surahId: String(address.surahId), ayahId: address.verseId } : null;

export default async function TafsirVersePage({
  params,
}: TafsirVersePageProps): Promise<React.JSX.Element> {
  const { surahId, ayahId, chapter, address, previous, next } = await resolveTafsirParams(params);
  const verseKey = `${surahId}:${ayahId}`;
  const locale = await getPageUiLanguage(params);

  const [translator, { verse, tafsirHtml, tafsirResource }] = await Promise.all([
    getServerTranslator(locale),
    getPageData(verseKey, locale),
  ]);

  // "Tafsir of Surah Al-Baqarah 2:255": the same translated string as the metadata fallback title.
  const heading = translator.t('seo_tafsir_title_fallback', {
    chapter: translator.t('seo_surah_name', { name: translator.chapterName(chapter) }),
    verseKey: localizeDigits(verseKey, locale),
  });
  const jsonLd = buildBreadcrumbListJsonLd([
    ...buildVerseBreadcrumbItems(translator, chapter, address),
    { name: heading, item: localizedUrl(buildTafsirRoute(surahId, ayahId), locale) },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <TafsirVersePageClient
        heading={heading}
        surahId={String(surahId)}
        ayahId={String(ayahId)}
        initialVerse={verse}
        initialTafsirHtml={tafsirHtml}
        initialTafsirResource={tafsirResource}
        initialPrev={toNavTarget(previous)}
        initialNext={toNavTarget(next)}
      />
    </>
  );
}
