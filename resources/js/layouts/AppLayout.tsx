import { Link, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import {
    IconActivity,
    IconAlert,
    IconBell,
    IconBoard,
    IconBuilding,
    IconCheckCircle,
    IconClock,
    IconLogout,
    IconMail,
    IconMessage,
    IconSettings,
} from '../components/Icons';
import { Avatar, Badge, cn } from '../components/ui';
import { BrandMark } from '../components/Brand';
import { BootSplash } from '../components/BootSplash';
import { timeAgo } from '../lib/format';
import {
    isNotificationRead,
    prefetchNotification,
    useNotificationActions,
    useNotifications,
    useNotificationSync,
} from '../lib/notifications';
import { PageCacheSync } from '../lib/page-cache';
import { Toaster } from '../lib/toast';
import type { Notification, SharedProps } from '../types';

const navigation = [
    { href: '/boards', label: 'Papan', icon: IconBoard },
    { href: '/organizations', label: 'Organisasi', icon: IconBuilding },
    { href: '/notifications', label: 'Notifikasi', icon: IconBell },
    { href: '/settings', label: 'Pengaturan', icon: IconSettings },
];

const notificationFilters = [
    '/notifications',
    '/notifications?filter=unread',
    '/notifications?filter=invitation',
    '/notifications?filter=task',
    '/notifications?filter=deadline',
];

export default function AppLayout({ children }: { children: ReactNode }) {
    const page = usePage<SharedProps>();
    const { auth, organizations, status } = page.props;
    useNotificationSync();
    const errors = page.props.errors as Record<string, string> | undefined;
    const path = page.url.split('?')[0];
    const pageNotifications = Array.isArray(page.props.items) ? (page.props.items as Notification[]) : [];
    const bootTargets = [
        ...navigation.map((item) => ({ href: item.href, label: item.label })),
        ...notificationFilters.map((href) => ({ href, label: 'Notifikasi' })),
        ...organizations.map((organization) => ({
            href: `/organizations/${organization.id}`,
            label: organization.name,
        })),
        ...(page.props.notifications?.items ?? [])
            .filter((notification) => notification.url)
            .map((notification) => ({ href: notification.url, label: notification.title })),
        ...pageNotifications
            .filter((notification) => notification.url)
            .map((notification) => ({ href: notification.url, label: notification.title })),
    ];

    return (
        <div className="relative flex h-dvh flex-col overflow-hidden bg-[#f6f7fb] text-slate-900 lg:block lg:h-auto lg:min-h-screen lg:overflow-visible">
            <PageCacheSync />
            <BootSplash targets={bootTargets} />
            <Toaster />

            <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex">
                <Brand />

                <nav className="mt-1 flex-1 overflow-y-auto px-2 pb-4">
                    <p className="px-2.5 pb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                        Ruang kerja
                    </p>
                    <ul className="space-y-0.5">
                        {navigation.map((item) => (
                            <li key={item.href}>
                                <SidebarLink
                                    href={item.href}
                                    label={item.label}
                                    active={isActive(path, item.href)}
                                    icon={item.icon}
                                />
                            </li>
                        ))}
                    </ul>

                    <div className="mt-5 flex items-center justify-between px-2.5 pb-1.5">
                        <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">Organisasi</p>
                        <Link
                            href="/organizations"
                            prefetch="hover"
                            className="text-[11px] font-semibold text-emerald-600 transition hover:text-emerald-500"
                        >
                            Kelola
                        </Link>
                    </div>
                    {organizations.length === 0 ? (
                        <p className="px-3 text-xs leading-relaxed text-slate-400">
                            Belum ada organisasi. Buat satu untuk berbagi papan bersama tim.
                        </p>
                    ) : (
                        <ul className="space-y-0.5">
                            {organizations.slice(0, 6).map((organization) => (
                                <li key={organization.id}>
                                    <SidebarLink
                                        href={`/organizations/${organization.id}`}
                                        label={organization.name}
                                        active={path === `/organizations/${organization.id}`}
                                        icon={IconBuilding}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </nav>

                {auth.user && (
                    <div className="border-t border-slate-200 p-2.5">
                        <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 p-2.5">
                            <Avatar user={auth.user} />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-slate-800">{auth.user.name}</p>
                                <p className="truncate text-xs text-slate-500">{auth.user.email}</p>
                            </div>
                            <Link
                                href="/logout"
                                method="post"
                                as="button"
                                aria-label="Keluar"
                                className="text-slate-400 transition hover:text-rose-500"
                            >
                                <IconLogout className="size-5" />
                            </Link>
                        </div>
                    </div>
                )}
            </aside>

            <div className="relative flex min-h-0 flex-1 flex-col lg:block lg:pl-60">
                <header className="sticky top-0 z-20 shrink-0 border-b border-slate-200 bg-white">
                    <div className="mx-auto flex h-12 w-full max-w-7xl items-center gap-3 px-4 sm:px-5 lg:h-14">
                        <Link href="/boards" className="flex items-center gap-2 lg:hidden">
                            <BrandMark className="w-8" />
                            <span className="text-sm font-bold tracking-tight">Cadent</span>
                        </Link>

                        <div className="hidden items-center gap-2 text-xs font-medium text-slate-500 lg:flex">
                            Fokus hari ini, selesaikan satu tugas demi satu.
                        </div>

                        <div className="ml-auto flex items-center gap-2">
                            <NotificationBell />
                            {auth.user && (
                                <Link
                                    href="/settings"
                                    prefetch="hover"
                                    aria-label="Pengaturan akun"
                                    className="rounded-full transition hover:opacity-80"
                                >
                                    <Avatar user={auth.user} />
                                </Link>
                            )}
                        </div>
                    </div>
                </header>

                <main className="thin-scrollbar mx-auto min-h-0 w-full max-w-7xl flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-4 pt-3 pb-24 sm:px-5 lg:overflow-visible lg:pt-4 lg:pb-6">
                    <FlashBanner message={status} />
                    <ErrorBanner message={errors ? Object.values(errors)[0] : null} />
                    {children}
                </main>
            </div>

            <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white lg:hidden">
                <div className="mx-auto flex max-w-md items-stretch justify-around px-2 pb-[env(safe-area-inset-bottom)]">
                    {navigation.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(path, item.href);

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                prefetch={['mount', 'hover']}
                                className={cn(
                                    'flex flex-1 flex-col items-center gap-1 px-1 pt-2.5 pb-2 text-[10px] font-semibold transition',
                                    active ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600',
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex size-9 items-center justify-center rounded-xl transition',
                                        active && 'bg-emerald-50',
                                    )}
                                >
                                    <Icon className="size-5" />
                                </span>
                                {item.label}
                            </Link>
                        );
                    })}
                </div>
            </nav>
        </div>
    );
}

function Brand() {
    return (
        <Link href="/boards" prefetch={['mount', 'hover']} className="flex items-center gap-3 px-4 py-4">
            <BrandMark className="w-9" />
            <span>
                <span className="block text-base font-bold tracking-tight text-slate-900">Cadent</span>
                <span className="block text-[11px] font-medium text-slate-400">Ruang kerja tim</span>
            </span>
        </Link>
    );
}

function SidebarLink({
    href,
    label,
    active,
    icon: Icon,
}: {
    href: string;
    label: string;
    active: boolean;
    icon: typeof IconBoard;
}) {
    return (
        <Link
            href={href}
            prefetch={['mount', 'hover']}
            className={cn(
                'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition duration-150',
                active
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100'
                    : 'text-slate-500 hover:bg-white hover:text-slate-900',
            )}
        >
            <Icon
                className={cn(
                    'size-4 transition',
                    active ? 'text-emerald-600' : 'text-slate-400 group-hover:text-slate-600',
                )}
            />
            <span className="truncate">{label}</span>
        </Link>
    );
}

function isActive(path: string, href: string): boolean {
    if (href === '/boards') return path === '/boards' || path.startsWith('/boards/');
    if (href === '/organizations') return path.startsWith('/organizations');

    return path === href;
}

function NotificationBell() {
    const items = useNotifications((state) => state.items);
    const unread = useNotifications((state) => state.unread);
    const { open: openNotification, markAllRead } = useNotificationActions();
    const [open, setOpen] = useState(false);
    const container = useRef<HTMLDivElement>(null);

    // Warm every notification target as soon as the bell renders, so clicking
    // one (including links that open a specific card) navigates from cache.
    useEffect(() => {
        items.forEach(prefetchNotification);
    }, [items]);

    useEffect(() => {
        if (!open) return;

        function handleClick(event: MouseEvent) {
            if (container.current && !container.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', handleClick);

        return () => document.removeEventListener('mousedown', handleClick);
    }, [open]);

    return (
        <div ref={container} className="relative">
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-label="Notifikasi"
                className="relative flex size-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
                <IconBell className="size-5" />
                {unread > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-rose-600 text-[9px] font-bold text-white ring-2 ring-white">
                        {unread > 9 ? '9+' : unread}
                    </span>
                )}
            </button>

            {open && (
                <div className="absolute right-0 z-40 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                        <p className="text-sm font-semibold text-slate-900">Notifikasi</p>
                        {unread > 0 && (
                            <button
                                type="button"
                                onClick={markAllRead}
                                className="text-xs font-semibold text-emerald-600 transition hover:text-emerald-500"
                            >
                                Tandai semua dibaca
                            </button>
                        )}
                    </div>

                    <div className="max-h-80 overflow-y-auto">
                        {items.length === 0 ? (
                            <div className="px-4 py-10 text-center">
                                <IconBell className="mx-auto size-7 text-slate-300" />
                                <p className="mt-2 text-xs text-slate-500">Belum ada notifikasi.</p>
                            </div>
                        ) : (
                            items.map((notification) => (
                                <NotificationRow
                                    key={notification.id}
                                    notification={notification}
                                    onOpen={() => setOpen(false)}
                                    openNotification={openNotification}
                                />
                            ))
                        )}
                    </div>

                    <Link
                        href="/notifications"
                        prefetch="hover"
                        className="block border-t border-slate-100 px-4 py-3 text-center text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                        onClick={() => setOpen(false)}
                    >
                        Lihat semua notifikasi
                    </Link>
                </div>
            )}
        </div>
    );
}

function NotificationRow({
    notification,
    onOpen,
    openNotification,
}: {
    notification: Notification;
    onOpen: () => void;
    openNotification: (notification: Notification) => void;
}) {
    const read = useNotifications((state) => isNotificationRead(notification, state));
    const unread = !read;

    return (
        <button
            type="button"
            onClick={() => {
                onOpen();
                openNotification(notification);
            }}
            onMouseEnter={() => prefetchNotification(notification)}
            onFocus={() => prefetchNotification(notification)}
            className={cn(
                'flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50',
                unread && 'bg-emerald-50/40',
            )}
        >
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-500 ring-1 ring-slate-100">
                <NotificationIcon type={notification.type} />
            </span>
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                    <span className="truncate text-xs font-semibold text-slate-800">{notification.title}</span>
                    {unread && <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />}
                </span>
                <span className="mt-0.5 line-clamp-2 block text-[11px] leading-relaxed text-slate-500">
                    {notification.body}
                </span>
                <span className="mt-1 block text-[10px] font-medium text-slate-400">
                    {timeAgo(notification.created_at)}
                </span>
            </span>
        </button>
    );
}

export function NotificationIcon({ type }: { type: Notification['type'] }) {
    if (type === 'card_assigned') return <IconCheckCircle className="size-4" />;
    if (type === 'card_status_changed') return <IconActivity className="size-4" />;
    if (type === 'organization_invited') return <IconMail className="size-4" />;
    if (type === 'card_deadline') return <IconClock className="size-4" />;

    return <IconMessage className="size-4" />;
}

function ErrorBanner({ message }: { message: string | null }) {
    if (!message) return null;

    return (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm font-medium text-rose-800">
            <IconAlert className="mt-0.5 size-5 shrink-0 text-rose-500" />
            <span>{message}</span>
        </div>
    );
}

function FlashBanner({ message }: { message: string | null }) {
    const [visible, setVisible] = useState(Boolean(message));

    useEffect(() => {
        setVisible(Boolean(message));
        if (!message) return;

        const timer = window.setTimeout(() => setVisible(false), 4500);

        return () => window.clearTimeout(timer);
    }, [message]);

    if (!message || !visible) return null;

    return (
        <div className="mb-5 flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <IconCheckCircle className="size-5 shrink-0 text-emerald-600" />
            <span>{message}</span>
            <Badge tone="emerald" className="ml-auto hidden sm:inline-flex">
                Tersimpan
            </Badge>
        </div>
    );
}
