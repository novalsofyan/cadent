package organizationroles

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
	Name           string `json:"name"`
	CanInvite      bool   `json:"can_invite"`
	CanAssign      bool   `json:"can_assign"`
	CanManageTasks bool   `json:"can_manage_tasks"`
}

func (f *RoleInput) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Name, rule.Required, rule.Max(80)))
}

func Store(r *web.Request) *web.Response {
	organization, err := model.FromRoute[models.Organization](r, "organization")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.ManageRoles(&organization)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[RoleInput]()
	if err != nil {
		return web.Fail(err)
	}

	role := models.OrganizationRole{
		OrganizationID: organization.ID,
		Name:           form.Name,
		CanInvite:      form.CanInvite,
		CanAssign:      form.CanAssign,
		CanManageTasks: form.CanManageTasks,
	}
	if err := model.Create(r, &role); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Peran organisasi dibuat.")

	return web.Back()
}

func Update(r *web.Request) *web.Response {
	organization, err := model.FromRoute[models.Organization](r, "organization")
	if err != nil {
		return web.Fail(err)
	}

	role, err := model.FromRoute[models.OrganizationRole](r, "role")
	if err != nil {
		return web.Fail(err)
	}
	if role.OrganizationID != organization.ID {
		return web.Abort(404)
	}

	if err := auth.Authorize(r, policies.ManageRoles(&organization)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[RoleInput]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &role, mapValues(form)); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Peran organisasi diperbarui.")

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	organization, err := model.FromRoute[models.Organization](r, "organization")
	if err != nil {
		return web.Fail(err)
	}

	role, err := model.FromRoute[models.OrganizationRole](r, "role")
	if err != nil {
		return web.Fail(err)
	}
	if role.OrganizationID != organization.ID {
		return web.Abort(404)
	}

	if err := auth.Authorize(r, policies.ManageRoles(&organization)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &role); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Peran organisasi dihapus.")

	return web.Back()
}

func mapValues(form RoleInput) db.Values {
	return db.Values{
		"name":             form.Name,
		"can_invite":       form.CanInvite,
		"can_assign":       form.CanAssign,
		"can_manage_tasks": form.CanManageTasks,
	}
}
