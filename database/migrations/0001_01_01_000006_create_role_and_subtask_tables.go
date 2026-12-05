package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createRoleAndSubtaskTables(ctx context.Context) error {
	err := schema.Create(ctx, "organization_roles", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("organization_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Boolean("can_invite").Default(false)
		table.Boolean("can_assign").Default(false)
		table.Boolean("can_manage_tasks").Default(false)
		table.Timestamps()
	})
	if err != nil {
		return err
	}

	err = schema.Alter(ctx, "organization_members", func(table *schema.Blueprint) {
		table.ForeignID("role_id").Nullable().References("organization_roles").NullOnDelete()
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "subtasks", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("card_id").Constrained().CascadeOnDelete()
		table.String("title")
		table.Integer("position").Default(0)
		table.Timestamp("completed_at").Nullable()
		table.Timestamps()
	})
}
