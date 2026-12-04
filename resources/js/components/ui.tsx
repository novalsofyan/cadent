import { useEffect, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';

import { avatarClass, initials } from '../lib/format';
import type { User } from '../types';
import { IconX } from './Icons';

export function cn(...classes: Array<string | false | null | undefined>): string {
    return classes.filter(Boolean).join(' ');
}

type ButtonProps = ComponentProps<'button'> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
    size?: 'sm' | 'md' | 'lg' | 'icon';
};

export function Button({ className, variant = 'primary', size = 'md', children, ...props }: ButtonProps) {
    return (
        <button
            className={cn(
                'inline-flex items-center justify-center gap-2 rounded-md font-medium transition duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50',
                variant === 'primary' && 'bg-emerald-600 text-white hover:bg-emerald-500',
                variant === 'secondary' &&
                    'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900',
                variant === 'ghost' && 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                variant === 'soft' && 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
                variant === 'danger' && 'bg-rose-600 text-white hover:bg-rose-500',
                size === 'sm' && 'px-2.5 py-1.5 text-xs',
                size === 'md' && 'px-3 py-2 text-sm',
                size === 'lg' && 'px-4 py-2.5 text-sm',
                size === 'icon' && 'size-8 p-0',
                className,
            )}
            {...props}
        >
            {children}
        </button>
    );
}

export function Spinner({ className }: { className?: string }) {
    return (
        <span
            className={cn(
                'size-4 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70',
                className,
            )}
            aria-hidden="true"
        />
    );
}

export function Label({ className, ...props }: ComponentProps<'label'>) {
    return (
        <label className={cn('text-xs font-semibold tracking-wide text-slate-600 uppercase', className)} {...props} />
    );
}

const fieldClass =
    'w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/15 focus:outline-none disabled:bg-slate-50';

