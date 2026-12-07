import { router } from '@inertiajs/react';

// Inertia's prefetch cache is only used to warm payloads. Client-side
// navigation is served from the page cache, so entries are kept for the whole
// browser session and never revalidated in the background.
export const STALE_MS = 24 * 60 * 60_000;
export const PREFETCH_CACHE_FOR: Array<number | string> = [STALE_MS, '24h'];

const DENIED = new Set(['/logout', '/login', '/register']);
const warmed = new Set<string>();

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

/**
 * Warm one internal page. Inertia de-duplicates in-flight and still-fresh
 * prefetches, so callers can request eagerly without creating a request storm.
 * The response is captured by the page cache and served instantly on click.
 */
export function prefetch(href: string) {
    if (typeof window === 'undefined') return;

    const url = normalizeUrl(href);
    if (!isPrefetchable(url) || warmed.has(url)) return;

    router.prefetch(url, {}, { cacheFor: PREFETCH_CACHE_FOR });
}

/** Called once a page payload is available in the client page cache. */
export function markPageWarm(href: string) {
    warmed.add(normalizeUrl(href));
}

export function clearWarmPages() {
    warmed.clear();
}

export function prefetchMany(hrefs: Iterable<string>) {
    for (const href of hrefs) prefetch(href);
}
