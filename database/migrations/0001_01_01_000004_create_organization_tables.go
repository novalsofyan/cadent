package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createOrganizationTables(ctx context.Context) error {
	err := schema.Create(ctx, "organizations", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Timestamps()
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "organization_members", func(table *schema.Blueprint) {
		table.ForeignID("organization_id").Constrained().CascadeOnDelete()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.Unique("organization_id", "user_id")
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "organization_invitations", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("organization_id").Constrained().CascadeOnDelete()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.ForeignID("invited_by_id").References("users").CascadeOnDelete()
		table.String("status").Default("pending")
		table.Timestamps()
		table.Unique("organization_id", "user_id")
	})
}
