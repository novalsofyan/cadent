package cardcompletions

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/policies"
)

func Store(r *web.Request) *web.Response {
	card, err := model.Query[models.Card]().With("column.board").With("assignees").FromRoute(r, "card")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.UpdateBoard(r, card.Column.Board)); err != nil {
		return web.Fail(err)
	}

	if err := actions.CompleteCard(r, &card); err != nil {
		return web.Fail(err)
	}

	board := card.Column.Board
	if err := actions.NotifyStatusChange(r, board, &card, models.CurrentUser(r), "Selesai"); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	card, err := model.Query[models.Card]().With("column.board").With("assignees").FromRoute(r, "card")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.UpdateBoard(r, card.Column.Board)); err != nil {
		return web.Fail(err)
	}

	if err := actions.ReopenCard(r, &card); err != nil {
		return web.Fail(err)
	}

	board := card.Column.Board
	if err := actions.NotifyStatusChange(r, board, &card, models.CurrentUser(r), "Dibuka kembali"); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
