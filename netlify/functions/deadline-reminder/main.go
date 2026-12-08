package main

import (
	"context"
	"log"

	"github.com/aws/aws-lambda-go/lambda"
	laravel "go.laravel.com"

	"app/actions"
	"app/bootstrap"
)

// Netlify has no scheduler process, so this function runs the deadline
// reminder on a cron schedule configured in netlify.toml.
func main() {
	app, err := laravel.New(bootstrap.Options())
	if err != nil {
		log.Fatal(err)
	}
	defer app.Close()

	lambda.Start(func(ctx context.Context) error {
		if err := actions.NotifyDeadlines(app.Context(ctx), 3); err != nil {
			log.Printf("notify deadlines: %v", err)

			return err
		}

		return nil
	})
}
