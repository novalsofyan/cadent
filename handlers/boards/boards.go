package boards

import (
	"go.laravel.com/auth"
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

type Name struct {
	Name string `json:"name"`
}

func (f *Name) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Name, rule.Required, rule.Max(80)))
}

type NewBoard struct {
	Name           string `json:"name"`
	OrganizationID int64  `json:"organization_id"`
}

func (f *NewBoard) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(80)),
		rule.Field(&f.OrganizationID, rule.Min(0)),
	)
}

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	organizationIDs, err := organizationIDsOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	boards, err := model.Query[models.Board]().
		WhereGroup(func(q *model.Builder[models.Board]) *model.Builder[models.Board] {
			return q.WhereEq("user_id", user.ID)
		}).
		OrWhereGroup(func(q *model.Builder[models.Board]) *model.Builder[models.Board] {
			return q.WhereIn("organization_id", organizationIDs)
		}).
		With("organization").
		WithCount("columns").
		OrderBy("created_at").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	organizations, err := model.Query[models.Organization]().
		WhereIn("id", organizationIDs).
		WithCount("members").
		OrderBy("name").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Boards/Index", inertia.Props{
		"boards":        boards,
		"organizations": organizations,
	})
}

func Show(r *web.Request) *web.Response {
	board, err := model.Query[models.Board]().
		With("organization").
		WithQuery("columns", func(q *model.Builder[models.BoardColumn]) *model.Builder[models.BoardColumn] {
			return q.OrderBy("position").OrderBy("id").WithQuery("cards", func(q *model.Builder[models.Card]) *model.Builder[models.Card] {
				return q.OrderBy("position").
					OrderBy("id").
					With("assignees").
					With("dependencies").
					WithCount("comments").
					WithQuery("subtasks", func(q *model.Builder[models.Subtask]) *model.Builder[models.Subtask] {
						return q.OrderBy("position").OrderBy("id")
					}).
					WithQuery("comments", func(q *model.Builder[models.Comment]) *model.Builder[models.Comment] {
						return q.With("user").OrderBy("created_at").OrderBy("id")
					})
			})
		}).
		FromRoute(r, "board")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ViewBoard(r, &board)); err != nil {
		return web.Fail(err)
	}

	members, err := boardMembers(r, &board)
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)

	canManageBoard := user.ID == board.UserID
	canAssign := canManageBoard
	canManageTasks := canManageBoard
	permissions := models.OrganizationPermissions{}

	if board.OrganizationID != nil {
		permissions, err = models.PermissionsFor(r, *board.OrganizationID, user.ID)
		if err != nil {
			return web.Fail(err)
		}

		canManageBoard = canManageBoard || permissions.Owner
		canAssign = canAssign || permissions.CanAssign
		canManageTasks = canManageTasks || permissions.CanManageTasks
	}

	return inertia.Render("Boards/Show", inertia.Props{
		"board":          board,
		"members":        members,
		"permissions":    permissions,
		"canManageBoard": canManageBoard,
		"canAssign":      canAssign,
		"canManageTasks": canManageTasks,
	})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[NewBoard]()
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)

	var organizationID *int64
	if form.OrganizationID > 0 {
		member, err := models.IsOrganizationMember(r, form.OrganizationID, user.ID)
		if err != nil {
			return web.Fail(err)
		}
		if !member {
			return web.Invalid("organization_id", "Anda bukan anggota organisasi tersebut.")
		}

		organizationID = &form.OrganizationID
	}

	board, err := actions.CreateBoard(r, user.ID, form.Name, organizationID)
	if err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("boards.show", "board", board)
}

func Update(r *web.Request) *web.Response {
	board, err := model.FromRoute[models.Board](r, "board")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.UpdateBoard(r, &board)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Name]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &board, db.Values{"name": form.Name}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	board, err := model.FromRoute[models.Board](r, "board")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.DeleteBoard(r, &board)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &board); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("boards.index")
}

func organizationIDsOf(r *web.Request, userID int64) ([]int64, error) {
	return db.Table("organization_members").
		WhereEq("user_id", userID).
		Pluck[int64](r, "organization_id")
}

func boardMembers(r *web.Request, board *models.Board) ([]models.User, error) {
	if board.OrganizationID == nil {
		owner, err := model.Query[models.User]().WhereEq("id", board.UserID).First(r)
		if err != nil {
			return nil, err
		}

		return []models.User{owner}, nil
	}

	organization, err := model.Query[models.Organization]().
		WhereEq("id", *board.OrganizationID).
		With("members").
		First(r)
	if err != nil {
		return nil, err
	}

	return organization.Members, nil
}
