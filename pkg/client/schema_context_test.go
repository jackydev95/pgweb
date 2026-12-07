package client

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestBuildSchemaContext(t *testing.T) {
	colRes := &Result{
		Rows: []Row{
			{"public", "users", "BASE TABLE", int64(42), "id", "bigint", false, "nextval('users_id_seq')", true},
			{"public", "users", "BASE TABLE", int64(42), "email", "text", false, "", false},
			{"public", "orders", "BASE TABLE", int64(120), "id", "bigint", false, "", true},
			{"public", "orders", "BASE TABLE", int64(120), "user_id", "bigint", false, "", false},
		},
	}

	fkRes := &Result{
		Rows: []Row{
			{"public", "orders", "user_id", "public", "users", "id", "orders_user_id_fkey"},
		},
	}

	idxRes := &Result{
		Rows: []Row{
			{"public", "users", "users_pkey", "CREATE UNIQUE INDEX users_pkey ON public.users USING btree (id)"},
		},
	}

	ctx := buildSchemaContext("PostgreSQL 16.4", colRes, fkRes, idxRes)
	require.NotNil(t, ctx)
	assert.Equal(t, "PostgreSQL 16.4", ctx.ServerVersion)
	require.Len(t, ctx.Tables, 2)

	assert.Equal(t, "orders", ctx.Tables[0].Name)
	assert.Equal(t, int64(120), ctx.Tables[0].EstimatedRows)
	require.Len(t, ctx.Tables[0].Columns, 2)

	assert.Equal(t, "users", ctx.Tables[1].Name)
	assert.Equal(t, int64(42), ctx.Tables[1].EstimatedRows)
	require.Len(t, ctx.Tables[1].Columns, 2)
	assert.True(t, ctx.Tables[1].Columns[0].PrimaryKey)
	assert.False(t, ctx.Tables[1].Columns[1].PrimaryKey)
	require.Len(t, ctx.Tables[1].Indexes, 1)
	assert.Equal(t, "users_pkey", ctx.Tables[1].Indexes[0].Name)

	require.Len(t, ctx.ForeignKeys, 1)
	assert.Equal(t, "orders", ctx.ForeignKeys[0].SourceTable)
	assert.Equal(t, "users", ctx.ForeignKeys[0].TargetTable)
	assert.Equal(t, "user_id", ctx.ForeignKeys[0].SourceColumn)
	assert.Equal(t, "id", ctx.ForeignKeys[0].TargetColumn)
}
