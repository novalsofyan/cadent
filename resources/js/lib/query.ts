import { QueryClient, useQuery } from '@tanstack/react-query';
import { usePage } from '@inertiajs/react';
import { useEffect } from 'react';

import type { Notification, NotificationSummary, SharedProps } from '../types';

export const STALE_MS = 5 * 60_000;
export const GC_MS = 24 * 60 * 60_000;

export const queryKeys = {
    notifications: ['notifications'] as const,
    notificationSummary: ['notifications', 'summary'] as const,
};

export type NotificationSummaryState = NotificationSummary & {
    // Optimistic overlays. The server payload stays untouched until the next
    // background refetch confirms it.
    readIds: number[];
    allReadAt: string | null;
};

let browserQueryClient: QueryClient | null = null;

/**
 * One client for the whole browser session (so Inertia page swaps never lose
 * the cache), but a fresh client per server render (so SSR requests can never
 * leak one user's data into another).
 */
export function getQueryClient(): QueryClient {
    if (typeof window === 'undefined') return createQueryClient();

    browserQueryClient ??= createQueryClient();

    return browserQueryClient;
}

function createQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: STALE_MS,
                gcTime: GC_MS,
                refetchOnWindowFocus: true,
                retry: 1,
            },
        },
    });
}

export function summaryStateFromProps(summary: NotificationSummary): NotificationSummaryState {
    return { ...summary, readIds: [], allReadAt: null };
}

export function notificationReadAt(notification: Notification, summary: NotificationSummaryState): string | null {
    if (notification.read_at !== null) return notification.read_at;
    if (summary.readIds.includes(notification.id)) return new Date().toISOString();
    if (
        summary.allReadAt !== null &&
        new Date(notification.created_at).getTime() <= new Date(summary.allReadAt).getTime()
    ) {
        return summary.allReadAt;
    }

    return null;
}

export function isNotificationRead(notification: Notification, summary: NotificationSummaryState): boolean {
    return notificationReadAt(notification, summary) !== null;
}

export async function fetchNotificationSummary(): Promise<NotificationSummaryState> {
    const response = await fetch('/notifications/summary', {
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
    });

    if (!response.ok) throw new Error(`Notification summary failed: ${response.status}`);

    const summary = (await response.json()) as NotificationSummary;

    return summaryStateFromProps(summary);
}

export function prefetchNotificationSummary() {
    if (typeof window === 'undefined') return;

    void getQueryClient().prefetchQuery({
        queryKey: queryKeys.notificationSummary,
        queryFn: fetchNotificationSummary,
        staleTime: STALE_MS,
    });
}

/**
 * Reads the single notification summary used by the bell and the notification
 * page. Inertia props only seed the cache once; a stale prefetched page can
 * never overwrite a newer optimistic value.
 */
export function useNotificationSummary(): NotificationSummaryState {
    const { notifications } = usePage<SharedProps>().props;

    // Opening the channel here (not only when broadcasting) lets every tab
    // receive optimistic updates made in another tab.
    useEffect(() => {
        channel();
    }, []);

    const query = useQuery({
        queryKey: queryKeys.notificationSummary,
        queryFn: fetchNotificationSummary,
        initialData: () => summaryStateFromProps(notifications),
        staleTime: STALE_MS,
        gcTime: GC_MS,
        refetchOnWindowFocus: true,
        refetchInterval: STALE_MS,
    });

    return query.data;
}

export function broadcastNotificationSummary(summary: NotificationSummaryState) {
    channel()?.postMessage(summary);
}

function channel(): BroadcastChannel | null {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return null;

    channelInstance ??= new BroadcastChannel('cadent:notifications');
    if (!channelListening) {
        channelListening = true;
        channelInstance.onmessage = (event: MessageEvent<NotificationSummaryState>) => {
            if (!isSummaryState(event.data)) return;

            getQueryClient().setQueryData(queryKeys.notificationSummary, event.data);
        };
    }

    return channelInstance;
}

let channelInstance: BroadcastChannel | null = null;
let channelListening = false;

function isSummaryState(value: unknown): value is NotificationSummaryState {
    if (typeof value !== 'object' || value === null) return false;

    const candidate = value as Partial<NotificationSummaryState>;

    return Array.isArray(candidate.items) && typeof candidate.unread === 'number';
}
