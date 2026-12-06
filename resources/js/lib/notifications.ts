import { router } from '@inertiajs/react';

import type { Notification } from '../types';
import { prefetch } from './prefetch';
import {
    broadcastNotificationSummary,
    getQueryClient,
    isNotificationRead,
    queryKeys,
    type NotificationSummaryState,
} from './query';
import { toast } from './toast';

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}

/**
 * Warm the notification target before the click. The cache config is shared
 * with every other prefetch, so the entry opened here is the same entry used by
 * the board page.
 */
export function prefetchNotification(notification: Notification) {
    if (notification.url) prefetch(notification.url);
}

/**
 * Open a notification and mark it read. The badge changes before the request
 * leaves the browser; a failed request rolls the snapshot back and raises an
 * error toast without blocking the navigation.
 */
export function openNotification(notification: Notification) {
    if (notification.read_at === null) void markNotificationRead(notification);

    if (notification.url) router.visit(notification.url);
}

export function markAllNotificationsRead() {
    void optimisticSummary(
        (summary) => {
            const readAt = new Date().toISOString();

            return {
                ...summary,
                unread: 0,
                allReadAt: readAt,
                items: summary.items.map((item) => (item.read_at === null ? { ...item, read_at: readAt } : item)),
            };
        },
        () =>
            new Promise<void>((resolve, reject) => {
                router.post(
                    '/notifications/read-all',
                    {},
                    {
                        preserveScroll: true,
                        preserveState: true,
                        onSuccess: () => resolve(),
                        onError: () => reject(new Error('read-all failed')),
                        onHttpException: () => reject(new Error('read-all failed')),
                        onNetworkError: () => reject(new Error('read-all failed')),
                    },
                );
            }),
        // The global mutation toast already reports this visit's outcome.
        null,
    );
}

async function markNotificationRead(notification: Notification) {
    await optimisticSummary(
        (summary) => {
            const alreadyRead = isNotificationRead(notification, summary);
            const readAt = new Date().toISOString();

            return {
                ...summary,
                unread: alreadyRead ? summary.unread : Math.max(0, summary.unread - 1),
                readIds: alreadyRead ? summary.readIds : [...summary.readIds, notification.id],
                items: summary.items.map((item) =>
                    item.id === notification.id ? { ...item, read_at: item.read_at ?? readAt } : item,
                ),
            };
        },
        async () => {
            const response = await fetch(`/notifications/${notification.id}/read`, {
                method: 'PATCH',
                headers: {
                    'X-XSRF-TOKEN': xsrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                keepalive: true,
            });

            if (!response.ok) throw new Error(`mark read failed: ${response.status}`);
        },
        'Gagal menandai notifikasi dibaca.',
    );
}

/**
 * Mirrors TanStack Query's documented optimistic lifecycle without a hook:
 * cancel in-flight reads, snapshot, write, rollback on error, and reconcile in
 * the background once the request settles.
 */
async function optimisticSummary(
    apply: (summary: NotificationSummaryState) => NotificationSummaryState,
    request: () => Promise<void>,
    errorMessage: string | null,
): Promise<boolean> {
    const client = getQueryClient();
    const key = queryKeys.notificationSummary;

    await client.cancelQueries({ queryKey: key });

    const previous = client.getQueryData<NotificationSummaryState>(key);
    if (previous) {
        const next = apply(previous);
        client.setQueryData(key, next);
        broadcastNotificationSummary(next);
    }

    try {
        await request();

        return true;
    } catch {
        if (previous) {
            client.setQueryData(key, previous);
            broadcastNotificationSummary(previous);
        }
        if (errorMessage) toast.error(errorMessage);

        return false;
    } finally {
        // Non-blocking reconcile: the UI already settled optimistically, so the
        // server response only replaces the cache when it arrives.
        void client.invalidateQueries({ queryKey: key }).then(() => {
            const fresh = client.getQueryData<NotificationSummaryState>(key);
            if (fresh) broadcastNotificationSummary(fresh);
        });
    }
}
