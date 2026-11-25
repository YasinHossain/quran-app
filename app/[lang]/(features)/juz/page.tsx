import Link from 'next/link';

import { localizeHref } from '@/app/shared/i18n/localeRouting';
import {
  getPageUiLanguage,
  getServerTranslator,
  type LangParams,
} from '@/app/shared/i18n/serverLocale';
import { getAllJuzs } from '@/app/shared/navigation/datasets';
import { getJuzSurahRanges } from '@/lib/seo/juzSurahs';
import { buildLocalizedPageMetadata } from '@/lib/seo/localizedMetadata';
import { SITE_NAME } from '@/lib/seo/site';

import type { ServerTranslator } from '@/app/shared/i18n/serverLocale';
import type { JuzSummary } from '@/app/shared/navigation/types';
import type { Metadata } from 'next';

/** "Al-Fatihah 1 – Al-Baqarah 141": the first and last verse of the juz, in the page language. */
function buildVerseSpan(translator: ServerTranslator, juz: JuzSummary): string | undefined {
  const ranges = getJuzSurahRanges(juz);
  const first = ranges[0];
  const last = ranges[ranges.length - 1];
  if (!first || !last) return undefined;
  return `${translator.surahName(first.surahId)} ${first.startAyah} – ${translator.surahName(
    last.surahId
  )} ${last.endAyah}`;
}

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const locale = await getPageUiLanguage(params);
  const { t } = await getServerTranslator(locale);

  return buildLocalizedPageMetadata({
    path: '/juz',
    locale,
    title: t('seo_juz_index_title'),
    description: t('seo_juz_index_description', { siteName: SITE_NAME }),
  });
}

export default async function JuzIndexPage({
  params,
}: {
  params: LangParams;
}): Promise<React.JSX.Element> {
  const locale = await getPageUiLanguage(params);
  const translator = await getServerTranslator(locale);
  const { t } = translator;
  const juzs = getAllJuzs();
  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-3">{t('seo_juz_index_title')}</h1>
      <p className="mb-5 max-w-prose text-muted">{t('juz_index_intro')}</p>
      <ul className="space-y-2">
        {juzs.map((j) => {
          const span = buildVerseSpan(translator, j);
          return (
            <li key={j.number}>
              <Link href={localizeHref(`/juz/${j.number}`, locale)}>
                {t('juz_number', { number: j.number })}
              </Link>
              {span ? <span className="ms-2 text-sm text-muted">{span}</span> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
