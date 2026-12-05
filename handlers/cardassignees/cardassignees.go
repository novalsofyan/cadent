package cardassignees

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
	UserIDs []int64 `json:"user_ids"`
}

func (f *Input) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.UserIDs, rule.Each(model.Exists[models.User]())))
}

func Update(r *web.Request) *web.Response {
	card, err := model.Query[models.Card]().With("column.board").FromRoute(r, "card")
	if err != nil {
		return web.Fail(err)
	}

	board := card.Column.Board

	if err := auth.Authorize(r, policies.AssignCards(r, board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Input]()
	if err != nil {
		return web.Fail(err)
	}

	userIDs := uniqueIDs(form.UserIDs)
	if err := validateAssignees(r, board, userIDs); err != nil {
		return web.Fail(err)
	}

	members, err := actions.BoardMemberIDs(r, board)
	if err != nil {
		return web.Fail(err)
	}
	if len(members) > 1 && len(userIDs) == 0 {
		return web.Invalid("user_ids", "Pilih minimal satu anggota untuk ditugaskan.")
	}

	changes, err := model.Sync(r, &card, "assignees", userIDs)
	if err != nil {
		return web.Fail(err)
	}

	if err := actions.NotifyAssignment(r, board, &card, models.CurrentUser(r), changes.Attached); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func validateAssignees(r *web.Request, board *models.Board, userIDs []int64) error {
	if board.OrganizationID == nil {
		for _, userID := range userIDs {
			if userID != board.UserID {
				return invalid("user_ids", "Hanya pemilik papan yang bisa ditugaskan di papan pribadi.")
			}
		}

		return nil
	}

	for _, userID := range userIDs {
		member, err := models.IsOrganizationMember(r, *board.OrganizationID, userID)
		if err != nil {
			return err
		}
		if !member {
			return invalid("user_ids", "Pengguna tersebut bukan anggota organisasi.")
		}
	}

	return nil
}

func invalid(field, message string) error {
	return &web.InputError{
		Fields: validation.Errors{{Field: field, Messages: []string{message}}},
	}
}

func uniqueIDs(ids []int64) []int64 {
	seen := make(map[int64]bool, len(ids))
	unique := make([]int64, 0, len(ids))

	for _, id := range ids {
		if seen[id] {
			continue
		}
		seen[id] = true
		unique = append(unique, id)
	}

	return unique
}
