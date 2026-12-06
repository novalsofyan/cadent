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
	return boardOwnerOrOrganizationOwner(ctx, board)
}

func DeleteBoard(ctx context.Context, board *models.Board) auth.Ability[models.User] {
	return boardOwnerOrOrganizationOwner(ctx, board)
}

func AssignCards(ctx context.Context, board *models.Board) auth.Ability[models.User] {
	return boardPermission(ctx, board, func(permissions models.OrganizationPermissions) bool {
		return permissions.CanAssign
	})
}

// ManageTasks is the single capability behind every card mutation: editing,
// moving between columns, deleting, completing, and ticking subtasks. Moving a
// card is an edit, not a separate permission, so both the card menu and the card
// modal rely on can_manage_tasks.
func ManageTasks(ctx context.Context, board *models.Board) auth.Ability[models.User] {
	return boardPermission(ctx, board, func(permissions models.OrganizationPermissions) bool {
		return permissions.CanManageTasks
	})
}

// MoveCards names the move action while delegating to ManageTasks so the
// permission check has exactly one definition.
func MoveCards(ctx context.Context, board *models.Board) auth.Ability[models.User] {
	return ManageTasks(ctx, board)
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

func boardOwnerOrOrganizationOwner(ctx context.Context, board *models.Board) auth.Ability[models.User] {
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

func boardPermission(ctx context.Context, board *models.Board, allows func(models.OrganizationPermissions) bool) auth.Ability[models.User] {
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

		permissions, err := models.PermissionsFor(ctx, *board.OrganizationID, user.ID)
		if err != nil {
			return err
		}

		if allows(permissions) {
			return nil
		}

		return auth.Deny("Anda tidak memiliki izin untuk tindakan ini.")
	}
}
