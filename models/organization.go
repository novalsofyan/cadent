package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
)

type Organization struct {
	ID        uuid.UUID `json:"id"`
	UserID    int64     `json:"user_id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`

	Owner        *User              `json:"owner,omitzero" model:"belongs_to,foreign_key=user_id"`
	Members      []User             `json:"members,omitzero" model:"belongs_to_many,table=organization_members,parent_column=organization_id,related_column=user_id"`
	Roles        []OrganizationRole `json:"roles,omitzero" model:"has_many"`
	Boards       []Board            `json:"boards,omitzero" model:"has_many"`
	MembersCount *int               `json:"members_count,omitzero" model:"count"`
	BoardsCount  *int               `json:"boards_count,omitzero" model:"count"`
}

func IsOrganizationMember(ctx context.Context, organizationID uuid.UUID, userID int64) (bool, error) {
	return db.Table("organization_members").
		WhereEq("organization_id", organizationID).
		WhereEq("user_id", userID).
		Exists(ctx)
}
