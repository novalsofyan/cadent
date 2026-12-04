package models

import "time"

type Board struct {
	ID             int64     `json:"id"`
	UserID         int64     `json:"user_id"`
	OrganizationID *int64    `json:"organization_id"`
	Name           string    `json:"name"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`

	Organization *Organization `json:"organization,omitzero" model:"belongs_to"`
	Columns      []BoardColumn `json:"columns,omitzero" model:"has_many"`
	ColumnsCount *int          `json:"columns_count,omitzero" model:"count"`
}
