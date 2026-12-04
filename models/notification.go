package models

import "time"

type NotificationType string

const (
	NotificationAssignment   NotificationType = "card_assigned"
	NotificationStatusChange NotificationType = "card_status_changed"
	NotificationComment      NotificationType = "card_comment"
	NotificationInvitation   NotificationType = "organization_invited"
	NotificationDeadline     NotificationType = "card_deadline"
)

type Notification struct {
	ID        int64            `json:"id"`
	UserID    int64            `json:"user_id"`
	Type      NotificationType `json:"type"`
	Title     string           `json:"title"`
	Body      string           `json:"body"`
	URL       string           `json:"url"`
	CardID    *int64           `json:"card_id"`
	ReadAt    *time.Time       `json:"read_at"`
	CreatedAt time.Time        `json:"created_at"`
	UpdatedAt time.Time        `json:"updated_at"`
}
