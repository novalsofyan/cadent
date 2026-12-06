package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestUsersCanCreateABoardWithDefaultColumns(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).Post("/boards", url.Values{"name": {"Roadmap"}}).
		AssertRedirectContains("/boards/")

	client.AssertDatabaseHas("boards", db.Values{"user_id": user.ID, "name": "Roadmap"})
	client.AssertDatabaseCount("board_columns", 3)
}

func TestTheBoardPageShowsItsColumnsAndCards(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, columns := createBoard(t, client, &user, "Roadmap")
	boardURL := fmt.Sprintf("/boards/%s", board.ID)

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/columns/%d/cards", columns[0].ID), url.Values{
		"title":       {"Tulis dokumentasi"},
		"description": {"Endpoint kanban"},
	}).AssertRedirectBackWithoutErrors()

	client.ActingAs(&user).
		Get(boardURL).
		AssertOK().
		AssertInertia("Boards/Show").
		AssertProp("board.name", "Roadmap").
		AssertProp("board.columns.0.cards.0.title", "Tulis dokumentasi")
}

func TestBoardsUseUUIDv7URLs(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, _ := createBoard(t, client, &user, "Roadmap")

	id := board.ID.String()
	if len(id) != 36 || id[14] != '7' {
		t.Fatalf("expected a UUIDv7 board key, got %q", id)
	}

	client.ActingAs(&user).Get("/boards/1").AssertNotFound()
	client.ActingAs(&user).Get("/boards/" + id).AssertOK()
}

func TestUsersCannotOpenAnotherUsersBoard(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	other := client.Create(factories.User)
	board, _ := createBoard(t, client, &owner, "Private")

	client.ActingAs(&other).Get(fmt.Sprintf("/boards/%s", board.ID)).AssertNotFound()
}

func TestUsersCanMoveACardToAnotherColumn(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	board, columns := createBoard(t, client, &user, "Roadmap")
	boardURL := fmt.Sprintf("/boards/%s", board.ID)

	client.From(boardURL).ActingAs(&user).Post(fmt.Sprintf("/columns/%d/cards", columns[0].ID), url.Values{
		"title": {"Rilis versi pertama"},
	}).AssertRedirectBackWithoutErrors()

	card, err := model.Query[models.Card]().First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	client.From(boardURL).ActingAs(&user).
		Patch(fmt.Sprintf("/cards/%d/move", card.ID), url.Values{
			"column_id": {fmt.Sprint(columns[2].ID)},
			"position":  {"0"},
		}).
		AssertRedirectBackWithoutErrors()

	client.AssertDatabaseHas("cards", db.Values{"id": card.ID, "board_column_id": columns[2].ID, "position": 0})
}

func createBoard(t *testing.T, client *laraveltest.Client, user *models.User, name string) (models.Board, []models.BoardColumn) {
	t.Helper()

	client.ActingAs(user).Post("/boards", url.Values{"name": {name}}).AssertRedirectContains("/boards/")

	board, err := model.Query[models.Board]().WhereEq("user_id", user.ID).First(client.Context())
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

	return board, columns
}
