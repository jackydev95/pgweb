package client

import (
	"errors"
	"fmt"
	"regexp"
	"strings"

	"github.com/lib/pq"
)

type CreateDatabaseOptions struct {
	Name     string `json:"name" form:"name"`
	Owner    string `json:"owner" form:"owner"`
	Encoding string `json:"encoding" form:"encoding"`
	Template string `json:"template" form:"template"`
}

var (
	reValidEncoding = regexp.MustCompile(`^[A-Za-z0-9_-]{1,32}$`)
)

func buildCreateDatabaseSQL(opts CreateDatabaseOptions) (string, error) {
	name := strings.TrimSpace(opts.Name)
	if name == "" {
		return "", errors.New("database name is required")
	}
	if len(name) > 63 {
		return "", errors.New("database name must be 63 characters or fewer")
	}
	if strings.ContainsRune(name, '\x00') {
		return "", errors.New("database name contains invalid characters")
	}

	parts := []string{
		fmt.Sprintf("CREATE DATABASE %s", pq.QuoteIdentifier(name)),
	}

	if owner := strings.TrimSpace(opts.Owner); owner != "" {
		if strings.ContainsRune(owner, '\x00') || len(owner) > 63 {
			return "", errors.New("invalid database owner")
		}
		parts = append(parts, fmt.Sprintf("OWNER %s", pq.QuoteIdentifier(owner)))
	}

	if enc := strings.TrimSpace(opts.Encoding); enc != "" {
		if !reValidEncoding.MatchString(enc) {
			return "", errors.New("invalid database encoding")
		}
		parts = append(parts, fmt.Sprintf("ENCODING %s", pq.QuoteLiteral(enc)))
	}

	if tpl := strings.TrimSpace(opts.Template); tpl != "" {
		if strings.ContainsRune(tpl, '\x00') || len(tpl) > 63 {
			return "", errors.New("invalid database template")
		}
		parts = append(parts, fmt.Sprintf("TEMPLATE %s", pq.QuoteIdentifier(tpl)))
	}

	return strings.Join(parts, " "), nil
}

// CreateDatabase creates a new database on the connected PostgreSQL server.
func (client *Client) CreateDatabase(opts CreateDatabaseOptions) error {
	sql, err := buildCreateDatabaseSQL(opts)
	if err != nil {
		return err
	}
	_, err = client.exec(sql)
	return err
}
