import { buildRobotsTxt } from '@/lib/seo/robotsTxt';
import { getSiteUrl } from '@/lib/seo/site';

export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(buildRobotsTxt(getSiteUrl()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
