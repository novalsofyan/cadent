import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

router.on('success', () => {
    // Prefetches make navigation instant; clearing them after every completed
    // visit keeps every next page fresh instead of serving a stale snapshot.
    router.flushAll();
});

let refreshAfterOptimistic = false;

router.on('navigate', () => {
    // An optimistic visit that is still in flight can replay its old page props
    // onto the page we just navigated to. Remember to refetch once it settles.
    if (router.hasPendingOptimistic()) {
        refreshAfterOptimistic = true;
    }
});

router.on('finish', () => {
    if (!refreshAfterOptimistic || router.hasPendingOptimistic()) return;

    refreshAfterOptimistic = false;
    router.reload();
});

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
            cacheFor: '30s',
            hoverDelay: 50,
        },
        visitOptions: (_href, options) => ({
            ...options,
            // Optimistic visits already paint instantly and sync in the
            // background, so their progress bar only adds a fake loading flash.
            showProgress: options.optimistic ? false : options.showProgress,
        }),
    },
});
