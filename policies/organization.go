package policies

import (
	"context"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"

	"app/models"
)

func ViewOrganization(ctx context.Context, organization *models.Organization) auth.Ability[models.User] {
	return func(user *models.User) error {
		if user.ID == organization.UserID {
			return nil
		}

		member, err := models.IsOrganizationMember(ctx, organization.ID, user.ID)
		if err != nil {
			return err
		}
		if !member {
			return auth.DenyAsNotFound()
		}

		return nil
	}
}

func UpdateOrganization(organization *models.Organization) auth.Ability[models.User] {
	return ownsOrganizationAbility(organization)
}

func DeleteOrganization(organization *models.Organization) auth.Ability[models.User] {
	return ownsOrganizationAbility(organization)
}

func InviteMember(ctx context.Context, organization *models.Organization) auth.Ability[models.User] {
	return func(user *models.User) error {
		if user.ID == organization.UserID {
			return nil
		}

		member, err := models.IsOrganizationMember(ctx, organization.ID, user.ID)
		if err != nil {
			return err
		}
		if !member {
			return auth.DenyAsNotFound()
		}

		permissions, err := models.PermissionsFor(ctx, organization.ID, user.ID)
		if err != nil {
			return err
		}

		return auth.Allow(permissions.CanInvite)
	}
}

func ManageRoles(organization *models.Organization) auth.Ability[models.User] {
	return ownsOrganizationAbility(organization)
}

func ownsOrganizationAbility(organization *models.Organization) auth.Ability[models.User] {
	return func(user *models.User) error {
		if user.ID != organization.UserID {
			return auth.DenyAsNotFound()
		}

		return nil
	}
}

func ownsOrganization(ctx context.Context, userID int64, organizationID uuid.UUID) (bool, error) {
	return db.Table("organizations").
		WhereEq("id", organizationID).
		WhereEq("user_id", userID).
		Exists(ctx)
}
