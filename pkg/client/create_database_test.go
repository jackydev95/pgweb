package client

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestBuildCreateDatabaseSQL(t *testing.T) {
	sql, err := buildCreateDatabaseSQL(CreateDatabaseOptions{
		Name: "my_app_db",
	})
	require.NoError(t, err)
	assert.Equal(t, `CREATE DATABASE "my_app_db"`, sql)

	sqlFull, err := buildCreateDatabaseSQL(CreateDatabaseOptions{
		Name:     "analytics-2026",
		Owner:    "postgres",
		Encoding: "UTF8",
		Template: "template0",
	})
	require.NoError(t, err)
	assert.Equal(t, `CREATE DATABASE "analytics-2026" OWNER "postgres" ENCODING 'UTF8' TEMPLATE "template0"`, sqlFull)

	_, err = buildCreateDatabaseSQL(CreateDatabaseOptions{Name: ""})
	assert.Error(t, err)

	_, err = buildCreateDatabaseSQL(CreateDatabaseOptions{Name: "valid", Encoding: "UTF8; DROP TABLE users"})
	assert.Error(t, err)
}
