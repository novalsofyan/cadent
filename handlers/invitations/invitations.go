package invitations

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
)

type Response struct {
	Status models.InvitationStatus `json:"status"`
}

func (f *Response) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Status, rule.Required, rule.In(models.InvitationAccepted, models.InvitationDeclined)),
	)
}

func Update(r *web.Request) *web.Response {
	invitation, err := model.FromRoute[models.OrganizationInvitation](r, "invitation")
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	if invitation.UserID != user.ID {
		return web.Fail(auth.DenyAsNotFound())
	}

	form, err := r.Validate[Response]()
	if err != nil {
		return web.Fail(err)
	}

	if err := actions.RespondToInvitation(r, &invitation, user, form.Status); err != nil {
		return web.Fail(err)
	}

	if form.Status == models.InvitationAccepted {
		inertia.Flash(r, "status", "Anda bergabung dengan organisasi.")
	} else {
		inertia.Flash(r, "status", "Undangan ditolak.")
	}

	return web.RedirectRoute("organizations.index")
}
