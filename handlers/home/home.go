package home

import (
	"go.laravel.com/auth"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	if auth.Check(r) {
		return web.RedirectRoute("boards.index")
	}

	return web.RedirectRoute("login")
}
