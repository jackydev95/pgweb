package client

import (
	"fmt"
	"sort"
	"strconv"
	"strings"
)

const (
	schemaColumnsSQL = `
SELECT
  c.table_schema,
  c.table_name,
  t.table_type,
  COALESCE(GREATEST(pc.reltuples, 0), 0)::bigint AS estimated_rows,
  c.column_name,
  c.data_type,
  c.is_nullable = 'YES' AS is_nullable,
  COALESCE(c.column_default, '') AS column_default,
  EXISTS (
    SELECT 1
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
     AND tc.table_schema = kcu.table_schema
    WHERE tc.constraint_type = 'PRIMARY KEY'
      AND tc.table_schema = c.table_schema
      AND tc.table_name = c.table_name
      AND kcu.column_name = c.column_name
  ) AS is_primary_key
FROM information_schema.columns c
JOIN information_schema.tables t
  ON t.table_schema = c.table_schema
 AND t.table_name = c.table_name
LEFT JOIN pg_namespace pn ON pn.nspname = c.table_schema
LEFT JOIN pg_class pc ON pc.relnamespace = pn.oid AND pc.relname = c.table_name
WHERE c.table_schema NOT IN ('pg_catalog', 'information_schema')
ORDER BY c.table_schema, c.table_name, c.ordinal_position
`

	schemaForeignKeysSQL = `
SELECT
  src_ns.nspname AS source_schema,
  src_cls.relname AS source_table,
  src_att.attname AS source_column,
  tgt_ns.nspname AS target_schema,
  tgt_cls.relname AS target_table,
  tgt_att.attname AS target_column,
  con.conname AS constraint_name
FROM pg_constraint con
JOIN pg_class src_cls ON src_cls.oid = con.conrelid
JOIN pg_namespace src_ns ON src_ns.oid = src_cls.relnamespace
JOIN pg_class tgt_cls ON tgt_cls.oid = con.confrelid
JOIN pg_namespace tgt_ns ON tgt_ns.oid = tgt_cls.relnamespace
JOIN LATERAL unnest(con.conkey, con.confkey) WITH ORDINALITY AS cols(src_attnum, tgt_attnum, ord) ON true
JOIN pg_attribute src_att ON src_att.attrelid = con.conrelid AND src_att.attnum = cols.src_attnum
JOIN pg_attribute tgt_att ON tgt_att.attrelid = con.confrelid AND tgt_att.attnum = cols.tgt_attnum
WHERE con.contype = 'f'
  AND src_ns.nspname NOT IN ('pg_catalog', 'information_schema')
ORDER BY src_ns.nspname, src_cls.relname, con.conname, cols.ord
`

	schemaIndexesSQL = `
SELECT
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY schemaname, tablename, indexname
`
)

type SchemaColumn struct {
	Name       string `json:"name"`
	Type       string `json:"type"`
	Nullable   bool   `json:"nullable"`
	Default    string `json:"default,omitempty"`
	PrimaryKey bool   `json:"pk"`
}

type SchemaIndex struct {
	Name       string `json:"name"`
	Definition string `json:"definition"`
}

type SchemaTable struct {
	Schema        string         `json:"schema"`
	Name          string         `json:"name"`
	Type          string         `json:"type"`
	EstimatedRows int64          `json:"estimated_rows"`
	Columns       []SchemaColumn `json:"columns"`
	Indexes       []SchemaIndex  `json:"indexes,omitempty"`
}

type SchemaForeignKey struct {
	SourceSchema string `json:"source_schema"`
	SourceTable  string `json:"source_table"`
	SourceColumn string `json:"source_column"`
	TargetSchema string `json:"target_schema"`
	TargetTable  string `json:"target_table"`
	TargetColumn string `json:"target_column"`
	Constraint   string `json:"constraint"`
}

type SchemaContext struct {
	ServerVersion string             `json:"server_version"`
	Tables        []SchemaTable      `json:"tables"`
	ForeignKeys   []SchemaForeignKey `json:"foreign_keys"`
}

