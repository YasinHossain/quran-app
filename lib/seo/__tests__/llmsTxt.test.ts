import { buildLlmsTxt } from '@/lib/seo/llmsTxt';

describe('buildLlmsTxt', () => {
  const text = buildLlmsTxt(new Map([[1, 'Al-Fatihah']]));
  const surahLinks = text.split('\n').filter((line) => /^- \[\d+\. /.test(line));

  it('lists all 114 surahs with canonical slug URLs', () => {
    expect(surahLinks).toHaveLength(114);
    expect(surahLinks[0]).toMatch(/^- \[1\. Al-Fatihah\]\(https?:\/\/[^)]+\/surah\/al-fatihah\)$/);
    expect(surahLinks[113]).toMatch(/^- \[114\. An-Nas\]\(https?:\/\/[^)]+\/surah\/an-nas\)$/);
  });

  it('starts with the llms.txt H1 and summary and documents the URL patterns', () => {
    expect(text.startsWith('# Al Quran\n\n> ')).toBe(true);
    expect(text).toContain('/surah/{slug}/{verse}');
    expect(text).toContain('/tafsir/{slug}/{verse}');
  });

  it('lists the named passages with their canonical verse URLs', () => {
    expect(text).toContain('## Well-known passages');
    expect(text).toMatch(
      /^- \[Ayat al-Kursi\]\(https?:\/\/[^)]+\/surah\/al-baqarah\/255\): 2:255; also Ayatul Kursi/m
    );
    expect(text).toMatch(/\/surah\/al-baqarah\/285\): 2:285-286/);
    expect(text).not.toContain('Bismillah');
  });
});
