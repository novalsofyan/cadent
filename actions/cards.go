package actions

import (
	"context"
	"fmt"
	"slices"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

func CreateCard(ctx context.Context, column *models.BoardColumn, creatorID int64, title, description string, startDate, dueDate *date.Date) (*models.Card, error) {
	position, err := nextCardPosition(ctx, column.ID)
	if err != nil {
		return nil, err
	}

	card := models.Card{
		BoardColumnID: column.ID,
		Title:         title,
		Description:   description,
		Position:      position,
		StartDate:     startDate,
		DueDate:       dueDate,
	}

	err = db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, &card); err != nil {
			return err
		}

		assignee, err := defaultAssignee(ctx, column.Board, creatorID)
		if err != nil {
			return err
		}
		if assignee == 0 {
			return nil
		}

		return model.Attach(ctx, &card, "assignees", assignee)
	})
	if err != nil {
		return nil, err
	}

	return &card, nil
}

// defaultAssignee keeps every card owned by someone: a solo board assigns its
// only member, while a shared board assigns whoever created the card.
func defaultAssignee(ctx context.Context, board *models.Board, creatorID int64) (int64, error) {
	if board == nil {
		return 0, nil
	}

	members, err := BoardMemberIDs(ctx, board)
	if err != nil {
		return 0, err
	}

	switch {
	case len(members) == 1:
		return members[0], nil
	case slices.Contains(members, creatorID):
		return creatorID, nil
	case len(members) > 1:
		return members[0], nil
	default:
		return 0, nil
	}
}

func CompleteCard(ctx context.Context, card *models.Card) error {
	blocking, err := model.Related[models.Card](card, "dependencies").
		WhereNull("completed_at").
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return fmt.Errorf("find blocking cards: %w", err)
	}

	if len(blocking) > 0 {
		return invalidInput("completed_at", fmt.Sprintf("Selesaikan \"%s\" terlebih dahulu.", blocking[0].Title))
	}

	openSubtasks, err := model.Related[models.Subtask](card, "subtasks").
		WhereNull("completed_at").
		OrderBy("position").
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return fmt.Errorf("find open subtasks: %w", err)
	}

	// Keep the message short: a card can carry many subtasks and listing each
	// title turns a validation error into paragraphs of text.
	if len(openSubtasks) > 0 {
		message := "Selesaikan semua sub-tugas terlebih dahulu."
		if len(openSubtasks) > 1 {
			message = fmt.Sprintf("Selesaikan semua sub-tugas terlebih dahulu (%d sub-tugas belum selesai).", len(openSubtasks))
		}

		return invalidInput("completed_at", message)
	}

	now := date.Now(ctx)
	card.CompletedAt = &now

	return model.Save(ctx, card)
}

func ReopenCard(ctx context.Context, card *models.Card) error {
	card.CompletedAt = nil

	return model.Save(ctx, card)
}

func SetCardDependencies(ctx context.Context, card *models.Card, board *models.Board, cardIDs []int64) error {
	ids := uniqueIDs(cardIDs)

	if len(ids) > 0 {
		if err := validateDependencies(ctx, card, board, ids); err != nil {
			return err
		}
	}

	_, err := model.Sync(ctx, card, "dependencies", ids)

	return err
}

func validateDependencies(ctx context.Context, card *models.Card, board *models.Board, ids []int64) error {
	columnIDs, err := model.Query[models.BoardColumn]().
		WhereEq("board_id", board.ID).
		Pluck[int64](ctx, "id")
	if err != nil {
		return err
	}

	valid, err := model.Query[models.Card]().
		WhereIn("board_column_id", columnIDs).
		WhereIn("id", ids).
		Pluck[int64](ctx, "id")
	if err != nil {
		return err
	}

	if len(valid) != len(ids) {
		return invalidInput("card_ids", "Pilih tugas dari papan yang sama.")
	}

	for _, id := range ids {
		if id == card.ID {
			return invalidInput("card_ids", "Tugas tidak bisa bergantung pada dirinya sendiri.")
		}

		cycle, err := dependsOnCard(ctx, id, card.ID, map[int64]bool{})
		if err != nil {
			return err
		}
		if cycle {
			return invalidInput("card_ids", "Ketergantungan ini membentuk siklus.")
		}
	}

	return nil
}

// dependsOnCard reports whether dependencyID already depends on cardID, directly or through other cards.
func dependsOnCard(ctx context.Context, dependencyID, cardID int64, seen map[int64]bool) (bool, error) {
	if dependencyID == cardID {
		return true, nil
	}
	if seen[dependencyID] {
		return false, nil
	}
	seen[dependencyID] = true

	dependencies, err := db.Table("card_dependencies").
		WhereEq("card_id", dependencyID).
		Pluck[int64](ctx, "depends_on_card_id")
	if err != nil {
		return false, err
	}

	for _, next := range dependencies {
		cycle, err := dependsOnCard(ctx, next, cardID, seen)
		if err != nil {
			return false, err
		}
		if cycle {
			return true, nil
		}
	}

	return false, nil
}

func uniqueIDs(ids []int64) []int64 {
	seen := make(map[int64]bool, len(ids))
	unique := make([]int64, 0, len(ids))

	for _, id := range ids {
		if seen[id] {
			continue
		}
		seen[id] = true
		unique = append(unique, id)
	}

	return unique
}

func nextCardPosition(ctx context.Context, columnID int64) (int64, error) {
	max, err := model.Query[models.Card]().WhereEq("board_column_id", columnID).Max[*int64](ctx, "position")
	if err != nil {
		return 0, fmt.Errorf("find card position: %w", err)
	}
	if max == nil {
		return 0, nil
	}

	return *max + 1, nil
}

func renumberCards(ctx context.Context, columnID int64, moving *models.Card, index int64) error {
	cards, err := model.Query[models.Card]().
		WhereEq("board_column_id", columnID).
		OrderBy("position").
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return err
	}

	ordered := make([]models.Card, 0, len(cards)+1)
	for _, card := range cards {
		if moving != nil && card.ID == moving.ID {
			continue
		}
		ordered = append(ordered, card)
	}

	if moving != nil {
		if index < 0 {
			index = 0
		}
		if index > int64(len(ordered)) {
			index = int64(len(ordered))
		}

		ordered = append(ordered, models.Card{})
		copy(ordered[index+1:], ordered[index:])
		ordered[index] = *moving
	}

	for position := range ordered {
		if ordered[position].Position == int64(position) {
			continue
		}

		_, err := model.Query[models.Card]().
			WhereEq("id", ordered[position].ID).
			Update(ctx, db.Values{"position": position})
		if err != nil {
			return err
		}
	}

	return nil
}

func MoveCard(ctx context.Context, card *models.Card, target *models.BoardColumn, index int64) error {
	sourceID := card.BoardColumnID

	return db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Update(ctx, card, db.Values{"board_column_id": target.ID}); err != nil {
			return err
		}

		if err := renumberCards(ctx, target.ID, card, index); err != nil {
			return err
		}

		if sourceID == target.ID {
			return nil
		}

		return renumberCards(ctx, sourceID, nil, 0)
	})
}
