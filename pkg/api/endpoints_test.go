package api

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/sosedoff/pgweb/pkg/client"
)

func TestBuildEndpointsCatalog(t *testing.T) {
	docs := buildEndpointsCatalog(true, true)
	require.Greater(t, len(docs), 20)

	paths := map[string]bool{}
	for _, d := range docs {
		paths[d.Method+" "+d.Path] = true
	}

	assert.True(t, paths["GET /api/discover_localhost"])
	assert.True(t, paths["POST /api/databases"])
	assert.True(t, paths["GET /api/schema_context"])
	assert.True(t, paths["GET /api/endpoints"])
	assert.True(t, paths["GET /api/local_queries"])
	assert.True(t, paths["GET /api/sessions"])
}

func TestBuildTableAPIDocs(t *testing.T) {
	sc := &client.SchemaContext{
		Tables: []client.SchemaTable{
			{Schema: "public", Name: "users", Type: "BASE TABLE"},
			{Schema: "analytics", Name: "events", Type: "BASE TABLE"},
		},
	}

	out := buildTableAPIDocs(sc, "")
	require.Len(t, out, 2)
	assert.Equal(t, "users", out[0].Table)
	assert.Equal(t, "/api/tables/users/rows?limit=50", out[0].Rows)
	assert.Equal(t, "analytics.events", out[1].Table)
	assert.Equal(t, "/api/tables/analytics.events/info", out[1].Info)
}
