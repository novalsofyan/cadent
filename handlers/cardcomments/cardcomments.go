package cardcomments

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/policies"
)

type Input struct {
	Body string `json:"body"`
}

func (f *Input) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Body, rule.Required, rule.Max(2000)),
	)
}

func Store(r *web.Request) *web.Response {
	card, err := model.Query[models.Card]().
		With("assignees").
		With("column.board").
		FromRoute(r, "card")
	if err != nil {
		return web.Fail(err)
	}

	board := card.Column.Board

	if err := auth.Authorize(r, policies.ViewBoard(r, board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Input]()
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	comment := models.Comment{CardID: card.ID, UserID: user.ID, Body: form.Body}
	if err := model.Create(r, &comment); err != nil {
		return web.Fail(err)
	}

	if err := actions.NotifyComment(r, board, &card, user); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	comment, err := model.Query[models.Comment]().With("card.column.board").FromRoute(r, "comment")
	if err != nil {
		return web.Fail(err)
	}

	if comment.UserID != models.CurrentUser(r).ID {
		return web.Fail(auth.DenyAsNotFound())
	}

	if err := model.Delete(r, &comment); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
