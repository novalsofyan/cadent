package migrations

import (
	"context"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

// organizationIDsToUUID replaces the auto-incrementing organization key with a
// UUIDv7 so organization URLs cannot be guessed, and carries the existing rows
// and their references over.
func organizationIDsToUUID(ctx context.Context) error {
	if err := schema.Alter(ctx, "organizations", func(table *schema.Blueprint) {
		table.UUID("new_id").Nullable()
	}); err != nil {
		return err
	}

	ids, err := db.Table("organizations").Pluck[int64](ctx, "id")
	if err != nil {
		return err
	}

	for _, id := range ids {
		if _, err := db.Table("organizations").
			WhereEq("id", id).
			Update(ctx, db.Values{"new_id": uuid.NewV7()}); err != nil {
			return err
		}
	}

	if err := schema.Alter(ctx, "organizations", func(table *schema.Blueprint) {
		table.UUID("new_id").Change()
	}); err != nil {
		return err
	}

	references := []struct {
		table    string
		nullable bool
		unique   bool
	}{
		{table: "organization_members", unique: true},
		{table: "organization_invitations", unique: true},
		{table: "organization_roles"},
		{table: "boards", nullable: true},
	}

	for _, reference := range references {
		if err := migrateOrganizationReference(ctx, reference.table, reference.nullable, reference.unique); err != nil {
			return err
		}
	}

	if err := schema.Alter(ctx, "organizations", func(table *schema.Blueprint) {
		table.DropPrimary()
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "organizations", func(table *schema.Blueprint) {
		table.DropColumn("id")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "organizations", func(table *schema.Blueprint) {
		table.RenameColumn("new_id", "id")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "organizations", func(table *schema.Blueprint) {
		table.Primary("id")
	}); err != nil {
		return err
	}

	// Foreign keys can only point at the UUID primary key once the parent
	// switch above is complete.
	for _, reference := range references {
		if err := schema.Alter(ctx, reference.table, func(blueprint *schema.Blueprint) {
			if reference.nullable {
				blueprint.Foreign("organization_id").References("organizations", "id").NullOnDelete()
			} else {
				blueprint.Foreign("organization_id").References("organizations", "id").CascadeOnDelete()
			}
		}); err != nil {
			return err
		}
	}

	return nil
}

// migrateOrganizationReference moves one table's organization foreign key to
// the organizations table's new UUID column.
func migrateOrganizationReference(ctx context.Context, table string, nullable, unique bool) error {
	if err := schema.Alter(ctx, table, func(blueprint *schema.Blueprint) {
		blueprint.UUID("new_organization_id").Nullable()
	}); err != nil {
		return err
	}

	if _, err := db.Exec(ctx, `update `+table+`
		set new_organization_id = organizations.new_id
		from organizations
		where `+table+`.organization_id = organizations.id`); err != nil {
		return err
	}

	if err := schema.Alter(ctx, table, func(blueprint *schema.Blueprint) {
		blueprint.DropForeign(table + "_organization_id_foreign")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, table, func(blueprint *schema.Blueprint) {
		blueprint.DropColumn("organization_id")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, table, func(blueprint *schema.Blueprint) {
		blueprint.RenameColumn("new_organization_id", "organization_id")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, table, func(blueprint *schema.Blueprint) {
		if nullable {
			blueprint.UUID("organization_id").Nullable().Change()
		} else {
			blueprint.UUID("organization_id").Change()
		}
	}); err != nil {
		return err
	}

	if !unique {
		return nil
	}

	return schema.Alter(ctx, table, func(blueprint *schema.Blueprint) {
		blueprint.Unique("organization_id", "user_id")
	})
}