// SchemaContext introspects tables, columns, primary keys, foreign keys, and indexes
// for AI assistance and schema-aware SQL autocompletion.
func (client *Client) SchemaContext() (*SchemaContext, error) {
	colRes, err := client.query(schemaColumnsSQL)
	if err != nil {
		return nil, err
	}

	fkRes, _ := client.query(schemaForeignKeysSQL)
	idxRes, _ := client.query(schemaIndexesSQL)

	return buildSchemaContext(client.ServerVersionInfo(), colRes, fkRes, idxRes), nil
}

func buildSchemaContext(serverVersion string, colRes, fkRes, idxRes *Result) *SchemaContext {
	ctx := &SchemaContext{
		ServerVersion: serverVersion,
		Tables:        []SchemaTable{},
		ForeignKeys:   []SchemaForeignKey{},
	}

	tableMap := map[string]*SchemaTable{}
	tableOrder := []string{}

	if colRes != nil {
		for _, row := range colRes.Rows {
			if len(row) < 9 {
				continue
			}

			schema := rowString(row[0])
			tableName := rowString(row[1])
			tableType := rowString(row[2])
			estRows := rowInt64(row[3])
			colName := rowString(row[4])
			dataType := rowString(row[5])
			nullable := rowBool(row[6])
			colDefault := rowString(row[7])
			isPK := rowBool(row[8])

			key := schema + "." + tableName
			tbl, ok := tableMap[key]
			if !ok {
				tbl = &SchemaTable{
					Schema:        schema,
					Name:          tableName,
					Type:          tableType,
					EstimatedRows: estRows,
					Columns:       []SchemaColumn{},
				}
				tableMap[key] = tbl
				tableOrder = append(tableOrder, key)
			}

			tbl.Columns = append(tbl.Columns, SchemaColumn{
				Name:       colName,
				Type:       dataType,
				Nullable:   nullable,
				Default:    colDefault,
				PrimaryKey: isPK,
			})
		}
	}

	if idxRes != nil {
		for _, row := range idxRes.Rows {
			if len(row) < 4 {
				continue
			}
			key := rowString(row[0]) + "." + rowString(row[1])
			if tbl, ok := tableMap[key]; ok {
				tbl.Indexes = append(tbl.Indexes, SchemaIndex{
					Name:       rowString(row[2]),
					Definition: rowString(row[3]),
				})
			}
		}
	}

	sort.Strings(tableOrder)
	for _, key := range tableOrder {
		ctx.Tables = append(ctx.Tables, *tableMap[key])
	}

	if fkRes != nil {
		for _, row := range fkRes.Rows {
			if len(row) < 7 {
				continue
			}
			ctx.ForeignKeys = append(ctx.ForeignKeys, SchemaForeignKey{
				SourceSchema: rowString(row[0]),
				SourceTable:  rowString(row[1]),
				SourceColumn: rowString(row[2]),
				TargetSchema: rowString(row[3]),
				TargetTable:  rowString(row[4]),
				TargetColumn: rowString(row[5]),
				Constraint:   rowString(row[6]),
			})
		}
	}

	return ctx
}

func rowString(v interface{}) string {
	if v == nil {
		return ""
	}
	switch val := v.(type) {
	case string:
		return val
	case []byte:
		return string(val)
	default:
		return fmt.Sprint(val)
	}
}

func rowInt64(v interface{}) int64 {
	if v == nil {
		return 0
	}
	switch val := v.(type) {
	case int64:
		return val
	case int:
		return int64(val)
	case float64:
		return int64(val)
	case string:
		n, _ := strconv.ParseInt(strings.TrimSpace(val), 10, 64)
		return n
	default:
		n, _ := strconv.ParseInt(strings.TrimSpace(fmt.Sprint(val)), 10, 64)
		return n
	}
}

func rowBool(v interface{}) bool {
	if v == nil {
		return false
	}
	switch val := v.(type) {
	case bool:
		return val
	case string:
		lower := strings.ToLower(strings.TrimSpace(val))
		return lower == "true" || lower == "t" || lower == "yes" || lower == "1"
	default:
		return rowBool(fmt.Sprint(val))
	}
}
