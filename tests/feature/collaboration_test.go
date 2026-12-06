package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/actions"
	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestUsersCanChangeTheirOwnPassword(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.From("/settings").ActingAs(&user).Patch("/settings/password", url.Values{
		"current_password":      {"password"},
		"password":              {"new-secret-password"},
		"password_confirmation": {"new-secret-password"},
	}).AssertRedirectBackWithoutErrors()

	client.Post("/logout", nil)
	client.Post("/login", url.Values{
		"email":    {user.Email},
		"password": {"new-secret-password"},
	}).AssertRedirect("/boards").AssertAuthenticatedAs(&user)
}

func TestUsersCannotChangeTheirPasswordWithTheWrongCurrentPassword(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.From("/settings").ActingAs(&user).Patch("/settings/password", url.Values{
		"current_password":      {"wrong-password"},
		"password":              {"new-secret-password"},
		"password_confirmation": {"new-secret-password"},
	}).AssertRedirectBackWithErrors("current_password")
}

func TestCardsCannotBeCompletedWhileADependencyIsOpen(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, columns := createBoard(t, client, &user, "Roadmap")
	boardURL := fmt.Sprintf("/boards/%s", board.ID)

	design := createCard(t, client, &user, boardURL, columns[0].ID, "Desain")
	build := createCard(t, client, &user, boardURL, columns[0].ID, "Implementasi")

	client.From(boardURL).ActingAs(&user).Put(fmt.Sprintf("/cards/%d/dependencies", build.ID), url.Values{
		"card_ids[0]": {fmt.Sprint(design.ID)},
	}).AssertRedirectBackWithoutErrors()

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/cards/%d/completion", build.ID), nil).
		AssertRedirectBackWithErrors("completed_at")

	client.AssertDatabaseHas("cards", db.Values{"id": build.ID, "completed_at": nil})

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/cards/%d/completion", design.ID), nil).
		AssertRedirectBackWithoutErrors()
	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/cards/%d/completion", build.ID), nil).
		AssertRedirectBackWithoutErrors()

	client.AssertDatabaseMissing("cards", db.Values{"id": build.ID, "completed_at": nil})
}

func TestDependenciesCannotFormACycle(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, columns := createBoard(t, client, &user, "Roadmap")
	boardURL := fmt.Sprintf("/boards/%s", board.ID)

	first := createCard(t, client, &user, boardURL, columns[0].ID, "Pertama")
	second := createCard(t, client, &user, boardURL, columns[0].ID, "Kedua")

	client.From(boardURL).ActingAs(&user).Put(fmt.Sprintf("/cards/%d/dependencies", second.ID), url.Values{
		"card_ids[0]": {fmt.Sprint(first.ID)},
	}).AssertRedirectBackWithoutErrors()

	client.From(boardURL).ActingAs(&user).Put(fmt.Sprintf("/cards/%d/dependencies", first.ID), url.Values{
		"card_ids[0]": {fmt.Sprint(second.ID)},
	}).AssertRedirectBackWithErrors("card_ids")
}

func TestCardsShowStartDatesAndDeadlinesOnTheBoard(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, columns := createBoard(t, client, &user, "Roadmap")
	boardURL := fmt.Sprintf("/boards/%s", board.ID)

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/columns/%d/cards", columns[0].ID), url.Values{
		"title":      {"Rilis versi 1"},
		"start_date": {"2026-12-01"},
		"due_date":   {"2026-12-15"},
	}).AssertRedirectBackWithoutErrors()

	client.ActingAs(&user).
		Get(boardURL).
		AssertOK().
		AssertInertia("Boards/Show").
		AssertProp("board.columns.0.cards.0.start_date", "2026-12-01").
		AssertProp("board.columns.0.cards.0.due_date", "2026-12-15")
}

func TestUsersCanCommentOnACard(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, columns := createBoard(t, client, &user, "Roadmap")
	boardURL := fmt.Sprintf("/boards/%s", board.ID)
	card := createCard(t, client, &user, boardURL, columns[0].ID, "Tulis dokumentasi")

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/cards/%d/comments", card.ID), url.Values{
		"body": {"Sudah saya cek, tinggal review."},
	}).AssertRedirectBackWithoutErrors()

	client.AssertDatabaseHas("comments", db.Values{"card_id": card.ID, "user_id": user.ID})

	client.ActingAs(&user).
		Get(boardURL).
		AssertOK().
		AssertInertia("Boards/Show").
		AssertProp("board.columns.0.cards.0.comments.0.body", "Sudah saya cek, tinggal review.")
}

