package routes

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/boards"
	"app/handlers/cardassignees"
	"app/handlers/cardcomments"
	"app/handlers/cardcompletions"
	"app/handlers/carddependencies"
	"app/handlers/cardmoves"
	"app/handlers/cards"
	"app/handlers/columns"
	"app/handlers/home"
	"app/handlers/invitations"
	"app/handlers/notifications"
	"app/handlers/notificationsread"
	"app/handlers/notificationsreadall"
	"app/handlers/organizationinvitations"
	"app/handlers/organizationmembers"
	"app/handlers/organizationroles"
	"app/handlers/organizations"
	"app/handlers/passwords"
	"app/handlers/registrations"
	"app/handlers/sessions"
	"app/handlers/subtasks"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", home.Show)

	route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
		route.Get("/login", sessions.Create).Name("login")
		route.Post("/login", sessions.Store)
		route.Get("/register", registrations.Create).Name("register")
		route.Post("/register", registrations.Store)
	})

	route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Post("/logout", sessions.Destroy).Name("logout")

		route.Get("/boards", boards.Index).Name("boards.index")
		route.Post("/boards", boards.Store)
		route.Get("/boards/{board}", boards.Show).Where("board", routing.UUID).Name("boards.show")
		route.Patch("/boards/{board}", boards.Update).Where("board", routing.UUID)
		route.Delete("/boards/{board}", boards.Destroy).Where("board", routing.UUID)

		route.Post("/boards/{board}/columns", columns.Store).Where("board", routing.UUID)
		route.Patch("/columns/{column}", columns.Update)
		route.Delete("/columns/{column}", columns.Destroy)

		route.Post("/columns/{column}/cards", cards.Store)
		route.Patch("/cards/{card}", cards.Update)
		route.Delete("/cards/{card}", cards.Destroy)
		route.Patch("/cards/{card}/move", cardmoves.Update)

		route.Post("/cards/{card}/completion", cardcompletions.Store)
		route.Delete("/cards/{card}/completion", cardcompletions.Destroy)
		route.Put("/cards/{card}/assignees", cardassignees.Update)
		route.Put("/cards/{card}/dependencies", carddependencies.Update)
		route.Post("/cards/{card}/subtasks", subtasks.Store)
		route.Patch("/subtasks/{subtask}", subtasks.Update)
		route.Delete("/subtasks/{subtask}", subtasks.Destroy)
		route.Post("/cards/{card}/comments", cardcomments.Store)
		route.Delete("/comments/{comment}", cardcomments.Destroy)

		route.Get("/organizations", organizations.Index).Name("organizations.index")
		route.Post("/organizations", organizations.Store)
		route.Get("/organizations/{organization}", organizations.Show).Where("organization", routing.UUID).Name("organizations.show")
		route.Patch("/organizations/{organization}", organizations.Update).Where("organization", routing.UUID)
		route.Delete("/organizations/{organization}", organizations.Destroy).Where("organization", routing.UUID)
		route.Post("/organizations/{organization}/invitations", organizationinvitations.Store).Where("organization", routing.UUID)
		route.Delete("/organizations/{organization}/invitations/{invitation}", organizationinvitations.Destroy).Where("organization", routing.UUID)
		route.Patch("/invitations/{invitation}", invitations.Update)
		route.Post("/organizations/{organization}/roles", organizationroles.Store).Where("organization", routing.UUID)
		route.Patch("/organizations/{organization}/roles/{role}", organizationroles.Update).Where("organization", routing.UUID)
		route.Delete("/organizations/{organization}/roles/{role}", organizationroles.Destroy).Where("organization", routing.UUID)
		route.Put("/organizations/{organization}/members/{member}/role", organizationmembers.Update).Where("organization", routing.UUID)

		route.Get("/notifications", notifications.Index).Name("notifications.index")
		route.Get("/notifications/summary", notifications.Summary)
		route.Patch("/notifications/{notification}", notifications.Update)
		route.Patch("/notifications/{notification}/read", notificationsread.Update)
		route.Post("/notifications/read-all", notificationsreadall.Store)

		route.Get("/settings", passwords.Edit).Name("settings.edit")
		route.Patch("/settings/profile", passwords.UpdateProfile)
		route.Patch("/settings/password", passwords.Update)
	})

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
