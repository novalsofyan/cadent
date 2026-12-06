package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
)

type OrganizationRole struct {
	ID             int64     `json:"id"`
	OrganizationID uuid.UUID `json:"organization_id"`
	Name           string    `json:"name"`
	CanInvite      bool      `json:"can_invite" db:",default"`
	CanAssign      bool      `json:"can_assign" db:",default"`
	CanManageTasks bool      `json:"can_manage_tasks" db:",default"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`

	Organization *Organization `json:"organization,omitzero" model:"belongs_to"`
}

// OrganizationPermissions is what a user may do inside one organization.
// Owners hold every permission regardless of any role.
type OrganizationPermissions struct {
	Owner          bool `json:"owner"`
	CanInvite      bool `json:"can_invite"`
	CanAssign      bool `json:"can_assign"`
	CanManageTasks bool `json:"can_manage_tasks"`
}

func PermissionsFor(ctx context.Context, organizationID uuid.UUID, userID int64) (OrganizationPermissions, error) {
	owner, err := db.Table("organizations").
		WhereEq("id", organizationID).
		WhereEq("user_id", userID).
		Exists(ctx)
	if err != nil {
		return OrganizationPermissions{}, err
	}
	if owner {
		return OrganizationPermissions{Owner: true, CanInvite: true, CanAssign: true, CanManageTasks: true}, nil
	}

	roleID, err := db.Table("organization_members").
		WhereEq("organization_id", organizationID).
		WhereEq("user_id", userID).
		Value[*int64](ctx, "role_id")
	if err != nil {
		if db.IsNotFound(err) {
			return OrganizationPermissions{}, nil
		}

		return OrganizationPermissions{}, err
	}
	if roleID == nil {
		return OrganizationPermissions{}, nil
	}

	role, err := db.Table("organization_roles").
		WhereEq("id", *roleID).
		First[struct {
		CanInvite      bool `db:"can_invite"`
		CanAssign      bool `db:"can_assign"`
		CanManageTasks bool `db:"can_manage_tasks"`
	}](ctx)
	if err != nil {
		if db.IsNotFound(err) {
			return OrganizationPermissions{}, nil
		}

		return OrganizationPermissions{}, err
	}

	return OrganizationPermissions{
		CanInvite:      role.CanInvite,
		CanAssign:      role.CanAssign,
		CanManageTasks: role.CanManageTasks,
	}, nil
}

// MemberRoles maps each member's user id to the role assigned to them.
func MemberRoles(ctx context.Context, organizationID uuid.UUID) (map[int64]int64, error) {
	rows, err := db.Table("organization_members").
		WhereEq("organization_id", organizationID).
		WhereNotNull("role_id").
		Select("user_id", "role_id").
		Get[struct {
		UserID int64 `db:"user_id"`
		RoleID int64 `db:"role_id"`
	}](ctx)
	if err != nil {
		return nil, err
	}

	roles := make(map[int64]int64, len(rows))
	for _, row := range rows {
		roles[row.UserID] = row.RoleID
	}

	return roles, nil
}
