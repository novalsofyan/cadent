import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import type { DragEvent, FormEvent, MouseEvent } from 'react';

import {
    IconAlert,
    IconArrowLeft,
    IconBuilding,
    IconCalendar,
    IconCheck,
    IconCheckCircle,
    IconCircle,
    IconGrip,
    IconLock,
    IconMessage,
    IconPlus,
    IconSend,
    IconTrash,
    IconX,
} from '../../components/Icons';
import {
    Avatar,
    AvatarStack,
    Badge,
    Button,
    Field,
    Input,
    Modal,
    ProgressBar,
    Select,
    Spinner,
    Textarea,
    cn,
    useConfirm,
} from '../../components/ui';
import AppLayout from '../../layouts/AppLayout';
import {
    addCard as addCardToBoard,
    addColumn as addColumnToBoard,
    isPending,
    moveCard as moveCardInBoard,
    removeCard as removeCardFromBoard,
    removeColumn as removeColumnFromBoard,
    temporaryID,
    updateBoardName,
    updateCard as updateCardInBoard,
    updateColumn as updateColumnInBoard,
} from '../../lib/board';
import { daysUntil, dueMeta, formatDate, timeAgo } from '../../lib/format';
import { canManageTaskActions } from '../../lib/permissions';
import type {
    Board,
    BoardColumn,
    Card,
    Comment,
    OrganizationPermissions,
    SharedProps,
    Subtask,
    User,
} from '../../types';

type ShowProps = {
    board: Board;
    members: User[];
    permissions: OrganizationPermissions;
    canManageBoard: boolean;
    canAssign: boolean;
    canManageTasks: boolean;
};

type BoardFilter = 'all' | 'mine' | 'others';

type CardDraft = {
    title: string;
    description: string;
    start_date: string;
    due_date: string;
};

type FailedSave = {
    cardId: number;
    draft: CardDraft;
    message: string;
};

