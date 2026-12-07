import { router, usePage } from '@inertiajs/react';
import { useEffect } from 'react';

import { clearWarmPages, isPrefetchable, markPageWarm, normalizeUrl } from './prefetch';

type CachedPage = {
    component: string;
    url: string;
    props: Record<string, unknown>;
};

const SHARED_PROPS = ['name', 'auth', 'notifications', 'organizations'] as const;

const pages = new Map<string, CachedPage>();
let installed = false;
let skipCacheUntil = 0;

function asPage(value: unknown): CachedPage | null {
    if (typeof value !== 'object' || value === null) return null;

    const candidate = value as Partial<CachedPage>;
    if (typeof candidate.component !== 'string' || typeof candidate.url !== 'string') return null;
    if (typeof candidate.props !== 'object' || candidate.props === null) return null;

    return candidate as CachedPage;
}

export function rememberPage(page: CachedPage) {
    if (!isPrefetchable(normalizeUrl(page.url))) return;

    pages.set(normalizeUrl(page.url), page);
    markPageWarm(page.url);
}

export function cachedPage(href: string | URL): CachedPage | null {
    return pages.get(normalizeUrl(href)) ?? null;
}

export function clearPageCache() {
    pages.clear();
    clearWarmPages();
}

/**
 * Capture every page payload once it is available, either from a prefetch or
 * from a visit response. The cached copy is what client-side navigation uses,
 * so moving between pages never touches the network again until a browser
 * refresh.
 */
export function startPageCache() {
    if (installed || typeof window === 'undefined') return;
    installed = true;

    router.on('prefetched', (event) => {
        const raw = event.detail.response.data;
        const data = typeof raw === 'string' ? safeJSON(raw) : raw;

        const page = asPage(data);
        if (page) rememberPage(page);
    });

    router.on('success', (event) => {
        rememberPage(event.detail.page as CachedPage);
    });

    // Back/forward restores an older Inertia history snapshot. Don't let that
    // older payload replace the newer page we cached before leaving.
    window.addEventListener('popstate', () => {
        skipCacheUntil = Date.now() + 500;
    });

    router.on('before', (event) => {
        const visit = event.detail.visit;

        // Partial reloads, background visits, and non-GET requests keep their
        // normal Inertia behaviour. Only a regular page navigation is served
        // from the session cache.
        if (visit.method !== 'get' || visit.prefetch || visit.fresh || visit.async) return;
        if ((visit.only?.length ?? 0) > 0 || (visit.except?.length ?? 0) > 0) return;

        const url = normalizeUrl(visit.url);
        const page = pages.get(url);
        if (!page) return;

        router.push({
            url,
            component: page.component,
            props: (currentProps) => {
                const props: Record<string, unknown> = { ...page.props, errors: {}, status: null };

                // Shared props always come from the page currently on screen so
                // the sidebar, auth state, and unread summary never regress to
                // an older snapshot.
                for (const key of SHARED_PROPS) {
                    if (key in currentProps) props[key] = currentProps[key];
                }

                return props;
            },
            preserveScroll: visit.preserveScroll,
            preserveState: visit.preserveState,
            viewTransition: visit.viewTransition,
        });

        return false;
    });
}

function safeJSON(value: string): unknown {
    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

/**
 * Keep the current page's latest props in the cache. Optimistic updates and
 * mutation responses both land here before the next navigation, so returning to
 * a page shows the data the user just changed.
 */
export function PageCacheSync() {
    const page = usePage();

    useEffect(() => {
        if (Date.now() < skipCacheUntil) return;

        rememberPage(page as CachedPage);
    }, [page]);

    return null;
}
