package feature_test

import (
	"testing"

	"app/database/factories"
	"app/tests"
)

func TestTheHomePageRedirectsGuestsToLogin(t *testing.T) {
	client := tests.New(t)

	client.Get("/").AssertRedirect("/login")
}

func TestTheHomePageRedirectsUsersToTheirBoards(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).Get("/").AssertRedirect("/boards")
}
