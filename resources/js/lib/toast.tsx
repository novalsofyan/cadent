import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';

import { IconAlert, IconCheck, IconX } from '../components/Icons';
import { Spinner, cn } from '../components/ui';

type ToastTone = 'loading' | 'success' | 'error';

type ToastItem = {
    id: number;
    message: string;
    tone: ToastTone;
};

let nextID = 1;
let items: ToastItem[] = [];
const listeners = new Set<() => void>();
const timers = new Map<number, number>();

function emit() {
    listeners.forEach((listener) => listener());
}

function publish(next: ToastItem[]) {
    items = next.slice(-4);
    emit();
}

function clearTimer(id: number) {
    const timer = timers.get(id);
    if (timer === undefined) return;

    window.clearTimeout(timer);
    timers.delete(id);
}

function dismiss(id: number) {
    clearTimer(id);
    publish(items.filter((item) => item.id !== id));
}

function schedule(id: number, ms: number) {
    if (typeof window === 'undefined') return;

    clearTimer(id);
    timers.set(
        id,
        window.setTimeout(() => dismiss(id), ms),
    );
}

function upsert(id: number | undefined, tone: ToastTone, message: string): number {
    if (id !== undefined && items.some((item) => item.id === id)) {
        publish(items.map((item) => (item.id === id ? { ...item, tone, message } : item)));

        if (tone === 'loading') clearTimer(id);
        else schedule(id, tone === 'error' ? 6000 : 3500);

        return id;
    }

    const next = nextID++;
    publish([...items, { id: next, tone, message }]);

    if (tone !== 'loading') schedule(next, tone === 'error' ? 6000 : 3500);

    return next;
}

export const toast = {
    loading: (message: string) => upsert(undefined, 'loading', message),
    success: (message: string, id?: number) => upsert(id, 'success', message),
    error: (message: string, id?: number) => upsert(id, 'error', message),
    dismiss,
};

function labelFor(path: string): string {
    if (path.includes('/completion')) return 'Status tugas';
    if (path.includes('/assignees')) return 'Penugasan';
    if (path.includes('/dependencies')) return 'Ketergantungan';
    if (path.includes('/move')) return 'Posisi tugas';
    if (path.includes('/comments')) return 'Komentar';
    if (path.includes('/subtasks')) return 'Sub-tugas';
    if (path.includes('/cards')) return 'Tugas';
    if (path.includes('/columns')) return 'Kolom';
    if (path.includes('/members')) return 'Peran anggota';
    if (path.includes('/roles')) return 'Peran';
    if (path.includes('/invitations')) return 'Undangan';
    if (path.includes('/notifications')) return 'Notifikasi';
    if (path.includes('/organizations')) return 'Organisasi';
    if (path.includes('/boards')) return 'Papan';
    if (path.includes('/settings') || path.includes('/password') || path.includes('/profile')) return 'Pengaturan';

    return 'Data';
}

function isCreate(method: string, path: string): boolean {
    if (method !== 'post') return false;

    return !/\/(completion|move|assignees|dependencies|read-all|read)$/.test(path);
}

function progressMessage(method: string, path: string): string {
    const label = labelFor(path);

    if (method === 'delete') return `Menghapus ${label}…`;
    if (isCreate(method, path)) return `Menambahkan ${label}…`;

    return `Menyimpan ${label}…`;
}

function successMessage(method: string, path: string): string {
    const label = labelFor(path);

    if (path.includes('/notifications')) return 'Notifikasi diperbarui';
    if (method === 'delete') return `${label} dihapus`;
    if (isCreate(method, path)) return `${label} ditambahkan`;

    return `${label} tersimpan`;
}

type PendingMutation = {
    toastID: number;
    method: string;
    path: string;
};

/**
 * Turns every non-GET Inertia visit into a lifecycle toast: saving on start,
 * then success or failure when the response settles.
 */
