package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

func ViewBoard(ctx context.Context, board *models.Board) auth.Ability[models.User] {
	return boardMember(ctx, board)
}

func UpdateBoard(ctx context.Context, board *models.Board) auth.Ability[models.User] {
	return boardMember(ctx, board)
}

func DeleteBoard(ctx context.Context, board *models.Board) auth.Ability[models.User] {
	return func(user *models.User) error {
		if user.ID == board.UserID {
			return nil
		}

		if board.OrganizationID != nil {
			owns, err := ownsOrganization(ctx, user.ID, *board.OrganizationID)
			if err != nil {
				return err
			}
			if owns {
				return nil
			}
		}

		return auth.DenyAsNotFound()
	}
}

func boardMember(ctx context.Context, board *models.Board) auth.Ability[models.User] {
	return func(user *models.User) error {
		if user.ID == board.UserID {
			return nil
		}

		if board.OrganizationID == nil {
			return auth.DenyAsNotFound()
		}

		member, err := models.IsOrganizationMember(ctx, *board.OrganizationID, user.ID)
		if err != nil {
			return err
		}
		if !member {
			return auth.DenyAsNotFound()
		}

		return nil
	}
}
