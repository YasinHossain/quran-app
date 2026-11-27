import { buildRobotsTxt } from '../robotsTxt';

describe('buildRobotsTxt', () => {
  const lines = buildRobotsTxt('https://appquran.com').split('\n');

  test('blocks RSC prefetch payloads but not pages or /_next/', () => {
    expect(lines).toContain('Disallow: /*?_rsc=');
    expect(lines).toContain('Disallow: /*&_rsc=');
    expect(lines).toContain('Allow: /');
    expect(lines).toContain('Disallow: /api/');
    expect(lines).toContain('Disallow: /offline');
    expect(lines.some((l) => l.includes('/_next'))).toBe(false);
  });

  test('declares search and ai-input signals without choosing ai-train', () => {
    expect(lines).toContain('Content-Signal: search=yes, ai-input=yes');
    expect(lines.join('\n')).not.toContain('ai-train');
  });

  test('points at the sitemap of the given site', () => {
    expect(lines).toContain('Sitemap: https://appquran.com/sitemap.xml');
  });
});