export default function Show({ board, members, canManageBoard, canAssign, canManageTasks }: ShowProps) {
    const page = usePage<SharedProps>();
    const [draggingId, setDraggingId] = useState<number | null>(null);
    const [activeCardId, setActiveCardId] = useState<number | null>(() => cardIdFromUrl(page.url));
    const [filter, setFilter] = useState<BoardFilter>('all');
    const [failedSave, setFailedSave] = useState<FailedSave | null>(null);
    const { confirm, dialog } = useConfirm();

    const myID = page.props.auth.user?.id;

    const cards = board.columns.flatMap((column) => column.cards);
    const completed = cards.filter((card) => card.completed_at !== null).length;
    const overdue = cards.filter((card) => !card.completed_at && card.due_date && daysUntil(card.due_date) < 0).length;

    const activeCard = activeCardId === null ? null : (cards.find((card) => card.id === activeCardId) ?? null);

    function matchesFilter(card: Card): boolean {
        if (filter === 'all') return true;

        const assignedToMe = (card.assignees ?? []).some((assignee) => assignee.id === myID);

        return filter === 'mine' ? assignedToMe : !assignedToMe;
    }

    const visibleColumns = board.columns.map((column) => ({
        ...column,
        cards: column.cards.filter(matchesFilter),
    }));

    // Mutations on card A must never close card B's dialog. Key the close by the
    // card id instead of clearing whichever dialog happens to be open.
    function closeCard(cardId: number) {
        setActiveCardId((current) => (current === cardId ? null : current));
    }

    function retrySave() {
        if (!failedSave) return;

        const { cardId, draft } = failedSave;

        router
            .optimistic<ShowProps>((props) => ({
                board: updateCardInBoard(props.board, cardId, (card) => ({
                    ...card,
                    title: draft.title.trim(),
                    description: draft.description,
                    start_date: draft.start_date === '' ? null : draft.start_date,
                    due_date: draft.due_date === '' ? null : draft.due_date,
                })),
            }))
            .patch(
                `/cards/${cardId}`,
                { ...draft },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () => setFailedSave(null),
                    onError: (errors) =>
                        setFailedSave((current) =>
                            current
                                ? { ...current, message: Object.values(errors)[0] ?? 'Perubahan tugas gagal disimpan.' }
                                : current,
                        ),
                    onHttpException: () =>
                        setFailedSave((current) =>
                            current ? { ...current, message: 'Perubahan tugas gagal disimpan.' } : current,
                        ),
                    onNetworkError: () =>
                        setFailedSave((current) =>
                            current
                                ? { ...current, message: 'Koneksi terputus. Coba lagi saat jaringan stabil.' }
                                : current,
                        ),
                },
            );
    }

    function moveCard(cardId: number, columnId: number, position: number) {
        router
            .optimistic<ShowProps>((props) => ({
                board: moveCardInBoard(props.board, cardId, columnId, position),
            }))
            .patch(
                `/cards/${cardId}/move`,
                { column_id: columnId, position },
                { preserveScroll: true, preserveState: true },
            );
    }

    async function destroyBoard() {
        const confirmed = await confirm(
            `Papan "${board.name}" beserta semua kolom, tugas, dan komentarnya akan dihapus.`,
            {
                title: 'Hapus papan?',
            },
        );
        if (!confirmed) return;

        router.delete(`/boards/${board.id}`);
    }

    async function destroyColumn(column: BoardColumn) {
        const confirmed = await confirm(
            `Kolom "${column.name}" dan ${column.cards.length} tugas di dalamnya akan dihapus.`,
            {
                title: 'Hapus kolom?',
            },
        );
        if (!confirmed) return;

        router
            .optimistic<ShowProps>((props) => ({
                board: removeColumnFromBoard(props.board, column.id),
            }))
            .delete(`/columns/${column.id}`, { preserveScroll: true, preserveState: true });
    }

    return (
        <AppLayout>
            <Head title={board.name} />
            {dialog}

            <Link
                href="/boards"
                prefetch="mount"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-900"
            >
                <IconArrowLeft className="size-4" />
                Semua papan
            </Link>

            <div className="mt-1.5 flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <BoardTitle board={board} editable={canManageBoard} />
                        {board.organization ? (
                            <Link href={`/organizations/${board.organization.id}`} prefetch="hover">
                                <Badge tone="violet">
                                    <IconBuilding className="size-3" />
                                    {board.organization.name}
                                </Badge>
                            </Link>
                        ) : (
                            <Badge tone="slate">Pribadi</Badge>
                        )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-slate-500">
                        <span className="flex items-center gap-2">
                            <AvatarStack users={members} />
                            {members.length} anggota
                        </span>
                        <span className="flex items-center gap-1.5">
                            <IconCheckCircle className="size-4 text-emerald-500" />
                            {completed} dari {cards.length} tugas selesai
                        </span>
                        {overdue > 0 && (
                            <span className="flex items-center gap-1.5 text-rose-600">
                                <IconAlert className="size-4" />
                                {overdue} terlambat
                            </span>
                        )}
                    </div>
                </div>

                {canManageBoard && (
                    <div className="flex shrink-0 items-center gap-2">
                        <Button variant="secondary" onClick={() => void destroyBoard()}>
                            <IconTrash className="size-4" />
                            Hapus papan
                        </Button>
                    </div>
                )}
            </div>

            <div className="mt-2 max-w-md">
                <ProgressBar value={completed} total={cards.length} />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter tugas">
                {(
                    [
                        { id: 'all', label: 'Semua tugas' },
                        { id: 'mine', label: 'Untuk saya' },
                        { id: 'others', label: 'Bukan untuk saya' },
                    ] as const
                ).map((tab) => {
                    const count =
                        tab.id === 'all'
                            ? cards.length
                            : cards.filter((card) => {
                                  const assignedToMe = (card.assignees ?? []).some((assignee) => assignee.id === myID);
                                  return tab.id === 'mine' ? assignedToMe : !assignedToMe;
                              }).length;

                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={filter === tab.id}
                            onClick={() => setFilter(tab.id)}
                            className={cn(
                                'flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition',
                                filter === tab.id
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-800',
                            )}
                        >
                            {tab.label}
                            <span className="rounded-full bg-white/70 px-1.5 text-[10px] font-bold text-slate-500">
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>

            <div className="thin-scrollbar -mx-4 mt-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
                <div className="flex snap-x snap-mandatory items-start gap-4">
                    {visibleColumns.map((column) => (
                        <ColumnView
                            key={column.id}
                            column={column}
                            draggable={filter === 'all'}
                            canManageTasks={canManageTasks}
                            draggingId={draggingId}
                            onDragStart={setDraggingId}
                            onDragEnd={() => setDraggingId(null)}
                            onDrop={(position) => {
                                if (draggingId !== null) moveCard(draggingId, column.id, position);
                                setDraggingId(null);
                            }}
                            onOpenCard={setActiveCardId}
                            onDestroy={() => void destroyColumn(column)}
                        />
                    ))}

                    {canManageTasks && <AddColumn boardId={board.id} />}
                </div>
            </div>

            {activeCard && (
                <CardDialog
                    key={activeCard.id}
                    card={activeCard}
                    members={members}
                    columns={board.columns}
                    canAssign={canAssign}
                    canManageTasks={canManageTasks}
                    onClose={() => closeCard(activeCard.id)}
                    onSaveFailed={(draft, message) => setFailedSave({ cardId: activeCard.id, draft, message })}
                />
            )}

            {failedSave && (
                <SaveErrorToast
                    message={failedSave.message}
                    onRetry={retrySave}
                    onDismiss={() => setFailedSave(null)}
                />
            )}
        </AppLayout>
    );
}

type DisplayComment = Comment & { status?: 'sending' | 'failed' };

function mergeQueuedComments(
    server: Comment[],
    queued: QueuedComment[],
    user: User | null,
    baseline: Set<number>,
): DisplayComment[] {
    const unmatched = [...server];
    const matched = new Set<number>();
    const pending: DisplayComment[] = [];

    for (const item of queued) {
        if (item.status !== 'failed') {
            // Only a comment that arrived after this dialog opened can be the
            // server copy of a queued one; an older identical body must not
            // swallow the newly typed comment.
            const index = unmatched.findIndex(
                (comment) =>
                    !baseline.has(comment.id) &&
                    !matched.has(comment.id) &&
                    comment.user_id === user?.id &&
                    comment.body === item.body,
            );

            if (index !== -1) {
                // Keep the server copy on screen and consume it one-to-one so a
                // sent comment is replaced instead of disappearing.
                matched.add(unmatched[index].id);
                continue;
            }
        }

        pending.push({
            id: item.id,
            card_id: 0,
            user_id: user?.id ?? 0,
            body: item.body,
            created_at: item.created_at,
            user: user ?? undefined,
            status: item.status === 'sent' ? undefined : item.status,
        });
    }

    return [...unmatched, ...pending];
}

function SaveErrorToast({
    message,
    onRetry,
    onDismiss,
}: {
    message: string;
    onRetry: () => void;
    onDismiss: () => void;
}) {
    return (
        <div
            role="alert"
            className="fixed inset-x-4 bottom-20 z-[60] mx-auto flex max-w-md items-start gap-3 rounded-xl border border-rose-200 bg-white p-3 shadow-lg sm:right-6 sm:bottom-6 sm:left-auto sm:mx-0"
        >
            <IconAlert className="mt-0.5 size-5 shrink-0 text-rose-600" />
            <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">Perubahan tidak tersimpan</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{message}</p>
                <div className="mt-2 flex items-center gap-3">
                    <button
                        type="button"
                        onClick={onRetry}
                        className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-600"
                    >
                        Coba lagi
                    </button>
                    <button
                        type="button"
                        onClick={onDismiss}
                        className="text-xs font-medium text-slate-400 transition hover:text-slate-600"
                    >
                        Tutup
                    </button>
                </div>
            </div>
        </div>
    );
}

function cardIdFromUrl(url: string): number | null {
    const query = url.split('?')[1];
    if (!query) return null;

    const value = new URLSearchParams(query).get('card');
    if (!value) return null;

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : null;
}

function BoardTitle({ board, editable }: { board: Board; editable: boolean }) {
    const [name, setName] = useState(board.name);

    function save() {
        if (!editable) {
            setName(board.name);
            return;
        }

        const trimmed = name.trim();
        if (trimmed === '' || trimmed === board.name) {
            setName(board.name);
            return;
        }

        router
            .optimistic<ShowProps>((props) => ({ board: updateBoardName(props.board, trimmed) }))
            .patch(
                `/boards/${board.id}`,
                { name: trimmed },
                { preserveScroll: true, onError: () => setName(board.name) },
            );
    }

    if (!editable) {
        return (
            <h1 className="min-w-0 max-w-full truncate px-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {board.name}
            </h1>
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
            aria-label="Nama papan"
            className="min-w-0 max-w-full rounded-xl border border-transparent bg-transparent px-1.5 py-0.5 text-2xl font-bold tracking-tight text-slate-900 transition hover:border-slate-200 focus:border-emerald-300 focus:ring-4 focus:ring-emerald-500/10 focus:outline-none sm:text-3xl"
        />
    );
}

const columnAccent = ['bg-emerald-400', 'bg-amber-400', 'bg-sky-400', 'bg-emerald-400', 'bg-violet-400', 'bg-rose-400'];

function ColumnView({
    column,
    draggable,
    canManageTasks,
    draggingId,
    onDragStart,
    onDragEnd,
    onDrop,
    onOpenCard,
    onDestroy,
}: {
    column: BoardColumn;
    draggable: boolean;
    canManageTasks: boolean;
    draggingId: number | null;
    onDragStart: (cardId: number) => void;
    onDragEnd: () => void;
    onDrop: (position: number) => void;
    onOpenCard: (cardId: number) => void;
    onDestroy: () => void;
}) {
    const pending = isPending(column);
    const isTarget = !pending && draggingId !== null && !column.cards.some((card) => card.id === draggingId);

    function drop(event: DragEvent) {
        event.preventDefault();
        if (pending) return;
        onDrop(column.cards.length);
    }

    return (
        <section
            onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
            }}
            onDrop={drop}
            className={cn(
                'flex w-[85vw] max-w-sm shrink-0 snap-start flex-col rounded-xl border border-slate-200 bg-slate-100 p-3 transition sm:w-80',
                isTarget && 'border-emerald-300 bg-emerald-50/60 ring-2 ring-emerald-300/40',
            )}
        >
            <header className="flex items-center gap-2 px-1">
                <span
                    className={cn('size-2 shrink-0 rounded-full', columnAccent[column.position % columnAccent.length])}
                />
                <ColumnName column={column} editable={canManageTasks && !pending} />
                <span className="flex size-6 items-center justify-center rounded-lg bg-white/80 text-[11px] font-bold text-slate-500">
                    {column.cards.length}
                </span>
                {canManageTasks && !pending && (
                    <button
                        type="button"
                        onClick={onDestroy}
                        aria-label={`Hapus kolom ${column.name}`}
                        className="flex size-6 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-rose-600"
                    >
                        <IconX className="size-4" />
                    </button>
                )}
            </header>

            <div className="mt-3 flex flex-col gap-2">
                {column.cards.map((card, index) => (
                    <CardItem
                        key={card.id}
                        card={card}
                        draggable={draggable}
                        canManageTasks={canManageTasks}
                        dragging={draggingId === card.id}
                        onDragStart={onDragStart}
                        onDragEnd={onDragEnd}
                        onDropPosition={() => onDrop(index)}
                        onOpen={() => onOpenCard(card.id)}
                    />
                ))}

                {column.cards.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-300/80 px-3 py-6 text-center text-xs text-slate-400">
                        Tarik tugas ke sini
                    </div>
                )}
            </div>

            {canManageTasks && !pending && <AddCard columnId={column.id} />}
        </section>
    );
}

function ColumnName({ column, editable }: { column: BoardColumn; editable: boolean }) {
    const [name, setName] = useState(column.name);

    function save() {
        if (!editable) {
            setName(column.name);
            return;
        }

        const trimmed = name.trim();
        if (trimmed === '' || trimmed === column.name) {
            setName(column.name);
            return;
        }

        router
            .optimistic<ShowProps>((props) => ({ board: updateColumnInBoard(props.board, column.id, trimmed) }))
            .patch(
                `/columns/${column.id}`,
                { name: trimmed },
                { preserveScroll: true, preserveState: true, onError: () => setName(column.name) },
            );
    }

    if (!editable) {
        return (
            <span className="min-w-0 flex-1 truncate px-1 py-0.5 text-sm font-bold tracking-wide text-slate-700 uppercase">
                {column.name}
            </span>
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
            aria-label="Nama kolom"
            className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-sm font-bold tracking-wide text-slate-700 uppercase transition hover:border-slate-200 focus:border-emerald-300 focus:bg-white focus:outline-none"
        />
    );
}

function CardItem({
    card,
    draggable,
    canManageTasks,
    dragging,
    onDragStart,
    onDragEnd,
    onDropPosition,
    onOpen,
}: {
    card: Card;
    draggable: boolean;
    canManageTasks: boolean;
    dragging: boolean;
    onDragStart: (cardId: number) => void;
    onDragEnd: () => void;
    onDropPosition: () => void;
    onOpen: () => void;
}) {
    const pending = isPending(card);
    const [completing, setCompleting] = useState(false);
    const due = dueMeta(card.due_date, card.completed_at);
    const subtasks = card.subtasks ?? [];
    const doneSubtasks = subtasks.filter((subtask) => subtask.completed_at !== null).length;
    const blocked =
        (card.dependencies ?? []).some((dependency) => !dependency.completed_at) ||
        subtasks.some((subtask) => subtask.completed_at === null);
    const assignees = card.assignees ?? [];

    function toggleComplete(event: MouseEvent) {
        event.stopPropagation();
        if (!canManageTasks || pending || completing) return;

        setCompleting(true);

        if (card.completed_at) {
            router
                .optimistic<ShowProps>((props) => ({
                    board: updateCardInBoard(props.board, card.id, (item) => ({ ...item, completed_at: null })),
                }))
                .delete(`/cards/${card.id}/completion`, {
                    preserveScroll: true,
                    preserveState: true,
                    onFinish: () => setCompleting(false),
                });
            return;
        }

        router
            .optimistic<ShowProps>((props) => ({
                board: updateCardInBoard(props.board, card.id, (item) => ({
                    ...item,
                    completed_at: new Date().toISOString(),
                })),
            }))
            .post(
                `/cards/${card.id}/completion`,
                {},
                {
                    preserveScroll: true,
                    preserveState: true,
                    onFinish: () => setCompleting(false),
                },
            );
    }

    return (
        <article
            draggable={draggable && !pending}
            onDragStart={(event) => {
                if (!draggable || pending) return;
                event.dataTransfer.effectAllowed = 'move';
                onDragStart(card.id);
            }}
            onDragEnd={onDragEnd}
            onDrop={(event) => {
                event.stopPropagation();
                event.preventDefault();
                onDropPosition();
            }}
            onClick={() => {
                if (!pending) onOpen();
            }}
            className={cn(
                'group relative rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition duration-150',
                pending ? 'cursor-default' : 'cursor-pointer hover:border-emerald-300 active:cursor-grabbing',
                card.completed_at && 'bg-white/70',
                dragging && 'rotate-1 opacity-40',
            )}
        >
            <div className="flex items-start gap-2.5">
                <button
                    type="button"
                    onClick={toggleComplete}
                    disabled={!canManageTasks || pending}
                    aria-label={card.completed_at ? 'Buka kembali tugas' : 'Tandai selesai'}
                    className={cn(
                        'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full transition',
                        card.completed_at
                            ? 'text-emerald-500'
                            : blocked
                              ? 'text-amber-500'
                              : 'text-slate-300 hover:text-emerald-500',
                        (!canManageTasks || pending) && 'cursor-default opacity-60',
                    )}
                >
                    {card.completed_at ? (
                        <IconCheckCircle className="size-5" />
                    ) : blocked ? (
                        <IconLock className="size-4" />
                    ) : (
                        <IconCircle className="size-5" />
                    )}
                </button>

                <div className="min-w-0 flex-1">
                    <h3
                        className={cn(
                            'text-sm leading-snug font-semibold',
                            card.completed_at ? 'text-slate-400 line-through' : 'text-slate-900',
                        )}
                    >
                        {card.title}
                    </h3>

                    {card.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed whitespace-pre-line text-slate-500">
                            {card.description}
                        </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {due && (
                            <Badge
                                tone={
                                    due.tone === 'overdue'
                                        ? 'rose'
                                        : due.tone === 'soon'
                                          ? 'amber'
                                          : due.tone === 'done'
                                            ? 'emerald'
                                            : 'slate'
                                }
                            >
                                <IconCalendar className="size-3" />
                                {due.label}
                            </Badge>
                        )}
                        {subtasks.length > 0 && (
                            <Badge tone={doneSubtasks === subtasks.length ? 'emerald' : 'slate'}>
                                <IconCheckCircle className="size-3" />
                                {doneSubtasks}/{subtasks.length} sub-tugas
                            </Badge>
                        )}
                        {blocked && !card.completed_at && (
                            <Badge tone="amber">
                                <IconLock className="size-3" />
                                Diblokir
                            </Badge>
                        )}
                        {(card.comments_count ?? 0) > 0 && (
                            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                                <IconMessage className="size-3.5" />
                                {card.comments_count}
                            </span>
                        )}
                        {assignees.length > 0 && <AvatarStack users={assignees} />}
                    </div>
                </div>

                {pending ? (
                    <Spinner className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                ) : (
                    <IconGrip className="mt-0.5 hidden size-4 shrink-0 text-slate-300 opacity-0 transition group-hover:opacity-100 lg:block" />
                )}
            </div>

            {pending && <p className="mt-2 pl-8 text-[11px] font-medium text-emerald-600">Menambahkan tugas…</p>}
        </article>
    );
}

type QueuedCard = {
    id: number;
    title: string;
};

// Inertia treats a new synchronous visit as an interruption of the previous
// one, so card creates are serialized. The form and pending cards stay local,
// letting the user queue several tasks while the backend catches up.
let cardQueue: Promise<void> = Promise.resolve();

function AddCard({ columnId }: { columnId: number }) {
    const [open, setOpen] = useState(false);
    const [title, setTitle] = useState('');
    const [queued, setQueued] = useState<QueuedCard[]>([]);
    const mounted = useRef(true);

    useEffect(
        () => () => {
            mounted.current = false;
        },
        [],
    );

    function submit(event: FormEvent) {
        event.preventDefault();

        const value = title.trim();
        if (value === '') return;

        const item: QueuedCard = { id: temporaryID(), title: value };

        setTitle('');
        setOpen(false);
        setQueued((current) => [...current, item]);

        cardQueue = cardQueue
            .then(() => {
                if (!mounted.current) return;

                // The queued placeholder becomes the optimistic card the moment its
                // request starts, so the spinner moves from the placeholder to the
                // real card without a gap.
                setQueued((current) => current.filter((pending) => pending.id !== item.id));

                const card: Card = {
                    id: item.id,
                    board_column_id: columnId,
                    title: item.title,
                    description: '',
                    position: 0,
                    start_date: null,
                    due_date: null,
                    completed_at: null,
                    assignees: [],
                    dependencies: [],
                    comments: [],
                    comments_count: 0,
                };

                return new Promise<void>((resolve) => {
                    router
                        .optimistic<ShowProps>((props) => ({ board: addCardToBoard(props.board, columnId, card) }))
                        .post(
                            `/columns/${columnId}/cards`,
                            { title: item.title },
                            {
                                preserveScroll: true,
                                preserveState: true,
                                onFinish: () => resolve(),
                            },
                        );
                });
            })
            .catch(() => undefined);
    }

    return (
        <>
            {queued.map((item) => (
                <PendingCard key={item.id} title={item.title} />
            ))}

            {!open ? (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="mt-1.5 flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-500 transition hover:bg-white hover:text-emerald-600"
                >
                    <IconPlus className="size-4" />
                    Tambah tugas
                </button>
            ) : (
                <form
                    onSubmit={submit}
                    className="mt-2 space-y-2 rounded-xl bg-white p-2 shadow-sm ring-1 ring-slate-200"
                >
                    <Textarea
                        autoFocus
                        rows={2}
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                                setTitle('');
                                setOpen(false);
                            }
                        }}
                        placeholder="Judul tugas…"
                        className="border-0 px-1 py-1 text-sm shadow-none focus:ring-0"
                    />

                    <div className="flex items-center gap-2">
                        <Button type="submit">Tambah</Button>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => {
                                setTitle('');
                                setOpen(false);
                            }}
                        >
                            Batal
                        </Button>
                    </div>
                </form>
            )}
        </>
    );
}

