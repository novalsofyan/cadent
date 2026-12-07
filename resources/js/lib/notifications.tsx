import { router, usePage } from '@inertiajs/react';
import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';

import type { Notification, NotificationSummary, SharedProps } from '../types';
import { prefetch } from './prefetch';
import { toast } from './toast';

export type NotificationState = {
    userID: number | null;
    seeded: boolean;
    items: Notification[];
    unread: number;
    readAt: Record<number, string>;
    allReadAt: string | null;
};

type NotificationSnapshot = Pick<NotificationState, 'items' | 'unread' | 'readAt' | 'allReadAt'>;

type NotificationStore = NotificationState & {
    sync: (userID: number | null, summary?: NotificationSummary) => void;
    markRead: (notification: Notification, readAt: string) => void;
    markAllRead: (readAt: string) => void;
    applySnapshot: (snapshot: NotificationSnapshot) => void;
    restore: (snapshot: NotificationSnapshot) => void;
};

const NotificationContext = createContext<StoreApi<NotificationStore> | null>(null);

let channel: BroadcastChannel | null = null;

function notificationChannel(): BroadcastChannel | null {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return null;

    channel ??= new BroadcastChannel('cadent:notifications');

    return channel;
}

function readMap(items: Notification[]): Record<number, string> {
    const map: Record<number, string> = {};

    for (const item of items) {
        if (item.read_at !== null) map[item.id] = item.read_at;
    }

    return map;
}

function snapshot(state: NotificationState): NotificationSnapshot {
    return {
        items: state.items,
        unread: state.unread,
        readAt: state.readAt,
        allReadAt: state.allReadAt,
    };
}

function broadcast(state: NotificationState) {
    notificationChannel()?.postMessage(snapshot(state));
}

function createNotificationStore(userID: number | null, summary?: NotificationSummary): StoreApi<NotificationStore> {
    const initialItems = summary?.items ?? [];

    return createStore<NotificationStore>()((set, get) => ({
        userID,
        seeded: true,
        items: initialItems,
        unread: summary?.unread ?? 0,
        readAt: readMap(initialItems),
        allReadAt: null,

        sync(userID, summary) {
            const state = get();
            if (state.seeded && state.userID === userID) return;

            const items = summary?.items ?? [];

            set({
                userID,
                seeded: true,
                items,
                unread: summary?.unread ?? 0,
                readAt: readMap(items),
                allReadAt: null,
            });
        },

        markRead(notification, readAt) {
            const state = get();
            const alreadyRead = isNotificationRead(notification, state);

            set({
                unread: alreadyRead ? state.unread : Math.max(0, state.unread - 1),
                readAt: { ...state.readAt, [notification.id]: readAt },
                items: state.items.map((item) =>
                    item.id === notification.id ? { ...item, read_at: item.read_at ?? readAt } : item,
                ),
            });
        },

        markAllRead(readAt) {
            const state = get();

            set({
                unread: 0,
                allReadAt: readAt,
                readAt: {
                    ...state.readAt,
                    ...readMap(state.items.map((item) => ({ ...item, read_at: item.read_at ?? readAt }))),
                },
                items: state.items.map((item) => ({ ...item, read_at: item.read_at ?? readAt })),
            });
        },

        applySnapshot(next) {
            set({
                items: next.items,
                unread: next.unread,
                readAt: next.readAt,
                allReadAt: next.allReadAt,
            });
        },

        restore(previous) {
            set(previous);
        },
    }));
}

function isSnapshot(value: unknown): value is NotificationSnapshot {
    if (typeof value !== 'object' || value === null) return false;

    const candidate = value as Partial<NotificationSnapshot>;

    return (
        Array.isArray(candidate.items) && typeof candidate.unread === 'number' && typeof candidate.readAt === 'object'
    );
}

export function notificationReadAt(notification: Notification, state: NotificationState): string | null {
    if (state.readAt[notification.id]) return state.readAt[notification.id];
    if (notification.read_at !== null) return notification.read_at;
    if (
        state.allReadAt !== null &&
        new Date(notification.created_at).getTime() <= new Date(state.allReadAt).getTime()
    ) {
        return state.allReadAt;
    }

    return null;
}

export function isNotificationRead(notification: Notification, state: NotificationState): boolean {
    return notificationReadAt(notification, state) !== null;
}

export function NotificationProvider({
    children,
    summary,
    userID,
}: {
    children: ReactNode;
    summary?: NotificationSummary;
    userID: number | null;
}) {
    const storeRef = useRef<StoreApi<NotificationStore> | null>(null);

    if (storeRef.current === null) {
        storeRef.current = createNotificationStore(userID, summary);
    }

    useEffect(() => {
        const bus = notificationChannel();
        if (!bus) return;

        const receive = (event: MessageEvent<unknown>) => {
            if (!isSnapshot(event.data)) return;

            storeRef.current?.getState().applySnapshot(event.data);
        };

        bus.addEventListener('message', receive);

        return () => bus.removeEventListener('message', receive);
    }, []);

    return <NotificationContext.Provider value={storeRef.current}>{children}</NotificationContext.Provider>;
}

function useNotificationStore(): StoreApi<NotificationStore> {
    const store = useContext(NotificationContext);
    if (!store) throw new Error('useNotificationStore must be used within NotificationProvider');

    return store;
}

export function useNotifications<T>(selector: (state: NotificationStore) => T): T {
    return useStore(useNotificationStore(), selector);
}

/**
 * The shared Inertia payload seeds the store once per signed-in user. Later
 * page responses (including stale prefetched ones) never overwrite a read state
 * the user already changed locally.
 */
export function useNotificationSync() {
    const store = useNotificationStore();
    const { auth, notifications } = usePage<SharedProps>().props;

    useEffect(() => {
        store.getState().sync(auth.user?.id ?? null, notifications);
    }, [auth.user?.id, notifications, store]);
}

export function useNotificationActions() {
    const store = useNotificationStore();

    return useMemo(
        () => ({
            open: (notification: Notification) => openNotification(store, notification),
            markAllRead: () => markAllNotificationsRead(store),
        }),
        [store],
    );
}

export function prefetchNotification(notification: Notification) {
    if (notification.url) prefetch(notification.url);
}

export function openNotification(store: StoreApi<NotificationStore>, notification: Notification) {
    if (!isNotificationRead(notification, store.getState())) void markNotificationRead(store, notification);

    if (notification.url) router.visit(notification.url);
}

export function markAllNotificationsRead(store: StoreApi<NotificationStore>) {
    const state = store.getState();
    if (state.unread === 0) return;

    const previous = snapshot(state);
    const readAt = new Date().toISOString();

    state.markAllRead(readAt);
    broadcast(store.getState());

    const restore = () => {
        store.getState().restore(previous);
        broadcast(store.getState());
    };

    router.post(
        '/notifications/read-all',
        {},
        {
            preserveScroll: true,
            preserveState: true,
            onError: restore,
            onHttpException: restore,
            onNetworkError: restore,
        },
    );
}

async function markNotificationRead(store: StoreApi<NotificationStore>, notification: Notification) {
    const previous = snapshot(store.getState());
    const readAt = new Date().toISOString();

    store.getState().markRead(notification, readAt);
    broadcast(store.getState());

    try {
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
    } catch {
        store.getState().restore(previous);
        broadcast(store.getState());
        toast.error('Gagal menandai notifikasi dibaca.');
    }
}

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}
