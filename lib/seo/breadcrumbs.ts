import { buildSurahRoute, buildVerseRoute } from '@/app/shared/navigation/routes';
import { formatVerseKey, type VerseAddress } from '@/app/shared/navigation/verseNavigation';
import { localizedUrl } from '@/lib/seo/localizedMetadata';
import { SITE_NAME } from '@/lib/seo/site';
import { localizeDigits } from '@/lib/text/localizeNumbers';

import type { ServerTranslator } from '@/app/shared/i18n/serverLocale';
import type { Chapter } from '@/types';

export interface BreadcrumbItem {
  name: string;
  /** Absolute URL. */
  item: string;
}

/** Home > Surahs > surah > verse. The verse page is the last crumb; deeper pages append theirs. */
export function buildVerseBreadcrumbItems(
  translator: ServerTranslator,
  chapter: Chapter,
  address: VerseAddress
): BreadcrumbItem[] {
  const { locale } = translator;
  return [
    { name: SITE_NAME, item: localizedUrl('/', locale) },
    { name: translator.t('surah_tab'), item: localizedUrl('/surah', locale) },
    {
      name: translator.chapterName(chapter),
      item: localizedUrl(buildSurahRoute(address.surahId), locale),
    },
    {
      // Visible numbers follow the page language; URLs keep `2:255`.
      name: localizeDigits(formatVerseKey(address), locale),
      item: localizedUrl(buildVerseRoute(address.surahId, address.verseId), locale),
    },
  ];
}

export function buildBreadcrumbListJsonLd(items: BreadcrumbItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      ...crumb,
    })),
  };
}
