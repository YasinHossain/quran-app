/**
 * Built by hand because `MetadataRoute.Robots` cannot emit `Content-Signal`.
 *
 * - `?_rsc=` URLs are Next.js RSC prefetch payloads, not pages. Googlebot was spending ~30% of its
 *   requests on them, so both the first-parameter and later-parameter forms are blocked.
 * - `Content-Signal` (Cloudflare Content Signals) states usage preferences. `ai-train` is left out
 *   on purpose: that decision is open.
 * - Do not block `/_next/`; Google needs JS/CSS assets to render Next.js pages.
 */
export function buildRobotsTxt(siteUrl: string): string {
  return [
    'User-Agent: *',
    'Content-Signal: search=yes, ai-input=yes',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /offline',
    'Disallow: /*?_rsc=',
    'Disallow: /*&_rsc=',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n');
}
