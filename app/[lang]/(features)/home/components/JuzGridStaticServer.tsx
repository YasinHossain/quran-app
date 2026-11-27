import { Fragment } from 'react';

import { buildTextClasses } from '@/app/shared/design-system/card-tokens';
import { getServerTranslator } from '@/app/shared/i18n/serverLocale';
import { localizeHref } from '@/app/shared/i18n/localeRouting';
import { getAllJuzs } from '@/app/shared/navigation/datasets';
import { buildJuzRoute } from '@/app/shared/navigation/routes';
import { renderCSS } from '@/app/shared/ui/base-card/renderers.css-renderer';
import { useBaseCard as getBaseCard } from '@/app/shared/ui/base-card.utils';
import { formatNumber } from '@/lib/text/localizeNumbers';

import type { UiLanguageCode } from '@/app/shared/i18n/uiLanguages';

interface JuzGridStaticServerProps {
  locale: UiLanguageCode;
  className?: string;
}

/**
 * Server-rendered Juz grid (30 real links). The Juz tab shows it on demand, but it is always in
 * the server HTML so crawlers find every juz page from the home page.
 */
export async function JuzGridStaticServer({
  locale,
  className,
}: JuzGridStaticServerProps): Promise<React.JSX.Element> {
  const { t, surahName } = await getServerTranslator(locale);
  const digits = (value: number): string => formatNumber(value, locale, { useGrouping: false });

  return (
    <div
      className={[
        'grid w-full auto-rows-fr grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
        'gap-y-2.5 md:gap-y-3 xl:gap-y-4 gap-x-2.5 md:gap-x-3 xl:gap-x-4',
        className ? `pb-4 ${className}` : 'pb-4',
      ].join(' ')}
    >
      {getAllJuzs().map((juz) => {
        const { startSurahId, startAyah, endSurahId, endAyah } = juz;
        const hasRange =
          typeof startSurahId === 'number' &&
          typeof startAyah === 'number' &&
          typeof endSurahId === 'number' &&
          typeof endAyah === 'number';
        const subtitle = hasRange
          ? `${surahName(startSurahId)} ${digits(startAyah)} - ${surahName(endSurahId)} ${digits(endAyah)}`
          : juz.surahRange;

        const { commonProps } = getBaseCard({
          href: localizeHref(buildJuzRoute(juz.number), locale),
          scroll: true,
          prefetch: true,
          variant: 'navigation',
          animation: 'navigation',
          className: 'items-center w-full',
          children: (
            <>
              <div className="flex items-center justify-center rounded-xl font-bold transition-colors w-12 h-12 text-lg bg-number-badge text-accent group-hover:bg-number-badge-hover">
                {digits(juz.number)}
              </div>
              <div className="flex-grow min-w-0">
                <p className={`font-semibold ${buildTextClasses('primary', false)} truncate`}>
                  {t('juz_number', { number: digits(juz.number) })}
                </p>
                <p className={`${buildTextClasses('secondary', false)} truncate whitespace-nowrap`}>
                  {subtitle}
                </p>
              </div>
            </>
          ),
        });
        return <Fragment key={juz.number}>{renderCSS(commonProps)}</Fragment>;
      })}
    </div>
  );
}
