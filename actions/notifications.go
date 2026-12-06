package actions

import (
	"context"
	"fmt"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/model"

	"app/models"
)

func Notify(ctx context.Context, notification models.Notification) error {
	if notification.UserID == 0 {
		return nil
	}

	return model.Create(ctx, &notification)
}

func NotifyAssignment(ctx context.Context, board *models.Board, card *models.Card, actor *models.User, userIDs []int64) error {
	for _, userID := range userIDs {
		if userID == actor.ID {
			continue
		}

		cardID := card.ID
		err := Notify(ctx, models.Notification{
			UserID: userID,
			Type:   models.NotificationAssignment,
			Title:  "Tugas baru untuk Anda",
			Body:   fmt.Sprintf("%s menugaskan \"%s\" kepada Anda.", actor.Name, card.Title),
			URL:    cardURL(board.ID, card.ID),
			CardID: &cardID,
		})
		if err != nil {
			return err
		}
	}

	return nil
}

func NotifyStatusChange(ctx context.Context, board *models.Board, card *models.Card, actor *models.User, status string) error {
	recipients := map[int64]bool{}
	for _, assignee := range card.Assignees {
		recipients[assignee.ID] = true
	}
	if board.UserID != 0 {
		recipients[board.UserID] = true
	}
	delete(recipients, actor.ID)

	for userID := range recipients {
		cardID := card.ID
		err := Notify(ctx, models.Notification{
			UserID: userID,
			Type:   models.NotificationStatusChange,
			Title:  "Status tugas berubah",
			Body:   fmt.Sprintf("%s memindahkan \"%s\" ke %s.", actor.Name, card.Title, status),
			URL:    cardURL(board.ID, card.ID),
			CardID: &cardID,
		})
		if err != nil {
			return err
		}
	}

	return nil
}

func NotifyComment(ctx context.Context, board *models.Board, card *models.Card, actor *models.User) error {
	recipients := map[int64]bool{board.UserID: true}
	for _, assignee := range card.Assignees {
		recipients[assignee.ID] = true
	}
	delete(recipients, actor.ID)

	for userID := range recipients {
		cardID := card.ID
		err := Notify(ctx, models.Notification{
			UserID: userID,
			Type:   models.NotificationComment,
			Title:  "Komentar baru",
			Body:   fmt.Sprintf("%s berkomentar di \"%s\".", actor.Name, card.Title),
			URL:    cardURL(board.ID, card.ID),
			CardID: &cardID,
		})
		if err != nil {
			return err
		}
	}

	return nil
}

func NotifyInvitation(ctx context.Context, organization *models.Organization, invitation *models.OrganizationInvitation, inviter *models.User) error {
	return Notify(ctx, models.Notification{
		UserID: invitation.UserID,
		Type:   models.NotificationInvitation,
		Title:  "Undangan organisasi",
		Body:   fmt.Sprintf("%s mengundang Anda bergabung dengan %s.", inviter.Name, organization.Name),
		URL:    "/organizations",
	})
}

func NotifyDeadlines(ctx context.Context, withinDays int) error {
	target := date.Today(ctx).AddDays(withinDays)
	startOfDay := date.StartOfDay(date.Now(ctx))

	cards, err := model.Query[models.Card]().
		WhereEq("due_date", target).
		WhereNull("completed_at").
		With("assignees").
		With("column.board").
		Get(ctx)
	if err != nil {
		return fmt.Errorf("find cards due in %d days: %w", withinDays, err)
	}

	for _, card := range cards {
		if card.Column == nil || card.Column.Board == nil {
			continue
		}

		recipients := deadlineRecipients(&card)
		for _, userID := range recipients {
			alreadySent, err := model.Query[models.Notification]().
				WhereEq("user_id", userID).
				WhereEq("type", models.NotificationDeadline).
				WhereEq("card_id", card.ID).
				WhereGe("created_at", startOfDay).
				Exists(ctx)
			if err != nil {
				return err
			}
			if alreadySent {
				continue
			}

			cardID := card.ID
			err = Notify(ctx, models.Notification{
				UserID: userID,
				Type:   models.NotificationDeadline,
				Title:  fmt.Sprintf("Tenggat dalam %d hari", withinDays),
				Body:   fmt.Sprintf("\"%s\" harus selesai sebelum %s.", card.Title, card.DueDate),
				URL:    cardURL(card.Column.Board.ID, card.ID),
				CardID: &cardID,
			})
			if err != nil {
				return err
			}
		}
	}

	return nil
}

func deadlineRecipients(card *models.Card) []int64 {
	if len(card.Assignees) > 0 {
		ids := make([]int64, 0, len(card.Assignees))
		for _, assignee := range card.Assignees {
			ids = append(ids, assignee.ID)
		}

		return ids
	}

	return []int64{card.Column.Board.UserID}
}

func cardURL(boardID uuid.UUID, cardID int64) string {
	return fmt.Sprintf("/boards/%s?card=%d", boardID, cardID)
}
