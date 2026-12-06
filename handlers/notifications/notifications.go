package notifications

import (
	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type IndexFilters struct {
	Filter string `json:"filter"`
}

func (f *IndexFilters) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Filter, rule.In("all", "unread", "invitation", "task", "deadline")),
	)
}

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	filters := IndexFilters{Filter: "all"}
	if err := r.QueryInto(&filters); err != nil {
		return web.Fail(err)
	}

	query := model.Query[models.Notification]().WhereEq("user_id", user.ID)
	switch filters.Filter {
	case "unread":
		query = query.WhereNull("read_at")
	case "invitation":
		query = query.WhereEq("type", models.NotificationInvitation)
	case "task":
		query = query.WhereIn("type", []models.NotificationType{
			models.NotificationAssignment,
			models.NotificationStatusChange,
			models.NotificationComment,
		})
	case "deadline":
		query = query.WhereEq("type", models.NotificationDeadline)
	}

	notifications, err := query.
		OrderByDesc("created_at").
		OrderByDesc("id").
		Limit(50).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	unread, err := model.Query[models.Notification]().
		WhereEq("user_id", user.ID).
		WhereNull("read_at").
		Count(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Notifications/Index", inertia.Props{
		"items":  notifications,
		"unread": unread,
		"filter": filters.Filter,
	})
}

func Summary(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	notifications, err := model.Query[models.Notification]().
		WhereEq("user_id", user.ID).
		OrderByDesc("created_at").
		OrderByDesc("id").
		Limit(8).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	unread, err := model.Query[models.Notification]().
		WhereEq("user_id", user.ID).
		WhereNull("read_at").
		Count(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{
		"items":  notifications,
		"unread": unread,
	})
}

func Update(r *web.Request) *web.Response {
	notification, err := model.FromRoute[models.Notification](r, "notification")
	if err != nil {
		return web.Fail(err)
	}

	if notification.UserID != models.CurrentUser(r).ID {
		return web.Fail(auth.DenyAsNotFound())
	}

	if notification.ReadAt == nil {
		if err := model.Update(r, &notification, db.Values{"read_at": date.Now(r)}); err != nil {
			return web.Fail(err)
		}
	}

	if notification.URL == "" {
		return web.Back()
	}

	return web.Redirect(notification.URL)
}
