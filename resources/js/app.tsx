import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

import { resetBoot } from './components/BootSplash';
import { NotificationProvider } from './lib/notifications';
import { clearPageCache, startPageCache } from './lib/page-cache';
import { startMutationToasts } from './lib/toast';
import type { SharedProps } from './types';

let lastVisit = { method: 'get', path: '' };

router.on('start', (...args: unknown[]) => {
    const detail = (args[0] as { detail?: { visit?: { method?: string; url?: URL } } } | undefined)?.detail;
    lastVisit = {
        method: detail?.visit?.method ?? 'get',
        path: detail?.visit?.url?.pathname ?? '',
    };
});

router.on('success', () => {
    // Cached pages stay warm until the browser is refreshed. The only exception
    // is an auth change: another account must never see the previous session's
    // cached pages.
    if (lastVisit.method !== 'get' && (lastVisit.path === '/logout' || lastVisit.path === '/login')) {
        router.flushAll();
        clearPageCache();
        resetBoot();
    }
});

startPageCache();
startMutationToasts();

void createInertiaApp({
    pages: { path: './pages', lazy: false },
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
    withApp: (app, { page }) => {
        const props = page.props as unknown as SharedProps;

        return (
            <NotificationProvider userID={props.auth?.user?.id ?? null} summary={props.notifications}>
                {app}
            </NotificationProvider>
        );
    },
});
