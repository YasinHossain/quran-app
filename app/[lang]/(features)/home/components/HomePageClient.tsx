'use client';

/**
 * Client-side Home Page component.
 * Handles all interactive features while leveraging server-rendered content.
 */

import { memo } from 'react';

import { HomeFooter } from './HomeFooter';
import { HomeHeader } from './HomeHeader';
import { HomePageBackground } from './HomePageBackground';
import { HomeQuickLinks } from './HomeQuickLinks';
import { HomeSearch } from './HomeSearch';
import { HomeTabsClient } from './HomeTabsClient';
import { VerseOfDay } from './VerseOfDay';

import type { Chapter, Verse } from '@/types';

interface HomePageClientProps {
  className?: string;
  /** Pre-fetched chapters from server */
  initialChapters: ReadonlyArray<Chapter>;
  /** Pre-fetched verses of the day from server (up to 5) */
  initialVerses?: Verse[] | undefined;
  /** Server-rendered Surah grid (children) */
  children?: React.ReactNode;
  /** Server-rendered Juz grid, shown by the Juz tab (always present in the server HTML) */
  juzGrid?: React.ReactNode;
  /** Server-rendered "Popular verses" links, shown under the Verse of the Day */
  popularVerses?: React.ReactNode;
}

/**
 * Client-side home page with mobile-first responsive design.
 *
 * Features:
 * - Comprehensive search functionality with instant results
 * - Tab navigation between different content views
 * - Verse of the Day display with smooth rotation
 * - Theme toggle functionality
 *
 * Architecture compliance:
 * - Uses memo() for performance optimization
 * - Implements mobile-first responsive design
 * - Accepts server-rendered children for instant content display
 */
export const HomePageClient = memo(function HomePageClient({
  className,
  initialChapters,
  initialVerses,
  children,
  juzGrid,
  popularVerses,
}: HomePageClientProps) {
  return (
    <div
      className={`relative min-h-[100dvh] flex flex-col bg-background text-foreground ${className || ''}`}
    >
      <HomePageBackground />

      <div className="relative z-10 flex flex-col px-2 sm:px-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:px-6 md:pb-10 lg:px-8">
        <HomeHeader />

        <main className="flex-grow flex flex-col items-center justify-center text-center space-y-6 pt-6 pb-6 md:pt-12 md:pb-10 md:space-y-8">
          {/* Title - scales with content */}
          <div className="content-visibility-auto mb-4 md:mb-6">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground leading-tight">
              Al Quran
            </h1>
          </div>

          {/* Search bar - Third widest */}
          <div className="w-full mx-auto" style={{ maxWidth: 'clamp(16rem, 70vw, 44rem)' }}>
            <HomeSearch />
          </div>

          {/* Verse of the Day - Simple, performant version */}
          {initialVerses && initialVerses.length > 0 && (
            <div className="w-full mx-auto" style={{ maxWidth: 'clamp(18rem, 80vw, 64rem)' }}>
              <VerseOfDay verses={initialVerses} chapters={initialChapters} />
            </div>
          )}

          {/* Quick Links - Navigation to bookmarks sections */}
          <div className="w-full mx-auto mt-12 md:mt-14 -mb-4 md:-mb-6">
            <HomeQuickLinks />
          </div>

          {popularVerses && (
            <div className="w-full mt-10 md:mt-12 px-2 sm:px-3 lg:px-0">{popularVerses}</div>
          )}
        </main>

        {/* Tabs section with server-rendered grid as children */}
        <HomeTabsClient initialChapters={initialChapters} juzGrid={juzGrid}>
          {children}
        </HomeTabsClient>

        {/* Footer with beta notice and legal links */}
        <HomeFooter />
      </div>
    </div>
  );
});
