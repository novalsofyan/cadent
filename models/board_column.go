package models

import (
	"time"
	"uuid"
)

type BoardColumn struct {
	ID        int64     `json:"id"`
	BoardID   uuid.UUID `json:"board_id"`
	Name      string    `json:"name"`
	Position  int64     `json:"position"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`

	Board *Board `json:"board,omitzero" model:"belongs_to"`
	Cards []Card `json:"cards,omitzero" model:"has_many"`
}
