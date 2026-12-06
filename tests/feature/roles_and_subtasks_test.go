package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestSoloBoardsAutoAssignNewCardsToTheOwner(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, columns := createBoard(t, client, &user, "Pribadi")

	card := createCard(t, client, &user, fmt.Sprintf("/boards/%s", board.ID), columns[0].ID, "Tugas sendiri")

	client.AssertDatabaseHas("card_assignees", db.Values{"card_id": card.ID, "user_id": user.ID})
}

func TestSharedBoardsAutoAssignTheCreatorAndRequireAnAssignee(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	member := client.Create(factories.User)
	board, columns, _ := sharedBoard(t, client, owner, member)
	boardURL := fmt.Sprintf("/boards/%s", board.ID)

	card := createCard(t, client, &owner, boardURL, columns[0].ID, "Tugas bersama")

	client.AssertDatabaseHas("card_assignees", db.Values{"card_id": card.ID, "user_id": owner.ID})

	client.From(boardURL).ActingAs(&owner).Put(fmt.Sprintf("/cards/%d/assignees", card.ID), url.Values{}).
		AssertRedirectBackWithErrors("user_ids")

	client.From(boardURL).ActingAs(&owner).Put(fmt.Sprintf("/cards/%d/assignees", card.ID), url.Values{
		"user_ids[0]": {fmt.Sprint(member.ID)},
	}).AssertRedirectBackWithoutErrors()

	client.AssertDatabaseHas("card_assignees", db.Values{"card_id": card.ID, "user_id": member.ID})
}

func TestCardsCannotBeCompletedUntilEverySubtaskIsDone(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, columns := createBoard(t, client, &user, "Roadmap")
	boardURL := fmt.Sprintf("/boards/%s", board.ID)
	card := createCard(t, client, &user, boardURL, columns[0].ID, "Rilis")

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/cards/%d/subtasks", card.ID), url.Values{
		"title": {"Tulis catatan rilis"},
	}).AssertRedirectBackWithoutErrors()

	subtask, err := model.Query[models.Subtask]().WhereEq("card_id", card.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&user).
		Get(boardURL).
		AssertOK().
		AssertInertia("Boards/Show").
		AssertProp("board.columns.0.cards.0.subtasks.0.title", "Tulis catatan rilis")

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/cards/%d/completion", card.ID), nil).
		AssertRedirectBackWithErrors("completed_at")

	client.From(boardURL).ActingAs(&user).Patch(fmt.Sprintf("/subtasks/%d", subtask.ID), url.Values{
		"title":     {subtask.Title},
		"completed": {"1"},
	}).AssertRedirectBackWithoutErrors()

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/cards/%d/completion", card.ID), nil).
		AssertRedirectBackWithoutErrors()
}

func TestSubtasksCanBeToggledBackToIncomplete(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, columns := createBoard(t, client, &user, "Roadmap")
	boardURL := fmt.Sprintf("/boards/%s", board.ID)
	card := createCard(t, client, &user, boardURL, columns[0].ID, "Rilis")

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/cards/%d/subtasks", card.ID), url.Values{
		"title": {"Tulis catatan rilis"},
	}).AssertRedirectBackWithoutErrors()

	subtask, err := model.Query[models.Subtask]().WhereEq("card_id", card.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.From(boardURL).ActingAs(&user).Patch(fmt.Sprintf("/subtasks/%d", subtask.ID), url.Values{
		"title":     {subtask.Title},
		"completed": {"1"},
	}).AssertRedirectBackWithoutErrors()
	client.AssertDatabaseMissing("subtasks", db.Values{"id": subtask.ID, "completed_at": nil})

	client.From(boardURL).ActingAs(&user).Patch(fmt.Sprintf("/subtasks/%d", subtask.ID), url.Values{
		"title":     {subtask.Title},
		"completed": {"0"},
	}).AssertRedirectBackWithoutErrors()
	client.AssertDatabaseHas("subtasks", db.Values{"id": subtask.ID, "completed_at": nil})
}

