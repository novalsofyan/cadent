package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createKanbanTables(ctx context.Context) error {
	err := schema.Create(ctx, "boards", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Timestamps()
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "board_columns", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("board_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Integer("position").Default(0)
		table.Timestamps()
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "cards", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("board_column_id").Constrained().CascadeOnDelete()
		table.String("title")
		table.Text("description")
		table.Integer("position").Default(0)
		table.Timestamps()
	})
}
