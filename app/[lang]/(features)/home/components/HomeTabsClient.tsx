'use client';

/**
 * Client-side interactive tabs component.
 * Handles tab switching and search filtering.
 * The initial Surah grid is already rendered by the server.
 */

import dynamic from 'next/dynamic';
import React, { useState, useCallback, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { SurahTab } from './SurahTab';
import { TabNavigation } from './TabNavigation';

import type { Chapter } from '@/types';

interface HomeTabsClientProps {
  searchQuery?: string;
  /** Pre-fetched chapters from server */
  initialChapters: ReadonlyArray<Chapter>;
  /** Server-rendered Surah grid (shown initially) */
  children?: React.ReactNode;
  /** Server-rendered Juz grid; kept in the DOM (hidden) while the Surah tab is active */
  juzGrid?: React.ReactNode;
}

const JuzTab = dynamic(() => import('./JuzTab').then((mod) => ({ default: mod.JuzTab })), {
  loading: () => <JuzTabSkeleton />,
});

function JuzTabSkeleton(): React.JSX.Element {
  return (
    <div className="grid w-full auto-rows-fr grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
      {Array.from({ length: 30 }, (_, i) => (
        <div key={i} className="h-20 rounded-xl bg-surface-navigation/50 animate-pulse" />
      ))}
    </div>
  );
}

export function HomeTabsClient({
  searchQuery = '',
  initialChapters,
  children,
  juzGrid,
}: HomeTabsClientProps): React.JSX.Element {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'surah' | 'juz'>('surah');

  // Track if user has interacted with tabs
  const handleTabChange = useCallback((tab: 'surah' | 'juz') => {
    setActiveTab(tab);
  }, []);

  // Determine what to render
  const shouldShowServerGrid = activeTab === 'surah' && !searchQuery.trim();

  return (
    <section
      id="surahs"
      className="pt-4 sm:pt-5 pb-6 sm:pb-8 max-w-screen-2xl mx-auto w-full px-2 sm:px-3"
    >
      <div className="flex justify-between items-center gap-3 sm:gap-4 mb-6 sm:mb-8 content-visibility-auto animate-fade-in-up animation-delay-600">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-content-primary truncate min-w-0 flex-shrink">
          {activeTab === 'surah' ? t('all_surahs') : t('all_juz')}
        </h2>
        <TabNavigation activeTab={activeTab} onTabChange={handleTabChange} />
      </div>

      {/* Content: Show server-rendered grid or client-rendered content */}
      {activeTab === 'surah' ? (
        shouldShowServerGrid && children ? (
          // Use server-rendered grid when no search/filter is active
          children
        ) : (
          // Use client-rendered grid with filtering
          <SurahTab searchQuery={searchQuery} initialChapters={initialChapters} />
        )
      ) : juzGrid ? null : (
        <Suspense fallback={<JuzTabSkeleton />}>
          <JuzTab />
        </Suspense>
      )}

      {/* Server-rendered Juz links stay in the HTML; the tab only toggles their visibility */}
      {juzGrid ? <div hidden={activeTab !== 'juz'}>{juzGrid}</div> : null}
    </section>
  );
}
