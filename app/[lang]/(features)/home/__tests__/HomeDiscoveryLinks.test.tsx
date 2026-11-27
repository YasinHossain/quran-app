import { renderToStaticMarkup } from 'react-dom/server';

import { JuzGridStaticServer } from '@/app/[lang]/(features)/home/components/JuzGridStaticServer';
import { PopularVerses } from '@/app/[lang]/(features)/home/components/PopularVerses';
import { getWellKnownPassagesByKind } from '@/lib/seo/wellKnownPassages';

const hrefsOf = (html: string): string[] =>
  [...html.matchAll(/<a[^>]*\shref="([^"]+)"/g)].map((match) => match[1]!);

describe('home discovery links (server HTML)', () => {
  it('links every juz page, locale-prefixed off the default language', async () => {
    const en = hrefsOf(renderToStaticMarkup(await JuzGridStaticServer({ locale: 'en' })));
    const bn = hrefsOf(renderToStaticMarkup(await JuzGridStaticServer({ locale: 'bn' })));

    expect(en).toEqual(Array.from({ length: 30 }, (_, i) => `/juz/${i + 1}`));
    expect(bn).toEqual(Array.from({ length: 30 }, (_, i) => `/bn/juz/${i + 1}`));
  });

  it('links popular verses to the first verse page, names before phrases', async () => {
    const en = renderToStaticMarkup(await PopularVerses({ locale: 'en' }));
    const bn = renderToStaticMarkup(await PopularVerses({ locale: 'bn' }));

    expect(hrefsOf(en)).toContain('/surah/al-baqarah/255');
    expect(hrefsOf(en)).toContain('/surah/al-baqarah/285');
    expect(hrefsOf(bn)).toContain('/bn/surah/al-baqarah/255');
    expect(bn).toContain('আয়াতুল কুরসি');
    expect(bn).toContain('২:২৫৫');

    const kinds = [...getWellKnownPassagesByKind('name'), ...getWellKnownPassagesByKind('phrase')];
    expect(hrefsOf(en)).toHaveLength(kinds.length);
    expect(hrefsOf(en)[0]).toBe(`/surah/${hrefsOf(en)[0]!.split('/')[2]}/${kinds[0]!.firstVerse}`);
  });
});
