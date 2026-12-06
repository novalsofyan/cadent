import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { IconBuilding, IconChevronRight, IconMail, IconPlus, IconUsers } from '../../components/Icons';
import { Avatar, Badge, Button, EmptyState, Field, Input, Modal, Spinner } from '../../components/ui';
import AppLayout from '../../layouts/AppLayout';
import { isPending, temporaryID } from '../../lib/board';
import { formatDate } from '../../lib/format';
import type { Organization, OrganizationInvitation, SharedProps } from '../../types';

type IndexProps = { organizations: Organization[]; invitations: OrganizationInvitation[] };

export default function Index({ organizations, invitations }: IndexProps) {
    const [createOpen, setCreateOpen] = useState(false);

    function respond(invitation: OrganizationInvitation, status: 'accepted' | 'declined') {
        const joined =
            status === 'accepted' && invitation.organization
                ? {
                      ...invitation.organization,
                      members_count: 1,
                      boards_count: 0,
                  }
                : null;

        router
            .optimistic<IndexProps>((props) => ({
                invitations: props.invitations.filter((item) => item.id !== invitation.id),
                organizations: joined ? [...props.organizations, joined] : props.organizations,
            }))
            .patch(`/invitations/${invitation.id}`, { status }, { preserveScroll: true });
    }

    return (
        <AppLayout>
            <Head title="Organisasi" />

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-[11px] font-semibold tracking-wide text-emerald-600 uppercase">Kolaborasi</p>
                    <h1 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">Organisasi</h1>
                    <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-500">
                        Kumpulkan tim Anda, bagikan papan, dan tugaskan pekerjaan ke anggota.
                    </p>
                </div>

                <Button onClick={() => setCreateOpen(true)} className="shrink-0">
                    <IconPlus className="size-5" />
                    Organisasi baru
                </Button>
            </div>

            {invitations.length > 0 && (
                <section className="mt-5">
                    <div className="flex items-center gap-2">
                        <IconMail className="size-4 text-emerald-500" />
                        <h2 className="text-sm font-bold tracking-wide text-slate-500 uppercase">
                            Undangan untuk Anda
                        </h2>
                        <Badge tone="emerald">{invitations.length}</Badge>
                    </div>

                    <div className="mt-2 space-y-2">
                        {invitations.map((invitation) => (
                            <div
                                key={invitation.id}
                                className="flex flex-col gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-3 sm:flex-row sm:items-center"
                            >
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600">
                                    <IconBuilding className="size-5" />
                                </span>

                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-slate-900">
                                        {invitation.organization?.name ?? 'Organisasi'}
                                    </p>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Diundang oleh {invitation.invited_by?.name ?? 'anggota'} ·{' '}
                                        {formatDate(invitation.created_at)}
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <Button onClick={() => respond(invitation, 'accepted')}>Terima</Button>
                                    <Button variant="secondary" onClick={() => respond(invitation, 'declined')}>
                                        Tolak
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            <div className="mt-5 flex items-center justify-between">
                <h2 className="text-sm font-bold tracking-wide text-slate-500 uppercase">Organisasi Anda</h2>
                <span className="text-xs font-medium text-slate-400">{organizations.length} organisasi</span>
            </div>

            {organizations.length === 0 ? (
                <div className="mt-3">
                    <EmptyState
                        icon={<IconUsers className="size-6" />}
                        title="Belum ada organisasi"
                        description="Buat organisasi untuk berbagi papan dan menugaskan tugas ke anggota tim."
                        action={<Button onClick={() => setCreateOpen(true)}>Buat organisasi</Button>}
                    />
                </div>
            ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {organizations.map((organization) => (
                        <Link
                            key={organization.id}
                            href={`/organizations/${organization.id}`}
                            prefetch={isPending(organization) ? false : 'hover'}
                            onClick={(event) => {
                                if (isPending(organization)) event.preventDefault();
                            }}
                            className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white p-4 transition duration-150 hover:border-emerald-300"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                    <IconBuilding className="size-5" />
                                </span>
                                {isPending(organization) && <Badge tone="slate">Menyimpan…</Badge>}
                            </div>

                            <h3 className="mt-2.5 line-clamp-1 text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                                {organization.name}
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Pemilik {organization.owner?.name ?? 'Anda'}
                            </p>

                            <div className="mt-3 flex items-center gap-3 text-xs font-medium text-slate-500">
                                <span className="flex items-center gap-1.5">
                                    <IconUsers className="size-3.5 text-slate-400" />
                                    {organization.members_count ?? 0} anggota
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <IconBuilding className="size-3.5 text-slate-400" />
                                    {organization.boards_count ?? 0} papan
                                </span>
                            </div>

                            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                                <div className="flex items-center -space-x-2">
                                    {(organization.members ?? []).slice(0, 3).map((member) => (
                                        <Avatar key={member.id} user={member} size="sm" />
                                    ))}
                                </div>
                                <IconChevronRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-500" />
                            </div>
                        </Link>
                    ))}
                </div>
            )}

            <CreateOrganizationModal open={createOpen} onClose={() => setCreateOpen(false)} />
        </AppLayout>
    );
}

function CreateOrganizationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { auth } = usePage<SharedProps>().props;
    const form = useForm({ name: '' });
    const { data, setData, processing, errors, reset } = form;

    function submit(event: FormEvent) {
        event.preventDefault();

        const name = data.name.trim();
        if (name !== '' && auth.user) {
            const organization: Organization = {
                id: String(temporaryID()),
                user_id: auth.user.id,
                name,
                created_at: new Date().toISOString(),
                owner: auth.user,
                members: [auth.user],
                members_count: 1,
                boards_count: 0,
            };

            form.optimistic<IndexProps>((props) => ({
                organizations: [...props.organizations, organization],
            }));
        }

        form.post('/organizations', {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onClose();
            },
        });
    }

    return (
        <Modal open={open} onClose={onClose} title="Organisasi baru" description="Beri nama tim atau perusahaan Anda.">
            <form onSubmit={submit} className="space-y-4 px-6 py-5">
                <Field label="Nama organisasi" htmlFor="organization-name" error={errors.name}>
                    <Input
                        id="organization-name"
                        autoFocus
                        placeholder="Contoh: Tim Produk"
                        value={data.name}
                        onChange={(event) => setData('name', event.target.value)}
                    />
                </Field>

                <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-500">
                    Anda otomatis menjadi pemilik dan bisa mengundang anggota lewat email mereka.
                </p>

                <footer className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Batal
                    </Button>
                    <Button type="submit" disabled={processing}>
                        {processing && <Spinner />}
                        Buat organisasi
                    </Button>
                </footer>
            </form>
        </Modal>
    );
}
