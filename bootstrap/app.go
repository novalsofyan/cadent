package bootstrap

import (
	"uuid"

	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/postgres"
	"go.laravel.com/head"
	"go.laravel.com/inertia"
	"go.laravel.com/middleware"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/commands"
	"app/database/migrations"
	"app/database/schema"
	"app/jobs"
	"app/listeners"
	"app/models"
	"app/resources"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:      routes.Web,
			API:      routes.API,
			Channels: routes.Channels,
			Health:   "/up",
		},
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Replace(middleware.TrustHosts{Hosts: []string{"*"}})
			m.Proxies = []string{"*"}
			m.Web.Append(auth.Session[models.User]{})

			m.Web.Append(inertia.Middleware{
				Share:          share,
				ErrorPage:      "Error",
				EncryptHistory: true,
			})
		},
		Views: resources.Views,

		Head: head.Config{
			Defaults: head.Head{
				TitleTemplate: "%s - Cadent",
				SiteName:      "Cadent",
			},
		},

		Drivers:    []db.Driver{postgres.Driver},
		Migrations: migrations.All,
		Schema:     schema.Dumps,

		Commands:  commands.All,
		Schedule:  commands.Schedule,
		Listeners: listeners.All,
		Jobs:      jobs.All,

		Services: laravel.BuildServices(services.New),
	}
}

func share(r *web.Request) (inertia.Props, error) {
	props := inertia.Props{
		"name":      config.From(r).App.Name,
		"status":    r.Session().Get("status"),
		"auth.user": models.CurrentUser(r),
	}

	user := models.CurrentUser(r)
	if user == nil {
		return props, nil
	}

	notifications, err := model.Query[models.Notification]().
		WhereEq("user_id", user.ID).
		OrderByDesc("created_at").
		OrderByDesc("id").
		Limit(8).
		Get(r)
	if err != nil {
		return nil, err
	}

	unread, err := model.Query[models.Notification]().
		WhereEq("user_id", user.ID).
		WhereNull("read_at").
		Count(r)
	if err != nil {
		return nil, err
	}

	organizationIDs, err := db.Table("organization_members").
		WhereEq("user_id", user.ID).
		Pluck[uuid.UUID](r, "organization_id")
	if err != nil {
		return nil, err
	}

	organizations, err := model.Query[models.Organization]().
		WhereIn("id", organizationIDs).
		OrderBy("name").
		Get(r)
	if err != nil {
		return nil, err
	}

	props["notifications"] = inertia.Props{
		"items":  notifications,
		"unread": unread,
	}
	props["organizations"] = organizations

	return props, nil
}
