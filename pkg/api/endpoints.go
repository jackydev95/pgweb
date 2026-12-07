package api

import (
	"fmt"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/sosedoff/pgweb/pkg/client"
	"github.com/sosedoff/pgweb/pkg/command"
)

type APIEndpointDoc struct {
	Method      string `json:"method"`
	Path        string `json:"path"`
	Category    string `json:"category"`
	Description string `json:"description"`
	Params      string `json:"params,omitempty"`
	SafeAutoRun bool   `json:"safe_auto_run"`
}

type TableAPIDoc struct {
	Schema     string `json:"schema"`
	Table      string `json:"table"`
	Type       string `json:"type"`
	Rows       string `json:"rows_path"`
	Info       string `json:"info_path"`
	SchemaPath string `json:"schema_path"`
}

func buildEndpointsCatalog(hasLocalQueries, hasSessions bool) []APIEndpointDoc {
	list := []APIEndpointDoc{
		// Localhost & Connection
		{Method: "GET", Path: "/api/discover_localhost", Category: "Localhost", Description: "Quét tất cả cổng PostgreSQL trên localhost (5432-5436) và liệt kê các database", Params: "host, port, user", SafeAutoRun: true},
		{Method: "POST", Path: "/api/connect_localhost", Category: "Localhost", Description: "Tự động kết nối tới PostgreSQL localhost", Params: "host, port, user, password, db, sslmode", SafeAutoRun: false},
		{Method: "POST", Path: "/api/localhost_create_database", Category: "Localhost", Description: "Tạo database mới trực tiếp trên PostgreSQL localhost", Params: "host, port, user, password, name, encoding, template, owner", SafeAutoRun: false},
		{Method: "POST", Path: "/api/connect", Category: "Localhost", Description: "Kết nối PostgreSQL bằng URL, bookmark hoặc SSH tunnel", Params: "url | bookmark_id, ssh_*", SafeAutoRun: false},
		{Method: "POST", Path: "/api/disconnect", Category: "Localhost", Description: "Ngắt kết nối database hiện tại", SafeAutoRun: false},
		{Method: "GET", Path: "/api/connection", Category: "Localhost", Description: "Lấy thông tin kết nối hiện tại (host, user, database)", SafeAutoRun: true},
		{Method: "GET", Path: "/api/info", Category: "Localhost", Description: "Thông tin phiên bản ứng dụng và các tính năng đang bật", SafeAutoRun: true},
		{Method: "GET", Path: "/api/bookmarks", Category: "Localhost", Description: "Danh sách connection bookmarks đã lưu", SafeAutoRun: true},

		// Databases & Schema
		{Method: "GET", Path: "/api/databases", Category: "Databases", Description: "Liệt kê toàn bộ databases trên PostgreSQL server", SafeAutoRun: true},
		{Method: "POST", Path: "/api/databases", Category: "Databases", Description: "Tạo database mới trên server đang kết nối", Params: "name, encoding, template, owner", SafeAutoRun: false},
		{Method: "POST", Path: "/api/switchdb", Category: "Databases", Description: "Chuyển sang database khác trên cùng server", Params: "db", SafeAutoRun: false},
		{Method: "GET", Path: "/api/schemas", Category: "Databases", Description: "Liệt kê tất cả schemas trong database hiện tại", SafeAutoRun: true},
		{Method: "GET", Path: "/api/objects", Category: "Databases", Description: "Liệt kê tables, views, materialized views, functions, sequences", SafeAutoRun: true},
		{Method: "GET", Path: "/api/schema_context", Category: "Databases", Description: "Lấy toàn bộ metadata schema (bảng, cột, PK, FK, index) cho AI & Autocomplete", SafeAutoRun: true},
		{Method: "GET", Path: "/api/tables_stats", Category: "Databases", Description: "Thống kê kích thước và số dòng các bảng", SafeAutoRun: true},
		{Method: "GET", Path: "/api/server_settings", Category: "Databases", Description: "Xem cấu hình PostgreSQL server (pg_settings)", SafeAutoRun: true},
		{Method: "GET", Path: "/api/activity", Category: "Databases", Description: "Danh sách các query và session đang chạy (pg_stat_activity)", SafeAutoRun: true},

		// Tables & Objects
		{Method: "GET", Path: "/api/tables/:table", Category: "Tables", Description: "Cấu trúc cột của bảng hoặc view", Params: "type=table|view|materialized_view", SafeAutoRun: true},
		{Method: "GET", Path: "/api/tables/:table/rows", Category: "Tables", Description: "Đọc dữ liệu phân trang, lọc và sắp xếp của bảng", Params: "limit, offset, sort_column, sort_order", SafeAutoRun: true},
		{Method: "GET", Path: "/api/tables/:table/info", Category: "Tables", Description: "Dung lượng data, index và ước lượng số dòng của bảng", SafeAutoRun: true},
		{Method: "GET", Path: "/api/tables/:table/indexes", Category: "Tables", Description: "Danh sách index của bảng", SafeAutoRun: true},
		{Method: "GET", Path: "/api/tables/:table/constraints", Category: "Tables", Description: "Ràng buộc (PK, FK, UNIQUE, CHECK) của bảng", SafeAutoRun: true},
		{Method: "GET", Path: "/api/functions/:id", Category: "Tables", Description: "Xem định nghĩa SQL của function", SafeAutoRun: true},

		// Query & Export
		{Method: "POST", Path: "/api/query", Category: "Query", Description: "Thực thi câu lệnh SQL bất kỳ", Params: "query", SafeAutoRun: false},
		{Method: "POST", Path: "/api/explain", Category: "Query", Description: "Xem Execution Plan (EXPLAIN) cho câu SQL", Params: "query", SafeAutoRun: false},
		{Method: "POST", Path: "/api/analyze", Category: "Query", Description: "Chạy EXPLAIN ANALYZE đo hiệu năng thực tế", Params: "query", SafeAutoRun: false},
		{Method: "GET", Path: "/api/history", Category: "Query", Description: "Lịch sử các câu SQL đã chạy trong phiên", SafeAutoRun: true},
		{Method: "GET", Path: "/api/export", Category: "Query", Description: "Xuất dữ liệu kết quả sang JSON, CSV hoặc XML", Params: "query, format=json|csv|xml", SafeAutoRun: false},
		{Method: "GET", Path: "/api/endpoints", Category: "Query", Description: "Danh mục toàn bộ REST API của PostgreSQL localhost server", SafeAutoRun: true},
	}

	if hasLocalQueries {
		list = append(list,
			APIEndpointDoc{Method: "GET", Path: "/api/local_queries", Category: "Query", Description: "Danh sách local SQL templates đã cấu hình", SafeAutoRun: true},
			APIEndpointDoc{Method: "POST", Path: "/api/local_queries/:id", Category: "Query", Description: "Chạy một local SQL template theo ID", SafeAutoRun: false},
		)
	}
	if hasSessions {
		list = append(list, APIEndpointDoc{Method: "GET", Path: "/api/sessions", Category: "Localhost", Description: "Thông tin các phiên kết nối đang hoạt động", SafeAutoRun: true})
	}

	return list
}

