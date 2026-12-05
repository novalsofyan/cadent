package models

import (
	"time"

	"go.laravel.com/date"
)

type Card struct {
	ID            int64      `json:"id"`
	BoardColumnID int64      `json:"board_column_id"`
	Title         string     `json:"title"`
	Description   string     `json:"description"`
	Position      int64      `json:"position"`
	StartDate     *date.Date `json:"start_date"`
	DueDate       *date.Date `json:"due_date"`
	CompletedAt   *time.Time `json:"completed_at"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`

	Column        *BoardColumn `json:"column,omitzero" model:"belongs_to,foreign_key=board_column_id"`
	Assignees     []User       `json:"assignees,omitzero" model:"belongs_to_many,table=card_assignees,parent_column=card_id,related_column=user_id"`
	Subtasks      []Subtask    `json:"subtasks,omitzero" model:"has_many"`
	Dependencies  []Card       `json:"dependencies,omitzero" model:"belongs_to_many,table=card_dependencies,parent_column=card_id,related_column=depends_on_card_id"`
	Comments      []Comment    `json:"comments,omitzero" model:"has_many"`
	CommentsCount *int         `json:"comments_count,omitzero" model:"count"`
}
