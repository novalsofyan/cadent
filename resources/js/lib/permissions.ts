// Card mutations (edit, move, complete, subtasks) all share the
// `can_manage_tasks` permission. The backend enforces it through
// policies.ManageTasks, so every UI entry point (card menu, card modal, subtask
// toggle) must gate with this helper instead of inventing a separate "move"
// permission.
export function canManageTaskActions(board: { canManageTasks: boolean }): boolean {
    return board.canManageTasks;
}
