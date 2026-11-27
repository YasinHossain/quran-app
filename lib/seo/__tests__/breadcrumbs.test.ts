import { buildBreadcrumbListJsonLd } from '../breadcrumbs';

test('numbers crumbs from 1 as a schema.org BreadcrumbList', () => {
  const jsonLd = buildBreadcrumbListJsonLd([
    { name: 'Home', item: 'https://appquran.com/' },
    { name: 'Surahs', item: 'https://appquran.com/surah' },
  ]);
  expect(jsonLd['@type']).toBe('BreadcrumbList');
  expect(jsonLd['itemListElement']).toEqual([
    { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://appquran.com/' },
    { '@type': 'ListItem', position: 2, name: 'Surahs', item: 'https://appquran.com/surah' },
  ]);
});
