---
name: optimistic-crud
description: Implements optimistic create, update, and delete flows in the Inertia + React frontend. Use when a mutation should paint instantly, when adding temporary records, showing pending feedback, queueing multiple creates, rolling back failed mutations, or keeping shared UI state in sync without refetching pages.
---

# Optimistic CRUD (Inertia v3 + React)

This app treats the Inertia page props as the server-state cache. An optimistic mutation paints the new state immediately, sends the request, and lets the server response replace the optimistic values. Never add a background reload or refetch to "fix" an optimistic view—the response or rollback is the reconciliation.

## Core Rules

- Apply the optimistic change **before** the request starts:
  - Forms: `form.optimistic<PageProps>((props) => ({ ... }))` then `form.post/patch/delete(...)`.
  - Router: `router.optimistic<PageProps>((props) => ({ ... })).post/patch/delete(...)`.
- Return only the props that change. Treat the incoming props as immutable and reuse the pure helpers in `resources/js/lib/board.ts` (`addCard`, `updateCard`, `moveCard`, `removeCard`, etc.).
- Always pass `preserveScroll: true` and `preserveState: true` on in-page mutations. Without them, the form component and scroll position reset.
- Do not call `router.reload()` or invalidate a query after success. The mutation response already contains the current page props.
- Do not leave optimistic records interactive. Use a temporary negative id (`temporaryID()`) and `isPending(record)` to disable click, drag, complete, and delete until the server responds or the record is rolled back.
- Keep the optimistic updater pure and idempotent enough that replaying it after an interrupted visit cannot duplicate a record.

## Temporary Records and Pending Feedback

Create a record with `temporaryID()` and render a spinner plus a short label while `isPending(record)` is true:

```tsx
const card: Card = {
    id: temporaryID(),
    board_column_id: columnId,
    title,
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

router.optimistic<ShowProps>((props) => ({
    board: addCardToBoard(props.board, columnId, card),
}));
```

In the card component, show `Menambahkan tugas…` and a `Spinner` while `isPending(card)`. The server response replaces the negative-id record with the real record, so the feedback disappears without another request.

## Create Flows: Close the Form, Queue the Request

Two rules matter for create UX:

1. The composer closes as soon as the user submits. Do not wait for the response.
2. Multiple creates must be serialized. Inertia starts a new synchronous visit by interrupting the previous one, and concurrent optimistic responses preserve each other's pending props, so parallel creates can leave temporary records behind.

Use a module-level promise chain and local queued placeholders. The placeholder becomes the optimistic card when its turn starts:

```tsx
let cardQueue: Promise<void> = Promise.resolve();

function submit(event: FormEvent) {
    event.preventDefault();
    const title = value.trim();
    if (title === '') return;

    const item = { id: temporaryID(), title };
    setTitle('');
    setOpen(false);
    setQueued((current) => [...current, item]);

    cardQueue = cardQueue
        .then(() => {
            if (!mounted.current) return;

            // Placeholder -> optimistic card in the same flush.
            setQueued((current) => current.filter((pending) => pending.id !== item.id));

            const card = { id: item.id, title: item.title, /* ... */ };

            return new Promise<void>((resolve) => {
                router
                    .optimistic<ShowProps>((props) => ({
                        board: addCardToBoard(props.board, columnId, card),
                    }))
                    .post(`/columns/${columnId}/cards`, { title: item.title }, {
                        preserveScroll: true,
                        preserveState: true,
                        onFinish: () => resolve(),
                    });
            });
        })
        .catch(() => undefined);
}
```

Render queued placeholders above the `+ Tambah tugas` button with a spinner and `Menambahkan tugas…`. The user can reopen the composer and queue the next task immediately.

## Update and Delete Flows

Updates are usually one-shot (completion toggle, move, rename, assignees, dependencies, subtasks). Wrap the relevant props and let the server response confirm:

```tsx
router
    .optimistic<ShowProps>((props) => ({
        board: updateCardInBoard(props.board, card.id, (item) => ({
            ...item,
            completed_at: new Date().toISOString(),
        })),
    }))
    .post(`/cards/${card.id}/completion`, {}, {
        preserveScroll: true,
        preserveState: true,
    });
```

Deletes remove the record from props immediately and restore it automatically when Inertia rolls the optimistic update back on error. For deletes triggered from a list, filter the array in the updater and keep the same `preserveState`/`preserveScroll` options.

## Errors and Rollback

- Inertia rolls optimistic page props back automatically when a request fails validation, hits an HTTP exception, or loses the network. Keep `onError`, `onHttpException`, and `onNetworkError` for local UI that is not page props (dialog state, selected assignees, expanded forms).
- The global mutation toast in `resources/js/lib/toast.tsx` reports the first server error. Avoid duplicating the same toast for Inertia form visits.
- For optimistic state held outside page props (for example notification read state), snapshot the previous state, apply the change, and restore the snapshot in `catch`/`onError` yourself. Broadcast the restored snapshot if other browser tabs mirror it.

## Shared Optimistic UI State

Read flags and similar UI state can be stale in agent-prefetched page props. Keep that state in a single zustand store instead of deriving it independently in each component:

- Create the store inside a React provider (`resources/js/lib/notifications.tsx`) so SSR requests cannot leak one user's state into another.
- Seed the store's **initial state** from the initial page props; zustand uses that initial snapshot during SSR. Do not seed with a `useEffect` after creation or hydration will mismatch.
- Store read ids and an `allReadAt` timestamp, then overlay them on page props. A prefetched page with `read_at: null` must not resurrect an item the user already read.
- Broadcast optimistic snapshots with `BroadcastChannel` so the bell and the notification page stay in sync across browser tabs.

## Do Not Re-Fetch

- The page cache in `resources/js/lib/page-cache.ts` serves navigation from cached page props. Keep it updated from optimistic page props, not a background request.
- A mutation response already contains the page's fresh props; after it lands, do not call a reload, revalidate, or summary endpoint.
- If a page payload is missing from the cache, let Inertia fetch it normally. Do not introduce polling or focus refetches to keep optimistic UI in sync.

## Verification

- `npm run types:check`
- `npm run check` (or `npx vp check --fix <changed files>`)
- `npm run build` for the client bundle
- `npm run build:ssr` plus an SSR render smoke test when touching providers or stores

There is no unit-test harness for these React components; verify the actual interaction in the browser when possible. At minimum, confirm that a failed mutation rolls the temporary record back and that a successful one replaces it without a page reload.
