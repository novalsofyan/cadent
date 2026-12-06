import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';
import { QueryClientProvider } from '@tanstack/react-query';

import { resetBoot } from './components/BootSplash';
import { reloadInBackground, startPrefetchLifecycle } from './lib/prefetch';
import { getQueryClient } from './lib/query';
import { startMutationToasts } from './lib/toast';

let lastVisit = { method: 'get', path: '' };

router.on('start', (...args: unknown[]) => {
    const detail = (args[0] as { detail?: { visit?: { method?: string; url?: URL } } } | undefined)?.detail;
    lastVisit = {
        method: detail?.visit?.method ?? 'get',
        path: detail?.visit?.url?.pathname ?? '',
    };
});

router.on('success', () => {
    // Cached pages stay warm until the browser is refreshed, so navigation and
    // mutations never pay for a refetch. The only exception is an auth change:
    // another account must never see the previous session's cached pages.
    if (lastVisit.method !== 'get' && (lastVisit.path === '/logout' || lastVisit.path === '/login')) {
        router.flushAll();
        resetBoot();
    }
});

let refreshAfterOptimistic = false;

router.on('navigate', () => {
    // An optimistic visit that is still in flight can replay its old page props
    // onto the page we just navigated to. Refetch once it settles, silently:
    // the user keeps the already-painted page instead of a loading state.
    if (router.hasPendingOptimistic()) {
        refreshAfterOptimistic = true;
    }
});

router.on('finish', () => {
    if (!refreshAfterOptimistic || router.hasPendingOptimistic()) return;

    refreshAfterOptimistic = false;
    reloadInBackground();
});

startPrefetchLifecycle();
startMutationToasts();

void createInertiaApp({
    serverHead: true,
    title: (title) => {
        // The server already renders "Halaman - Cadent" via the framework's
        // title template, but each page's <Head> replaces it on hydration.
        // Keep the suffix idempotent so server and client titles agree.
        const appName = 'Cadent';
        if (!title || title === appName) return appName;
        if (title.endsWith(` - ${appName}`)) return title;

        return `${title} - ${appName}`;
    },
    progress: {
        color: '#F53003',
        delay: 200,
        showSpinner: false,
    },
    defaults: {
        prefetch: {
            // Kept for the whole session. The cache is in memory, so a browser
            // refresh is what actually re-fetches everything.
            cacheFor: '24d',
            hoverDelay: 50,
        },
        visitOptions: (_href, options) => ({
            ...options,
            // Optimistic visits already paint instantly and sync in the
            // background, so their progress bar only adds a fake loading flash.
            showProgress: options.optimistic ? false : options.showProgress,
        }),
    },
    withApp: (app) => <QueryClientProvider client={getQueryClient()}>{app}</QueryClientProvider>,
});
