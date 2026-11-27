import Link from 'next/link';

import { getServerTranslator } from '@/app/shared/i18n/serverLocale';
import { localizeHref } from '@/app/shared/i18n/localeRouting';
import { buildVerseRoute } from '@/app/shared/navigation/routes';
import {
  getPassageNames,
  getWellKnownPassagesByKind,
  type WellKnownPassage,
} from '@/lib/seo/wellKnownPassages';
import { localizeDigits } from '@/lib/text/localizeNumbers';

import type { UiLanguageCode } from '@/app/shared/i18n/uiLanguages';

interface PopularVersesProps {
  locale: UiLanguageCode;
}

const formatVerseKey = (passage: WellKnownPassage, locale: UiLanguageCode): string => {
  const { surah, firstVerse, lastVerse } = passage;
  const range = lastVerse > firstVerse ? `${firstVerse}-${lastVerse}` : String(firstVerse);
  return localizeDigits(`${surah}:${range}`, locale);
};

/**
 * Server-rendered shortcuts to the verses people look for by name ("Ayat al-Kursi") or by a
 * famous phrase. Names and references only (no Quran text), each linking to the verse page of
 * the passage's first verse so crawlers and readers reach those pages from the home page.
 */
export async function PopularVerses({ locale }: PopularVersesProps): Promise<React.JSX.Element> {
  const { t, surahName } = await getServerTranslator(locale);
  const passages = [...getWellKnownPassagesByKind('name'), ...getWellKnownPassagesByKind('phrase')];

  return (
    <section
      aria-labelledby="popular-verses-heading"
      className="w-full mx-auto text-start"
      style={{ maxWidth: 'clamp(18rem, 80vw, 64rem)' }}
    >
      <h2
        id="popular-verses-heading"
        className="mb-3 px-1 text-lg sm:text-xl font-bold text-content-primary"
      >
        {t('home_popular_verses')}
      </h2>
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3 list-none p-0 m-0">
        {passages.map((passage) => {
          const { primary } = getPassageNames(passage, locale);
          const href = localizeHref(buildVerseRoute(passage.surah, passage.firstVerse), locale);
          return (
            <li key={passage.id}>
              <Link
                href={href}
                prefetch={false}
                className="group flex min-h-touch flex-col justify-center gap-0.5 rounded-2xl border border-border bg-surface px-3 py-2 sm:px-4 sm:py-2.5 transition-colors hover:border-accent/40 hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="text-sm font-semibold leading-snug text-content-primary group-hover:text-accent sm:text-base">
                  {primary}
                </span>
                <span className="text-xs text-content-secondary sm:text-sm">
                  {surahName(passage.surah)} <bdi dir="ltr">{formatVerseKey(passage, locale)}</bdi>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