func TestOrganizationAndAccountPagesRender(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).Post("/organizations", url.Values{"name": {"Acme"}}).AssertRedirectContains("/organizations/")

	organization, err := model.Query[models.Organization]().WhereEq("user_id", user.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&user).Get("/organizations").AssertOK().AssertInertia("Organizations/Index")
	client.ActingAs(&user).
		Get(fmt.Sprintf("/organizations/%s", organization.ID)).
		AssertOK().
		AssertInertia("Organizations/Show").
		AssertProp("organization.name", "Acme").
		AssertProp("isOwner", true)
	client.ActingAs(&user).Get("/notifications").AssertOK().AssertInertia("Notifications/Index")
	client.ActingAs(&user).Get("/settings").AssertOK().AssertInertia("Settings/Edit")
}

func TestOrganizationMembersCanShareBoards(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	member := client.Create(factories.User)

	client.ActingAs(&owner).Post("/organizations", url.Values{"name": {"Acme"}}).
		AssertRedirectContains("/organizations/")

	organization, err := model.Query[models.Organization]().WhereEq("user_id", owner.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.From(fmt.Sprintf("/organizations/%s", organization.ID)).ActingAs(&owner).
		Post(fmt.Sprintf("/organizations/%s/invitations", organization.ID), url.Values{"email": {member.Email}}).
		AssertRedirectBackWithoutErrors()

	invitation, err := model.Query[models.OrganizationInvitation]().WhereEq("user_id", member.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&member).
		Patch(fmt.Sprintf("/invitations/%d", invitation.ID), url.Values{"status": {"accepted"}}).
		AssertRedirect("/organizations")

	client.AssertDatabaseHas("notifications", db.Values{"user_id": member.ID, "type": "organization_invited"})

	client.From("/boards").ActingAs(&owner).Post("/boards", url.Values{
		"name":            {"Sprint 24"},
		"organization_id": {fmt.Sprint(organization.ID)},
	}).AssertRedirectContains("/boards/")

	board, err := model.Query[models.Board]().WhereEq("organization_id", organization.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&member).Get(fmt.Sprintf("/boards/%s", board.ID)).
		AssertOK().
		AssertInertia("Boards/Show")

	outsider := client.Create(factories.User)
	client.ActingAs(&outsider).Get(fmt.Sprintf("/boards/%s", board.ID)).AssertNotFound()
}

func TestAssigningATaskNotifiesTheMember(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	member := client.Create(factories.User)
	board, columns, _ := sharedBoard(t, client, owner, member)

	boardURL := fmt.Sprintf("/boards/%s", board.ID)
	card := createCard(t, client, &owner, boardURL, columns[0].ID, "Siapkan laporan")

	client.From(boardURL).ActingAs(&owner).Put(fmt.Sprintf("/cards/%d/assignees", card.ID), url.Values{
		"user_ids[0]": {fmt.Sprint(member.ID)},
	}).AssertRedirectBackWithoutErrors()

	client.AssertDatabaseHas("card_assignees", db.Values{"card_id": card.ID, "user_id": member.ID})
	client.AssertDatabaseHas("notifications", db.Values{
		"user_id": member.ID,
		"type":    "card_assigned",
		"card_id": card.ID,
	})
}

func TestNotificationsCanBeFiltered(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	ctx := client.Context()
	for _, notification := range []models.Notification{
		{UserID: user.ID, Type: models.NotificationInvitation, Title: "Undangan"},
		{UserID: user.ID, Type: models.NotificationAssignment, Title: "Tugas"},
		{UserID: user.ID, Type: models.NotificationDeadline, Title: "Tenggat"},
	} {
		notification := notification
		if err := model.Create(ctx, &notification); err != nil {
			t.Fatal(err)
		}
	}

	client.ActingAs(&user).
		Get("/notifications?filter=deadline").
		AssertOK().
		AssertInertia("Notifications/Index").
		AssertProp("filter", "deadline").
		AssertProp("items.0.type", "card_deadline")

	client.ActingAs(&user).
		Get("/notifications?filter=task").
		AssertOK().
		AssertInertia("Notifications/Index").
		AssertProp("filter", "task").
		AssertProp("items.0.type", "card_assigned")
}

func TestOpeningANotificationFromTheBellMarksItRead(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	other := client.Create(factories.User)

	notification := models.Notification{UserID: user.ID, Type: models.NotificationAssignment, Title: "Tugas"}
	if err := model.Create(client.Context(), &notification); err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&user).
		Patch(fmt.Sprintf("/notifications/%d/read", notification.ID), nil).
		AssertNoContent()
	client.AssertDatabaseMissing("notifications", db.Values{"id": notification.ID, "read_at": nil})

	client.ActingAs(&other).
		Patch(fmt.Sprintf("/notifications/%d/read", notification.ID), nil).
		AssertNotFound()
}