export function Input({ className, ...props }: ComponentProps<'input'>) {
    return <input className={cn(fieldClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
    return <textarea className={cn(fieldClass, 'resize-none leading-relaxed', className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
    return (
        <select className={cn(fieldClass, 'appearance-none pr-9', className)} {...props}>
            {children}
        </select>
    );
}

export function Field({
    label,
    htmlFor,
    error,
    hint,
    children,
}: {
    label: string;
    htmlFor?: string;
    error?: string;
    hint?: string;
    children: ReactNode;
}) {
    return (
        <div className="space-y-1.5">
            <Label htmlFor={htmlFor}>{label}</Label>
            {children}
            {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
            <FieldError>{error}</FieldError>
        </div>
    );
}

export function FieldError({ children }: { children?: string }) {
    if (!children) return null;

    return <p className="text-xs font-medium text-rose-600">{children}</p>;
}

export function Badge({
    tone = 'slate',
    className,
    children,
}: {
    tone?: 'slate' | 'emerald' | 'violet' | 'amber' | 'rose' | 'sky';
    className?: string;
    children: ReactNode;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
                tone === 'slate' && 'bg-slate-100 text-slate-600',
                tone === 'emerald' && 'bg-emerald-50 text-emerald-700',
                tone === 'violet' && 'bg-violet-50 text-violet-700',
                tone === 'emerald' && 'bg-emerald-50 text-emerald-700',
                tone === 'amber' && 'bg-amber-50 text-amber-700',
                tone === 'rose' && 'bg-rose-50 text-rose-700',
                tone === 'sky' && 'bg-sky-50 text-sky-700',
                className,
            )}
        >
            {children}
        </span>
    );
}

const avatarSizes = {
    sm: 'size-7 text-[10px] ring-2',
    md: 'size-9 text-xs ring-2',
    lg: 'size-12 text-sm ring-2',
};

export function Avatar({
    user,
    size = 'md',
    className,
}: {
    user: User;
    size?: keyof typeof avatarSizes;
    className?: string;
}) {
    return (
        <span
            title={user.name}
            className={cn(
                'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-white',
                avatarClass(user.id),
                avatarSizes[size],
                className,
            )}
        >
            {initials(user.name)}
        </span>
    );
}

export function AvatarStack({ users, limit = 3 }: { users: User[]; limit?: number }) {
    const visible = users.slice(0, limit);
    const extra = users.length - visible.length;

    if (users.length === 0) {
        return <span className="text-xs text-slate-400">Belum ada</span>;
    }

    return (
        <span className="flex items-center -space-x-2">
            {visible.map((user) => (
                <Avatar key={user.id} user={user} />
            ))}
            {extra > 0 && (
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600 ring-2 ring-white">
                    +{extra}
                </span>
            )}
        </span>
    );
}

export function Modal({
    open,
    onClose,
    children,
    className,
    title,
    description,
    zIndex = 50,
}: {
    open: boolean;
    onClose: () => void;
    children: ReactNode;
    className?: string;
    title?: string;
    description?: string;
    zIndex?: number;
}) {
    useEffect(() => {
        if (!open) return;

        function handleKey(event: KeyboardEvent) {
            if (event.key === 'Escape') onClose();
        }

        document.addEventListener('keydown', handleKey);
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.removeEventListener('keydown', handleKey);
            document.body.style.overflow = previous;
        };
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="animate-fade-in fixed inset-0 flex items-end justify-center bg-slate-900/30 sm:items-center sm:p-4"
            style={{ zIndex }}
            onMouseDown={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={cn(
                    'animate-slide-up relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 sm:max-h-[90vh] sm:max-w-lg',
                    className,
                )}
                onMouseDown={(event) => event.stopPropagation()}
            >
                {(title || description) && (
                    <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
                        <div>
                            {title && <h2 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>}
                            {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={onClose}
                            aria-label="Tutup"
                            className="-mr-1 -mt-1"
                        >
                            <IconX className="size-5" />
                        </Button>
                    </header>
                )}
                {children}
            </div>
        </div>
    );
}

export function EmptyState({
    icon,
    title,
    description,
    action,
}: {
    icon?: ReactNode;
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white px-6 py-8 text-center">
            {icon && (
                <span className="mb-3 flex size-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    {icon}
                </span>
            )}
            <p className="text-base font-semibold text-slate-900">{title}</p>
            {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}

export function ProgressBar({ value, total }: { value: number; total: number }) {
    const percent = total === 0 ? 0 : Math.round((value / total) * 100);

    return (
        <div className="flex items-center gap-2.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                    className="h-full rounded-full bg-emerald-500 transition-[width] duration-500 ease-out"
                    style={{ width: `${percent}%` }}
                />
            </div>
            <span className="text-xs font-semibold text-slate-500">
                {value}/{total}
            </span>
        </div>
    );
}

interface ConfirmState {
    title: string;
    message: string;
    confirmLabel: string;
    resolve: (confirmed: boolean) => void;
}

export function useConfirm() {
    const [state, setState] = useState<ConfirmState | null>(null);

    function confirm(message: string, options?: { title?: string; confirmLabel?: string }) {
        return new Promise<boolean>((resolve) => {
            setState({
                title: options?.title ?? 'Konfirmasi',
                message,
                confirmLabel: options?.confirmLabel ?? 'Hapus',
                resolve,
            });
        });
    }

    function close(confirmed: boolean) {
        state?.resolve(confirmed);
        setState(null);
    }

    const dialog = (
        <Modal open={state !== null} onClose={() => close(false)} title={state?.title} zIndex={60}>
            <div className="px-6 py-5">
                <p className="text-sm leading-relaxed text-slate-600">{state?.message}</p>
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
                <Button type="button" variant="secondary" onClick={() => close(false)}>
                    Batal
                </Button>
                <Button type="button" variant="danger" onClick={() => close(true)}>
                    {state?.confirmLabel}
                </Button>
            </footer>
        </Modal>
    );

    return { confirm, dialog };
}