function PendingCard({ title }: { title: string }) {
    return (
        <article aria-busy="true" className="mt-1.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="flex items-start gap-2.5">
                <Spinner className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <div className="min-w-0 flex-1">
                    <h3 className="text-sm leading-snug font-semibold text-slate-900">{title}</h3>
                    <p className="mt-1 text-[11px] font-medium text-emerald-600">Menambahkan tugas…</p>
                </div>
            </div>
        </article>
    );
}

function AddColumn({ boardId }: { boardId: string }) {
    const [open, setOpen] = useState(false);
    const form = useForm({ name: '' });
    const { data, setData, processing, errors, reset } = form;

    function submit(event: FormEvent) {
        event.preventDefault();

        const name = data.name.trim();
        if (name !== '') {
            const column: BoardColumn = {
                id: temporaryID(),
                board_id: boardId,
                name,
                position: 0,
                cards: [],
            };

            form.optimistic<ShowProps>((props) => ({ board: addColumnToBoard(props.board, column) }));
        }

        form.post(`/boards/${boardId}/columns`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                reset();
                setOpen(false);
            },
        });
    }

    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex w-[70vw] max-w-xs shrink-0 snap-start items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-500 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600 sm:w-80"
            >
                <IconPlus className="size-4" />
                Tambah kolom
            </button>
        );
    }

    return (
        <form
            onSubmit={submit}
            className="w-[85vw] max-w-sm shrink-0 snap-start rounded-lg border border-slate-200 bg-white p-3 sm:w-80"
        >
            <Input
                autoFocus
                value={data.name}
                onChange={(event) => setData('name', event.target.value)}
                placeholder="Nama kolom"
                className="py-2 text-sm"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}

            <div className="mt-2 flex items-center gap-2">
                <Button type="submit" disabled={processing}>
                    Tambah
                </Button>
                <Button
                    type="button"
                    variant="ghost"

                    onClick={() => {
                        reset();
                        setOpen(false);
                    }}
                >
                    Batal
                </Button>
            </div>
        </form>
    );
}

