import { Head, Link } from '@inertiajs/react';
import { useEffect } from 'react';

import { IconBell, IconCheck } from '../../components/Icons';
import { EmptyState, cn } from '../../components/ui';
import AppLayout, { NotificationIcon } from '../../layouts/AppLayout';
import { timeAgo } from '../../lib/format';
import {
    isNotificationRead,
    prefetchNotification,
    useNotificationActions,
    useNotifications,
} from '../../lib/notifications';
import type { Notification } from '../../types';

const filters = [
    { value: 'all', label: 'Semua' },
    { value: 'unread', label: 'Belum dibaca' },
    { value: 'invitation', label: 'Undangan' },
    { value: 'task', label: 'Tugas' },
    { value: 'deadline', label: 'Tenggat' },
] as const;

type NotificationFilter = (typeof filters)[number]['value'];

type IndexProps = { items: Notification[]; unread: number; filter: NotificationFilter };

export default function Index({ items, filter }: IndexProps) {
    const summary = useNotifications((state) => state);
    const { markAllRead } = useNotificationActions();
    // The unread filter is a server-side snapshot. Drop items that became read
    // locally so the view stays consistent without refetching the page.
    const visibleItems =
        filter === 'unread' ? items.filter((notification) => !isNotificationRead(notification, summary)) : items;
    const unreadItems = visibleItems.filter((notification) => !isNotificationRead(notification, summary));
    const readItems = visibleItems.filter((notification) => isNotificationRead(notification, summary));

    // The list is already loaded; fetch each target page in the background so
    // opening a notification (and its card) is instant.
    useEffect(() => {
        items.forEach(prefetchNotification);
    }, [items]);

    return (
        <AppLayout>
            <Head title="Notifikasi" />

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-[11px] font-semibold tracking-wide text-emerald-600 uppercase">Aktivitas</p>
                    <h1 className="mt-0.5 flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                        Notifikasi
                        {summary.unread > 0 && (
                            <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                                {summary.unread} baru
                            </span>
                        )}
                    </h1>
                    <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
                        Penugasan, undangan organisasi, komentar, dan pengingat tenggat muncul di sini.
                    </p>
                </div>

                {summary.unread > 0 && (
                    <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex shrink-0 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                    >
                        <IconCheck className="size-4" />
                        Tandai semua dibaca
                    </button>
                )}
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
                {filters.map((item) => {
                    const active = filter === item.value;

                    return (
                        <Link
                            key={item.value}
                            href={item.value === 'all' ? '/notifications' : `/notifications?filter=${item.value}`}
                            prefetch="mount"
                            preserveScroll
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                                active
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50',
                            )}
                        >
                            {item.label}
                            {item.value === 'unread' && summary.unread > 0 && (
                                <span
                                    className={cn(
                                        'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                                        active ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700',
                                    )}
                                >
                                    {summary.unread}
                                </span>
                            )}
                        </Link>
                    );
                })}
            </div>

            {visibleItems.length === 0 ? (
                <div className="mt-6">
                    <EmptyState
                        icon={<IconBell className="size-6" />}
                        title={filter === 'all' ? 'Tidak ada notifikasi' : 'Tidak ada notifikasi di filter ini'}
                        description={
                            filter === 'all'
                                ? 'Saat Anda ditugaskan, diundang ke organisasi, atau mendekati tenggat, kami akan memberi tahu di sini.'
                                : 'Coba pilih filter lain atau kembali ke semua notifikasi.'
                        }
                    />
                </div>
            ) : (
                <div className="mt-4 space-y-4">
                    {unreadItems.length > 0 && (
                        <section>
                            <h2 className="mb-2 text-xs font-bold tracking-[0.14em] text-slate-400 uppercase">
                                Belum dibaca
                            </h2>
                            <div className="space-y-2">
                                {unreadItems.map((notification) => (
                                    <NotificationItem key={notification.id} notification={notification} read={false} />
                                ))}
                            </div>
                        </section>
                    )}

                    {readItems.length > 0 && (
                        <section>
                            <h2 className="mb-2 text-xs font-bold tracking-[0.14em] text-slate-400 uppercase">
                                Sebelumnya
                            </h2>
                            <div className="space-y-2">
                                {readItems.map((notification) => (
                                    <NotificationItem key={notification.id} notification={notification} read />
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            )}
        </AppLayout>
    );
}

function NotificationItem({ notification, read }: { notification: Notification; read: boolean }) {
    const { open } = useNotificationActions();
    const unread = !read;

    return (
        <button
            type="button"
            onClick={() => open(notification)}
            onMouseEnter={() => prefetchNotification(notification)}
            onFocus={() => prefetchNotification(notification)}
            className={cn(
                'flex w-full items-start gap-3 rounded-lg border bg-white p-2.5 text-left transition duration-150 hover:border-emerald-300 sm:items-center',
                unread ? 'border-emerald-100' : 'border-slate-200/80 opacity-90',
            )}
        >
            <span
                className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-lg',
                    unread ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400',
                )}
            >
                <NotificationIcon type={notification.type} />
            </span>

            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900">{notification.title}</span>
                    {unread && <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />}
                </span>
                <span className="mt-0.5 block text-sm leading-relaxed text-slate-500">{notification.body}</span>
                <span className="mt-1 block text-[11px] font-medium text-slate-400">
                    {timeAgo(notification.created_at)}
                </span>
            </span>
        </button>
    );
}
