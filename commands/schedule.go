package commands

import (
	"context"

	"go.laravel.com/schedule"

	"app/actions"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("inspire").Hourly()

	s.Call("notify-task-deadlines", func(ctx context.Context) error {
		return actions.NotifyDeadlines(ctx, 3)
	}).DailyAt("08:00")
}
