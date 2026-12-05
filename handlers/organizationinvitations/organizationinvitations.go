package organizationinvitations

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/policies"
)

type Invite struct {
	Email string `json:"email" transform:"lowercase"`
}

func (f *Invite) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
	)
}

func Store(r *web.Request) *web.Response {
	organization, err := model.FromRoute[models.Organization](r, "organization")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.InviteMember(r, &organization)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[Invite]()
	if err != nil {
		return web.Fail(err)
	}

	if err := actions.InviteToOrganization(r, &organization, models.CurrentUser(r), form.Email); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Undangan dikirim.")

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	organization, err := model.FromRoute[models.Organization](r, "organization")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.InviteMember(r, &organization)); err != nil {
		return web.Fail(err)
	}

	invitation, err := model.FromRoute[models.OrganizationInvitation](r, "invitation")
	if err != nil {
		return web.Fail(err)
	}

	if invitation.OrganizationID != organization.ID {
		return web.Abort(404)
	}

	if err := model.Delete(r, &invitation); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Undangan dibatalkan.")

	return web.Back()
}
