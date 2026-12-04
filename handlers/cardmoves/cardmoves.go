package cardmoves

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

type Move struct {
	ColumnID int64 `json:"column_id"`
	Position int64 `json:"position"`
}

func (f *Move) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.ColumnID, rule.Required),
		rule.Field(&f.Position, rule.Min(0)),
	)
}

func Update(r *web.Request) *web.Response {
	card, err := model.Query[models.Card]().With("column.board").With("assignees").FromRoute(r, "card")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.UpdateBoard(r, card.Column.Board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Move]()
	if err != nil {
		return web.Fail(err)
	}

	board := card.Column.Board

	column, err := model.Query[models.BoardColumn]().
		WhereEq("board_id", card.Column.BoardID).
		WhereEq("id", form.ColumnID).
		First(r)
	if err != nil {
		return web.Fail(err)
	}

	if err := actions.MoveCard(r, &card, &column, form.Position); err != nil {
		return web.Fail(err)
	}

	if err := actions.NotifyStatusChange(r, board, &card, models.CurrentUser(r), column.Name); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
