import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

router.on('success', () => {
    // Prefetches make navigation instant; clearing them after every completed
    // visit keeps every next page fresh instead of serving a stale snapshot.
    router.flushAll();
});

void createInertiaApp({
    serverHead: true,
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
