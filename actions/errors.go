package actions

import (
	"go.laravel.com/validation"
	"go.laravel.com/web"
)

func invalidInput(field, message string) error {
	return &web.InputError{
		Fields: validation.Errors{{Field: field, Messages: []string{message}}},
	}
}
