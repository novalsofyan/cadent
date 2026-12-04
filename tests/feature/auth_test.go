package feature_test

import (
	"net/url"
	"testing"

	"go.laravel.com/db"

	"app/database/factories"
	"app/tests"
)

func TestGuestsAreRedirectedToLogin(t *testing.T) {
	client := tests.New(t)

	client.Get("/boards").AssertRedirect("/login")
}

func TestUsersCanRegisterAndAreLoggedIn(t *testing.T) {
	client := tests.New(t)

	client.Post("/register", url.Values{
		"name":                  {"Budi"},
		"email":                 {"Budi@Example.com"},
		"password":              {"secret-password"},
		"password_confirmation": {"secret-password"},
	}).
		AssertRedirect("/boards").
		AssertAuthenticated()

	client.AssertDatabaseHas("users", db.Values{"name": "Budi", "email": "budi@example.com"})
}

func TestUsersCannotRegisterWithAnExistingEmail(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.From("/register").Post("/register", url.Values{
		"name":                  {"Budi"},
		"email":                 {user.Email},
		"password":              {"secret-password"},
		"password_confirmation": {"secret-password"},
	}).
		AssertRedirectBackWithErrors("email").
		AssertGuest()
}

func TestUsersCanLogInWithTheirPassword(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Post("/login", url.Values{
		"email":    {user.Email},
		"password": {"password"},
	}).
		AssertRedirect("/boards").
		AssertAuthenticatedAs(&user)
}

func TestUsersCannotLogInWithAWrongPassword(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.From("/login").Post("/login", url.Values{
		"email":    {user.Email},
		"password": {"wrong-password"},
	}).
		AssertRedirectBackWithErrors("email").
		AssertGuest()
}

func TestUsersCanLogOut(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Post("/login", url.Values{
		"email":    {user.Email},
		"password": {"password"},
	}).AssertAuthenticatedAs(&user)

	client.Post("/logout", nil).AssertRedirect("/login").AssertGuest()
}
