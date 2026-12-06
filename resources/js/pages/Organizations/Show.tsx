import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import {
    IconArrowLeft,
    IconBoard,
    IconChevronRight,
    IconMail,
    IconPlus,
    IconShield,
    IconTrash,
    IconUsers,
    IconX,
} from '../../components/Icons';
import { Avatar, Badge, Button, EmptyState, Field, Input, Modal, Spinner, cn, useConfirm } from '../../components/ui';
import AppLayout from '../../layouts/AppLayout';
import { isPending, temporaryID } from '../../lib/board';
import { avatarClass, formatDate, initials } from '../../lib/format';
import type {
    BoardSummary,
    Organization,
    OrganizationInvitation,
    OrganizationPermissions,
    OrganizationRole,
    SharedProps,
    User,
} from '../../types';

type ShowProps = {
    organization: Organization;
    boards: BoardSummary[];
    invitations: OrganizationInvitation[];
    memberRoles: Record<number, number>;
    permissions: OrganizationPermissions;
    isOwner: boolean;
};

export default function Show({ organization, boards, invitations, memberRoles, permissions, isOwner }: ShowProps) {
    const [createBoardOpen, setCreateBoardOpen] = useState(false);
    const { confirm, dialog } = useConfirm();

    async function destroyOrganization() {
        const confirmed = await confirm(
            `Organisasi "${organization.name}" akan dihapus. Papan bersama menjadi papan pribadi pemiliknya.`,
            { title: 'Hapus organisasi?' },
        );
        if (!confirmed) return;

        router.delete(`/organizations/${organization.id}`);
    }

    function revoke(invitation: OrganizationInvitation) {
        router
            .optimistic<ShowProps>((props) => ({
                invitations: props.invitations.filter((item) => item.id !== invitation.id),
            }))
            .delete(`/organizations/${organization.id}/invitations/${invitation.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout>
            <Head title={organization.name} />
            {dialog}

            <Link
                href="/organizations"
                prefetch="mount"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-900"
            >
                <IconArrowLeft className="size-4" />
                Semua organisasi
            </Link>

            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3.5">
                    <span
                        className={cn(
                            'flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-base font-bold text-white',
                            avatarClass(organization.id),
                        )}
                    >
                        {initials(organization.name)}
                    </span>

                    <div className="min-w-0">
                        {isOwner ? (
                            <OrganizationName organization={organization} />
                        ) : (
                            <h1 className="truncate px-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                {organization.name}
                            </h1>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 px-1.5 text-xs font-medium text-slate-500">
                            <Badge tone={isOwner ? 'emerald' : 'slate'}>{isOwner ? 'Pemilik' : 'Anggota'}</Badge>
                            <span>Dibuat {formatDate(organization.created_at)}</span>
                            <span className="size-1 rounded-full bg-slate-300" />
                            <span>{organization.members_count ?? organization.members?.length ?? 0} anggota</span>
                        </div>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <Button onClick={() => setCreateBoardOpen(true)}>
                        <IconPlus className="size-4" />
                        Papan baru
                    </Button>
                    {isOwner && (
                        <Button variant="secondary" onClick={() => void destroyOrganization()}>
                            <IconTrash className="size-4" />
                            Hapus
                        </Button>
                    )}
                </div>
            </div>

            <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
                <section className="min-w-0">
                    <div className="flex items-center justify-between">
                        <h2 className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Papan bersama</h2>
                        <span className="text-xs font-medium text-slate-400">{boards.length} papan</span>
                    </div>

                    {boards.length === 0 ? (
                        <div className="mt-3">
                            <EmptyState
                                icon={<IconBoard className="size-6" />}
                                title="Belum ada papan bersama"
                                description="Buat papan di organisasi ini agar semua anggota bisa berkolaborasi."
                                action={<Button onClick={() => setCreateBoardOpen(true)}>Buat papan</Button>}
                            />
                        </div>
                    ) : (
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            {boards.map((board) => (
                                <Link
                                    key={board.id}
                                    href={`/boards/${board.id}`}
                                    prefetch={isPending(board) ? false : 'hover'}
                                    onClick={(event) => {
                                        if (isPending(board)) event.preventDefault();
                                    }}
                                    className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition duration-150 hover:border-emerald-300"
                                >
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                        <IconBoard className="size-5" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                                            {board.name}
                                        </span>
                                        <span className="block text-xs text-slate-500">
                                            {board.columns_count ?? 0} kolom · {formatDate(board.created_at)}
                                        </span>
                                    </span>
                                    <IconChevronRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-500" />
                                </Link>
                            ))}
                        </div>
                    )}
                </section>

                <aside className="space-y-4">
                    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="flex items-center gap-2">
                            <IconUsers className="size-4 text-emerald-500" />
                            <h2 className="text-sm font-bold text-slate-800">Anggota</h2>
                            <Badge tone="slate" className="ml-auto">
                                {organization.members?.length ?? 0}
                            </Badge>
                        </div>

                        <ul className="mt-3 space-y-2.5">
                            {(organization.members ?? []).map((member) => (
                                <MemberRow
                                    key={member.id}
                                    member={member}
                                    organization={organization}
                                    roles={organization.roles ?? []}
                                    roleID={memberRoles[member.id]}
                                    isOwner={isOwner}
                                    isOrganizationOwner={member.id === organization.user_id}
                                />
                            ))}
                        </ul>
                    </section>

                    {isOwner && <RoleManager organization={organization} roles={organization.roles ?? []} />}

                    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="flex items-center gap-2">
                            <IconMail className="size-4 text-emerald-500" />
                            <h2 className="text-sm font-bold text-slate-800">Undang anggota</h2>
                        </div>

                        {permissions.can_invite ? (
                            <InviteForm organizationId={organization.id} />
                        ) : (
                            <p className="mt-3 text-xs leading-relaxed text-slate-500">
                                Peran Anda tidak memiliki izin mengundang anggota baru.
                            </p>
                        )}

                        {permissions.can_invite && invitations.length > 0 && (
                            <div className="mt-4 border-t border-slate-100 pt-3">
                                <p className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                                    Menunggu jawaban
                                </p>
                                <ul className="mt-2 space-y-2">
                                    {invitations.map((invitation) => (
                                        <li
                                            key={invitation.id}
                                            className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-2"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-xs font-semibold text-slate-700">
                                                    {invitation.user?.name ?? 'Pengguna'}
                                                </p>
                                                <p className="truncate text-[11px] text-slate-500">
                                                    {invitation.user?.email}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => revoke(invitation)}
                                                aria-label="Batalkan undangan"
                                                className="flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-rose-600"
                                            >
                                                <IconX className="size-4" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </section>
                </aside>
            </div>

            <CreateBoardModal
                open={createBoardOpen}
                organization={organization}
                onClose={() => setCreateBoardOpen(false)}
            />
        </AppLayout>
    );
}

function OrganizationName({ organization }: { organization: Organization }) {
    const [name, setName] = useState(organization.name);

    function save() {
        const trimmed = name.trim();
        if (trimmed === '' || trimmed === organization.name) {
            setName(organization.name);
            return;
        }

        router
            .optimistic<ShowProps>((props) => ({
                organization: { ...props.organization, name: trimmed },
            }))
            .patch(
                `/organizations/${organization.id}`,
                { name: trimmed },
                { preserveScroll: true, onError: () => setName(organization.name) },
            );
    }

    return (
        <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
            }}
            aria-label="Nama organisasi"
            className="min-w-0 max-w-full rounded-xl border border-transparent bg-transparent px-1.5 py-0.5 text-2xl font-bold tracking-tight text-slate-900 transition hover:border-slate-200 focus:border-emerald-300 focus:ring-4 focus:ring-emerald-500/10 focus:outline-none sm:text-3xl"
        />
    );
}

function InviteForm({ organizationId }: { organizationId: number }) {
    const { data, setData, post, processing, errors, reset } = useForm({ email: '' });

    function submit(event: FormEvent) {
        event.preventDefault();
        post(`/organizations/${organizationId}/invitations`, {
            preserveScroll: true,
            onSuccess: () => reset(),
        });
    }

    return (
        <form onSubmit={submit} className="mt-3 space-y-2">
            <div className="flex gap-2">
                <Input
                    type="email"
                    value={data.email}
                    onChange={(event) => setData('email', event.target.value)}
                    placeholder="email@rekan.com"
                    className="py-2 text-sm"
                />
                <Button type="submit" disabled={processing} className="shrink-0">
                    {processing ? <Spinner /> : 'Undang'}
                </Button>
            </div>
            {errors.email && <p className="text-xs font-medium text-rose-600">{errors.email}</p>}
            <p className="text-[11px] leading-relaxed text-slate-500">
                Pengguna harus sudah memiliki akun. Undangan muncul di menu Notifikasi mereka.
            </p>
        </form>
    );
}

function MemberRow({
    member,
    organization,
    roles,
    roleID,
    isOwner,
    isOrganizationOwner,
}: {
    member: User;
    organization: Organization;
    roles: OrganizationRole[];
    roleID?: number;
    isOwner: boolean;
    isOrganizationOwner: boolean;
}) {
    const role = roles.find((item) => item.id === roleID);

    function assign(value: number) {
        router
            .optimistic<ShowProps>((props) => ({
                memberRoles: { ...props.memberRoles, [member.id]: value },
            }))
            .put(
                `/organizations/${organization.id}/members/${member.id}/role`,
                { role_id: value },
                { preserveScroll: true },
            );
    }

    return (
        <li className="flex items-center gap-3">
            <Avatar user={member} />
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{member.name}</p>
                <p className="truncate text-xs text-slate-500">{member.email}</p>
            </div>

            {isOrganizationOwner ? (
                <Badge tone="emerald">Pemilik</Badge>
            ) : isOwner ? (
                <select
                    value={roleID ?? 0}
                    onChange={(event) => assign(Number(event.target.value))}
                    aria-label={`Peran ${member.name}`}
                    className="max-w-28 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 focus:border-emerald-400 focus:outline-none"
                >
                    <option value={0}>Tanpa peran</option>
                    {roles.map((item) => (
                        <option key={item.id} value={item.id}>
                            {item.name}
                        </option>
                    ))}
                </select>
            ) : role ? (
                <Badge tone="violet">{role.name}</Badge>
            ) : (
                <Badge tone="slate">Anggota</Badge>
            )}
        </li>
    );
}

function RoleManager({ organization, roles }: { organization: Organization; roles: OrganizationRole[] }) {
    const form = useForm({
        name: '',
        can_invite: false,
        can_assign: false,
        can_manage_tasks: false,
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(`/organizations/${organization.id}/roles`, {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    function destroy(role: OrganizationRole) {
        router
            .optimistic<ShowProps>((props) => ({
                organization: {
                    ...props.organization,
                    roles: (props.organization.roles ?? []).filter((item) => item.id !== role.id),
                },
            }))
            .delete(`/organizations/${organization.id}/roles/${role.id}`, { preserveScroll: true });
    }

    return (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
                <IconShield className="size-4 text-emerald-500" />
                <h2 className="text-sm font-bold text-slate-800">Peran</h2>
                <Badge tone="slate" className="ml-auto">
                    {roles.length}
                </Badge>
            </div>

            <ul className="mt-3 space-y-2">
                {roles.map((role) => (
                    <li key={role.id} className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <div className="flex items-center gap-2">
                            <p className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">{role.name}</p>
                            <button
                                type="button"
                                onClick={() => destroy(role)}
                                aria-label={`Hapus peran ${role.name}`}
                                className="flex size-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-rose-600"
                            >
                                <IconX className="size-3.5" />
                            </button>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                            {role.can_invite && <Badge tone="sky">Undang</Badge>}
                            {role.can_assign && <Badge tone="violet">Tugaskan</Badge>}
                            {role.can_manage_tasks && <Badge tone="emerald">Kelola tugas</Badge>}
                            {role.can_manage_tasks && <Badge tone="emerald">Pindah kolom</Badge>}
                            {!role.can_invite && !role.can_assign && !role.can_manage_tasks && (
                                <Badge tone="slate">Hanya lihat</Badge>
                            )}
                        </div>
                    </li>
                ))}
                {roles.length === 0 && (
                    <li className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                        Belum ada peran. Buat peran untuk memberi izin ke anggota.
                    </li>
                )}
            </ul>

            <form onSubmit={submit} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                <Input
                    value={form.data.name}
                    onChange={(event) => form.setData('name', event.target.value)}
                    placeholder="Nama peran, mis. Pengelola"
                    className="py-2 text-sm"
                />
                {form.errors.name && <p className="text-xs font-medium text-rose-600">{form.errors.name}</p>}

                <div className="space-y-1.5">
                    <PermissionCheck
                        label="Bisa mengundang anggota"
                        checked={form.data.can_invite}
                        onChange={(value) => form.setData('can_invite', value)}
                    />
                    <PermissionCheck
                        label="Bisa menugaskan tugas"
                        checked={form.data.can_assign}
                        onChange={(value) => form.setData('can_assign', value)}
                    />
                    <PermissionCheck
                        label="Bisa mengubah, memindahkan, & menyelesaikan tugas"
                        checked={form.data.can_manage_tasks}
                        onChange={(value) => form.setData('can_manage_tasks', value)}
                    />
                </div>

                <Button type="submit" disabled={form.processing} className="w-full">
                    {form.processing ? <Spinner /> : <IconPlus className="size-4" />}
                    Tambah peran
                </Button>
            </form>
        </section>
    );
}

function PermissionCheck({
    label,
    checked,
    onChange,
}: {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    return (
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
                type="checkbox"
                checked={checked}
                onChange={(event) => onChange(event.target.checked)}
                className="size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            {label}
        </label>
    );
}

function CreateBoardModal({
    open,
    organization,
    onClose,
}: {
    open: boolean;
    organization: Organization;
    onClose: () => void;
}) {
    const { auth } = usePage<SharedProps>().props;
    const form = useForm({
        name: '',
        organization_id: organization.id,
    });
    const { data, setData, processing, errors, reset } = form;

    function submit(event: FormEvent) {
        event.preventDefault();

        const name = data.name.trim();
        if (name !== '' && auth.user) {
            const board: BoardSummary = {
                id: String(temporaryID()),
                user_id: auth.user.id,
                organization_id: organization.id,
                name,
                created_at: new Date().toISOString(),
                organization,
                columns_count: 3,
            };

            form.optimistic<ShowProps>((props) => ({ boards: [...props.boards, board] }));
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
            title="Papan bersama baru"
            description={`Papan ini akan dapat diakses semua anggota ${organization.name}.`}
        >
            <form onSubmit={submit} className="space-y-4 px-6 py-5">
                <Field label="Nama papan" htmlFor="shared-board-name" error={errors.name}>
                    <Input
                        id="shared-board-name"
                        autoFocus
                        placeholder="Contoh: Sprint 24"
                        value={data.name}
                        onChange={(event) => setData('name', event.target.value)}
                    />
                </Field>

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
