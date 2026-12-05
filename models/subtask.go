package models

import "time"

type Subtask struct {
	ID          int64      `json:"id"`
	CardID      int64      `json:"card_id"`
	Title       string     `json:"title"`
	Position    int64      `json:"position"`
	CompletedAt *time.Time `json:"completed_at"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`

	Card *Card `json:"card,omitzero" model:"belongs_to"`
}
