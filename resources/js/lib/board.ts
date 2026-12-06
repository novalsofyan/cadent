import type { Board, BoardColumn, Card } from '../types';

let nextTemporaryID = -1;

export function temporaryID(): number {
    return nextTemporaryID--;
}

// Optimistic records use negative ids until the server confirms them. Acting
// on one before it exists in the database would race the create request.
export function isPending(record: { id: number | string }): boolean {
    return Number(record.id) < 0;
}

export function updateBoardName(board: Board, name: string): Board {
    return { ...board, name };
}

export function addColumn(board: Board, column: BoardColumn): Board {
    const position = board.columns.length;
    return { ...board, columns: [...board.columns, { ...column, position }] };
}

export function updateColumn(board: Board, columnID: number, name: string): Board {
    return {
        ...board,
        columns: board.columns.map((column) => (column.id === columnID ? { ...column, name } : column)),
    };
}

export function removeColumn(board: Board, columnID: number): Board {
    return { ...board, columns: board.columns.filter((column) => column.id !== columnID) };
}

export function addCard(board: Board, columnID: number, card: Card): Board {
    return {
        ...board,
        columns: board.columns.map((column) => {
            if (column.id !== columnID) return column;

            const cards = [...column.cards, { ...card, board_column_id: columnID }];

            return { ...column, cards: withPositions(cards) };
        }),
    };
}

export function updateCard(board: Board, cardID: number, update: (card: Card) => Card): Board {
    return {
        ...board,
        columns: board.columns.map((column) => ({
            ...column,
            cards: column.cards.map((card) => (card.id === cardID ? update(card) : card)),
        })),
    };
}

export function removeCard(board: Board, cardID: number): Board {
    return {
        ...board,
        columns: board.columns.map((column) => ({
            ...column,
            cards: withPositions(column.cards.filter((card) => card.id !== cardID)),
        })),
    };
}

export function moveCard(board: Board, cardID: number, columnID: number, position: number): Board {
    let moving: Card | undefined;

    const columns = board.columns.map((column) => {
        const card = column.cards.find((item) => item.id === cardID);
        if (!card) return column;

        moving = card;

        return { ...column, cards: column.cards.filter((item) => item.id !== cardID) };
    });

    if (!moving) return board;

    const moved = moving;

    return {
        ...board,
        columns: columns.map((column) => {
            if (column.id !== columnID) {
                return { ...column, cards: withPositions(column.cards) };
            }

            const cards = [...column.cards];
            const index = Math.max(0, Math.min(position, cards.length));
            cards.splice(index, 0, { ...moved, board_column_id: columnID });

            return { ...column, cards: withPositions(cards) };
        }),
    };
}

function withPositions(cards: Card[]): Card[] {
    return cards.map((card, position) => ({ ...card, position }));
}
