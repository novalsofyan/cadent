package actions

import (
	"context"
	"errors"
	"fmt"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

func CreateOrganization(ctx context.Context, ownerID int64, name string) (*models.Organization, error) {
	organization := models.Organization{UserID: ownerID, Name: name}

	err := db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, &organization); err != nil {
			return err
		}

		return model.Attach(ctx, &organization, "members", ownerID)
	})
	if err != nil {
		return nil, err
	}

	return &organization, nil
}

func InviteToOrganization(ctx context.Context, organization *models.Organization, inviter *models.User, email string) error {
	invitee, err := model.Query[models.User]().WhereEq("email", email).First(ctx)
	if err != nil {
		if _, missing := errors.AsType[*db.NotFoundError](err); missing {
			return invalidInput("email", "Belum ada akun dengan email tersebut.")
		}

		return err
	}

	member, err := models.IsOrganizationMember(ctx, organization.ID, invitee.ID)
	if err != nil {
		return err
	}
	if member {
		return invalidInput("email", "Pengguna ini sudah menjadi anggota organisasi.")
	}

	invitation, err := model.Query[models.OrganizationInvitation]().
		WhereEq("organization_id", organization.ID).
		WhereEq("user_id", invitee.ID).
		First(ctx)
	if err != nil {
		if _, missing := errors.AsType[*db.NotFoundError](err); !missing {
			return err
		}

		invitation = models.OrganizationInvitation{
			OrganizationID: organization.ID,
			UserID:         invitee.ID,
			InvitedByID:    inviter.ID,
			Status:         models.InvitationPending,
		}
		if err := model.Create(ctx, &invitation); err != nil {
			return err
		}

		return NotifyInvitation(ctx, organization, &invitation, inviter)
	}

	if invitation.Status == models.InvitationPending {
		return invalidInput("email", "Undangan untuk pengguna ini masih menunggu jawaban.")
	}

	err = model.Update(ctx, &invitation, db.Values{
		"status":        models.InvitationPending,
		"invited_by_id": inviter.ID,
	})
	if err != nil {
		return err
	}

	return NotifyInvitation(ctx, organization, &invitation, inviter)
}

func RespondToInvitation(ctx context.Context, invitation *models.OrganizationInvitation, invitee *models.User, status models.InvitationStatus) error {
	if invitation.Status != models.InvitationPending {
		return invalidInput("status", "Undangan ini sudah dijawab.")
	}

	if status == models.InvitationDeclined {
		return model.Update(ctx, invitation, db.Values{"status": status})
	}

	organization, err := model.Query[models.Organization]().
		WhereEq("id", invitation.OrganizationID).
		First(ctx)
	if err != nil {
		return err
	}

	err = db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Update(ctx, invitation, db.Values{"status": models.InvitationAccepted}); err != nil {
			return err
		}

		return model.Attach(ctx, &organization, "members", invitee.ID)
	})
	if err != nil {
		return err
	}

	return Notify(ctx, models.Notification{
		UserID: organization.UserID,
		Type:   models.NotificationInvitation,
		Title:  "Undangan diterima",
		Body:   fmt.Sprintf("%s bergabung dengan %s.", invitee.Name, organization.Name),
		URL:    fmt.Sprintf("/organizations/%d", organization.ID),
	})
}
