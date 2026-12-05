package subtasks

import (
	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/policies"
)

type StoreInput struct {
	Title string `json:"title"`
}

func (f *StoreInput) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Title, rule.Required, rule.Max(255)))
}

type UpdateInput struct {
	Title     string `json:"title"`
	Completed bool   `json:"completed"`
}

func (f *UpdateInput) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Title, rule.Required, rule.Max(255)))
}

func Store(r *web.Request) *web.Response {
	card, err := model.Query[models.Card]().With("column.board").FromRoute(r, "card")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageTasks(r, card.Column.Board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreInput]()
	if err != nil {
		return web.Fail(err)
	}

	position, err := model.Query[models.Subtask]().
		WhereEq("card_id", card.ID).
		Max[*int64](r, "position")
	if err != nil {
		return web.Fail(err)
	}

	subtask := models.Subtask{CardID: card.ID, Title: form.Title}
	if position != nil {
		subtask.Position = *position + 1
	}

	if err := model.Create(r, &subtask); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Update(r *web.Request) *web.Response {
	subtask, err := model.Query[models.Subtask]().With("card.column.board").FromRoute(r, "subtask")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageTasks(r, subtask.Card.Column.Board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateInput]()
	if err != nil {
		return web.Fail(err)
	}

	var completedAt any
	if form.Completed {
		completedAt = date.Now(r)
	}

	if err := model.Update(r, &subtask, db.Values{
		"title":        form.Title,
		"completed_at": completedAt,
	}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	subtask, err := model.Query[models.Subtask]().With("card.column.board").FromRoute(r, "subtask")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageTasks(r, subtask.Card.Column.Board)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &subtask); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
