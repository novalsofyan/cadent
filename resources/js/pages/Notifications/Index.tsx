import { Head, usePage } from '@inertiajs/react';

import { IconBell, IconCheck } from '../../components/Icons';
import { EmptyState, cn } from '../../components/ui';
import AppLayout, { NotificationIcon } from '../../layouts/AppLayout';
import { timeAgo } from '../../lib/format';
import { markAllNotificationsRead, markNotificationRead } from '../../lib/notifications';
import type { Notification, SharedProps } from '../../types';

type IndexProps = { items: Notification[]; unread: number };

export default function Index({ items, unread }: IndexProps) {
    const { notifications: summary } = usePage<SharedProps>().props;
    const unreadItems = items.filter((notification) => notification.read_at === null);
    const readItems = items.filter((notification) => notification.read_at !== null);

    return (
        <AppLayout>
            <Head title="Notifikasi" />

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-[11px] font-semibold tracking-wide text-emerald-600 uppercase">Aktivitas</p>
                    <h1 className="mt-0.5 flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                        Notifikasi
                        {summary?.unread > 0 && (
                            <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                                {summary.unread} baru
                            </span>
                        )}
                    </h1>
                    <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
                        Penugasan, undangan organisasi, komentar, dan pengingat tenggat muncul di sini.
                    </p>
                </div>

                {unread > 0 && (
                    <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="inline-flex shrink-0 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                    >
                        <IconCheck className="size-4" />
                        Tandai semua dibaca
                    </button>
                )}
            </div>

            {items.length === 0 ? (
                <div className="mt-6">
                    <EmptyState
                        icon={<IconBell className="size-6" />}
                        title="Tidak ada notifikasi"
                        description="Saat Anda ditugaskan, diundang ke organisasi, atau mendekati tenggat, kami akan memberi tahu di sini."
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
                                    <NotificationItem key={notification.id} notification={notification} />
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
                                    <NotificationItem key={notification.id} notification={notification} />
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            )}
        </AppLayout>
    );
}

function NotificationItem({ notification }: { notification: Notification }) {
    const unread = notification.read_at === null;

    return (
        <button
            type="button"
            onClick={() => markNotificationRead(notification)}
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
