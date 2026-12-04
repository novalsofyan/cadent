package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createCollaborationTables(ctx context.Context) error {
	err := schema.Alter(ctx, "boards", func(table *schema.Blueprint) {
		table.ForeignID("organization_id").Nullable().References("organizations").NullOnDelete()
	})
	if err != nil {
		return err
	}

	err = schema.Alter(ctx, "cards", func(table *schema.Blueprint) {
		table.Date("start_date").Nullable()
		table.Date("due_date").Nullable()
		table.Timestamp("completed_at").Nullable()
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "card_assignees", func(table *schema.Blueprint) {
		table.ForeignID("card_id").Constrained().CascadeOnDelete()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.Unique("card_id", "user_id")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "card_dependencies", func(table *schema.Blueprint) {
		table.ForeignID("card_id").Constrained().CascadeOnDelete()
		table.ForeignID("depends_on_card_id").References("cards").CascadeOnDelete()
		table.Unique("card_id", "depends_on_card_id")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "comments", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("card_id").Constrained().CascadeOnDelete()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.Text("body")
		table.Timestamps()
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "notifications", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("type")
		table.String("title")
		table.Text("body")
		table.String("url")
		table.ForeignID("card_id").Nullable().References("cards").CascadeOnDelete()
		table.Timestamp("read_at").Nullable()
		table.Timestamps()
		table.Index("user_id", "read_at")
	})
}
