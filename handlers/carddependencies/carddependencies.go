package carddependencies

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
	CardIDs []int64 `json:"card_ids"`
}

func (f *Input) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.CardIDs, rule.Each(model.Exists[models.Card]())))
}

func Update(r *web.Request) *web.Response {
	card, err := model.Query[models.Card]().With("column.board").FromRoute(r, "card")
	if err != nil {
		return web.Fail(err)
	}

	board := card.Column.Board

	if err := auth.Authorize(r, policies.UpdateBoard(r, board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Input]()
	if err != nil {
		return web.Fail(err)
	}

	if err := actions.SetCardDependencies(r, &card, board, form.CardIDs); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
