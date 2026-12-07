import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

import { isPrefetchable, normalizeUrl, prefetch } from '../lib/prefetch';
import { BrandMark } from './Brand';

type BootStatus = 'pending' | 'loading' | 'done' | 'error';

type BootItem = {
    href: string;
    label: string;
    status: BootStatus;
};

type BootState = {
    items: BootItem[];
    done: boolean;
};

type BootTarget = Pick<BootItem, 'href' | 'label'>;

let snapshot: BootState | null = null;
let started = false;
let finished = false;
let cleanup: (() => void) | null = null;
const listeners = new Set<() => void>();

function emit() {
    listeners.forEach((listener) => listener());
}

function publish(next: BootState) {
    snapshot = next;
    emit();
}

function complete() {
    if (finished) return;

    finished = true;
    cleanup?.();
    cleanup = null;

    if (snapshot && !snapshot.done) {
        publish({ ...snapshot, done: true });
    }
}

function urlFromArgs(args: unknown[]): URL | null {
    for (const arg of args) {
        const detail = (arg as { detail?: { visit?: { url?: URL } } } | null)?.detail;
        if (detail?.visit?.url) return detail.visit.url;

        const url = (arg as { url?: URL } | null)?.url;
        if (url) return url;
    }

    return null;
}

function update(href: string, status: BootStatus) {
    if (!snapshot || snapshot.done) return;

    const items = snapshot.items.map((item) => {
        if (item.href !== href) return item;
        // A background refresh of an already-cached page must not put the boot
        // splash back into a waiting state.
        if (item.status === 'done' || item.status === 'error') return item;

        return { ...item, status };
    });
    const done = items.every((item) => item.status === 'done' || item.status === 'error');

    publish({ items, done });

    if (done) complete();
}

/**
 * Merge explicit boot targets with every internal link currently rendered.
 * The layout and page effects run before this effect, so board cards,
 * organization cards, notification filters, and any other link on screen are
 * already in the DOM and get warmed in the same pass.
 */
function collectTargets(targets: BootTarget[]): BootTarget[] {
    const seen = new Set<string>();
    const items: BootTarget[] = [];

    function add(href: string, label: string) {
        const url = normalizeUrl(href);
        if (!isPrefetchable(url)) return;
        if (seen.has(url)) return;

        seen.add(url);
        items.push({ href: url, label: label || url });
    }

    targets.forEach((target) => add(target.href, target.label));

    if (typeof document !== 'undefined') {
        document.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((anchor) => {
            const href = anchor.getAttribute('href') ?? '';
            if (!href.startsWith('/') || href.startsWith('//')) return;

            add(href, anchor.textContent?.trim() ?? href);
        });
    }

    return items;
}

/**
 * Warms Inertia's in-memory prefetch cache for the main pages once per page
 * load. A browser refresh clears the cache and runs this again, so data is
 * always re-fetched on reload.
 */
export function startBoot(targets: BootTarget[]) {
    if (started || typeof window === 'undefined') return;
    started = true;

    const current = normalizeUrl(window.location.href);
    const items: BootItem[] = collectTargets(targets).map((target) => {
        const url = normalizeUrl(target.href);
        const cached = router.getCached(url);
        const loading = cached?.inFlight === true;

        return {
            ...target,
            href: url,
            status: url === current || (cached && !loading) ? 'done' : loading ? 'loading' : 'pending',
        };
    });

    publish({ items, done: items.every((item) => item.status === 'done' || item.status === 'error') });

    if (items.length === 0 || snapshot?.done) {
        complete();
        return;
    }

    const offPrefetching = router.on('prefetching', (...args: unknown[]) => {
        const url = urlFromArgs(args);
        if (url) update(normalizeUrl(url), 'loading');
    });
    const offPrefetched = router.on('prefetched', (...args: unknown[]) => {
        const url = urlFromArgs(args);
        if (url) update(normalizeUrl(url), 'done');
    });
    const timer = window.setTimeout(() => {
        if (!snapshot || snapshot.done) return;

        publish({
            items: snapshot.items.map((item) =>
                item.status === 'done' || item.status === 'error' ? item : { ...item, status: 'error' },
            ),
            done: true,
        });
        complete();
    }, 20_000);

    cleanup = () => {
        offPrefetching();
        offPrefetched();
        window.clearTimeout(timer);
    };

    items.forEach((item) => {
        if (item.status === 'pending') prefetch(item.href);
    });
}

/**
 * Clear the one-per-document boot state after an auth change, so the next
 * signed-in session warms its own cache.
 */
export function resetBoot() {
    cleanup?.();
    cleanup = null;
    snapshot = null;
    started = false;
    finished = false;
}

export function BootSplash({ targets }: { targets: BootTarget[] }) {
    const [state, setState] = useState<BootState | null>(snapshot);
    const targetsRef = useRef(targets);
    targetsRef.current = targets;

    useEffect(() => {
        if (finished) return;

        const listener = () => setState(snapshot);
        listeners.add(listener);
        startBoot(targetsRef.current);
        setState(snapshot);

        return () => {
            listeners.delete(listener);
        };
    }, []);

    if (!state || state.done) return null;

    const total = state.items.length;
    const completed = state.items.filter((item) => item.status === 'done' || item.status === 'error').length;
    const percent = total === 0 ? 100 : Math.round((completed / total) * 100);

    return (
        <div
            role="status"
            aria-live="polite"
            aria-label="Menyiapkan ruang kerja"
            className="fixed inset-0 z-[70] flex items-center justify-center bg-white/95 px-6 backdrop-blur-sm"
        >
            <div className="w-full max-w-xs">
                <div className="flex items-center justify-center">
                    <BrandMark className="w-12" />
                </div>

                <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                        className="h-full rounded-full bg-emerald-500 transition-[width] duration-500 ease-out"
                        style={{ width: `${percent}%` }}
                    />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                    <span>Menyiapkan ruang kerja…</span>
                    <span>{percent}%</span>
                </div>
            </div>
        </div>
    );
}
