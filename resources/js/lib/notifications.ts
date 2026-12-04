import { router } from '@inertiajs/react';

import type { Notification, SharedProps } from '../types';

type NotificationPageProps = SharedProps & { items?: Notification[]; unread?: number };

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
