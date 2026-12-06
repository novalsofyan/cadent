import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { IconCheckCircle, IconLogo, IconSparkles } from '../components/Icons';
import { Toaster } from '../lib/toast';

const highlights = [
    'Papan kanban dengan ketergantungan tugas',
    'Diskusi ala chat di setiap tugas',
    'Organisasi, undangan, dan penugasan tim',
    'Pengingat tenggat otomatis di lonceng',
];

export default function AuthLayout({
    title,
    subtitle,
    children,
}: {
    title: string;
    subtitle: string;
    children: ReactNode;
}) {
    return (
        <div className="relative h-dvh overflow-x-hidden overflow-y-auto bg-[#f6f7fb] text-slate-900 lg:h-auto lg:min-h-screen lg:overflow-visible">
            <Toaster />
            <div className="relative mx-auto grid min-h-full w-full max-w-6xl items-center gap-10 px-5 py-6 sm:px-8 lg:min-h-screen lg:grid-cols-2 lg:gap-16 lg:py-10">
                <section className="hidden lg:block">
                    <Link href="/" className="inline-flex items-center gap-3">
                        <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
                            <IconLogo className="size-6" />
                        </span>
                        <span className="text-lg font-bold tracking-tight">Cadent</span>
                    </Link>

                    <span className="mt-8 flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        <IconSparkles className="size-4" />
                        Ruang kerja modern untuk tim
                    </span>

                    <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                        Satu ruang kerja untuk <span className="text-emerald-600">seluruh tim.</span>
                    </h1>
                    <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
                        Kelola tugas, atur prioritas, dan bagikan pekerjaan dengan organisasi Anda — semua di satu
                        tempat yang ringan dan cepat.
                    </p>

                    <ul className="mt-6 space-y-2.5">
                        {highlights.map((item) => (
                            <li key={item} className="flex items-center gap-3 text-sm font-medium text-slate-700">
                                <span className="flex size-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                                    <IconCheckCircle className="size-4" />
                                </span>
                                {item}
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="mx-auto w-full max-w-md">
                    <Link href="/" className="mb-6 inline-flex items-center gap-3 lg:hidden">
                        <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
                            <IconLogo className="size-5" />
                        </span>
                        <span className="text-base font-bold tracking-tight">Cadent</span>
                    </Link>

                    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
                        <p className="mt-1 text-sm leading-relaxed text-slate-500">{subtitle}</p>

                        <div className="mt-5">{children}</div>
                    </div>
                </section>
            </div>
        </div>
    );
}
