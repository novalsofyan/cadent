package columns

import (
	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/policies"
)

type Name struct {
	Name string `json:"name"`
}

func (f *Name) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Name, rule.Required, rule.Max(80)))
}

func Store(r *web.Request) *web.Response {
	board, err := model.FromRoute[models.Board](r, "board")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageTasks(r, &board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Name]()
	if err != nil {
		return web.Fail(err)
	}

	position, err := model.Query[models.BoardColumn]().
		WhereEq("board_id", board.ID).
		Max[*int64](r, "position")
	if err != nil {
		return web.Fail(err)
	}

	column := models.BoardColumn{BoardID: board.ID, Name: form.Name}
	if position != nil {
		column.Position = *position + 1
	}

	if err := model.Create(r, &column); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Update(r *web.Request) *web.Response {
	column, err := model.Query[models.BoardColumn]().With("board").FromRoute(r, "column")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageTasks(r, column.Board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Name]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &column, db.Values{"name": form.Name}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	column, err := model.Query[models.BoardColumn]().With("board").FromRoute(r, "column")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageTasks(r, column.Board)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &column); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
