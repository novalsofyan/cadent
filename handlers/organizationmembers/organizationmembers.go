package organizationmembers

import (
	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/policies"
)

type RoleInput struct {
	RoleID int64 `json:"role_id"`
}

func (f *RoleInput) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.RoleID, rule.Min(0)))
}

func Update(r *web.Request) *web.Response {
	organization, err := model.FromRoute[models.Organization](r, "organization")
	if err != nil {
		return web.Fail(err)
	}

	member, err := model.FromRoute[models.User](r, "member")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageRoles(&organization)); err != nil {
		return web.Fail(err)
	}

	isMember, err := models.IsOrganizationMember(r, organization.ID, member.ID)
	if err != nil {
		return web.Fail(err)
	}
	if !isMember {
		return web.Abort(404)
	}

	form, err := r.Validate[RoleInput]()
	if err != nil {
		return web.Fail(err)
	}

	var roleID any
	if form.RoleID > 0 {
		_, err := model.Query[models.OrganizationRole]().
			WhereEq("id", form.RoleID).
			WhereEq("organization_id", organization.ID).
			First(r)
		if err != nil {
			if db.IsNotFound(err) {
				return web.Invalid("role_id", "Peran tidak ditemukan di organisasi ini.")
			}

			return web.Fail(err)
		}

		roleID = form.RoleID
	}

	if err := model.UpdateJoinRow(r, &organization, "members", member.ID, db.Values{"role_id": roleID}); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Peran anggota diperbarui.")

	return web.Back()
}
