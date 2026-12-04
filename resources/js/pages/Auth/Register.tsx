import { Head, Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

import { Button, Field, Input, Spinner } from '../../components/ui';
import AuthLayout from '../../layouts/AuthLayout';

export default function Register() {
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        post('/register');
    }

    return (
        <>
            <Head title="Daftar" />

            <AuthLayout title="Buat akun baru" subtitle="Mulai kelola papan kanban dan undang tim Anda.">
                <form onSubmit={submit} className="space-y-3">
                    <Field label="Nama lengkap" htmlFor="name" error={errors.name}>
                        <Input
                            id="name"
                            type="text"
                            autoComplete="name"
                            autoFocus
                            placeholder="Nama Anda"
                            value={data.name}
                            onChange={(event) => setData('name', event.target.value)}
                        />
                    </Field>

                    <Field label="Email" htmlFor="email" error={errors.email}>
                        <Input
                            id="email"
                            type="email"
                            autoComplete="username"
                            placeholder="nama@perusahaan.com"
                            value={data.email}
                            onChange={(event) => setData('email', event.target.value)}
                        />
                    </Field>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Password" htmlFor="password" error={errors.password}>
                            <Input
                                id="password"
                                type="password"
                                autoComplete="new-password"
                                placeholder="Min. 8 karakter"
                                value={data.password}
                                onChange={(event) => setData('password', event.target.value)}
                            />
                        </Field>

                        <Field label="Ulangi password" htmlFor="password_confirmation">
                            <Input
                                id="password_confirmation"
                                type="password"
                                autoComplete="new-password"
                                placeholder="Ulangi password"
                                value={data.password_confirmation}
                                onChange={(event) => setData('password_confirmation', event.target.value)}
                            />
                        </Field>
                    </div>

                    <Button type="submit" className="mt-2 w-full" disabled={processing}>
                        {processing && <Spinner />}
                        Daftar sekarang
                    </Button>
                </form>

                <p className="mt-4 text-center text-sm text-slate-500">
                    Sudah punya akun?{' '}
                    <Link href="/login" className="font-semibold text-emerald-600 transition hover:text-emerald-500">
                        Masuk
                    </Link>
                </p>
            </AuthLayout>
        </>
    );
}
