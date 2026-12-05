package cards

import (
	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/policies"
)

const dateLayout = "2006-01-02"

type Input struct {
	Title       string `json:"title"`
	Description string `json:"description"`
	StartDate   string `json:"start_date"`
	DueDate     string `json:"due_date"`
}

func (f *Input) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(4000)),
		rule.Field(&f.StartDate, rule.When(f.StartDate != "", rule.DateFormat(dateLayout))),
		rule.Field(&f.DueDate, rule.When(f.DueDate != "", rule.DateFormat(dateLayout))),
	)
}

func Store(r *web.Request) *web.Response {
	column, err := model.Query[models.BoardColumn]().With("board").FromRoute(r, "column")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageTasks(r, column.Board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Input]()
	if err != nil {
		return web.Fail(err)
	}

	startDate, dueDate, err := parseDates(form.StartDate, form.DueDate)
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	if _, err := actions.CreateCard(r, &column, user.ID, form.Title, form.Description, startDate, dueDate); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Update(r *web.Request) *web.Response {
	card, err := model.Query[models.Card]().With("column.board").FromRoute(r, "card")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageTasks(r, card.Column.Board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Input]()
	if err != nil {
		return web.Fail(err)
	}

	startDate, dueDate, err := parseDates(form.StartDate, form.DueDate)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &card, db.Values{
		"title":       form.Title,
		"description": form.Description,
		"start_date":  startDate,
		"due_date":    dueDate,
	}); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Perubahan tugas disimpan.")

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	card, err := model.Query[models.Card]().With("column.board").FromRoute(r, "card")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageTasks(r, card.Column.Board)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &card); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func parseDates(start, due string) (*date.Date, *date.Date, error) {
	startDate, err := parseDate(start, "start_date")
	if err != nil {
		return nil, nil, err
	}

	dueDate, err := parseDate(due, "due_date")
	if err != nil {
		return nil, nil, err
	}

	if startDate != nil && dueDate != nil && dueDate.Before(*startDate) {
		return nil, nil, invalid("due_date", "Tenggat tidak boleh lebih awal dari tanggal mulai.")
	}

	return startDate, dueDate, nil
}

func parseDate(value, field string) (*date.Date, error) {
	if value == "" {
		return nil, nil
	}

	parsed, err := date.Parse(value)
	if err != nil {
		return nil, invalid(field, "Masukkan tanggal yang valid.")
	}

	return &parsed, nil
}

func invalid(field, message string) error {
	return &web.InputError{
		Fields: validation.Errors{{Field: field, Messages: []string{message}}},
	}
}
