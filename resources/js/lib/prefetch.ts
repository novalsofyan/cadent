import { router } from '@inertiajs/react';

// Inertia's prefetch cache is the server-state cache for page payloads. Keep
// entries fresh for a few minutes and usable for a day, then replace them
// silently in the background (stale-while-revalidate) instead of blocking the
// next navigation with a loading screen.
export const STALE_MS = 5 * 60_000;
export const PREFETCH_CACHE_FOR: Array<number | string> = [STALE_MS, '24h'];

const DENIED = new Set(['/logout', '/login', '/register']);
const entries = new Map<string, number>();
const revalidating = new Set<string>();
let lifecycleStarted = false;

export function normalizeUrl(href: string | URL): string {
    if (typeof window === 'undefined') return String(href);

    const url = typeof href === 'string' ? new URL(href, window.location.origin) : href;

    return `${url.pathname}${url.search}`;
}

function pathOf(url: string): string {
    return url.split('?')[0];
}

export function isPrefetchable(url: string): boolean {
    if (!url.startsWith('/') || url.startsWith('//')) return false;

    return !DENIED.has(pathOf(url));
}

export function isFresh(url: string): boolean {
    const fetchedAt = entries.get(normalizeUrl(url));

    return fetchedAt !== undefined && Date.now() - fetchedAt < STALE_MS;
}

/**
 * Warm one internal page. Inertia de-duplicates in-flight and still-fresh
 * prefetches, so callers can request eagerly without creating a request storm.
 */
export function prefetch(href: string) {
    if (typeof window === 'undefined') return;

    const url = normalizeUrl(href);
    if (!isPrefetchable(url)) return;

    router.prefetch(url, {}, { cacheFor: PREFETCH_CACHE_FOR });
}

export function prefetchMany(hrefs: Iterable<string>) {
    for (const href of hrefs) prefetch(href);
}

function schedule(task: () => void, delay = 150) {
    if (typeof window === 'undefined') return;

    window.setTimeout(task, delay);
}

/**
 * Refresh the current page in the background when it was served from a stale
 * prefetched entry. The user keeps seeing cached content; the network response
 * swaps in quietly when it arrives.
 */
export function revalidateCurrentPage({ force = false }: { force?: boolean } = {}) {
    if (typeof window === 'undefined') return;

    const url = normalizeUrl(window.location.href);
    if (!isPrefetchable(url)) return;
    if (!router.getCached(url)) return;
    if (!force && isFresh(url)) return;
    if (revalidating.has(url)) return;

    revalidating.add(url);
    router.flush(url);
    router.reload({
        showProgress: false,
        onFinish: () => {
            revalidating.delete(url);
            entries.set(url, Date.now());
        },
    });
}

/**
 * Silent reload used after an optimistic visit finishes. It replaces the old
 * workaround that called `router.reload()` and flashed a visible loading bar.
 */
export function reloadInBackground() {
    if (typeof window === 'undefined') return;

    const url = normalizeUrl(window.location.href);
    router.flush(url);
    router.reload({ showProgress: false });
}

/**
 * Wires the session-wide cache behaviour:
 * - leaving a page warms it for the trip back,
 * - opening a prefetched page revalidates it if it is stale,
 * - a successful mutation re-warms the page it landed on,
 * - returning to the tab refreshes the current page in the background.
 */
export function startPrefetchLifecycle() {
    if (typeof window === 'undefined' || lifecycleStarted) return;
    lifecycleStarted = true;

    let currentUrl = normalizeUrl(window.location.href);
    let lastMethod = 'get';

    router.on('prefetching', (event) => {
        entries.delete(normalizeUrl(event.detail.visit.url));
    });

    router.on('prefetched', (event) => {
        entries.set(normalizeUrl(event.detail.visit.url), Date.now());
    });

    router.on('start', (event) => {
        const visit = event.detail.visit;
        lastMethod = visit.method;

        if (visit.method !== 'get') return;

        const target = normalizeUrl(visit.url);
        if (target !== currentUrl) prefetch(currentUrl);
    });

    router.on('navigate', (event) => {
        currentUrl = normalizeUrl(event.detail.page.url);

        if (event.detail.cached) schedule(() => revalidateCurrentPage());
    });

    router.on('success', (event) => {
        const url = normalizeUrl(event.detail.page.url);
        entries.set(url, Date.now());

        if (lastMethod !== 'get') schedule(() => prefetch(url), 300);
    });

    window.addEventListener('focus', () => schedule(() => revalidateCurrentPage()));

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) schedule(() => revalidateCurrentPage());
    });
}
