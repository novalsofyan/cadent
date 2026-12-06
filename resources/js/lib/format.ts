export function parseDate(value: string): Date {
    return value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
}

export function formatDate(value: string | null): string {
    if (!value) return '—';

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(parseDate(value));
}

export function formatLongDate(value: string | null): string {
    if (!value) return '—';

    return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(parseDate(value));
}

export function daysUntil(value: string): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const target = parseDate(value);
    target.setHours(0, 0, 0, 0);

    return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export interface DueMeta {
    label: string;
    tone: 'muted' | 'soon' | 'overdue' | 'done';
}

export function dueMeta(dueDate: string | null, completedAt: string | null): DueMeta | null {
    if (!dueDate) return null;

    const days = daysUntil(dueDate);

    if (completedAt) {
        return { label: formatDate(dueDate), tone: 'done' };
    }
    if (days < 0) {
        return { label: days === -1 ? 'Terlambat 1 hari' : `Terlambat ${Math.abs(days)} hari`, tone: 'overdue' };
    }
    if (days === 0) {
        return { label: 'Tenggat hari ini', tone: 'soon' };
    }
    if (days === 1) {
        return { label: 'Tenggat besok', tone: 'soon' };
    }
    if (days <= 3) {
        return { label: `${days} hari lagi`, tone: 'soon' };
    }

    return { label: formatDate(dueDate), tone: 'muted' };
}

export function timeAgo(value: string): string {
    const seconds = (Date.now() - new Date(value).getTime()) / 1000;

    if (seconds < 60) return 'baru saja';
    if (seconds < 3600) return `${Math.floor(seconds / 60)} menit lalu`;
    if (seconds < 86_400) return `${Math.floor(seconds / 3600)} jam lalu`;
    if (seconds < 604_800) return `${Math.floor(seconds / 86_400)} hari lalu`;

    return formatDate(value);
}

const avatarPalette = ['bg-emerald-600', 'bg-sky-600', 'bg-violet-600', 'bg-amber-600', 'bg-rose-600', 'bg-slate-600'];

export function avatarClass(id: number | string | undefined): string {
    const value = typeof id === 'string' ? hashString(id) : Math.abs(id ?? 0);

    return avatarPalette[value % avatarPalette.length];
}

function hashString(value: string): number {
    let hash = 0;
    for (let index = 0; index < value.length; index++) {
        hash = (hash * 31 + value.charCodeAt(index)) | 0;
    }

    return Math.abs(hash);
}

export function initials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}
