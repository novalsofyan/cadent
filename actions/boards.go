package actions

import (
	"context"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

func BoardMemberIDs(ctx context.Context, board *models.Board) ([]int64, error) {
	if board.OrganizationID == nil {
		return []int64{board.UserID}, nil
	}

	return db.Table("organization_members").
		WhereEq("organization_id", *board.OrganizationID).
		Pluck[int64](ctx, "user_id")
}

func CreateBoard(ctx context.Context, userID int64, name string, organizationID *uuid.UUID) (*models.Board, error) {
	board := models.Board{UserID: userID, Name: name, OrganizationID: organizationID}

	err := db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, &board); err != nil {
			return err
		}

		columns := []models.BoardColumn{
			{BoardID: board.ID, Name: "Todo", Position: 0},
			{BoardID: board.ID, Name: "In Progress", Position: 1},
			{BoardID: board.ID, Name: "Done", Position: 2},
		}

		return model.CreateMany(ctx, columns)
	})
	if err != nil {
		return nil, err
	}

	return &board, nil
}