func TestNotificationSummaryReturnsTheBellData(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	other := client.Create(factories.User)

	for _, notification := range []models.Notification{
		{UserID: user.ID, Type: models.NotificationAssignment, Title: "Tugas"},
		{UserID: user.ID, Type: models.NotificationInvitation, Title: "Undangan"},
		{UserID: other.ID, Type: models.NotificationDeadline, Title: "Tenggat"},
	} {
		notification := notification
		if err := model.Create(client.Context(), &notification); err != nil {
			t.Fatal(err)
		}
	}

	client.ActingAs(&user).
		GetJSON("/notifications/summary").
		AssertOK().
		AssertJSONPath("unread", 2).
		AssertJSONCount("items", 2)
}

func TestDeadlineNotificationsAreSentThreeDaysBefore(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	member := client.Create(factories.User)
	_, columns, _ := sharedBoard(t, client, owner, member)

	due := date.Today(client.Context()).AddDays(3)
	card := models.Card{
		BoardColumnID: columns[0].ID,
		Title:         "Kirim invoice",
		DueDate:       &due,
	}
	if err := model.Create(client.Context(), &card); err != nil {
		t.Fatal(err)
	}
	if err := model.Attach(client.Context(), &card, "assignees", member.ID); err != nil {
		t.Fatal(err)
	}

	if err := actions.NotifyDeadlines(client.Context(), 3); err != nil {
		t.Fatal(err)
	}

	client.AssertDatabaseHas("notifications", db.Values{
		"user_id": member.ID,
		"type":    "card_deadline",
		"card_id": card.ID,
	})

	// Running the scan again on the same day does not duplicate the reminder.
	if err := actions.NotifyDeadlines(client.Context(), 3); err != nil {
		t.Fatal(err)
	}
	client.AssertDatabaseCount("notifications", 1)
}

func createCard(t *testing.T, client *laraveltest.Client, user *models.User, boardURL string, columnID int64, title string) models.Card {
	t.Helper()

	client.From(boardURL).ActingAs(user).Post(fmt.Sprintf("/columns/%d/cards", columnID), url.Values{
		"title": {title},
	}).AssertRedirectBackWithoutErrors()

	card, err := model.Query[models.Card]().WhereEq("title", title).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	return card
}

func sharedBoard(t *testing.T, client *laraveltest.Client, owner, member models.User) (models.Board, []models.BoardColumn, models.Organization) {
	t.Helper()

	client.ActingAs(&owner).Post("/organizations", url.Values{"name": {"Tim"}}).AssertRedirectContains("/organizations/")

	organization, err := model.Query[models.Organization]().WhereEq("user_id", owner.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if err := model.Attach(client.Context(), &organization, "members", member.ID); err != nil {
		t.Fatal(err)
	}

	client.From("/boards").ActingAs(&owner).Post("/boards", url.Values{
		"name":            {"Papan Tim"},
		"organization_id": {fmt.Sprint(organization.ID)},
	}).AssertRedirectContains("/boards/")

	board, err := model.Query[models.Board]().WhereEq("organization_id", organization.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	columns, err := model.Query[models.BoardColumn]().
		WhereEq("board_id", board.ID).
		OrderBy("position").
		Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	return board, columns, organization
}
