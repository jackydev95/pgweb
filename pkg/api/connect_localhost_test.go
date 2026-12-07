package api

import (
	"errors"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/sosedoff/pgweb/pkg/client"
)

func TestBuildLocalhostCandidates(t *testing.T) {
	cands := buildLocalhostCandidates("localhost", "5432", "", "", "", "disable", "huanchain")
	require.GreaterOrEqual(t, len(cands), 5)

	assert.Equal(t, "huanchain", cands[0].User)
	assert.Equal(t, "postgres", cands[0].Database)
	assert.Contains(t, cands[0].toURL(), "sslmode=disable")
	assert.Contains(t, cands[0].toURL(), "connect_timeout=2")

	assert.Equal(t, "huanchain", cands[1].User)
	assert.Equal(t, "huanchain", cands[1].Database)

	assert.Equal(t, "postgres", cands[2].User)
	assert.Equal(t, "", cands[2].Password)

	assert.Equal(t, "postgres", cands[3].User)
	assert.Equal(t, "postgres", cands[3].Password)

	withHint := buildLocalhostCandidates("localhost", "5432", "postgres", "", "mydb", "disable", "huanchain")
	require.GreaterOrEqual(t, len(withHint), 3)
	assert.Equal(t, "postgres", withHint[0].User)
	assert.Equal(t, "mydb", withHint[0].Database)
	assert.Equal(t, "postgres", withHint[1].Password)
	assert.Equal(t, "mydb", withHint[1].Database)
}

func TestIsAllowedLocalhost(t *testing.T) {
	assert.True(t, isAllowedLocalhost(""))
	assert.True(t, isAllowedLocalhost("localhost"))
	assert.True(t, isAllowedLocalhost("127.0.0.1"))
	assert.True(t, isAllowedLocalhost("::1"))
	assert.False(t, isAllowedLocalhost("db.production.example.com"))
}

func TestIsPostgresAuthError(t *testing.T) {
	assert.True(t, isPostgresAuthError(client.ErrAuthFailed))
	assert.True(t, isPostgresAuthError(errors.New(`pq: password authentication failed for user "postgres"`)))
	assert.True(t, isPostgresAuthError(errors.New(`pq: role "foo" does not exist`)))
	assert.False(t, isPostgresAuthError(errors.New("EOF")))
	assert.False(t, isPostgresAuthError(errors.New("connection refused")))
	assert.False(t, isPostgresAuthError(nil))
}
