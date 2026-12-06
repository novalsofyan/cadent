import { router } from '@inertiajs/react';

import type { Notification, SharedProps } from '../types';

type NotificationPageProps = SharedProps & { items?: Notification[]; unread?: number };

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}

// Warm the target page before the click so the notification itself only has to
// navigate. Prefetching every notification on mount would download the whole
// board payload for cards the user never opens, so callers prefetch on
// hover/focus instead.
export function prefetchNotification(notification: Notification) {
    if (!notification.url) return;

    router.prefetch(notification.url);
}

export function openNotification(notification: Notification) {
    if (notification.read_at === null) {
        // Fire-and-forget: marking read must never delay opening the task. The
        // old flow awaited a PATCH that redirected to the card page, adding a
        // database write plus a second round trip before navigation started.
        void fetch(`/notifications/${notification.id}/read`, {
            method: 'PATCH',
            headers: {
                'X-XSRF-TOKEN': xsrfToken(),
                'X-Requested-With': 'XMLHttpRequest',
            },
            keepalive: true,
        }).catch(() => {});
    }

    if (notification.url) {
        router.visit(notification.url);
    }
}

export function markNotificationRead(notification: Notification) {
    const readAt = new Date().toISOString();
    const mark = (item: Notification) => (item.id === notification.id ? { ...item, read_at: readAt } : item);

    router
        .optimistic<NotificationPageProps>((props) => {
            const notifications = {
                ...props.notifications,
                items: props.notifications.items.map(mark),
                unread:
                    notification.read_at === null
                        ? Math.max(0, props.notifications.unread - 1)
                        : props.notifications.unread,
            };
            const next: Partial<NotificationPageProps> = { notifications };

            if (Array.isArray(props.items)) {
                next.items = props.items.map(mark);
                next.unread = Math.max(0, (props.unread ?? 0) - (notification.read_at === null ? 1 : 0));
            }

            return next;
        })
        .patch(`/notifications/${notification.id}`, {}, { preserveScroll: true });
}

export function markAllNotificationsRead() {
    const readAt = new Date().toISOString();
    const mark = (item: Notification) => (item.read_at === null ? { ...item, read_at: readAt } : item);

    router
        .optimistic<NotificationPageProps>((props) => {
            const notifications = {
                ...props.notifications,
                items: props.notifications.items.map(mark),
                unread: 0,
            };
            const next: Partial<NotificationPageProps> = { notifications };

            if (Array.isArray(props.items)) {
                next.items = props.items.map(mark);
                next.unread = 0;
            }

            return next;
        })
        .post('/notifications/read-all', {}, { preserveScroll: true });
}
