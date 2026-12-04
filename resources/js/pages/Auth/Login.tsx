import { Head, Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

import { Button, Field, Input, Spinner } from '../../components/ui';
import AuthLayout from '../../layouts/AuthLayout';

export default function Login() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        post('/login');
    }

    return (
        <>
            <Head title="Masuk" />

            <AuthLayout title="Selamat datang kembali" subtitle="Masuk untuk melanjutkan pekerjaan tim Anda.">
                <form onSubmit={submit} className="space-y-3">
                    <Field label="Email" htmlFor="email" error={errors.email}>
                        <Input
                            id="email"
                            type="email"
                            autoComplete="username"
                            autoFocus
                            placeholder="nama@perusahaan.com"
                            value={data.email}
                            onChange={(event) => setData('email', event.target.value)}
                        />
                    </Field>

                    <Field label="Password" htmlFor="password" error={errors.password}>
                        <Input
                            id="password"
                            type="password"
                            autoComplete="current-password"
                            placeholder="••••••••"
                            value={data.password}
                            onChange={(event) => setData('password', event.target.value)}
                        />
                    </Field>

                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600 select-none">
                        <input
                            type="checkbox"
                            checked={data.remember}
                            onChange={(event) => setData('remember', event.target.checked)}
                            className="size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        Ingat saya di perangkat ini
                    </label>

                    <Button type="submit" className="w-full" disabled={processing}>
                        {processing && <Spinner />}
                        Masuk
                    </Button>
                </form>

                <p className="mt-4 text-center text-sm text-slate-500">
                    Belum punya akun?{' '}
                    <Link href="/register" className="font-semibold text-emerald-600 transition hover:text-emerald-500">
                        Daftar gratis
                    </Link>
                </p>
            </AuthLayout>
        </>
    );
}