func TestRolesWithTaskManagementCanMoveCardsAndCompleteSubtasks(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	member := client.Create(factories.User)

	client.ActingAs(&owner).Post("/organizations", url.Values{"name": {"Acme"}}).AssertRedirectContains("/organizations/")

	organization, err := model.Query[models.Organization]().WhereEq("user_id", owner.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if err := model.Attach(client.Context(), &organization, "members", member.ID); err != nil {
		t.Fatal(err)
	}

	organizationURL := fmt.Sprintf("/organizations/%s", organization.ID)
	client.From(organizationURL).ActingAs(&owner).Post(fmt.Sprintf("/organizations/%s/roles", organization.ID), url.Values{
		"name":             {"Editor"},
		"can_manage_tasks": {"1"},
	}).AssertRedirectBackWithoutErrors()

	role, err := model.Query[models.OrganizationRole]().WhereEq("organization_id", organization.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.From(organizationURL).ActingAs(&owner).Put(fmt.Sprintf("/organizations/%s/members/%d/role", organization.ID, member.ID), url.Values{
		"role_id": {fmt.Sprint(role.ID)},
	}).AssertRedirectBackWithoutErrors()

	client.From("/boards").ActingAs(&owner).Post("/boards", url.Values{
		"name":            {"Sprint"},
		"organization_id": {fmt.Sprint(organization.ID)},
	}).AssertRedirectContains("/boards/")

	board, err := model.Query[models.Board]().WhereEq("organization_id", organization.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	columns, err := model.Query[models.BoardColumn]().WhereEq("board_id", board.ID).OrderBy("position").Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	boardURL := fmt.Sprintf("/boards/%s", board.ID)
	card := createCard(t, client, &owner, boardURL, columns[0].ID, "Kerjakan")

	client.From(boardURL).ActingAs(&member).Post(fmt.Sprintf("/cards/%d/subtasks", card.ID), url.Values{
		"title": {"Cek detail"},
	}).AssertRedirectBackWithoutErrors()

	subtask, err := model.Query[models.Subtask]().WhereEq("card_id", card.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.From(boardURL).ActingAs(&member).Patch(fmt.Sprintf("/subtasks/%d", subtask.ID), url.Values{
		"title":     {subtask.Title},
		"completed": {"1"},
	}).AssertRedirectBackWithoutErrors()

	client.From(boardURL).ActingAs(&member).Patch(fmt.Sprintf("/cards/%d/move", card.ID), url.Values{
		"column_id": {fmt.Sprint(columns[1].ID)},
		"position":  {"0"},
	}).AssertRedirectBackWithoutErrors()

	client.AssertDatabaseHas("cards", db.Values{"id": card.ID, "board_column_id": columns[1].ID})
}

func TestOrganizationRolesGrantInviteAssignAndTaskPermissions(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	member := client.Create(factories.User)
	outsider := client.Create(factories.User)

	client.ActingAs(&owner).Post("/organizations", url.Values{"name": {"Acme"}}).AssertRedirectContains("/organizations/")

	organization, err := model.Query[models.Organization]().WhereEq("user_id", owner.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if err := model.Attach(client.Context(), &organization, "members", member.ID); err != nil {
		t.Fatal(err)
	}

	client.From(fmt.Sprintf("/organizations/%s", organization.ID)).ActingAs(&owner).
		Post(fmt.Sprintf("/organizations/%s/roles", organization.ID), url.Values{
			"name":             {"Pengelola"},
			"can_invite":       {"1"},
			"can_assign":       {"1"},
			"can_manage_tasks": {"1"},
		}).AssertRedirectBackWithoutErrors()

	role, err := model.Query[models.OrganizationRole]().WhereEq("organization_id", organization.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.From(fmt.Sprintf("/organizations/%s", organization.ID)).ActingAs(&owner).
		Put(fmt.Sprintf("/organizations/%s/members/%d/role", organization.ID, member.ID), url.Values{
			"role_id": {fmt.Sprint(role.ID)},
		}).AssertRedirectBackWithoutErrors()

	client.From(fmt.Sprintf("/organizations/%s", organization.ID)).ActingAs(&member).
		Post(fmt.Sprintf("/organizations/%s/invitations", organization.ID), url.Values{"email": {outsider.Email}}).
		AssertRedirectBackWithoutErrors()

	client.From("/boards").ActingAs(&owner).Post("/boards", url.Values{
		"name":            {"Sprint"},
		"organization_id": {fmt.Sprint(organization.ID)},
	}).AssertRedirectContains("/boards/")

	board, err := model.Query[models.Board]().WhereEq("organization_id", organization.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	columns, err := model.Query[models.BoardColumn]().WhereEq("board_id", board.ID).OrderBy("position").Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	boardURL := fmt.Sprintf("/boards/%s", board.ID)
	card := createCard(t, client, &owner, boardURL, columns[0].ID, "Kerjakan")

	client.From(boardURL).ActingAs(&member).Put(fmt.Sprintf("/cards/%d/assignees", card.ID), url.Values{
		"user_ids[0]": {fmt.Sprint(member.ID)},
	}).AssertRedirectBackWithoutErrors()

	client.From(boardURL).ActingAs(&member).Post(fmt.Sprintf("/cards/%d/completion", card.ID), nil).
		AssertRedirectBackWithoutErrors()
}

func TestOrganizationOwnersCanUpdateAndDeleteRoles(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)

	client.ActingAs(&owner).Post("/organizations", url.Values{"name": {"Acme"}}).AssertRedirectContains("/organizations/")

	organization, err := model.Query[models.Organization]().WhereEq("user_id", owner.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.From(fmt.Sprintf("/organizations/%s", organization.ID)).ActingAs(&owner).
		Post(fmt.Sprintf("/organizations/%s/roles", organization.ID), url.Values{
			"name":       {"Pengelola"},
			"can_invite": {"1"},
		}).AssertRedirectBackWithoutErrors()

	role, err := model.Query[models.OrganizationRole]().WhereEq("organization_id", organization.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.From(fmt.Sprintf("/organizations/%s", organization.ID)).ActingAs(&owner).
		Patch(fmt.Sprintf("/organizations/%s/roles/%d", organization.ID, role.ID), url.Values{
			"name":             {"Admin"},
			"can_assign":       {"1"},
			"can_manage_tasks": {"1"},
		}).AssertRedirectBackWithoutErrors()

	client.AssertDatabaseHas("organization_roles", db.Values{
		"id":               role.ID,
		"name":             "Admin",
		"can_invite":       false,
		"can_assign":       true,
		"can_manage_tasks": true,
	})

	client.From(fmt.Sprintf("/organizations/%s", organization.ID)).ActingAs(&owner).
		Delete(fmt.Sprintf("/organizations/%s/roles/%d", organization.ID, role.ID)).
		AssertRedirectBackWithoutErrors()

	client.AssertDatabaseMissing("organization_roles", db.Values{"id": role.ID})
}

func TestOrganizationRolesWithoutPermissionCannotInviteOrAssign(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	member := client.Create(factories.User)
	outsider := client.Create(factories.User)

	client.ActingAs(&owner).Post("/organizations", url.Values{"name": {"Acme"}}).AssertRedirectContains("/organizations/")

	organization, err := model.Query[models.Organization]().WhereEq("user_id", owner.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if err := model.Attach(client.Context(), &organization, "members", member.ID); err != nil {
		t.Fatal(err)
	}

	client.From(fmt.Sprintf("/organizations/%s", organization.ID)).ActingAs(&member).
		Post(fmt.Sprintf("/organizations/%s/invitations", organization.ID), url.Values{"email": {outsider.Email}}).
		AssertForbidden()

	client.From(fmt.Sprintf("/organizations/%s", organization.ID)).ActingAs(&member).
		Post(fmt.Sprintf("/organizations/%s/roles", organization.ID), url.Values{"name": {"Admin"}}).
		AssertNotFound()
}