func buildTableAPIDocs(schemaCtx *client.SchemaContext, prefix string) []TableAPIDoc {
	if schemaCtx == nil || len(schemaCtx.Tables) == 0 {
		return []TableAPIDoc{}
	}

	basePrefix := ""
	if prefix != "" {
		basePrefix = "/" + strings.Trim(prefix, "/")
	}

	out := make([]TableAPIDoc, 0, len(schemaCtx.Tables))
	for _, t := range schemaCtx.Tables {
		fullName := t.Name
		if t.Schema != "" && t.Schema != "public" {
			fullName = t.Schema + "." + t.Name
		}
		escaped := url.PathEscape(fullName)
		out = append(out, TableAPIDoc{
			Schema:     t.Schema,
			Table:      fullName,
			Type:       t.Type,
			Rows:       fmt.Sprintf("%s/api/tables/%s/rows?limit=50", basePrefix, escaped),
			Info:       fmt.Sprintf("%s/api/tables/%s/info", basePrefix, escaped),
			SchemaPath: fmt.Sprintf("%s/api/tables/%s", basePrefix, escaped),
		})
	}
	return out
}

// GetEndpoints returns all available REST APIs for the local Pgweb / PostgreSQL server.
func GetEndpoints(c *gin.Context) {
	scheme := "http"
	if c.Request.TLS != nil {
		scheme = "https"
	}
	host := c.Request.Host
	if host == "" {
		host = fmt.Sprintf("%s:%d", command.Opts.HTTPHost, command.Opts.HTTPPort)
	}
	baseURL := fmt.Sprintf("%s://%s", scheme, host)
	if command.Opts.Prefix != "" {
		baseURL += "/" + strings.Trim(command.Opts.Prefix, "/")
	}

	conn := DB(c)
	connected := conn != nil
	currentDB := ""
	serverVersion := ""
	var tableDocs []TableAPIDoc

	if conn != nil {
		if parsed, err := url.Parse(conn.ConnectionString); err == nil {
			currentDB = strings.TrimPrefix(parsed.Path, "/")
		}
		if currentDB == "" {
			if infoRes, err := conn.Info(); err == nil {
				if formatted := infoRes.Format(); len(formatted) > 0 {
					if dbVal, ok := formatted[0]["current_database"].(string); ok {
						currentDB = dbVal
					}
				}
			}
		}
		serverVersion = conn.ServerVersionInfo()
		if sc, err := conn.SchemaContext(); err == nil {
			tableDocs = buildTableAPIDocs(sc, command.Opts.Prefix)
		}
	}

	if tableDocs == nil {
		tableDocs = []TableAPIDoc{}
	}

	endpoints := buildEndpointsCatalog(QueryStore != nil, command.Opts.Sessions)

	successResponse(c, gin.H{
		"base_url":        baseURL,
		"connected":       connected,
		"current_db":      currentDB,
		"server_version":  serverVersion,
		"endpoints":       endpoints,
		"table_endpoints": tableDocs,
	})
}
