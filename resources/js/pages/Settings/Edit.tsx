import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { IconLock, IconLogout, IconShield, IconUser } from '../../components/Icons';
import { Avatar, Badge, Button, Field, Input, Spinner, cn } from '../../components/ui';
import AppLayout from '../../layouts/AppLayout';
import type { SharedProps } from '../../types';

type Section = 'profile' | 'security' | 'account';

const sections: { id: Section; label: string; icon: typeof IconUser }[] = [
    { id: 'profile', label: 'Profil', icon: IconUser },
    { id: 'security', label: 'Keamanan', icon: IconLock },
    { id: 'account', label: 'Akun', icon: IconShield },
];

export default function Edit() {
    const { auth } = usePage<SharedProps>().props;
    const user = auth.user;

    const [section, setSection] = useState<Section>('profile');

    const profileForm = useForm({ name: user?.name ?? '' });
    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    function submitPassword(event: FormEvent) {
        event.preventDefault();
        passwordForm.patch('/settings/password', {
            preserveScroll: true,
            onSuccess: () => passwordForm.reset(),
        });
    }

    function submitProfile(event: FormEvent) {
        event.preventDefault();

        const name = profileForm.data.name.trim();
        if (name !== '') {
            profileForm.optimistic<SharedProps>((props) => ({
                auth: {
                    user: props.auth.user ? { ...props.auth.user, name } : null,
                },
            }));
        }

        profileForm.patch('/settings/profile', { preserveScroll: true });
    }

    return (
        <AppLayout>
            <Head title="Pengaturan" />

            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-[11px] font-semibold tracking-wide text-emerald-600 uppercase">Akun</p>
                    <h1 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">Pengaturan</h1>
                    <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
                        Kelola profil, keamanan, dan sesi akun Anda.
                    </p>
                </div>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
                <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col lg:gap-0.5">
                    {sections.map((item) => {
                        const Icon = item.icon;
                        const active = section === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setSection(item.id)}
                                className={cn(
                                    'flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition duration-150',
                                    active
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                                )}
                            >
                                <Icon className="size-4" />
                                {item.label}
                            </button>
                        );
                    })}
                </nav>

                <div className="min-w-0">
                    {section === 'profile' && (
                        <section className="rounded-lg border border-slate-200 bg-white">
                            <header className="border-b border-slate-100 px-4 py-3">
                                <h2 className="text-sm font-semibold text-slate-900">Profil</h2>
                                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                                    Ubah nama yang ditampilkan di papan dan notifikasi.
                                </p>
                            </header>
                            <form onSubmit={submitProfile} className="space-y-3 px-4 py-4">
                                <Field label="Nama" htmlFor="profile-name" error={profileForm.errors.name}>
                                    <Input
                                        id="profile-name"
                                        value={profileForm.data.name}
                                        onChange={(event) => profileForm.setData('name', event.target.value)}
                                    />
                                </Field>
                                <div className="flex justify-end">
                                    <Button type="submit" disabled={profileForm.processing}>
                                        {profileForm.processing && <Spinner />}
                                        Simpan nama
                                    </Button>
                                </div>
                            </form>
                        </section>
                    )}

                    {section === 'security' && (
                        <section className="rounded-lg border border-slate-200 bg-white">
                            <header className="flex items-start gap-3 border-b border-slate-100 px-4 py-3">
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                    <IconLock className="size-4" />
                                </span>
                                <div>
                                    <h2 className="text-sm font-semibold text-slate-900">Ganti password</h2>
                                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                                        Masukkan password saat ini untuk mengonfirmasi perubahan.
                                    </p>
                                </div>
                            </header>

                            <form onSubmit={submitPassword} className="space-y-3 px-4 py-4">
                                <Field
                                    label="Password saat ini"
                                    htmlFor="current_password"
                                    error={passwordForm.errors.current_password}
                                >
                                    <Input
                                        id="current_password"
                                        type="password"
                                        autoComplete="current-password"
                                        placeholder="••••••••"
                                        value={passwordForm.data.current_password}
                                        onChange={(event) =>
                                            passwordForm.setData('current_password', event.target.value)
                                        }
                                    />
                                </Field>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field
                                        label="Password baru"
                                        htmlFor="password"
                                        error={passwordForm.errors.password}
                                        hint="Minimal 8 karakter."
                                    >
                                        <Input
                                            id="password"
                                            type="password"
                                            autoComplete="new-password"
                                            placeholder="Password baru"
                                            value={passwordForm.data.password}
                                            onChange={(event) => passwordForm.setData('password', event.target.value)}
                                        />
                                    </Field>

                                    <Field
                                        label="Ulangi password baru"
                                        htmlFor="password_confirmation"
                                        hint="Ketik ulang password baru."
                                    >
                                        <Input
                                            id="password_confirmation"
                                            type="password"
                                            autoComplete="new-password"
                                            placeholder="Ulangi password"
                                            value={passwordForm.data.password_confirmation}
                                            onChange={(event) =>
                                                passwordForm.setData('password_confirmation', event.target.value)
                                            }
                                        />
                                    </Field>
                                </div>

                                <div className="flex items-start gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-500">
                                    <IconShield className="mt-0.5 size-4 shrink-0 text-slate-400" />
                                    <span>
                                        Setelah password berubah, semua perangkat lain otomatis keluar. Perangkat yang
                                        sedang Anda gunakan tetap masuk.
                                    </span>
                                </div>

                                <div className="flex justify-end">
                                    <Button type="submit" disabled={passwordForm.processing}>
                                        {passwordForm.processing && <Spinner />}
                                        Simpan password baru
                                    </Button>
                                </div>
                            </form>
                        </section>
                    )}

                    {section === 'account' && (
                        <section className="rounded-lg border border-slate-200 bg-white">
                            <header className="border-b border-slate-100 px-4 py-3">
                                <h2 className="text-sm font-semibold text-slate-900">Akun</h2>
                                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                                    Informasi akun dan sesi.
                                </p>
                            </header>

                            <div className="space-y-4 px-4 py-4">
                                <div className="flex items-center gap-3">
                                    {user && <Avatar user={user} className="size-10" />}
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                                        <p className="truncate text-xs text-slate-500">{user?.email}</p>
                                    </div>
                                    <Badge tone="emerald" className="ml-auto">
                                        Akun aktif
                                    </Badge>
                                </div>

                                <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="font-medium text-slate-500">Status email</span>
                                        <span className="font-semibold text-slate-800">
                                            {user?.email_verified_at ? 'Terverifikasi' : 'Belum diverifikasi'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="font-medium text-slate-500">Peran</span>
                                        <span className="font-semibold text-slate-800">Anggota</span>
                                    </div>
                                </div>

                                <div className="border-t border-slate-100 pt-3">
                                    <Link
                                        href="/logout"
                                        method="post"
                                        as="button"
                                        className="inline-flex items-center gap-2 rounded-md border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                                    >
                                        <IconLogout className="size-4" />
                                        Keluar dari akun
                                    </Link>
                                </div>
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
