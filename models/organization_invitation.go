package models

import (
	"time"
	"uuid"
)

type InvitationStatus string

const (
	InvitationPending  InvitationStatus = "pending"
	InvitationAccepted InvitationStatus = "accepted"
	InvitationDeclined InvitationStatus = "declined"
)

type OrganizationInvitation struct {
	ID             int64            `json:"id"`
	OrganizationID uuid.UUID        `json:"organization_id"`
	UserID         int64            `json:"user_id"`
	InvitedByID    int64            `json:"invited_by_id"`
	Status         InvitationStatus `json:"status" db:",default"`
	CreatedAt      time.Time        `json:"created_at"`
	UpdatedAt      time.Time        `json:"updated_at"`

	Organization *Organization `json:"organization,omitzero" model:"belongs_to"`
	User         *User         `json:"user,omitzero" model:"belongs_to"`
	InvitedBy    *User         `json:"invited_by,omitzero" model:"belongs_to,foreign_key=invited_by_id"`
}
