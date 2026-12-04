package main

import (
	"embed"
	"io/fs"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"

	"github.com/aws/aws-lambda-go/lambda"
	"github.com/awslabs/aws-lambda-go-api-proxy/httpadapter"
	laravel "go.laravel.com"

	"app/bootstrap"
)

//go:embed vite
var viteFiles embed.FS

func main() {
	useEmbeddedViteBuild()

	app, err := laravel.New(bootstrap.Options())
	if err != nil {
		log.Fatal(err)
	}
	defer app.Close()

	appURL, _ := url.Parse(os.Getenv("APP_URL"))
	if appURL != nil && appURL.Host != "" {
		os.Setenv("GO_API_HOST", appURL.Scheme+"://"+appURL.Host)
	}

	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Netlify's Lambda event carries no source IP, so Laravel treats the
		// request as an untrusted proxy and drops every X-Forwarded-* header.
		// Give it a trusted loopback peer, then pass the real client details.
		r.RemoteAddr = "127.0.0.1"
		if clientIP := r.Header.Get("X-Nf-Client-Connection-Ip"); clientIP != "" {
			r.Header.Set("X-Forwarded-For", clientIP)
		}
		if appURL != nil {
			if r.Header.Get("X-Forwarded-Proto") == "" && appURL.Scheme != "" {
				r.Header.Set("X-Forwarded-Proto", appURL.Scheme)
			}
			if r.Header.Get("X-Forwarded-Host") == "" && appURL.Host != "" {
				r.Header.Set("X-Forwarded-Host", appURL.Host)
			}
		}
		app.ServeHTTP(w, r)
	})

	adapter := httpadapter.New(handler)
	lambda.Start(adapter.Proxy)
}

// useEmbeddedViteBuild writes the build manifest bundled into the function to
// a writable directory and points the app at it. Netlify's function bundle is
// a single binary, so public/build isn't on disk at runtime.
func useEmbeddedViteBuild() {
	manifest, err := fs.ReadFile(viteFiles, "vite/manifest.json")
	if err != nil {
		return
	}

	dir, err := os.MkdirTemp("", "cadent")
	if err != nil {
		return
	}

	buildDir := filepath.Join(dir, "public", "build")
	if err := os.MkdirAll(buildDir, 0o755); err != nil {
		return
	}
	if err := os.WriteFile(filepath.Join(buildDir, "manifest.json"), manifest, 0o644); err != nil {
		return
	}

	os.Setenv("APP_BASE_PATH", dir)
}