type QueuedComment = {
    id: number;
    body: string;
    created_at: string;
    status: 'sending' | 'sent' | 'failed';
};

function CardDialog({
    card,
    members,
    columns,
    canAssign,
    canManageTasks,
    onClose,
    onSaveFailed,
}: {
    card: Card;
    members: User[];
    columns: BoardColumn[];
    canAssign: boolean;
    canManageTasks: boolean;
    onClose: () => void;
    onSaveFailed: (draft: CardDraft, message: string) => void;
}) {
    const { auth } = usePage<SharedProps>().props;
    const { confirm, dialog } = useConfirm();
    const [assignees, setAssignees] = useState<number[]>((card.assignees ?? []).map((user) => user.id));
    const [dependencies, setDependencies] = useState<number[]>((card.dependencies ?? []).map((item) => item.id));
    const [saving, setSaving] = useState<'assignees' | 'dependencies' | null>(null);
    const [busySubtask, setBusySubtask] = useState<number | null>(null);
    const [subtaskError, setSubtaskError] = useState<string | null>(null);
    const [completing, setCompleting] = useState(false);
    const [pane, setPane] = useState<'details' | 'komentar'>('details');
    const [commentDraft, setCommentDraft] = useState('');
    const [queuedComments, setQueuedComments] = useState<QueuedComment[]>([]);
    const commentQueue = useRef<Promise<void>>(Promise.resolve());
    const initialCommentIDs = useRef(new Set((card.comments ?? []).map((comment) => comment.id)));
    // The server props of the board can be briefly replayed with an older
    // snapshot while another optimistic visit is in flight. Completion state is
    // overlaid locally so toggling a subtask is two-way inside this dialog.
    const [completedOverrides, setCompletedOverrides] = useState<Record<number, string | null>>({});
    const subtaskForm = useForm({ title: '' });

    const form = useForm({
        title: card.title,
        description: card.description,
        start_date: card.start_date ?? '',
        due_date: card.due_date ?? '',
    });

    const comments = mergeQueuedComments(
        card.comments ?? [],
        queuedComments,
        auth.user ?? null,
        initialCommentIDs.current,
    );
    const subtasks = (card.subtasks ?? []).map((subtask) =>
        subtask.id in completedOverrides ? { ...subtask, completed_at: completedOverrides[subtask.id] } : subtask,
    );
    const openSubtasks = subtasks.filter((subtask) => subtask.completed_at === null);
    const canMove = canManageTaskActions({ canManageTasks }) && columns.length > 1;
    const currentColumn = columns.find((column) => column.id === card.board_column_id);
    const blocking = (card.dependencies ?? []).filter((dependency) => !dependency.completed_at);
    const due = dueMeta(card.due_date, card.completed_at);
    const otherCards = columns.flatMap((column) =>
        column.cards.filter((item) => item.id !== card.id).map((item) => ({ card: item, column })),
    );
    const blockingMessage =
        openSubtasks.length > 0 && blocking.length > 0
            ? `Selesaikan semua sub-tugas dan tugas yang menjadi ketergantungan terlebih dahulu (${openSubtasks.length} sub-tugas belum selesai).`
            : openSubtasks.length > 0
              ? `Selesaikan semua sub-tugas terlebih dahulu (${openSubtasks.length} sub-tugas belum selesai).`
              : `Selesaikan ${blocking.length} tugas yang menjadi ketergantungan terlebih dahulu.`;

    function saveDetails(event: FormEvent) {
        event.preventDefault();
        if (!canManageTasks) return;

        if (form.data.title.trim() !== '') {
            form.optimistic<ShowProps>((props) => ({
                board: updateCardInBoard(props.board, card.id, (item) => ({
                    ...item,
                    title: form.data.title.trim(),
                    description: form.data.description,
                    start_date: form.data.start_date === '' ? null : form.data.start_date,
                    due_date: form.data.due_date === '' ? null : form.data.due_date,
                })),
            }));
        }

        form.patch(`/cards/${card.id}`, {
            preserveScroll: true,
            preserveState: true,
            onError: (errors) =>
                onSaveFailed({ ...form.data }, Object.values(errors)[0] ?? 'Perubahan tugas gagal disimpan.'),
            onHttpException: () => onSaveFailed({ ...form.data }, 'Perubahan tugas gagal disimpan.'),
            onNetworkError: () => onSaveFailed({ ...form.data }, 'Koneksi terputus. Coba lagi saat jaringan stabil.'),
        });

        // Close this card's form right away; the save continues in the
        // background and can no longer close whichever card is open next.
        onClose();
    }

    function toggleComplete() {
        if (!canManageTasks || completing) return;

        setCompleting(true);

        if (card.completed_at) {
            router
                .optimistic<ShowProps>((props) => ({
                    board: updateCardInBoard(props.board, card.id, (item) => ({ ...item, completed_at: null })),
                }))
                .delete(`/cards/${card.id}/completion`, {
                    preserveScroll: true,
                    preserveState: true,
                    onFinish: () => setCompleting(false),
                });
            return;
        }

        router
            .optimistic<ShowProps>((props) => ({
                board: updateCardInBoard(props.board, card.id, (item) => ({
                    ...item,
                    completed_at: new Date().toISOString(),
                })),
            }))
            .post(
                `/cards/${card.id}/completion`,
                {},
                {
                    preserveScroll: true,
                    preserveState: true,
                    onFinish: () => setCompleting(false),
                },
            );
    }

    function toggleAssignee(userId: number) {
        if (!canAssign || saving !== null) return;

        setSaving('assignees');
        const next = assignees.includes(userId) ? assignees.filter((id) => id !== userId) : [...assignees, userId];
        setAssignees(next);

        const selected = members.filter((member) => next.includes(member.id));
        const original = (card.assignees ?? []).map((member) => member.id);

        router
            .optimistic<ShowProps>((props) => ({
                board: updateCardInBoard(props.board, card.id, (item) => ({ ...item, assignees: selected })),
            }))
            .put(
                `/cards/${card.id}/assignees`,
                { user_ids: next },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onError: () => setAssignees(original),
                    onFinish: () => setSaving(null),
                },
            );
    }

    function toggleDependency(cardId: number) {
        if (!canManageTasks || saving !== null) return;

        setSaving('dependencies');
        const next = dependencies.includes(cardId)
            ? dependencies.filter((id) => id !== cardId)
            : [...dependencies, cardId];
        setDependencies(next);

        const candidates = columns.flatMap((column) => column.cards);
        const selected = next
            .map((id) => candidates.find((candidate) => candidate.id === id))
            .filter((candidate): candidate is Card => candidate !== undefined);
        const original = (card.dependencies ?? []).map((item) => item.id);

        router
            .optimistic<ShowProps>((props) => ({
                board: updateCardInBoard(props.board, card.id, (item) => ({ ...item, dependencies: selected })),
            }))
            .put(
                `/cards/${card.id}/dependencies`,
                { card_ids: next },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onError: () => setDependencies(original),
                    onFinish: () => setSaving(null),
                },
            );
    }

    function subtasksUpdate(next: Subtask[]) {
        return (props: ShowProps) => ({
            board: updateCardInBoard(props.board, card.id, (item) => ({ ...item, subtasks: next })),
        });
    }

    function addSubtask() {
        if (!canManageTasks || subtaskForm.processing) return;

        const title = subtaskForm.data.title.trim();
        if (title === '') return;

        const subtask: Subtask = {
            id: temporaryID(),
            card_id: card.id,
            title,
            position: subtasks.length,
            completed_at: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        };

        subtaskForm.optimistic(subtasksUpdate([...subtasks, subtask])).post(`/cards/${card.id}/subtasks`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => subtaskForm.reset(),
        });
    }

    function toggleSubtask(subtask: Subtask) {
        if (!canManageTaskActions({ canManageTasks }) || isPending(subtask) || busySubtask !== null) return;

        const completed = subtask.completed_at === null;
        const completedAt = completed ? new Date().toISOString() : null;
        const previous = subtask.completed_at;
        const next = subtasks.map((item) => (item.id === subtask.id ? { ...item, completed_at: completedAt } : item));

        const revert = () => {
            setCompletedOverrides((current) => ({ ...current, [subtask.id]: previous }));
            setSubtaskError('Gagal memperbarui sub-tugas. Periksa izin Anda lalu coba lagi.');
        };

        setSubtaskError(null);
        setBusySubtask(subtask.id);
        setCompletedOverrides((current) => ({ ...current, [subtask.id]: completedAt }));

        router.optimistic(subtasksUpdate(next)).patch(
            `/subtasks/${subtask.id}`,
            { title: subtask.title, completed },
            {
                preserveScroll: true,
                preserveState: true,
                onError: revert,
                onHttpException: revert,
                onNetworkError: revert,
                onFinish: () => setBusySubtask(null),
            },
        );
    }

    async function destroySubtask(subtask: Subtask) {
        if (isPending(subtask) || busySubtask !== null) return;

        const confirmed = await confirm(`Sub-tugas "${subtask.title}" akan dihapus.`, { title: 'Hapus sub-tugas?' });
        if (!confirmed) return;

        setBusySubtask(subtask.id);
        router
            .optimistic(subtasksUpdate(subtasks.filter((item) => item.id !== subtask.id)))
            .delete(`/subtasks/${subtask.id}`, {
                preserveScroll: true,
                preserveState: true,
                onFinish: () => setBusySubtask(null),
            });
    }

    function moveTo(columnId: number) {
        if (!canManageTasks || columnId === card.board_column_id) return;

        router
            .optimistic<ShowProps>((props) => ({
                board: moveCardInBoard(props.board, card.id, columnId, Number.MAX_SAFE_INTEGER),
            }))
            .patch(
                `/cards/${card.id}/move`,
                { column_id: columnId, position: 9999 },
                { preserveScroll: true, preserveState: true },
            );
    }

    function sendComment(event: FormEvent) {
        event.preventDefault();
        const body = commentDraft.trim();
        if (body === '' || !auth.user) return;

        const item: QueuedComment = {
            id: temporaryID(),
            body,
            created_at: new Date().toISOString(),
            status: 'sending',
        };

        // Clear the input immediately and let the queue deliver in order, so a
        // second comment can be typed and sent while the first is in flight.
        setCommentDraft('');
        setQueuedComments((current) => [...current, item]);
        commentQueue.current = commentQueue.current.then(() => deliverComment(item));
    }

    function failComment(item: QueuedComment) {
        setQueuedComments((current) =>
            current.map((comment) => (comment.id === item.id ? { ...comment, status: 'failed' } : comment)),
        );
    }

    function deliverComment(item: QueuedComment) {
        return new Promise<void>((resolve) => {
            router.post(
                `/cards/${card.id}/comments`,
                { body: item.body },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () =>
                        setQueuedComments((current) =>
                            current.map((comment) =>
                                comment.id === item.id ? { ...comment, status: 'sent' } : comment,
                            ),
                        ),
                    onError: () => failComment(item),
                    onHttpException: () => failComment(item),
                    onNetworkError: () => failComment(item),
                    onFinish: () => resolve(),
                },
            );
        });
    }

    function retryComment(item: QueuedComment) {
        setQueuedComments((current) =>
            current.map((comment) => (comment.id === item.id ? { ...comment, status: 'sending' } : comment)),
        );
        commentQueue.current = commentQueue.current.then(() => deliverComment(item));
    }

    function discardComment(commentId: number) {
        setQueuedComments((current) => current.filter((comment) => comment.id !== commentId));
    }

    async function destroyComment(commentId: number) {
        if (commentId < 0) return;

        const confirmed = await confirm('Komentar ini akan dihapus permanen.', { title: 'Hapus komentar?' });
        if (!confirmed) return;

        router
            .optimistic<ShowProps>((props) => ({
                board: updateCardInBoard(props.board, card.id, (item) => {
                    const comments = (item.comments ?? []).filter((comment) => comment.id !== commentId);

                    return { ...item, comments, comments_count: comments.length };
                }),
            }))
            .delete(`/comments/${commentId}`, { preserveScroll: true, preserveState: true });
    }

    async function destroyCard() {
        const confirmed = await confirm('Tugas ini beserta komentar dan ketergantungannya akan dihapus.', {
            title: 'Hapus tugas?',
        });
        if (!confirmed) return;

        router
            .optimistic<ShowProps>((props) => ({
                board: removeCardFromBoard(props.board, card.id),
            }))
            .delete(`/cards/${card.id}`, {
                preserveScroll: true,
                preserveState: true,
                onSuccess: onClose,
            });
    }

    return (
        <>
            {dialog}
            <Modal open onClose={onClose} className="sm:max-w-4xl lg:max-w-6xl">
                <div className="flex min-h-0 flex-1 flex-col">
                    <header className="border-b border-slate-100 px-5 pt-5 sm:px-6">
                        <div className="flex items-start gap-3">
                            <button
                                type="button"
                                onClick={toggleComplete}
                                disabled={!canManageTasks}
                                aria-label={card.completed_at ? 'Buka kembali tugas' : 'Tandai selesai'}
                                className={cn(
                                    'mt-1 flex size-8 shrink-0 items-center justify-center rounded-full transition',
                                    card.completed_at
                                        ? 'bg-emerald-50 text-emerald-600'
                                        : blocking.length > 0 || openSubtasks.length > 0
                                          ? 'bg-amber-50 text-amber-600'
                                          : 'bg-slate-100 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600',
                                    !canManageTasks && 'cursor-default opacity-60',
                                )}
                            >
                                {card.completed_at ? (
                                    <IconCheckCircle className="size-5" />
                                ) : blocking.length > 0 || openSubtasks.length > 0 ? (
                                    <IconLock className="size-4" />
                                ) : (
                                    <IconCircle className="size-5" />
                                )}
                            </button>

                            <div className="min-w-0 flex-1">
                                <input
                                    value={form.data.title}
                                    onChange={(event) => form.setData('title', event.target.value)}
                                    aria-label="Judul tugas"
                                    className="w-full rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-lg font-bold tracking-tight text-slate-900 transition hover:border-slate-200 focus:border-emerald-300 focus:ring-4 focus:ring-emerald-500/10 focus:outline-none"
                                />
                                {form.errors.title && (
                                    <p className="mt-1 px-1 text-xs font-medium text-rose-600">{form.errors.title}</p>
                                )}
                                <div className="mt-1 flex flex-wrap items-center gap-2 px-1 text-[11px] font-medium text-slate-500">
                                    <span>
                                        Di kolom{' '}
                                        <span className="font-semibold text-slate-700">{currentColumn?.name}</span>
                                    </span>
                                    {card.completed_at && <Badge tone="emerald">Selesai</Badge>}
                                    {due && (
                                        <Badge
                                            tone={
                                                due.tone === 'overdue'
                                                    ? 'rose'
                                                    : due.tone === 'soon'
                                                      ? 'amber'
                                                      : 'slate'
                                            }
                                        >
                                            <IconCalendar className="size-3" />
                                            {due.label}
                                        </Badge>
                                    )}
                                </div>
                            </div>

                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={onClose}
                                aria-label="Tutup"
                                className="-mt-1 -mr-2"
                            >
                                <IconX className="size-5" />
                            </Button>
                        </div>

                        {(blocking.length > 0 || openSubtasks.length > 0) && !card.completed_at && (
                            <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                <IconLock className="mt-0.5 size-4 shrink-0" />
                                <span>{blockingMessage}</span>
                            </div>
                        )}
                    </header>

                    <div
                        className="flex shrink-0 gap-1 border-b border-slate-100 px-3 pt-2 md:hidden"
                        role="tablist"
                        aria-label="Bagian tugas"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={pane === 'details'}
                            onClick={() => setPane('details')}
                            className={cn(
                                'rounded-t-lg border-b-2 px-3 py-2 text-xs font-semibold transition',
                                pane === 'details'
                                    ? 'border-emerald-500 text-emerald-700'
                                    : 'border-transparent text-slate-500 hover:text-slate-800',
                            )}
                        >
                            Detail
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={pane === 'komentar'}
                            onClick={() => setPane('komentar')}
                            className={cn(
                                'flex items-center gap-1.5 rounded-t-lg border-b-2 px-3 py-2 text-xs font-semibold transition',
                                pane === 'komentar'
                                    ? 'border-emerald-500 text-emerald-700'
                                    : 'border-transparent text-slate-500 hover:text-slate-800',
                            )}
                        >
                            <IconMessage className="size-3.5" />
                            Komentar
                            {comments.length > 0 && (
                                <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-slate-600">
                                    {comments.length}
                                </span>
                            )}
                        </button>
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                        <form
                            onSubmit={saveDetails}
                            className={cn(
                                'min-h-0 flex-1 flex-col md:flex md:border-r md:border-slate-100',
                                pane === 'details' ? 'flex' : 'hidden',
                            )}
                        >
                            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
                                <Field label="Deskripsi" htmlFor="card-description" error={form.errors.description}>
                                    <Textarea
                                        id="card-description"
                                        rows={4}
                                        value={form.data.description}
                                        onChange={(event) => form.setData('description', event.target.value)}
                                        placeholder="Tambahkan konteks, langkah, atau catatan…"
                                    />
                                </Field>

                                <div>
                                    <p className="mb-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                                        Jadwal
                                    </p>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <Field
                                            label="Tanggal mulai"
                                            htmlFor="card-start"
                                            error={form.errors.start_date}
                                        >
                                            <Input
                                                id="card-start"
                                                type="date"
                                                value={form.data.start_date}
                                                onChange={(event) => form.setData('start_date', event.target.value)}
                                            />
                                        </Field>
                                        <Field label="Tenggat" htmlFor="card-due" error={form.errors.due_date}>
                                            <Input
                                                id="card-due"
                                                type="date"
                                                value={form.data.due_date}
                                                onChange={(event) => form.setData('due_date', event.target.value)}
                                            />
                                        </Field>
                                    </div>
                                    {card.start_date && card.due_date && (
                                        <p className="mt-2 text-xs text-slate-500">
                                            {formatDate(card.start_date)} → {formatDate(card.due_date)}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <p className="mb-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                                        Ditugaskan ke
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {members.map((member) => {
                                            const selected = assignees.includes(member.id);

                                            if (!canAssign) {
                                                if (!selected) return null;

                                                return (
                                                    <span
                                                        key={member.id}
                                                        className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 py-1 pr-3 pl-1 text-xs font-semibold text-emerald-700"
                                                    >
                                                        <Avatar user={member} />
                                                        {member.name}
                                                    </span>
                                                );
                                            }

                                            return (
                                                <button
                                                    key={member.id}
                                                    type="button"
                                                    onClick={() => toggleAssignee(member.id)}
                                                    className={cn(
                                                        'flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-xs font-semibold transition',
                                                        selected
                                                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50',
                                                    )}
                                                >
                                                    <Avatar user={member} />
                                                    {member.name}
                                                    {selected && <IconCheck className="size-3.5" />}
                                                </button>
                                            );
                                        })}
                                        {!canAssign && assignees.length === 0 && (
                                            <span className="text-xs text-slate-400">Belum ada yang ditugaskan.</span>
                                        )}
                                    </div>
                                    {canAssign && members.length === 1 && (
                                        <p className="mt-2 text-xs text-slate-500">
                                            Bagikan papan ke organisasi untuk menugaskan anggota lain.
                                        </p>
                                    )}
                                    {!canAssign && (
                                        <p className="mt-2 text-xs text-slate-500">
                                            Peran Anda tidak memiliki izin menugaskan anggota.
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <div className="mb-2 flex items-center justify-between">
                                        <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                                            Sub-tugas
                                        </p>
                                        <span className="text-[11px] font-medium text-slate-400">
                                            {subtasks.length - openSubtasks.length}/{subtasks.length} selesai
                                        </span>
                                    </div>

                                    <ul className="space-y-1.5">
                                        {subtasks.map((subtask) => {
                                            const done = subtask.completed_at !== null;

                                            return (
                                                <li
                                                    key={subtask.id}
                                                    className="group flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSubtask(subtask)}
                                                        disabled={!canManageTasks || isPending(subtask)}
                                                        aria-label={
                                                            done ? 'Buka sub-tugas' : 'Tandai sub-tugas selesai'
                                                        }
                                                        className={cn(
                                                            'flex size-5 shrink-0 items-center justify-center rounded-full transition',
                                                            done
                                                                ? 'text-emerald-500'
                                                                : 'text-slate-300 hover:text-emerald-500',
                                                            (!canManageTasks || isPending(subtask)) &&
                                                                'cursor-default opacity-60',
                                                        )}
                                                    >
                                                        {done ? (
                                                            <IconCheckCircle className="size-4" />
                                                        ) : (
                                                            <IconCircle className="size-4" />
                                                        )}
                                                    </button>
                                                    <span
                                                        className={cn(
                                                            'min-w-0 flex-1 truncate text-xs font-medium',
                                                            done ? 'text-slate-400 line-through' : 'text-slate-700',
                                                        )}
                                                    >
                                                        {subtask.title}
                                                    </span>
                                                    {canManageTasks && !isPending(subtask) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => void destroySubtask(subtask)}
                                                            aria-label="Hapus sub-tugas"
                                                            className="flex size-6 shrink-0 items-center justify-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                                                        >
                                                            <IconX className="size-3.5" />
                                                        </button>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>

                                    {subtasks.length === 0 && (
                                        <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                                            Pecah tugas ini menjadi poin-poin kecil yang bisa dicentang.
                                        </p>
                                    )}

                                    {canManageTasks && (
                                        <div className="mt-2 flex gap-2">
                                            <Input
                                                value={subtaskForm.data.title}
                                                onChange={(event) => subtaskForm.setData('title', event.target.value)}
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Enter') {
                                                        event.preventDefault();
                                                        addSubtask();
                                                    }
                                                }}
                                                placeholder="Tambah sub-tugas…"
                                                className="py-1.5 text-xs"
                                            />
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={addSubtask}
                                                disabled={
                                                    subtaskForm.processing || subtaskForm.data.title.trim() === ''
                                                }
                                                className="shrink-0"
                                            >
                                                <IconPlus className="size-3.5" />
                                                Tambah
                                            </Button>
                                        </div>
                                    )}
                                    {subtaskForm.errors.title && (
                                        <p className="mt-1 text-xs text-rose-600">{subtaskForm.errors.title}</p>
                                    )}
                                    {subtaskError && <p className="mt-1 text-xs text-rose-600">{subtaskError}</p>}
                                </div>

                                {canManageTasks && (
                                    <div>
                                        <div className="mb-2 flex items-center justify-between">
                                            <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                                                Menunggu tugas lain
                                            </p>
                                            <span className="text-[11px] font-medium text-slate-400">
                                                {dependencies.length} dipilih
                                            </span>
                                        </div>

                                        {otherCards.length === 0 ? (
                                            <p className="rounded-xl bg-slate-50 px-3 py-3 text-xs text-slate-500">
                                                Belum ada tugas lain di papan ini.
                                            </p>
                                        ) : (
                                            <div className="thin-scrollbar max-h-44 space-y-1.5 overflow-y-auto pr-1">
                                                {otherCards.map(({ card: candidate, column }) => {
                                                    const selected = dependencies.includes(candidate.id);

                                                    return (
                                                        <label
                                                            key={candidate.id}
                                                            className={cn(
                                                                'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition',
                                                                selected
                                                                    ? 'border-emerald-200 bg-emerald-50/70'
                                                                    : 'border-slate-200 bg-white hover:bg-slate-50',
                                                            )}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={selected}
                                                                onChange={() => toggleDependency(candidate.id)}
                                                                className="size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                                            />
                                                            <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
                                                                {candidate.title}
                                                            </span>
                                                            {candidate.completed_at ? (
                                                                <Badge tone="emerald">Selesai</Badge>
                                                            ) : (
                                                                <Badge tone="slate">{column.name}</Badge>
                                                            )}
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {canMove && (
                                    <Field label="Pindahkan ke kolom" htmlFor="card-column">
                                        <Select
                                            id="card-column"
                                            value={String(card.board_column_id)}
                                            onChange={(event) => moveTo(Number(event.target.value))}
                                        >
                                            {columns.map((column) => (
                                                <option key={column.id} value={String(column.id)}>
                                                    {column.name}
                                                </option>
                                            ))}
                                        </Select>
                                    </Field>
                                )}
                            </div>

                            <footer className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6">
                                {canManageTasks ? (
                                    <button
                                        type="button"
                                        onClick={() => void destroyCard()}
                                        className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-rose-600"
                                    >
                                        <IconTrash className="size-4" />
                                        Hapus tugas
                                    </button>
                                ) : (
                                    <span />
                                )}

                                <div className="flex items-center gap-2">
                                    <Button type="button" variant="secondary" onClick={onClose}>
                                        Tutup
                                    </Button>
                                    {canManageTasks && (
                                        <Button type="submit" disabled={form.processing}>
                                            Simpan perubahan
                                        </Button>
                                    )}
                                </div>
                            </footer>
                        </form>
                        <div className={cn('min-h-0 flex-1 flex-col md:flex', pane === 'komentar' ? 'flex' : 'hidden')}>
                            <div className="thin-scrollbar flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
                                {comments.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-12 text-center">
                                        <span className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-500">
                                            <IconMessage className="size-6" />
                                        </span>
                                        <p className="mt-3 text-sm font-semibold text-slate-800">Belum ada diskusi</p>
                                        <p className="mt-1 max-w-xs text-xs text-slate-500">
                                            Tulis komentar pertama untuk berdiskusi dengan tim di tugas ini.
                                        </p>
                                    </div>
                                ) : (
                                    comments.map((comment) => {
                                        const mine = comment.user_id === auth.user?.id;

                                        return (
                                            <div
                                                key={comment.id}
                                                className={cn(
                                                    'group flex items-end gap-2.5',
                                                    mine && 'flex-row-reverse',
                                                )}
                                            >
                                                {comment.user && <Avatar user={comment.user} />}
                                                <div className={cn('max-w-[80%]', mine && 'items-end text-right')}>
                                                    <div
                                                        className={cn(
                                                            'rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
                                                            mine
                                                                ? 'rounded-br-md bg-emerald-600 text-white'
                                                                : 'rounded-bl-md border border-slate-100 bg-slate-50 text-slate-700',
                                                        )}
                                                    >
                                                        <div
                                                            className={cn(
                                                                'flex items-center gap-2 text-[10px] font-semibold',
                                                                mine ? 'text-emerald-100' : 'text-slate-400',
                                                                mine && 'justify-end',
                                                            )}
                                                        >
                                                            <span>
                                                                {mine ? 'Anda' : (comment.user?.name ?? 'Anggota')}
                                                            </span>
                                                            <span className="opacity-70">
                                                                {timeAgo(comment.created_at)}
                                                            </span>
                                                        </div>
                                                        <p className="mt-1 text-left leading-relaxed whitespace-pre-line">
                                                            {comment.body}
                                                        </p>
                                                    </div>
                                                    {comment.status === 'failed' ? (
                                                        <div className="mt-1 flex items-center justify-end gap-2 px-1 text-[10px] font-semibold">
                                                            <span className="text-rose-600">Gagal terkirim</span>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    retryComment({
                                                                        id: comment.id,
                                                                        body: comment.body,
                                                                        created_at: comment.created_at,
                                                                        status: 'failed',
                                                                    })
                                                                }
                                                                className="text-emerald-700 transition hover:text-emerald-600"
                                                            >
                                                                Coba lagi
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => discardComment(comment.id)}
                                                                className="text-slate-400 transition hover:text-rose-600"
                                                            >
                                                                Hapus
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        mine &&
                                                        comment.id > 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => void destroyComment(comment.id)}
                                                                className="mt-1 px-1 py-0.5 text-[10px] font-medium text-slate-400 transition hover:text-rose-500 sm:text-slate-300 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                                                            >
                                                                Hapus
                                                            </button>
                                                        )
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            <form
                                onSubmit={sendComment}
                                className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5"
                            >
                                <div className="flex items-end gap-2">
                                    {auth.user && <Avatar user={auth.user} className="mb-0.5" />}
                                    <Textarea
                                        rows={1}
                                        value={commentDraft}
                                        onChange={(event) => setCommentDraft(event.target.value)}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter' && !event.shiftKey) {
                                                event.preventDefault();
                                                event.currentTarget.form?.requestSubmit();
                                            }
                                        }}
                                        placeholder="Tulis komentar… (Enter untuk kirim)"
                                        className="max-h-28 min-h-10 flex-1 py-2"
                                    />
                                    <Button
                                        type="submit"
                                        size="icon"
                                        aria-label="Kirim komentar"
                                        disabled={commentDraft.trim() === ''}
                                        className="size-10 shrink-0"
                                    >
                                        <IconSend className="size-4" />
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </Modal>
        </>
    );
}
