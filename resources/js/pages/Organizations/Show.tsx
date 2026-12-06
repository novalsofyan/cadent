import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import {
    IconArrowLeft,
    IconBoard,
    IconChevronRight,
    IconMail,
    IconPlus,
    IconSearch,
    IconSend,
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

type Confirm = (message: string, options?: { title?: string; confirmLabel?: string }) => Promise<boolean>;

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

            <section className="mt-4 min-w-0">
                <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                        <h2 className="text-base font-bold tracking-tight text-slate-900">Papan bersama</h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Tempat tim mengerjakan tugas dan berdiskusi bersama.
                        </p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200">
                        {boards.length} papan
                    </span>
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
                                className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
                            >
                                <div className="flex items-start gap-3">
                                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                                        <IconBoard className="size-5" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="truncate text-base font-semibold text-slate-900 group-hover:text-emerald-700">
                                            {board.name}
                                        </h3>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            Dibuat {formatDate(board.created_at)}
                                        </p>
                                    </div>
                                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-400 transition group-hover:bg-emerald-50 group-hover:text-emerald-600">
                                        <IconChevronRight className="size-4 transition group-hover:translate-x-0.5" />
                                    </span>
                                </div>

                                <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                        <IconBoard className="size-3" />
                                        {board.columns_count ?? 0} kolom
                                    </span>
                                    <span className="ml-auto text-[11px] font-semibold text-emerald-600 opacity-0 transition group-hover:opacity-100">
                                        Buka papan →
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </section>

            <div className="mt-6 flex items-center gap-2">
                <h2 className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Tim & akses</h2>
                <span className="h-px flex-1 bg-slate-200" />
            </div>

            <MembersSection
                organization={organization}
                memberRoles={memberRoles}
                permissions={permissions}
                invitations={invitations}
                isOwner={isOwner}
                onRevoke={revoke}
            />

            {isOwner && (
                <RoleManager
                    organization={organization}
                    roles={organization.roles ?? []}
                    memberRoles={memberRoles}
                    confirm={confirm}
                />
            )}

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

function InviteForm({ organizationId }: { organizationId: string }) {
    const { data, setData, post, processing, errors, reset } = useForm({ email: '' });

    function submit(event: FormEvent) {
        event.preventDefault();
        post(`/organizations/${organizationId}/invitations`, {
            preserveScroll: true,
            onSuccess: () => reset(),
        });
    }

    return (
        <form onSubmit={submit} className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 sm:p-4">
            <div className="flex items-start gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 ring-1 ring-emerald-100">
                    <IconMail className="size-4" />
                </span>
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800">Undang anggota baru</p>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                        Masukkan email rekan yang sudah punya akun. Undangan muncul di Notifikasi mereka.
                    </p>
                </div>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Input
                    type="email"
                    value={data.email}
                    onChange={(event) => setData('email', event.target.value)}
                    placeholder="email@rekan.com"
                    aria-label="Email anggota yang diundang"
                    className="h-10 flex-1 bg-white"
                />
                <Button type="submit" disabled={processing} className="h-10 shrink-0 px-5">
                    {processing ? <Spinner /> : <IconSend className="size-4" />}
                    Kirim undangan
                </Button>
            </div>

            {errors.email && <p className="mt-2 text-xs font-medium text-rose-600">{errors.email}</p>}
        </form>
    );
}

const MEMBER_PREVIEW = 6;

function MembersSection({
    organization,
    memberRoles,
    permissions,
    invitations,
    isOwner,
    onRevoke,
}: {
    organization: Organization;
    memberRoles: Record<number, number>;
    permissions: OrganizationPermissions;
    invitations: OrganizationInvitation[];
    isOwner: boolean;
    onRevoke: (invitation: OrganizationInvitation) => void;
}) {
    const [query, setQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [showAll, setShowAll] = useState(false);

    const members = organization.members ?? [];
    const roles = organization.roles ?? [];
    const ownerID = organization.user_id;

    const sorted = useMemo(
        () =>
            [...members].sort((a, b) => {
                if (a.id === ownerID) return -1;
                if (b.id === ownerID) return 1;

                return a.name.localeCompare(b.name);
            }),
        [members, ownerID],
    );

    function roleKeyOf(member: User): string {
        if (member.id === ownerID) return 'owner';

        const roleID = memberRoles[member.id];

        return roleID ? String(roleID) : 'none';
    }

    const normalized = query.trim().toLowerCase();
    const filtered = sorted.filter((member) => {
        const matchesQuery =
            normalized === '' ||
            member.name.toLowerCase().includes(normalized) ||
            member.email.toLowerCase().includes(normalized);
        const matchesRole = roleFilter === 'all' || roleKeyOf(member) === roleFilter;

        return matchesQuery && matchesRole;
    });

    const isFiltering = normalized !== '' || roleFilter !== 'all';
    const visible = showAll || isFiltering ? filtered : filtered.slice(0, MEMBER_PREVIEW);
    const hiddenCount = filtered.length - visible.length;

    function clearFilters() {
        setQuery('');
        setRoleFilter('all');
    }

    return (
        <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
                <IconUsers className="size-4 text-emerald-500" />
                <h2 className="text-sm font-bold text-slate-800">Anggota</h2>
                <Badge tone="slate">{members.length}</Badge>
            </div>

            {permissions.can_invite ? (
                <InviteForm organizationId={organization.id} />
            ) : (
                <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-500">
                    Peran Anda tidak memiliki izin mengundang anggota baru.
                </p>
            )}

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                    <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                    <Input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Cari nama atau email…"
                        aria-label="Cari anggota"
                        className="py-2 pl-9 text-sm"
                    />
                </div>

                <select
                    value={roleFilter}
                    onChange={(event) => setRoleFilter(event.target.value)}
                    aria-label="Filter berdasarkan peran"
                    className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/15 focus:outline-none sm:w-44"
                >
                    <option value="all">Semua peran</option>
                    <option value="owner">Pemilik</option>
                    {roles.map((role) => (
                        <option key={role.id} value={String(role.id)}>
                            {role.name}
                        </option>
                    ))}
                    <option value="none">Tanpa peran</option>
                </select>
            </div>

            {isFiltering && (
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                        Menampilkan {filtered.length} dari {sorted.length} anggota
                    </span>
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="font-semibold text-emerald-600 transition hover:text-emerald-500"
                    >
                        Hapus filter
                    </button>
                </div>
            )}

            {filtered.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
                    <p className="text-sm font-semibold text-slate-700">
                        {members.length === 0 ? 'Belum ada anggota' : 'Tidak ada anggota yang cocok'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        {members.length === 0
                            ? 'Undang rekan lewat email untuk mulai berkolaborasi.'
                            : 'Coba kata kunci lain atau hapus filter yang aktif.'}
                    </p>
                    {isFiltering && (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="mt-3 text-xs font-semibold text-emerald-600 transition hover:text-emerald-500"
                        >
                            Hapus filter
                        </button>
                    )}
                </div>
            ) : (
                <ul className="-mx-2 mt-1 divide-y divide-slate-100">
                    {visible.map((member) => (
                        <MemberRow
                            key={member.id}
                            member={member}
                            organization={organization}
                            roles={roles}
                            roleID={memberRoles[member.id]}
                            isOwner={isOwner}
                            isOrganizationOwner={member.id === ownerID}
                        />
                    ))}
                </ul>
            )}

            {hiddenCount > 0 && (
                <button
                    type="button"
                    onClick={() => setShowAll(true)}
                    className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-200 py-2 text-xs font-semibold text-slate-500 transition hover:border-emerald-300 hover:text-emerald-600"
                >
                    <IconChevronRight className="size-3.5 rotate-90" />
                    Tampilkan {hiddenCount} anggota lainnya
                </button>
            )}

            {showAll && !isFiltering && filtered.length > MEMBER_PREVIEW && (
                <button
                    type="button"
                    onClick={() => setShowAll(false)}
                    className="mt-2 w-full text-center text-xs font-semibold text-slate-400 transition hover:text-slate-600"
                >
                    Tampilkan lebih sedikit
                </button>
            )}

            {permissions.can_invite && invitations.length > 0 && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-2">
                        <IconMail className="size-3.5 text-amber-500" />
                        <p className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                            Undangan tertunda
                        </p>
                        <Badge tone="amber" className="ml-auto">
                            {invitations.length}
                        </Badge>
                    </div>

                    <ul className="-mx-2 mt-1 divide-y divide-slate-100">
                        {invitations.map((invitation) => (
                            <li key={invitation.id} className="flex items-center gap-3 px-2 py-2.5">
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-2 ring-white">
                                    <IconMail className="size-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-slate-700">
                                        {invitation.user?.name ?? 'Pengguna'}
                                    </p>
                                    <p className="truncate text-xs text-slate-500">{invitation.user?.email}</p>
                                </div>
                                <Badge tone="amber">Tertunda</Badge>
                                <button
                                    type="button"
                                    onClick={() => onRevoke(invitation)}
                                    aria-label={`Batalkan undangan ${invitation.user?.email ?? ''}`}
                                    className="flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-50 hover:text-rose-600"
                                >
                                    <IconX className="size-4" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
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
        <li className="flex items-center gap-3 px-2 py-2.5 transition hover:bg-slate-50/70">
            <Avatar user={member} />
            <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1.5">
                    <p className="truncate text-sm font-semibold text-slate-800">{member.name}</p>
                    {isOrganizationOwner && <Badge tone="emerald">Pemilik</Badge>}
                </div>
                <p className="truncate text-xs text-slate-500">{member.email}</p>
            </div>

            {isOrganizationOwner ? (
                <Badge tone="emerald">Pemilik</Badge>
            ) : isOwner ? (
                <select
                    value={roleID ?? 0}
                    onChange={(event) => assign(Number(event.target.value))}
                    aria-label={`Peran ${member.name}`}
                    className="max-w-28 shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 transition focus:border-emerald-400 focus:outline-none"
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

function RoleManager({
    organization,
    roles,
    memberRoles,
    confirm,
}: {
    organization: Organization;
    roles: OrganizationRole[];
    memberRoles: Record<number, number>;
    confirm: Confirm;
}) {
    const [creating, setCreating] = useState(false);
    const form = useForm({
        name: '',
        can_invite: false,
        can_assign: false,
        can_manage_tasks: false,
    });

    const memberCounts = useMemo(() => {
        const counts: Record<number, number> = {};
        Object.values(memberRoles).forEach((roleID) => {
            counts[roleID] = (counts[roleID] ?? 0) + 1;
        });

        return counts;
    }, [memberRoles]);

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(`/organizations/${organization.id}/roles`, {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setCreating(false);
            },
        });
    }

    async function destroy(role: OrganizationRole) {
        const confirmed = await confirm(
            `Peran "${role.name}" akan dihapus. Anggota yang memakainya kehilangan izin dari peran ini.`,
            { title: 'Hapus peran?', confirmLabel: 'Hapus peran' },
        );
        if (!confirmed) return;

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
        <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
                <IconShield className="size-4 text-emerald-500" />
                <h2 className="text-sm font-bold text-slate-800">Peran</h2>
                <Badge tone="slate">{roles.length}</Badge>
                <Button
                    variant="secondary"
                    size="sm"
                    className="ml-auto"
                    onClick={() => setCreating((value) => !value)}
                >
                    {creating ? <IconX className="size-3.5" /> : <IconPlus className="size-3.5" />}
                    {creating ? 'Batal' : 'Buat peran'}
                </Button>
            </div>

            <p className="mt-1 text-xs text-slate-500">
                Kelompokkan izin anggota: undang rekan, tugaskan tugas, atau kelola papan.
            </p>

            {roles.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
                    <p className="text-sm font-semibold text-slate-700">Belum ada peran</p>
                    <p className="mt-1 text-xs text-slate-500">
                        Buat peran untuk memberi izin khusus ke sebagian anggota.
                    </p>
                </div>
            ) : (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {roles.map((role) => (
                        <li
                            key={role.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 transition hover:border-slate-300"
                        >
                            <div className="flex items-start gap-2">
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                                    <IconShield className="size-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-slate-800">{role.name}</p>
                                    <p className="text-[11px] text-slate-500">{memberCounts[role.id] ?? 0} anggota</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => void destroy(role)}
                                    aria-label={`Hapus peran ${role.name}`}
                                    className="flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-rose-600"
                                >
                                    <IconX className="size-3.5" />
                                </button>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1">
                                {role.can_invite && <Badge tone="sky">Undang</Badge>}
                                {role.can_assign && <Badge tone="violet">Tugaskan</Badge>}
                                {role.can_manage_tasks && <Badge tone="emerald">Kelola tugas</Badge>}
                                {!role.can_invite && !role.can_assign && !role.can_manage_tasks && (
                                    <Badge tone="slate">Hanya lihat</Badge>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {creating && (
                <form
                    onSubmit={submit}
                    className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3"
                >
                    <Input
                        autoFocus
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
            )}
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
