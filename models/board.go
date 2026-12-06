package models

import (
	"time"
	"uuid"
)

type Board struct {
	ID             uuid.UUID  `json:"id"`
	UserID         int64      `json:"user_id"`
	OrganizationID *uuid.UUID `json:"organization_id"`
	Name           string     `json:"name"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`

	Organization *Organization `json:"organization,omitzero" model:"belongs_to"`
	Columns      []BoardColumn `json:"columns,omitzero" model:"has_many"`
	ColumnsCount *int          `json:"columns_count,omitzero" model:"count"`
}