export function startMutationToasts() {
    if (typeof window === 'undefined') return;

    const pending = new Map<string, PendingMutation>();
    let lastVisitID: string | null = null;

    router.on('start', (...args: unknown[]) => {
        const visit = (args[0] as { detail?: { visit?: { id?: string; method?: string; url?: URL } } })?.detail?.visit;
        if (!visit?.id || !visit.method || visit.method === 'get') return;

        const path = visit.url?.pathname ?? '';
        lastVisitID = visit.id;

        pending.set(visit.id, {
            toastID: toast.loading(progressMessage(visit.method, path)),
            method: visit.method,
            path,
        });
    });

    router.on('success', (...args: unknown[]) => {
        const visitID = (args[0] as { detail?: { visitId?: string } })?.detail?.visitId;
        const entry = visitID ? pending.get(visitID) : undefined;
        if (!visitID || !entry) return;

        pending.delete(visitID);
        toast.success(successMessage(entry.method, entry.path), entry.toastID);
    });

    router.on('error', (...args: unknown[]) => {
        const detail = (args[0] as { detail?: { errors?: Record<string, string>; visitId?: string } })?.detail;
        const visitID = detail?.visitId;
        const entry = visitID ? pending.get(visitID) : undefined;
        if (!visitID || !entry) return;

        pending.delete(visitID);
        const firstError = detail?.errors ? Object.values(detail.errors)[0] : undefined;
        toast.error(firstError || 'Gagal menyimpan. Periksa input Anda.', entry.toastID);
    });

    function failLast(message: string) {
        if (!lastVisitID) return;

        const entry = pending.get(lastVisitID);
        if (!entry) return;

        pending.delete(lastVisitID);
        toast.error(message, entry.toastID);
    }

    router.on('httpException', () => failLast('Gagal memproses permintaan. Coba lagi.'));
    router.on('networkError', () => failLast('Koneksi terputus. Coba lagi saat jaringan stabil.'));

    router.on('finish', (...args: unknown[]) => {
        const visitID = (args[0] as { detail?: { visit?: { id?: string } } })?.detail?.visit?.id;
        const entry = visitID ? pending.get(visitID) : undefined;
        if (!visitID || !entry) return;

        pending.delete(visitID);
        toast.dismiss(entry.toastID);
    });
}

export function Toaster() {
    const [state, setState] = useState<ToastItem[]>(items);

    useEffect(() => {
        const listener = () => setState([...items]);
        listeners.add(listener);

        return () => {
            listeners.delete(listener);
        };
    }, []);

    if (state.length === 0) return null;

    return (
        <div
            aria-live="polite"
            className="pointer-events-none fixed inset-x-4 bottom-20 z-[80] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end"
        >
            {state.map((item) => (
                <div
                    key={item.id}
                    role="status"
                    className={cn(
                        'pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border bg-white px-3.5 py-3 shadow-lg',
                        item.tone === 'error' ? 'border-rose-200' : 'border-slate-200',
                    )}
                >
                    <span
                        className={cn(
                            'mt-0.5 flex size-5 shrink-0 items-center justify-center',
                            item.tone === 'success' && 'text-emerald-600',
                            item.tone === 'error' && 'text-rose-600',
                            item.tone === 'loading' && 'text-slate-400',
                        )}
                    >
                        {item.tone === 'loading' ? (
                            <Spinner className="size-4" />
                        ) : item.tone === 'success' ? (
                            <IconCheck className="size-4" />
                        ) : (
                            <IconAlert className="size-4" />
                        )}
                    </span>

                    <p className="min-w-0 flex-1 text-xs leading-relaxed font-medium text-slate-700">{item.message}</p>

                    <button
                        type="button"
                        onClick={() => dismiss(item.id)}
                        aria-label="Tutup notifikasi"
                        className="shrink-0 text-slate-300 transition hover:text-slate-500"
                    >
                        <IconX className="size-3.5" />
                    </button>
                </div>
            ))}
        </div>
    );
}
