package main

import (
	"context"
	"log"

	laravel "go.laravel.com"
	"github.com/awslabs/aws-lambda-go-api-proxy/httpadapter"
	"github.com/aws/aws-lambda-go/lambda"

	"app/bootstrap"
)

func main() {
	app, err := laravel.New(bootstrap.Options())
	if err != nil {
		log.Fatal(err)
	}
	defer app.Close()

	adapter := httpadapter.New(app)
	lambda.Start(adapter.Proxy)
	_ = context.Background()
}
