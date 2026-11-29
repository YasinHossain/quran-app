#!/usr/bin/env node
/**
 * IndexNow submission (https://www.indexnow.org/documentation).
 *
 * The key file is served at https://appquran.com/64a6b60346f4c880149e28cb2fd090a8.txt (public/64a6b60346f4c880149e28cb2fd090a8.txt).
 *
 * Routine use: submit only the URLs that were added or changed.
 *   npm run seo:indexnow -- https://appquran.com/surah/al-fatihah https://appquran.com/tafsir/al-fatihah/1
 *   npm run seo:indexnow -- --file changed-urls.txt   # one URL per line; blank lines and #comments ignored
 *   npm run seo:indexnow -- --file changed-urls.txt --dry-run   # print the payload without submitting
 *
 * Rare: --sitemap submits every <loc> of /sitemap.xml (follows sitemap indexes). Submitting the whole
 * sitemap puts the host in Bing's "IndexNow batch mode", so keep it for exceptional full resubmits.
 *
 * URLs are sent in batches of <= 10,000.
 */

const HOST = 'appquran.com';
const KEY = '64a6b60346f4c880149e28cb2fd090a8';
const KEY_LOCATION = `https://${HOST}/64a6b60346f4c880149e28cb2fd090a8.txt`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const SITEMAP_URL = `https://${HOST}/sitemap.xml`;
const BATCH_SIZE = 10000;

import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const useSitemap = args.includes('--sitemap');
const fileIndex = args.indexOf('--file');
const filePath = fileIndex === -1 ? undefined : args[fileIndex + 1];
if (fileIndex !== -1 && (!filePath || filePath.startsWith('--'))) {
  console.error('--file needs a path.');
  process.exit(1);
}
const fileUrls = filePath
  ? readFileSync(filePath, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
  : [];
const explicitUrls = args.filter((a, i) => !a.startsWith('--') && i !== fileIndex + 1);

async function collectSitemapUrls(url, seen = new Set()) {
  if (seen.has(url)) return [];
  seen.add(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) =>
    m[1].replace(/&amp;/g, '&')
  );
  if (!/<sitemapindex[\s>]/.test(xml)) return locs;
  const nested = [];
  for (const loc of locs) nested.push(...(await collectSitemapUrls(loc, seen)));
  return nested;
}

async function main() {
  let urls = [...explicitUrls, ...fileUrls];
  if (useSitemap) urls.push(...(await collectSitemapUrls(SITEMAP_URL)));
  urls = [...new Set(urls)];

  if (urls.length === 0) {
    console.error('No URLs. Pass URLs as arguments or use --file <list>.');
    process.exit(1);
  }
  const offHost = urls.filter((u) => new URL(u).hostname !== HOST);
  if (offHost.length > 0) {
    console.error(`URLs must be on ${HOST}: ${offHost.slice(0, 3).join(', ')}`);
    process.exit(1);
  }

  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    const payload = {
      host: HOST,
      key: KEY,
      keyLocation: KEY_LOCATION,
      urlList: urls.slice(i, i + BATCH_SIZE),
    };
    if (dryRun) {
      console.log(JSON.stringify(payload, null, 2));
      continue;
    }
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    });
    console.log(
      `Batch ${i / BATCH_SIZE + 1}: ${payload.urlList.length} URLs -> HTTP ${res.status}`
    );
    if (!res.ok && res.status !== 202) process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
