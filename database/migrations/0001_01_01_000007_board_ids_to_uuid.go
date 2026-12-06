package migrations

import (
	"context"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

// boardIDsToUUID replaces the auto-incrementing board key with a UUIDv7 so
// board URLs cannot be guessed, and carries the existing rows over.
func boardIDsToUUID(ctx context.Context) error {
	if err := schema.Alter(ctx, "boards", func(table *schema.Blueprint) {
		table.UUID("new_id").Nullable()
	}); err != nil {
		return err
	}

	ids, err := db.Table("boards").Pluck[int64](ctx, "id")
	if err != nil {
		return err
	}

	for _, id := range ids {
		_, err := db.Table("boards").
			WhereEq("id", id).
			Update(ctx, db.Values{"new_id": uuid.NewV7()})
		if err != nil {
			return err
		}
	}

	if err := schema.Alter(ctx, "boards", func(table *schema.Blueprint) {
		table.UUID("new_id").Change()
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "board_columns", func(table *schema.Blueprint) {
		table.UUID("new_board_id").Nullable()
	}); err != nil {
		return err
	}

	if _, err := db.Exec(ctx, `update board_columns
		set new_board_id = boards.new_id
		from boards
		where board_columns.board_id = boards.id`); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "board_columns", func(table *schema.Blueprint) {
		table.DropForeign("board_columns_board_id_foreign")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "board_columns", func(table *schema.Blueprint) {
		table.DropColumn("board_id")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "board_columns", func(table *schema.Blueprint) {
		table.RenameColumn("new_board_id", "board_id")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "board_columns", func(table *schema.Blueprint) {
		table.UUID("board_id").Change()
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "boards", func(table *schema.Blueprint) {
		table.DropPrimary()
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "boards", func(table *schema.Blueprint) {
		table.DropColumn("id")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "boards", func(table *schema.Blueprint) {
		table.RenameColumn("new_id", "id")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "boards", func(table *schema.Blueprint) {
		table.Primary("id")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "board_columns", func(table *schema.Blueprint) {
		table.Foreign("board_id").References("boards", "id").CascadeOnDelete()
	}); err != nil {
		return err
	}

	// Notifications stored absolute card links with the old numeric board key.
	_, err = db.Exec(ctx, `update notifications
		set url = '/boards/' || boards.id || '?card=' || cards.id
		from cards
		join board_columns on board_columns.id = cards.board_column_id
		join boards on boards.id = board_columns.board_id
		where notifications.card_id = cards.id`)

	return err
}
