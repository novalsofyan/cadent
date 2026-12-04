package notifications

import (
	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	notifications, err := model.Query[models.Notification]().
		WhereEq("user_id", user.ID).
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
		"notifications": notifications,
		"unread":        unread,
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
