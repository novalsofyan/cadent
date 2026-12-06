package organizations

import (
	"uuid"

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

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	organizationIDs, err := db.Table("organization_members").
		WhereEq("user_id", user.ID).
		Pluck[uuid.UUID](r, "organization_id")
	if err != nil {
		return web.Fail(err)
	}

	organizations, err := model.Query[models.Organization]().
		WhereIn("id", organizationIDs).
		With("owner").
		WithCount("members").
		WithCount("boards").
		OrderBy("name").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	invitations, err := model.Query[models.OrganizationInvitation]().
		WhereEq("user_id", user.ID).
		WhereEq("status", models.InvitationPending).
		With("organization").
		With("invited_by").
		OrderByDesc("created_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Organizations/Index", inertia.Props{
		"organizations": organizations,
		"invitations":   invitations,
	})
}

func Show(r *web.Request) *web.Response {
	organization, err := model.Query[models.Organization]().
		With("owner").
		With("members").
		WithQuery("roles", func(q *model.Builder[models.OrganizationRole]) *model.Builder[models.OrganizationRole] {
			return q.OrderBy("name").OrderBy("id")
		}).
		WithCount("members").
		FromRoute(r, "organization")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ViewOrganization(r, &organization)); err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)

	permissions, err := models.PermissionsFor(r, organization.ID, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	memberRoles, err := models.MemberRoles(r, organization.ID)
	if err != nil {
		return web.Fail(err)
	}

	boards, err := model.Query[models.Board]().
		WhereEq("organization_id", organization.ID).
		WithCount("columns").
		OrderBy("created_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	invitations, err := model.Query[models.OrganizationInvitation]().
		WhereEq("organization_id", organization.ID).
		WhereEq("status", models.InvitationPending).
		With("user").
		OrderByDesc("created_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Organizations/Show", inertia.Props{
		"organization": organization,
		"boards":       boards,
		"invitations":  invitations,
		"memberRoles":  memberRoles,
		"permissions":  permissions,
		"isOwner":      permissions.Owner,
	})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Name]()
	if err != nil {
		return web.Fail(err)
	}

	organization, err := actions.CreateOrganization(r, models.CurrentUser(r).ID, form.Name)
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Organisasi berhasil dibuat.")

	return web.RedirectRoute("organizations.show", "organization", organization)
}

func Update(r *web.Request) *web.Response {
	organization, err := model.FromRoute[models.Organization](r, "organization")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.UpdateOrganization(&organization)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Name]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &organization, db.Values{"name": form.Name}); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Nama organisasi diperbarui.")

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	organization, err := model.FromRoute[models.Organization](r, "organization")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.DeleteOrganization(&organization)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &organization); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Organisasi dihapus.")

	return web.RedirectRoute("organizations.index")
}
