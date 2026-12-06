import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';

import { IconBoard, IconBuilding, IconChevronRight, IconPlus, IconTrash, IconUsers } from '../../components/Icons';
import {
    Badge,
    Button,
    EmptyState,
    Field,
    FieldError,
    Input,
    Modal,
    Select,
    Spinner,
    cn,
    useConfirm,
} from '../../components/ui';
import AppLayout from '../../layouts/AppLayout';
import { isPending, temporaryID } from '../../lib/board';
import { formatDate } from '../../lib/format';
import type { BoardSummary, Organization, SharedProps } from '../../types';

type IndexProps = { boards: BoardSummary[]; organizations: Organization[] };

export default function Index({ boards, organizations }: IndexProps) {
    const { auth } = usePage<SharedProps>().props;
    const [createOpen, setCreateOpen] = useState(false);
    const { confirm, dialog } = useConfirm();

    const sharedCount = boards.filter((board) => board.organization_id !== null).length;
    const personalCount = boards.length - sharedCount;

    async function destroy(board: BoardSummary) {
        const confirmed = await confirm(
            `Papan "${board.name}" beserta semua kolom, tugas, dan komentarnya akan dihapus.`,
            {
                title: 'Hapus papan?',
            },
        );
        if (!confirmed) return;

        router
            .optimistic<IndexProps>((props) => ({
                boards: props.boards.filter((item) => item.id !== board.id),
            }))
            .delete(`/boards/${board.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout>
            <Head title="Papan" />
            {dialog}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-[11px] font-semibold tracking-wide text-emerald-600 uppercase">Ruang kerja</p>
                    <h1 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                        Halo, {auth.user?.name.split(' ')[0] ?? 'kawan'}
                    </h1>
                    <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
                        Kelola pekerjaan Anda dalam papan, bagi tugas ke tim, dan pantau tenggat dalam satu tampilan.
                    </p>
                </div>

                <Button onClick={() => setCreateOpen(true)} className="shrink-0">
                    <IconPlus className="size-5" />
                    Papan baru
                </Button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <StatCard label="Total papan" value={boards.length} icon={<IconBoard className="size-5" />} />
                <StatCard label="Dibagikan" value={sharedCount} icon={<IconUsers className="size-5" />} tone="violet" />
                <StatCard label="Pribadi" value={personalCount} icon={<IconBoard className="size-5" />} tone="sky" />
                <StatCard
                    label="Organisasi"
                    value={organizations.length}
                    icon={<IconBuilding className="size-5" />}
                    tone="emerald"
                />
            </div>

            {organizations.length === 0 && (
                <Link
                    href="/organizations"
                    className="group mt-3 flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 transition hover:border-emerald-200"
                >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600">
                        <IconUsers className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-900">
                            Ajak tim Anda bekerja bersama
                        </span>
                        <span className="block text-xs text-slate-500">
                            Buat organisasi untuk berbagi papan, tugas, dan penugasan.
                        </span>
                    </span>
                    <IconChevronRight className="size-5 shrink-0 text-emerald-400 transition group-hover:translate-x-0.5" />
                </Link>
            )}

            <div className="mt-5 flex items-center justify-between">
                <h2 className="text-sm font-bold tracking-wide text-slate-500 uppercase">Semua papan</h2>
                <span className="text-xs font-medium text-slate-400">{boards.length} papan</span>
            </div>

            {boards.length === 0 ? (
                <div className="mt-4">
                    <EmptyState
                        icon={<IconBoard className="size-6" />}
                        title="Belum ada papan"
                        description="Buat papan pertama Anda. Kami otomatis menyiapkan kolom Todo, In Progress, dan Done."
                        action={<Button onClick={() => setCreateOpen(true)}>Buat papan pertama</Button>}
                    />
                </div>
            ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {boards.map((board) => (
                        <div
                            key={board.id}
                            className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white transition duration-150 hover:border-emerald-300"
                        >
                            <Link
                                href={`/boards/${board.id}`}
                                prefetch={isPending(board) ? false : 'hover'}
                                onClick={(event) => {
                                    if (isPending(board)) event.preventDefault();
                                }}
                                className="flex h-full flex-col p-4"
                            >
                                <div className="flex items-start justify-between gap-3 pr-7">
                                    <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                        <IconBoard className="size-5" />
                                    </span>
                                    {isPending(board) ? (
                                        <Badge tone="slate">Menyimpan…</Badge>
                                    ) : board.organization ? (
                                        <Badge tone="violet">
                                            <IconBuilding className="size-3" />
                                            {board.organization.name}
                                        </Badge>
                                    ) : (
                                        <Badge tone="slate">Pribadi</Badge>
                                    )}
                                </div>

                                <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                                    {board.name}
                                </h3>

                                <div className="mt-auto flex items-center gap-3 pt-3 text-xs font-medium text-slate-500">
                                    <span className="flex items-center gap-1.5">
                                        <span className="size-1.5 rounded-full bg-emerald-400" />
                                        {board.columns_count ?? 0} kolom
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className="size-1.5 rounded-full bg-slate-300" />
                                        Dibuat {formatDate(board.created_at)}
                                    </span>
                                </div>
                            </Link>

                            {!isPending(board) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        void destroy(board);
                                    }}
                                    aria-label={`Hapus papan ${board.name}`}
                                    className="absolute top-3 right-3 flex size-7 items-center justify-center rounded-md text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                                >
                                    <IconTrash className="size-3.5" />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}

            <CreateBoardModal open={createOpen} organizations={organizations} onClose={() => setCreateOpen(false)} />
        </AppLayout>
    );
}

function StatCard({
    label,
    value,
    icon,
    tone = 'emerald',
}: {
    label: string;
    value: number;
    icon: ReactNode;
    tone?: 'emerald' | 'violet' | 'sky';
}) {
    return (
        <div className="rounded-lg border border-slate-200 bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
                <span
                    className={cn(
                        'flex size-7 items-center justify-center rounded-lg',
                        tone === 'emerald' && 'bg-emerald-50 text-emerald-600',
                        tone === 'violet' && 'bg-violet-50 text-violet-600',
                        tone === 'sky' && 'bg-sky-50 text-sky-600',
                    )}
                >
                    {icon}
                </span>
                <span className="text-xl font-bold tracking-tight text-slate-900">{value}</span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-500">{label}</p>
        </div>
    );
}

function CreateBoardModal({
    open,
    organizations,
    onClose,
}: {
    open: boolean;
    organizations: Organization[];
    onClose: () => void;
}) {
    const { auth } = usePage<SharedProps>().props;
    const form = useForm({
        name: '',
        organization_id: null as string | null,
    });
    const { data, setData, processing, errors, reset } = form;

    function submit(event: FormEvent) {
        event.preventDefault();
        const name = data.name.trim();
        if (name !== '' && auth.user) {
            const organization = organizations.find((item) => item.id === data.organization_id);
            const board: BoardSummary = {
                id: String(temporaryID()),
                user_id: auth.user.id,
                organization_id: organization?.id ?? null,
                name,
                created_at: new Date().toISOString(),
                organization,
                columns_count: 3,
            };

            form.optimistic<IndexProps>((props) => ({ boards: [...props.boards, board] }));
        }

        form.post('/boards', {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onClose();
            },
        });
    }

    return (
        <Modal
            open={open}
            onClose={onClose}
            title="Papan baru"
            description="Pilih papan pribadi atau bagikan ke organisasi Anda."
        >
            <form onSubmit={submit} className="space-y-4 px-6 py-5">
                <Field label="Nama papan" htmlFor="board-name" error={errors.name}>
                    <Input
                        id="board-name"
                        autoFocus
                        placeholder="Contoh: Roadmap Q1"
                        value={data.name}
                        onChange={(event) => setData('name', event.target.value)}
                    />
                </Field>

                <Field label="Bagikan ke" htmlFor="board-organization" error={errors.organization_id}>
                    <Select
                        id="board-organization"
                        value={data.organization_id ?? ''}
                        onChange={(event) =>
                            setData('organization_id', event.target.value === '' ? null : event.target.value)
                        }
                    >
                        <option value="">Pribadi (hanya saya)</option>
                        {organizations.map((organization) => (
                            <option key={organization.id} value={String(organization.id)}>
                                {organization.name}
                            </option>
                        ))}
                    </Select>
                </Field>

                {organizations.length === 0 && (
                    <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-500">
                        Ingin berbagi dengan tim? Buat organisasi terlebih dahulu di menu Organisasi.
                    </p>
                )}

                <FieldError>{errors.organization_id}</FieldError>

                <footer className="-mx-6 -mb-5 mt-2 flex justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Batal
                    </Button>
                    <Button type="submit" disabled={processing}>
                        {processing && <Spinner />}
                        Buat papan
                    </Button>
                </footer>
            </form>
        </Modal>
    );
}
