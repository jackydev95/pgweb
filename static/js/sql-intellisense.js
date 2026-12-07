(function (global) {
  "use strict";

  var SQL_RESERVED = {
    select: true, from: true, where: true, join: true, inner: true, left: true,
    right: true, full: true, outer: true, cross: true, on: true, as: true,
    group: true, order: true, by: true, having: true, limit: true, offset: true,
    union: true, all: true, distinct: true, set: true, values: true, into: true,
    and: true, or: true, not: true, in: true, is: true, null: true, case: true,
    when: true, then: true, else: true, end: true, using: true, returning: true,
    with: true, recursive: true, fetch: true, for: true, update: true, delete: true,
    insert: true, conflict: true, do: true, nothing: true, asc: true, desc: true
  };

  var PG_FUNCTIONS = [
    { value: "COUNT(*)", meta: "aggregate", doc: "Count matching rows" },
    { value: "COUNT(DISTINCT )", meta: "aggregate", doc: "Count unique non-null values" },
    { value: "SUM()", meta: "aggregate", doc: "Sum numeric column" },
    { value: "AVG()", meta: "aggregate", doc: "Average numeric column" },
    { value: "MIN()", meta: "aggregate", doc: "Minimum value" },
    { value: "MAX()", meta: "aggregate", doc: "Maximum value" },
    { value: "COALESCE(, )", meta: "conditional", doc: "Return first non-null expression" },
    { value: "NULLIF(, )", meta: "conditional", doc: "Return NULL if both args are equal" },
    { value: "NOW()", meta: "datetime", doc: "Current timestamp with timezone" },
    { value: "CURRENT_DATE", meta: "datetime", doc: "Current date" },
    { value: "DATE_TRUNC('day', )", meta: "datetime", doc: "Truncate timestamp to day/week/month" },
    { value: "EXTRACT(EPOCH FROM )", meta: "datetime", doc: "Extract date/time field" },
    { value: "AGE(NOW(), )", meta: "datetime", doc: "Interval between timestamps" },
    { value: "ROW_NUMBER() OVER (PARTITION BY  ORDER BY )", meta: "window", doc: "Sequential row number per partition" },
    { value: "RANK() OVER (PARTITION BY  ORDER BY )", meta: "window", doc: "Rank with gaps" },
    { value: "DENSE_RANK() OVER (PARTITION BY  ORDER BY )", meta: "window", doc: "Rank without gaps" },
    { value: "LAG() OVER (ORDER BY )", meta: "window", doc: "Previous row value" },
    { value: "LEAD() OVER (ORDER BY )", meta: "window", doc: "Next row value" },
    { value: "STRING_AGG(, ', ')", meta: "aggregate", doc: "Concatenate strings per group" },
    { value: "ARRAY_AGG()", meta: "aggregate", doc: "Aggregate values into array" },
    { value: "JSONB_AGG()", meta: "jsonb", doc: "Aggregate rows/values into JSONB array" },
    { value: "JSONB_BUILD_OBJECT()", meta: "jsonb", doc: "Construct JSONB object" },
    { value: "PG_SIZE_PRETTY()", meta: "dba", doc: "Format byte count in human-readable units" },
    { value: "PG_TOTAL_RELATION_SIZE()", meta: "dba", doc: "Total disk space used by table + indexes" }
  ];

  var SQL_KEYWORDS = [
    { value: "SELECT ", meta: "keyword", doc: "Retrieve rows from tables or views" },
    { value: "SELECT DISTINCT ", meta: "keyword", doc: "Retrieve unique rows" },
    { value: "FROM ", meta: "keyword", doc: "Specify source table or view" },
    { value: "WHERE ", meta: "keyword", doc: "Filter rows matching a condition" },
    { value: "LEFT JOIN ", meta: "keyword", doc: "Include all rows from left table and matching right rows" },
    { value: "INNER JOIN ", meta: "keyword", doc: "Include only matching rows from both tables" },
    { value: "RIGHT JOIN ", meta: "keyword", doc: "Include all rows from right table" },
    { value: "GROUP BY ", meta: "keyword", doc: "Group rows for aggregate functions" },
    { value: "HAVING ", meta: "keyword", doc: "Filter grouped rows after GROUP BY" },
    { value: "ORDER BY ", meta: "keyword", doc: "Sort query output (ASC / DESC)" },
    { value: "LIMIT 100", meta: "keyword", doc: "Limit number of returned rows" },
    { value: "OFFSET ", meta: "keyword", doc: "Skip N rows before returning results" },
    { value: "ILIKE '%'", meta: "operator", doc: "Case-insensitive pattern match (PostgreSQL)" },
    { value: "IS NULL", meta: "operator", doc: "Match NULL values" },
    { value: "IS NOT NULL", meta: "operator", doc: "Exclude NULL values" },
    { value: "IN ()", meta: "operator", doc: "Match any value in a list or subquery" },
    { value: "BETWEEN  AND ", meta: "operator", doc: "Inclusive range filter" },
    { value: "EXISTS ()", meta: "operator", doc: "Check if subquery returns any rows" },
    { value: "CASE WHEN  THEN  ELSE  END", meta: "expression", doc: "Conditional SQL expression" },
    { value: "WITH cte AS (\n  SELECT *\n)\nSELECT * FROM cte;", meta: "keyword", doc: "Common Table Expression (CTE)" },
    { value: "INSERT INTO ", meta: "write", doc: "Insert new rows into a table" },
    { value: "ON CONFLICT () DO UPDATE SET ", meta: "write", doc: "PostgreSQL UPSERT clause" },
    { value: "UPDATE  SET  WHERE ", meta: "write", doc: "Update existing rows" },
    { value: "DELETE FROM  WHERE ", meta: "write", doc: "Delete matching rows" },
    { value: "RETURNING *", meta: "write", doc: "Return affected rows from INSERT/UPDATE/DELETE" },
    { value: "EXPLAIN (ANALYZE, BUFFERS)\n", meta: "dba", doc: "Inspect actual execution plan and buffer I/O" }
  ];

  var SchemaStore = {
    raw: null,
    tables: [],
    tablesByKey: {},
    tablesByShortName: {},
    foreignKeys: [],
    fkByTable: {},
    loading: false,
    listeners: [],

    onChange: function (fn) {
      this.listeners.push(fn);
    },

    emit: function () {
      for (var i = 0; i < this.listeners.length; i++) {
        try { this.listeners[i](this); } catch (e) { /* ignore */ }
      }
    },

    reset: function () {
      this.raw = null;
      this.tables = [];
      this.tablesByKey = {};
      this.tablesByShortName = {};
      this.foreignKeys = [];
      this.fkByTable = {};
      this.emit();
    },

    load: function (cb) {
      var self = this;
      if (typeof apiCall !== "function") {
        if (cb) cb(null);
        return;
      }
      self.loading = true;
      apiCall("get", "/schema_context", {}, function (data) {
        self.loading = false;
        if (!data || data.error || !Array.isArray(data.tables)) {
          if (cb) cb(null);
          return;
        }
        self.setData(data);
        if (cb) cb(self);
      });
    },

    setData: function (data) {
      this.raw = data;
      this.tables = data.tables || [];
      this.foreignKeys = data.foreign_keys || [];
      this.tablesByKey = {};
      this.tablesByShortName = {};
      this.fkByTable = {};

      for (var i = 0; i < this.tables.length; i++) {
        var t = this.tables[i];
        var fullKey = (t.schema + "." + t.name).toLowerCase();
        var shortKey = t.name.toLowerCase();
        this.tablesByKey[fullKey] = t;
        if (!this.tablesByShortName[shortKey] || t.schema === "public") {
          this.tablesByShortName[shortKey] = t;
        }
      }

      for (var j = 0; j < this.foreignKeys.length; j++) {
        var fk = this.foreignKeys[j];
        var srcKey = (fk.source_schema + "." + fk.source_table).toLowerCase();
        var tgtKey = (fk.target_schema + "." + fk.target_table).toLowerCase();
        if (!this.fkByTable[srcKey]) this.fkByTable[srcKey] = [];
        if (!this.fkByTable[tgtKey]) this.fkByTable[tgtKey] = [];
        this.fkByTable[srcKey].push({ direction: "out", fk: fk });
        this.fkByTable[tgtKey].push({ direction: "in", fk: fk });
      }

      this.emit();
    },

    findTable: function (name) {
      if (!name) return null;
      var cleaned = String(name).replace(/"/g, "").trim().toLowerCase();
      if (this.tablesByKey[cleaned]) return this.tablesByKey[cleaned];
      if (this.tablesByShortName[cleaned]) return this.tablesByShortName[cleaned];
      var dot = cleaned.indexOf(".");
      if (dot > -1) {
        var shortName = cleaned.slice(dot + 1);
        if (this.tablesByShortName[shortName]) return this.tablesByShortName[shortName];
      }
      return null;
    },

    getDisplayTableName: function (tbl) {
      if (!tbl) return "your_table";
      return tbl.schema && tbl.schema !== "public"
        ? tbl.schema + "." + tbl.name
        : tbl.name;
    },

    getTableProfile: function (tableName) {
      var tbl = this.findTable(tableName) || (this.tables.length > 0 ? this.tables[0] : null);
      if (!tbl) {
        return {
          table: null,
          name: tableName || "your_table",
          alias: "t",
          pk: "id",
          dateCol: "created_at",
          textCol: "name",
          numCol: "amount",
          jsonCol: "metadata",
          groupCol: "status",
          columns: ["id", "name", "created_at"],
          fks: []
        };
      }

      var cols = tbl.columns || [];
      var pk = null;
      var dateCol = null;
      var textCol = null;
      var numCol = null;
      var jsonCol = null;
      var groupCol = null;
      var colNames = [];

      for (var i = 0; i < cols.length; i++) {
        var c = cols[i];
        var cname = c.name;
        var ctype = (c.type || "").toLowerCase();
        var clower = cname.toLowerCase();
        colNames.push(cname);

        if (!pk && c.pk) pk = cname;
        if (!dateCol && (ctype.indexOf("timestamp") !== -1 || ctype === "date" || /created|updated|_at$|_date$/.test(clower))) {
          dateCol = cname;
        }
        if (!jsonCol && ctype.indexOf("json") !== -1) {
          jsonCol = cname;
        }
        if (!numCol && !c.pk && /(int|numeric|decimal|real|double|money|float)/.test(ctype) && !/_id$/.test(clower)) {
          numCol = cname;
        }
        if (!textCol && /(char|text|citext)/.test(ctype)) {
          textCol = cname;
        }
        if (!groupCol && !c.pk && /(status|type|state|category|role|country|currency)/.test(clower)) {
          groupCol = cname;
        }
      }

      var key = (tbl.schema + "." + tbl.name).toLowerCase();
      var fks = this.fkByTable[key] || [];

      return {
        table: tbl,
        name: this.getDisplayTableName(tbl),
        alias: makeAlias(tbl.name),
        pk: pk || colNames[0] || "id",
        dateCol: dateCol || colNames[colNames.length - 1] || "created_at",
        textCol: textCol || colNames[1] || colNames[0] || "name",
        numCol: numCol || colNames[1] || "id",
        jsonCol: jsonCol || "metadata",
        groupCol: groupCol || textCol || colNames[1] || colNames[0] || "status",
        columns: colNames,
        fks: fks
      };
    },

    toCompactPromptText: function (selectedTable) {
      if (!this.tables.length) return "";
      var lines = [];
      if (this.raw && this.raw.server_version) {
        lines.push("Server: " + this.raw.server_version);
      }

      // Prioritize selected table and FK-connected tables first.
      var prioritized = {};
      var selected = this.findTable(selectedTable);
      if (selected) {
        var selKey = (selected.schema + "." + selected.name).toLowerCase();
        prioritized[selKey] = 2;
        var rels = this.fkByTable[selKey] || [];
        for (var r = 0; r < rels.length; r++) {
          var fk = rels[r].fk;
          prioritized[(fk.source_schema + "." + fk.source_table).toLowerCase()] = Math.max(prioritized[(fk.source_schema + "." + fk.source_table).toLowerCase()] || 0, 1);
          prioritized[(fk.target_schema + "." + fk.target_table).toLowerCase()] = Math.max(prioritized[(fk.target_schema + "." + fk.target_table).toLowerCase()] || 0, 1);
        }
      }

      var sorted = this.tables.slice().sort(function (a, b) {
        var pa = prioritized[(a.schema + "." + a.name).toLowerCase()] || 0;
        var pb = prioritized[(b.schema + "." + b.name).toLowerCase()] || 0;
        if (pa !== pb) return pb - pa;
        return a.name.localeCompare(b.name);
      });

      var limit = Math.min(sorted.length, 60);
      lines.push("Tables (" + this.tables.length + " total):");
      for (var i = 0; i < limit; i++) {
        var t = sorted[i];
        var tName = this.getDisplayTableName(t);
        var cols = (t.columns || []).slice(0, 30).map(function (c) {
          var flags = [];
          if (c.pk) flags.push("PK");
          if (!c.nullable) flags.push("NOT NULL");
          return c.name + ":" + c.type + (flags.length ? "[" + flags.join(",") + "]" : "");
        });
        var rowInfo = t.estimated_rows > 0 ? " (~" + t.estimated_rows + " rows)" : "";
        lines.push("- " + tName + rowInfo + ": " + cols.join(", "));
      }

      if (this.foreignKeys.length > 0) {
        lines.push("\nForeign Keys:");
        var fkLimit = Math.min(this.foreignKeys.length, 50);
        for (var j = 0; j < fkLimit; j++) {
          var f = this.foreignKeys[j];
          var sName = f.source_schema === "public" ? f.source_table : f.source_schema + "." + f.source_table;
          var tgtName = f.target_schema === "public" ? f.target_table : f.target_schema + "." + f.target_table;
          lines.push("- " + sName + "." + f.source_column + " -> " + tgtName + "." + f.target_column);
        }
      }

      return lines.join("\n");
    }
  };

  function makeAlias(tableName) {
    if (!tableName) return "t";
    var parts = tableName.split("_").filter(Boolean);
    if (parts.length > 1) {
      return parts.map(function (p) { return p[0]; }).join("").toLowerCase().slice(0, 3);
    }
    return tableName.slice(0, 1).toLowerCase();
  }

  /**
   * Extract referenced tables and aliases from a SQL query.
   * Returns { aliases: { aliasLower: SchemaTable }, tables: [SchemaTable] }
   */
  function extractTableReferences(sql) {
    var aliases = {};
    var tables = [];
    var seenTables = {};
    if (!sql) return { aliases: aliases, tables: tables };

    var regex = /\b(?:FROM|JOIN|UPDATE|INTO)\s+((?:"[^"]+"|[a-zA-Z_][\w$]*)(?:\.(?:"[^"]+"|[a-zA-Z_][\w$]*))?)(?:\s+(?:AS\s+)?([a-zA-Z_][\w$]*))?/gi;
    var match;
    while ((match = regex.exec(sql)) !== null) {
      var rawTable = match[1];
      var maybeAlias = match[2];
      var tbl = SchemaStore.findTable(rawTable);
      if (!tbl) continue;

      var key = (tbl.schema + "." + tbl.name).toLowerCase();
      if (!seenTables[key]) {
        seenTables[key] = true;
        tables.push(tbl);
      }

      aliases[tbl.name.toLowerCase()] = tbl;
      if (maybeAlias && !SQL_RESERVED[maybeAlias.toLowerCase()]) {
        aliases[maybeAlias.toLowerCase()] = tbl;
      }
    }

    return { aliases: aliases, tables: tables };
  }

  /**
   * Build 25+ practical PostgreSQL snippets dynamically tailored to the selected table.
   */
  function getSnippets(selectedTable) {
    var p = SchemaStore.getTableProfile(selectedTable);
    var selectCols = p.columns.slice(0, 6).join(",\n  ");
    var joinExample = buildFirstJoinSnippet(p);

    return [
      // Daily Queries
      {
        id: "select_recent",
        category: "Daily",
        trigger: "top",
        title: "Top 100 bản ghi mới nhất",
        description: "Lấy 100 dòng mới nhất từ " + p.name,
        sql: "SELECT\n  " + selectCols + "\nFROM " + p.name + "\nORDER BY " + p.pk + " DESC\nLIMIT 100;"
      },
      {
        id: "count_by_group",
        category: "Daily",
        trigger: "group",
        title: "Đếm & tỷ lệ % theo nhóm",
        description: "Thống kê số lượng và phần trăm theo " + p.groupCol,
        sql: "SELECT\n  " + p.groupCol + ",\n  COUNT(*) AS total,\n  ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS pct\nFROM " + p.name + "\nGROUP BY " + p.groupCol + "\nORDER BY total DESC;"
      },
      {
        id: "last_7_days",
        category: "Daily",
        trigger: "last7",
        title: "Lọc dữ liệu 7 ngày gần nhất",
        description: "Lọc theo cột thời gian " + p.dateCol,
        sql: "SELECT *\nFROM " + p.name + "\nWHERE " + p.dateCol + " >= NOW() - INTERVAL '7 days'\nORDER BY " + p.dateCol + " DESC\nLIMIT 200;"
      },
      {
        id: "search_ilike",
        category: "Daily",
        trigger: "search",
        title: "Tìm kiếm không phân biệt hoa thường (ILIKE)",
        description: "Tìm chuỗi nhanh trong " + p.name + "." + p.textCol,
        sql: "SELECT\n  " + selectCols + "\nFROM " + p.name + "\nWHERE " + p.textCol + " ILIKE '%keyword%'\nORDER BY " + p.pk + " DESC\nLIMIT 100;"
      },
      {
        id: "find_duplicates",
        category: "Daily",
        trigger: "dup",
        title: "Tìm bản ghi trùng lặp (Duplicates)",
        description: "Phát hiện giá trị bị trùng trong " + p.name + "." + p.textCol,
        sql: "SELECT\n  " + p.textCol + ",\n  COUNT(*) AS duplicate_count\nFROM " + p.name + "\nGROUP BY " + p.textCol + "\nHAVING COUNT(*) > 1\nORDER BY duplicate_count DESC\nLIMIT 100;"
      },
      {
        id: "null_audit",
        category: "Daily",
        trigger: "nulls",
        title: "Kiểm tra tỷ lệ NULL trong bảng",
        description: "Đếm tổng số dòng và số dòng bị NULL trên " + p.name,
        sql: "SELECT\n  COUNT(*) AS total_rows,\n  COUNT(*) FILTER (WHERE " + p.textCol + " IS NULL) AS null_" + p.textCol + ",\n  COUNT(*) FILTER (WHERE " + p.dateCol + " IS NULL) AS null_" + p.dateCol + "\nFROM " + p.name + ";"
      },
      {
        id: "fk_join",
        category: "Daily",
        trigger: "joinfk",
        title: "Auto JOIN theo khóa ngoại (Foreign Key)",
        description: "Tự động ghép bảng dựa trên quan hệ FK thực tế",
        sql: joinExample
      },
      {
        id: "keyset_pagination",
        category: "Daily",
        trigger: "paginate",
        title: "Phân trang hiệu năng cao (Keyset Pagination)",
        description: "Tránh OFFSET chậm trên bảng lớn",
        sql: "SELECT\n  " + selectCols + "\nFROM " + p.name + "\nWHERE " + p.pk + " < 1000 -- thay bằng cursor id trang trước\nORDER BY " + p.pk + " DESC\nLIMIT 50;"
      },

      // Analytics & Reporting
      {
        id: "daily_trend",
        category: "Analytics",
        trigger: "dates",
        title: "Thống kê xu hướng theo ngày (date_trunc)",
        description: "Đếm bản ghi từng ngày trong 30 ngày qua",
        sql: "SELECT\n  DATE_TRUNC('day', " + p.dateCol + ")::date AS day,\n  COUNT(*) AS total_records\nFROM " + p.name + "\nWHERE " + p.dateCol + " >= NOW() - INTERVAL '30 days'\nGROUP BY 1\nORDER BY 1 DESC;"
      },
      {
        id: "top_n_per_group",
        category: "Analytics",
        trigger: "rownum",
        title: "Top N mỗi nhóm (CTE + ROW_NUMBER)",
        description: "Lấy 3 bản ghi mới nhất cho từng nhóm " + p.groupCol,
        sql: "WITH ranked AS (\n  SELECT\n    " + p.alias + ".*,\n    ROW_NUMBER() OVER (\n      PARTITION BY " + p.alias + "." + p.groupCol + "\n      ORDER BY " + p.alias + "." + p.pk + " DESC\n    ) AS rn\n  FROM " + p.name + " " + p.alias + "\n)\nSELECT *\nFROM ranked\nWHERE rn <= 3\nORDER BY " + p.groupCol + ", rn;"
      },
      {
        id: "running_total",
        category: "Analytics",
        trigger: "running",
        title: "Tổng lũy kế theo thời gian (Running Total)",
        description: "Window function SUM() OVER theo ngày",
        sql: "WITH daily AS (\n  SELECT\n    DATE_TRUNC('day', " + p.dateCol + ")::date AS day,\n    COUNT(*) AS daily_count\n  FROM " + p.name + "\n  GROUP BY 1\n)\nSELECT\n  day,\n  daily_count,\n  SUM(daily_count) OVER (ORDER BY day) AS cumulative_total\nFROM daily\nORDER BY day DESC;"
      },
      {
        id: "growth_lag",
        category: "Analytics",
        trigger: "growth",
        title: "Tăng trưởng theo kỳ (LAG Window)",
        description: "So sánh thay đổi % giữa các tháng",
        sql: "WITH monthly AS (\n  SELECT\n    DATE_TRUNC('month', " + p.dateCol + ")::date AS month,\n    COUNT(*) AS total\n  FROM " + p.name + "\n  GROUP BY 1\n)\nSELECT\n  month,\n  total,\n  LAG(total) OVER (ORDER BY month) AS prev_month,\n  ROUND(\n    100.0 * (total - LAG(total) OVER (ORDER BY month))\n    / NULLIF(LAG(total) OVER (ORDER BY month), 0),\n    2\n  ) AS growth_pct\nFROM monthly\nORDER BY month DESC;"
      },
      {
        id: "percentiles",
        category: "Analytics",
        trigger: "percentile",
        title: "Thống kê Min / Median / P95 / Max",
        description: "Tính phân vị bằng percentile_cont trên cột số",
        sql: "SELECT\n  COUNT(*) AS total,\n  MIN(" + p.numCol + ") AS min_val,\n  ROUND(AVG(" + p.numCol + ")::numeric, 2) AS avg_val,\n  PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY " + p.numCol + ") AS p50_median,\n  PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY " + p.numCol + ") AS p95,\n  MAX(" + p.numCol + ") AS max_val\nFROM " + p.name + ";"
      },
      {
        id: "cte_template",
        category: "Analytics",
        trigger: "cte",
        title: "Mẫu CTE đa bước (WITH ... AS)",
        description: "Cấu trúc CTE sạch, dễ đọc cho query phức tạp",
        sql: "WITH base AS (\n  SELECT\n    " + selectCols + "\n  FROM " + p.name + "\n  WHERE " + p.pk + " IS NOT NULL\n),\nsummary AS (\n  SELECT\n    " + p.groupCol + ",\n    COUNT(*) AS cnt\n  FROM base\n  GROUP BY " + p.groupCol + "\n)\nSELECT *\nFROM summary\nORDER BY cnt DESC\nLIMIT 50;"
      },

      // Writes & JSONB
      {
        id: "upsert",
        category: "Writes & JSONB",
        trigger: "upsert",
        title: "UPSERT (INSERT ... ON CONFLICT DO UPDATE)",
        description: "Thêm mới hoặc cập nhật nếu trùng khóa chính",
        sql: "INSERT INTO " + p.name + " (" + p.pk + ", " + p.textCol + ")\nVALUES (1, 'example')\nON CONFLICT (" + p.pk + ")\nDO UPDATE SET\n  " + p.textCol + " = EXCLUDED." + p.textCol + "\nRETURNING *;"
      },
      {
        id: "safe_update_cte",
        category: "Writes & JSONB",
        trigger: "safeupdate",
        title: "Batch UPDATE an toàn có giới hạn + RETURNING",
        description: "Giới hạn số dòng cập nhật bằng CTE để tránh lock dài",
        sql: "WITH target AS (\n  SELECT " + p.pk + "\n  FROM " + p.name + "\n  WHERE " + p.textCol + " IS NULL\n  LIMIT 100\n  FOR UPDATE SKIP LOCKED\n)\nUPDATE " + p.name + " t\nSET " + p.textCol + " = 'default_value'\nFROM target\nWHERE t." + p.pk + " = target." + p.pk + "\nRETURNING t." + p.pk + ", t." + p.textCol + ";"
      },
      {
        id: "safe_delete_preview",
        category: "Writes & JSONB",
        trigger: "safedelete",
        title: "DELETE an toàn trong Transaction (BEGIN/ROLLBACK)",
        description: "Kiểm tra dòng bị xóa trước khi COMMIT",
        sql: "BEGIN;\n\nDELETE FROM " + p.name + "\nWHERE " + p.pk + " = -1 -- thay điều kiện thực tế\nRETURNING *;\n\n-- Kiểm tra kết quả trước khi đổi thành COMMIT;\nROLLBACK;"
      },
      {
        id: "jsonb_query",
        category: "Writes & JSONB",
        trigger: "jsonb",
        title: "Truy vấn & lọc cột JSONB (->>, @>)",
        description: "Đọc key JSON và lọc bằng toán tử containment @>",
        sql: "SELECT\n  " + p.pk + ",\n  " + p.jsonCol + " ->> 'key' AS extracted_value,\n  " + p.jsonCol + "\nFROM " + p.name + "\nWHERE " + p.jsonCol + " @> '{\"active\": true}'::jsonb\nLIMIT 50;"
      },
      {
        id: "jsonb_agg",
        category: "Writes & JSONB",
        trigger: "jsonagg",
        title: "Gom dòng thành mảng JSON (jsonb_agg)",
        description: "Trả về JSON lồng nhau trực tiếp từ PostgreSQL",
        sql: "SELECT\n  " + p.groupCol + ",\n  JSONB_AGG(\n    JSONB_BUILD_OBJECT(\n      'id', " + p.pk + ",\n      'label', " + p.textCol + "\n    )\n    ORDER BY " + p.pk + " DESC\n  ) AS items\nFROM " + p.name + "\nGROUP BY " + p.groupCol + "\nLIMIT 20;"
      },

      // DBA & Performance
      {
        id: "dba_largest_tables",
        category: "DBA & Perf",
        trigger: "size",
        title: "Top 20 bảng chiếm dung lượng lớn nhất",
        description: "Xem kích thước Data, Index và tổng dung lượng từng bảng",
        sql: "SELECT\n  schemaname AS schema,\n  relname AS table_name,\n  n_live_tup AS est_rows,\n  PG_SIZE_PRETTY(PG_TABLE_SIZE(relid)) AS data_size,\n  PG_SIZE_PRETTY(PG_INDEXES_SIZE(relid)) AS index_size,\n  PG_SIZE_PRETTY(PG_TOTAL_RELATION_SIZE(relid)) AS total_size\nFROM pg_stat_user_tables\nORDER BY PG_TOTAL_RELATION_SIZE(relid) DESC\nLIMIT 20;"
      },
      {
        id: "dba_unused_indexes",
        category: "DBA & Perf",
        trigger: "unused",
        title: "Tìm Index không được sử dụng (Unused Indexes)",
        description: "Phát hiện index tốn dung lượng nhưng idx_scan = 0",
        sql: "SELECT\n  s.schemaname AS schema,\n  s.relname AS table_name,\n  s.indexrelname AS index_name,\n  s.idx_scan,\n  PG_SIZE_PRETTY(PG_RELATION_SIZE(s.indexrelid)) AS index_size\nFROM pg_stat_user_indexes s\nJOIN pg_index i ON i.indexrelid = s.indexrelid\nWHERE s.idx_scan = 0\n  AND NOT i.indisunique\n  AND NOT i.indisprimary\nORDER BY PG_RELATION_SIZE(s.indexrelid) DESC\nLIMIT 30;"
      },
      {
        id: "dba_missing_indexes",
        category: "DBA & Perf",
        trigger: "seqscan",
        title: "Gợi ý bảng thiếu Index (High Seq Scan)",
        description: "Tìm bảng lớn bị quét tuần tự nhiều hơn dùng index",
        sql: "SELECT\n  schemaname AS schema,\n  relname AS table_name,\n  seq_scan,\n  idx_scan,\n  n_live_tup AS est_rows,\n  ROUND(100.0 * idx_scan / NULLIF(seq_scan + idx_scan, 0), 2) AS idx_usage_pct\nFROM pg_stat_user_tables\nWHERE n_live_tup > 1000\n  AND seq_scan > idx_scan\nORDER BY seq_scan DESC\nLIMIT 20;"
      },
      {
        id: "dba_active_slow_queries",
        category: "DBA & Perf",
        trigger: "slow",
        title: "Query đang chạy & chạy lâu (pg_stat_activity)",
        description: "Theo dõi truy vấn active, thời gian chạy và wait event",
        sql: "SELECT\n  pid,\n  usename,\n  application_name,\n  state,\n  wait_event_type,\n  wait_event,\n  NOW() - query_start AS duration,\n  LEFT(query, 200) AS query_preview\nFROM pg_stat_activity\nWHERE pid <> PG_BACKEND_PID()\n  AND state <> 'idle'\nORDER BY duration DESC;"
      },
      {
        id: "dba_blocking_locks",
        category: "DBA & Perf",
        trigger: "locks",
        title: "Kiểm tra Blocking Locks (Query bị chặn)",
        description: "Xác định PID nào đang block PID nào",
        sql: "SELECT\n  blocked.pid AS blocked_pid,\n  blocked.usename AS blocked_user,\n  blocking.pid AS blocking_pid,\n  blocking.usename AS blocking_user,\n  NOW() - blocked.query_start AS blocked_for,\n  LEFT(blocked.query, 150) AS blocked_query,\n  LEFT(blocking.query, 150) AS blocking_query\nFROM pg_stat_activity blocked\nJOIN LATERAL UNNEST(PG_BLOCKING_PIDS(blocked.pid)) AS blk(pid) ON TRUE\nJOIN pg_stat_activity blocking ON blocking.pid = blk.pid\nORDER BY blocked_for DESC;"
      },
      {
        id: "dba_cache_hit",
        category: "DBA & Perf",
        trigger: "cache",
        title: "Kiểm tra Cache Hit Ratio (Mục tiêu > 99%)",
        description: "Đo hiệu quả bộ nhớ shared_buffers của PostgreSQL",
        sql: "SELECT\n  datname AS database,\n  blks_hit,\n  blks_read,\n  ROUND(100.0 * blks_hit / NULLIF(blks_hit + blks_read, 0), 2) AS cache_hit_ratio_pct\nFROM pg_stat_database\nWHERE datname = CURRENT_DATABASE();"
      },
      {
        id: "dba_table_bloat",
        category: "DBA & Perf",
        trigger: "bloat",
        title: "Kiểm tra Dead Tuples & trạng thái Autovacuum",
        description: "Tìm bảng có nhiều dead tuples cần VACUUM ANALYZE",
        sql: "SELECT\n  schemaname AS schema,\n  relname AS table_name,\n  n_live_tup,\n  n_dead_tup,\n  ROUND(100.0 * n_dead_tup / NULLIF(n_live_tup + n_dead_tup, 0), 2) AS dead_pct,\n  last_autovacuum,\n  last_autoanalyze\nFROM pg_stat_user_tables\nWHERE n_dead_tup > 0\nORDER BY n_dead_tup DESC\nLIMIT 20;"
      },
      {
        id: "dba_explain_analyze",
        category: "DBA & Perf",
        trigger: "explain",
        title: "EXPLAIN (ANALYZE, BUFFERS) phân tích hiệu năng",
        description: "Đo chi tiết thời gian thực thi và I/O buffer",
        sql: "EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)\nSELECT *\nFROM " + p.name + "\nLIMIT 100;"
      }
    ];
  }

  function buildFirstJoinSnippet(profile) {
    if (profile.fks && profile.fks.length > 0) {
      var rel = profile.fks[0];
      var fk = rel.fk;
      var srcName = fk.source_schema === "public" ? fk.source_table : fk.source_schema + "." + fk.source_table;
      var tgtName = fk.target_schema === "public" ? fk.target_table : fk.target_schema + "." + fk.target_table;
      var srcAlias = makeAlias(fk.source_table);
      var tgtAlias = makeAlias(fk.target_table);
      if (srcAlias === tgtAlias) tgtAlias = tgtAlias + "2";
      return (
        "SELECT\n  " + srcAlias + ".*,\n  " + tgtAlias + ".*\n" +
        "FROM " + srcName + " " + srcAlias + "\n" +
        "JOIN " + tgtName + " " + tgtAlias + "\n" +
        "  ON " + srcAlias + "." + fk.source_column + " = " + tgtAlias + "." + fk.target_column + "\n" +
        "LIMIT 100;"
      );
    }

    return (
      "SELECT\n  a.*,\n  b.*\n" +
      "FROM " + profile.name + " a\n" +
      "LEFT JOIN related_table b\n" +
      "  ON b." + profile.pk + " = a." + profile.pk + "\n" +
      "LIMIT 100;"
    );
  }

  /**
   * Detect the active SQL clause right before the cursor so suggestions can be prioritized.
   */
  function detectSqlClauseContext(sqlBeforeCursor) {
    var s = String(sqlBeforeCursor || "").replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, " ");
    var dotMatch = s.match(/([a-zA-Z_][\w$]*)\.([a-zA-Z_0-9$]*)$/);
    if (dotMatch) {
      return { kind: "dot", target: dotMatch[1].toLowerCase(), prefix: dotMatch[2] || "" };
    }
    if (/\b(?:INNER|LEFT|RIGHT|FULL|CROSS)?\s*JOIN\s+[a-zA-Z_0-9$]*$/i.test(s)) {
      return { kind: "join" };
    }
    if (/\b(?:FROM|UPDATE|INTO)\s+[a-zA-Z_0-9$.]*$/i.test(s)) {
      return { kind: "table" };
    }
    if (/\b(?:WHERE|AND|OR|ON|HAVING|ORDER\s+BY|GROUP\s+BY|SET)\s+(?:[a-zA-Z_0-9$]*)$/i.test(s)) {
      return { kind: "column" };
    }
    if (/\bSELECT\s+(?:DISTINCT\s+)?(?:[^;]*,\s*)?[a-zA-Z_0-9$]*$/i.test(s) && !/\bFROM\b/i.test(s.slice(s.lastIndexOf("SELECT")))) {
      return { kind: "select" };
    }
    return { kind: "general" };
  }

  /**
   * Schema-aware, alias-aware, FK-JOIN-aware Ace Editor completer.
   */
  function createSmartCompleter(getSelectedTable) {
    return {
      getCompletions: function (editor, session, pos, prefix, callback) {
        var fullSql = session.getValue();
        var line = session.getLine(pos.row).slice(0, pos.column);
        var refs = extractTableReferences(fullSql);
        var ctx = detectSqlClauseContext(line);
        var results = [];

        // 1. Dot completion: alias.column or table.column
        if (ctx.kind === "dot") {
          var targetTable = refs.aliases[ctx.target] || SchemaStore.findTable(ctx.target);
          if (targetTable) {
            var cols = targetTable.columns || [];
            for (var i = 0; i < cols.length; i++) {
              var c = cols[i];
              results.push({
                caption: c.name,
                value: c.name,
                score: c.pk ? 2000 : 1800 - i,
                meta: c.type + (c.pk ? " · PK" : ""),
                docHTML: "<b>" + escapeHtml(targetTable.name + "." + c.name) + "</b><br/>Type: <code>" + escapeHtml(c.type) + "</code>" + (c.pk ? " · <b>Primary Key</b>" : "") + (c.nullable ? "" : " · NOT NULL")
              });
            }
            callback(null, results);
            return;
          }
        }

        // 2. Smart FK JOIN completion right after JOIN keyword
        if (ctx.kind === "join") {
          for (var tIdx = 0; tIdx < refs.tables.length; tIdx++) {
            var refTbl = refs.tables[tIdx];
            var refKey = (refTbl.schema + "." + refTbl.name).toLowerCase();
            var refAlias = findAliasForTable(refs.aliases, refTbl) || refTbl.name;
            var fkEntries = SchemaStore.fkByTable[refKey] || [];
            for (var f = 0; f < fkEntries.length; f++) {
              var item = fkEntries[f];
              var fk = item.fk;
              var otherName, otherAlias, onClause;
              if (item.direction === "out") {
                otherName = fk.target_schema === "public" ? fk.target_table : fk.target_schema + "." + fk.target_table;
                otherAlias = makeAlias(fk.target_table);
                if (otherAlias === refAlias) otherAlias += "2";
                onClause = otherName + " " + otherAlias + " ON " + otherAlias + "." + fk.target_column + " = " + refAlias + "." + fk.source_column;
              } else {
                otherName = fk.source_schema === "public" ? fk.source_table : fk.source_schema + "." + fk.source_table;
                otherAlias = makeAlias(fk.source_table);
                if (otherAlias === refAlias) otherAlias += "2";
                onClause = otherName + " " + otherAlias + " ON " + otherAlias + "." + fk.source_column + " = " + refAlias + "." + fk.target_column;
              }
              results.push({
                caption: "FK JOIN → " + otherName,
                value: onClause,
                score: 2100 - f,
                meta: "Auto FK JOIN",
                docHTML: "<b>Auto Foreign Key JOIN</b><br/><code>JOIN " + escapeHtml(onClause) + "</code>"
              });
            }
          }
        }

        var tableScoreBase = (ctx.kind === "table" || ctx.kind === "join") ? 1900 : 1000;
        var colScoreBase = (ctx.kind === "column" || ctx.kind === "select") ? 1800 : 1250;

        // 3. Columns from tables referenced in current query (or active sidebar table)
        var colTables = refs.tables.slice();
        if (!colTables.length && typeof getSelectedTable === "function") {
          var activeTbl = SchemaStore.findTable(getSelectedTable());
          if (activeTbl) colTables.push(activeTbl);
        }

        for (var r = 0; r < colTables.length; r++) {
          var rt = colTables[r];
          var rAlias = findAliasForTable(refs.aliases, rt);
          var rtCols = rt.columns || [];
          for (var cIdx = 0; cIdx < rtCols.length; cIdx++) {
            var col = rtCols[cIdx];
            var colVal = colTables.length > 1 && rAlias ? rAlias + "." + col.name : col.name;
            results.push({
              caption: colVal,
              value: colVal,
              score: colScoreBase - cIdx,
              meta: rt.name + " · " + col.type + (col.pk ? " PK" : ""),
              docHTML: "<b>" + escapeHtml(rt.name + "." + col.name) + "</b><br/>Type: <code>" + escapeHtml(col.type) + "</code>" + (col.pk ? " · Primary Key" : "")
            });
          }
        }

        // 4. All database tables & views with row estimates
        for (var k = 0; k < SchemaStore.tables.length; k++) {
          var tbl = SchemaStore.tables[k];
          var displayName = SchemaStore.getDisplayTableName(tbl);
          var colsPreview = (tbl.columns || []).slice(0, 6).map(function (cc) { return cc.name; }).join(", ");
          results.push({
            caption: displayName,
            value: displayName,
            score: tableScoreBase - k * 0.1,
            meta: tbl.type === "VIEW" ? "view" : ("table" + (tbl.estimated_rows > 0 ? " ~" + tbl.estimated_rows : "")),
            docHTML: "<b>" + escapeHtml(displayName) + "</b> (" + (tbl.columns ? tbl.columns.length : 0) + " columns)<br/><small>" + escapeHtml(colsPreview) + "</small>"
          });
        }

        // 5. SQL keywords & clauses
        for (var kwIdx = 0; kwIdx < SQL_KEYWORDS.length; kwIdx++) {
          var kw = SQL_KEYWORDS[kwIdx];
          results.push({
            caption: kw.value.trim(),
            value: kw.value,
            score: 780 - kwIdx,
            meta: kw.meta,
            docHTML: "<b>" + escapeHtml(kw.value.trim()) + "</b><br/>" + escapeHtml(kw.doc)
          });
        }

        // 6. PostgreSQL built-in functions
        for (var fnIdx = 0; fnIdx < PG_FUNCTIONS.length; fnIdx++) {
          var fn = PG_FUNCTIONS[fnIdx];
          results.push({
            caption: fn.value,
            value: fn.value,
            score: ctx.kind === "select" ? 1350 - fnIdx : 850 - fnIdx,
            meta: "fn · " + fn.meta,
            docHTML: "<b>" + escapeHtml(fn.value) + "</b><br/>" + escapeHtml(fn.doc)
          });
        }

        // 7. Smart SQL Snippets triggered by keyword
        var selected = typeof getSelectedTable === "function" ? getSelectedTable() : null;
        var snippets = getSnippets(selected);
        for (var s = 0; s < snippets.length; s++) {
          var sn = snippets[s];
          results.push({
            caption: sn.trigger + " — " + sn.title,
            value: sn.sql,
            score: 920,
            meta: "snippet · " + sn.category,
            docHTML: "<b>" + escapeHtml(sn.title) + "</b><br/>" + escapeHtml(sn.description) + "<pre style='margin-top:6px;font-size:11px'>" + escapeHtml(sn.sql) + "</pre>"
          });
        }

        callback(null, results);
      },
      getDocTooltip: function (item) {
        return item && item.docHTML ? item.docHTML : "";
      }
    };
  }

  /**
   * Build live 1-click query/clause suggestions tailored to what the user is typing in the editor.
   */
  function getContextualQuickSuggestions(sql, selectedTable) {
    var trimmed = String(sql || "").trim();
    var p = SchemaStore.getTableProfile(selectedTable);
    var refs = extractTableReferences(trimmed);
    var activeRef = refs.tables.length > 0 ? refs.tables[0] : p.table;
    var activeProfile = activeRef ? SchemaStore.getTableProfile(SchemaStore.getDisplayTableName(activeRef)) : p;
    var suggestions = [];

    // When editor is empty or just starting a SELECT
    if (!trimmed || /^SELECT\s*$/i.test(trimmed)) {
      suggestions.push({
        label: "SELECT * FROM " + activeProfile.name + " LIMIT 100",
        title: "Xem 100 dòng mới nhất của " + activeProfile.name,
        action: "replace",
        sql: "SELECT\n  " + activeProfile.columns.slice(0, 8).join(",\n  ") + "\nFROM " + activeProfile.name + "\nORDER BY " + activeProfile.pk + " DESC\nLIMIT 100;"
      });
      suggestions.push({
        label: "COUNT(*) GROUP BY " + activeProfile.groupCol,
        title: "Thống kê số lượng theo " + activeProfile.groupCol,
        action: "replace",
        sql: "SELECT\n  " + activeProfile.groupCol + ",\n  COUNT(*) AS total\nFROM " + activeProfile.name + "\nGROUP BY " + activeProfile.groupCol + "\nORDER BY total DESC;"
      });
      if (activeProfile.fks && activeProfile.fks.length > 0) {
        suggestions.push({
          label: "Auto JOIN FK (" + activeProfile.name + ")",
          title: "Ghép bảng tự động theo khóa ngoại",
          action: "replace",
          sql: buildFirstJoinSnippet(activeProfile)
        });
      }
      suggestions.push({
        label: "Lọc 7 ngày gần nhất",
        title: "Lọc theo " + activeProfile.dateCol,
        action: "replace",
        sql: "SELECT *\nFROM " + activeProfile.name + "\nWHERE " + activeProfile.dateCol + " >= NOW() - INTERVAL '7 days'\nORDER BY " + activeProfile.dateCol + " DESC\nLIMIT 100;"
      });
      suggestions.push({
        label: "Tìm trùng lặp (" + activeProfile.textCol + ")",
        title: "Phát hiện giá trị bị lặp",
        action: "replace",
        sql: "SELECT\n  " + activeProfile.textCol + ",\n  COUNT(*) AS cnt\nFROM " + activeProfile.name + "\nGROUP BY " + activeProfile.textCol + "\nHAVING COUNT(*) > 1\nORDER BY cnt DESC\nLIMIT 100;"
      });
      return suggestions;
    }

    // When user already typed FROM <table>, suggest next smart clauses
    if (/\bFROM\b/i.test(trimmed)) {
      if (activeProfile.fks && activeProfile.fks.length > 0 && !/\bJOIN\b/i.test(trimmed)) {
        var fkRel = activeProfile.fks[0].fk;
        var isOut = activeProfile.fks[0].direction === "out";
        var joinTbl = isOut
          ? (fkRel.target_schema === "public" ? fkRel.target_table : fkRel.target_schema + "." + fkRel.target_table)
          : (fkRel.source_schema === "public" ? fkRel.source_table : fkRel.source_schema + "." + fkRel.source_table);
        var joinClause = isOut
          ? "JOIN " + joinTbl + " ON " + joinTbl + "." + fkRel.target_column + " = " + activeProfile.name + "." + fkRel.source_column
          : "JOIN " + joinTbl + " ON " + joinTbl + "." + fkRel.source_column + " = " + activeProfile.name + "." + fkRel.target_column;
        suggestions.push({
          label: "+ JOIN " + joinTbl,
          title: "Chèn JOIN theo khóa ngoại",
          action: "append_clause",
          sql: joinClause
        });
      }
      if (!/\bWHERE\b/i.test(trimmed)) {
        suggestions.push({
          label: "+ WHERE " + activeProfile.textCol + " ILIKE '%...%'",
          title: "Thêm điều kiện lọc không phân biệt hoa thường",
          action: "append_clause",
          sql: "WHERE " + activeProfile.textCol + " ILIKE '%keyword%'"
        });
        suggestions.push({
          label: "+ WHERE 7 ngày qua",
          title: "Lọc theo " + activeProfile.dateCol,
          action: "append_clause",
          sql: "WHERE " + activeProfile.dateCol + " >= NOW() - INTERVAL '7 days'"
        });
      }
      if (!/\bGROUP\s+BY\b/i.test(trimmed)) {
        suggestions.push({
          label: "+ GROUP BY " + activeProfile.groupCol,
          title: "Gom nhóm theo " + activeProfile.groupCol,
          action: "append_clause",
          sql: "GROUP BY " + activeProfile.groupCol
        });
      }
      if (!/\bORDER\s+BY\b/i.test(trimmed)) {
        suggestions.push({
          label: "+ ORDER BY " + activeProfile.pk + " DESC",
          title: "Sắp xếp mới nhất trước",
          action: "append_clause",
          sql: "ORDER BY " + activeProfile.pk + " DESC"
        });
      }
      if (!/\bLIMIT\b/i.test(trimmed)) {
        suggestions.push({
          label: "+ LIMIT 100",
          title: "Giới hạn 100 dòng",
          action: "append_clause",
          sql: "LIMIT 100"
        });
      }
      if (!/^\s*EXPLAIN\b/i.test(trimmed)) {
        suggestions.push({
          label: "EXPLAIN ANALYZE",
          title: "Đo hiệu năng query đang viết",
          action: "replace",
          sql: "EXPLAIN (ANALYZE, BUFFERS)\n" + trimmed
        });
      }
    } else {
      // Partial query without FROM yet — suggest active table
      suggestions.push({
        label: "+ FROM " + activeProfile.name + " LIMIT 100",
        title: "Hoàn thiện mệnh đề FROM cho " + activeProfile.name,
        action: "append_clause",
        sql: "FROM " + activeProfile.name + "\nLIMIT 100"
      });
    }

    return suggestions.slice(0, 6);
  }

  function findAliasForTable(aliases, tbl) {
    for (var alias in aliases) {
      if (Object.prototype.hasOwnProperty.call(aliases, alias)) {
        if (aliases[alias] === tbl && alias !== tbl.name.toLowerCase()) {
          return alias;
        }
      }
    }
    return tbl.name;
  }

  /**
   * Clean PostgreSQL SQL Formatter (preserves strings & comments).
   */
  function formatSQL(sql) {
    if (!sql || !sql.trim()) return sql;

    var placeholders = [];
    var protectedSql = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"/g, function (match) {
      var token = "__SQL_LIT_" + placeholders.length + "__";
      placeholders.push(match);
      return token;
    });

    var formatted = protectedSql
      .replace(/\s+/g, " ")
      .trim();

    var majorClauses = [
      "SELECT", "FROM", "WHERE", "GROUP BY", "HAVING", "ORDER BY",
      "LIMIT", "OFFSET", "UNION ALL", "UNION", "INTERSECT", "EXCEPT",
      "LEFT OUTER JOIN", "RIGHT OUTER JOIN", "FULL OUTER JOIN",
      "LEFT JOIN", "RIGHT JOIN", "INNER JOIN", "FULL JOIN", "CROSS JOIN", "JOIN",
      "ON CONFLICT", "DO UPDATE SET", "DO NOTHING", "RETURNING",
      "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE FROM"
    ];

    // Sort longest first so LEFT OUTER JOIN matches before JOIN.
    majorClauses.sort(function (a, b) { return b.length - a.length; });

    for (var i = 0; i < majorClauses.length; i++) {
      var clause = majorClauses[i];
      var re = new RegExp("\\b" + clause.replace(/\s+/g, "\\s+") + "\\b", "gi");
      formatted = formatted.replace(re, "\n" + clause);
    }

    formatted = formatted
      .replace(/\b(AND|OR)\b/gi, function (_m, kw) { return "\n  " + kw.toUpperCase(); })
      .replace(/\b(ON)\b/gi, "\n  ON")
      .replace(/\b(AS|ASC|DESC|DISTINCT|CASE|WHEN|THEN|ELSE|END|IS NULL|IS NOT NULL|NOT IN|IN|ILIKE|LIKE|BETWEEN|EXISTS|WITH|RECURSIVE|OVER|PARTITION BY|FILTER)\b/gi, function (m) {
        return m.toUpperCase();
      })
      .replace(/^\n+/, "")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/,\s*(?=[^\n]*$)/gm, ", ")
      .trim();

    // Restore string literals & comments.
    formatted = formatted.replace(/__SQL_LIT_(\d+)__/g, function (_m, idx) {
      return placeholders[Number(idx)] || "";
    });

    return formatted;
  }

  /**
   * Instant Offline Smart SQL Suggestion Engine (works even without an LLM API key).
   */
  function generateOfflineResponse(userPrompt, ctx) {
    var prompt = (userPrompt || "").trim();
    var lower = prompt.toLowerCase();
    var selectedTable = ctx && ctx.selectedTable ? ctx.selectedTable : null;
    var currentQuery = ctx && ctx.currentQuery ? ctx.currentQuery.trim() : "";
    var lastError = ctx && ctx.lastError ? ctx.lastError : "";
    var mode = ctx && ctx.mode ? ctx.mode : "chat";

    // Detect if the user mentioned a specific real table name in their prompt.
    for (var i = 0; i < SchemaStore.tables.length; i++) {
      var t = SchemaStore.tables[i];
      var re = new RegExp("\\b" + escapeRegExp(t.name) + "\\b", "i");
      if (re.test(prompt)) {
        selectedTable = SchemaStore.getDisplayTableName(t);
        break;
      }
    }

    var p = SchemaStore.getTableProfile(selectedTable);
    var snippets = getSnippets(selectedTable);

    // General PostgreSQL / Setup / DDL chat questions (great even before connecting to a DB)
    if (/^(hi|hello|chào|xin chào|hey)\b/i.test(lower)) {
      return (
        "Chào bạn! Mình là **Database Management AI**. Bạn có thể hỏi mình bất kỳ câu nào về PostgreSQL & SQL:\n" +
        "- *\"Tạo bảng users và orders có khóa ngoại\"*\n" +
        "- *\"Khởi động PostgreSQL bằng Docker trên localhost\"*\n" +
        "- *\"Top 10 bản ghi mới nhất\"*, *\"Tìm bản ghi trùng lặp\"*, *\"Tối ưu SQL\"*\n\n" +
        "💡 Nhấn biểu tượng **⚙** phía trên để nối **Gemini / OpenAI / Claude / Ollama** cho hội thoại AI đầy đủ."
      );
    }
    if (/tạo bảng|create table|schema mẫu/.test(lower)) {
      return wrapOffline(
        "Mẫu tạo bảng chuẩn PostgreSQL (UUID/BIGINT PK, Foreign Key, Index & Timestamp):",
        "CREATE TABLE IF NOT EXISTS users (\n" +
        "  id BIGSERIAL PRIMARY KEY,\n" +
        "  email TEXT NOT NULL UNIQUE,\n" +
        "  full_name TEXT NOT NULL,\n" +
        "  status TEXT NOT NULL DEFAULT 'active',\n" +
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n" +
        ");\n\n" +
        "CREATE TABLE IF NOT EXISTS orders (\n" +
        "  id BIGSERIAL PRIMARY KEY,\n" +
        "  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n" +
        "  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,\n" +
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n" +
        ");\n\n" +
        "CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders (user_id, created_at DESC);"
      );
    }
    if (/docker|khởi động|cài|chạy postgres|start postgres|localhost/.test(lower)) {
      return (
        "Bạn có thể khởi động nhanh PostgreSQL trên `localhost:5432` rồi bấm **⚡ Auto Connect Localhost**:\n\n" +
        "```bash\n" +
        "# Chạy nhanh bằng Docker\n" +
        "docker run -d --name pg-local -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:17\n\n" +
        "# Hoặc trên macOS (Homebrew)\n" +
        "brew services start postgresql@17\n" +
        "```"
      );
    }
    if (/backup|dump|export|sao lưu|restore/.test(lower)) {
      return (
        "Lệnh backup & restore PostgreSQL chuẩn bằng `pg_dump` / `pg_restore`:\n\n" +
        "```bash\n" +
        "# Backup định dạng nén custom (.dump)\n" +
        "pg_dump -h localhost -U postgres -Fc mydb > mydb_$(date +%Y%m%d).dump\n\n" +
        "# Restore vào database mới\n" +
        "pg_restore -h localhost -U postgres -d mydb_new --no-owner mydb.dump\n" +
        "```"
      );
    }
    if (/user|role|quyền|grant|permission/.test(lower)) {
      return wrapOffline(
        "Tạo user chỉ đọc (read-only) an toàn trong PostgreSQL:",
        "CREATE ROLE readonly_user WITH LOGIN PASSWORD 'strong_password';\n" +
        "GRANT CONNECT ON DATABASE current_db TO readonly_user;\n" +
        "GRANT USAGE ON SCHEMA public TO readonly_user;\n" +
        "GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly_user;\n" +
        "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO readonly_user;"
      );
    }

    // Handle error fixing offline
    if (mode === "fix" || /sửa lỗi|fix|error|lỗi/.test(lower)) {
      return buildOfflineErrorDiagnosis(currentQuery, lastError, p);
    }

    // Handle explain offline
    if (mode === "explain" || /giải thích|explain/.test(lower)) {
      return buildOfflineExplain(currentQuery, p);
    }

    // Handle optimize offline
    if (mode === "optimize" || /tối ưu|optimize|nhanh hơn|chậm|performance|index/.test(lower)) {
      return buildOfflineOptimize(currentQuery, p);
    }

    // Match common user intents to live schema-aware SQL
    var limitMatch = prompt.match(/\btop\s*(\d+)\b|\b(\d+)\s*(?:dòng|bản ghi|rows|records|user|người dùng)\b/i);
    var customLimit = limitMatch ? (limitMatch[1] || limitMatch[2]) : null;

    if (/trùng|duplicate/.test(lower)) {
      return wrapOffline("Gợi ý tìm bản ghi trùng lặp trên `" + p.name + "`:", findSnippetById(snippets, "find_duplicates").sql);
    }
    if (/lock|block|chặn/.test(lower)) {
      return wrapOffline("Kiểm tra các query đang bị lock / block trong PostgreSQL:", findSnippetById(snippets, "dba_blocking_locks").sql);
    }
    if (/slow|chạy lâu|đang chạy|active/.test(lower)) {
      return wrapOffline("Danh sách query đang chạy lâu trong `pg_stat_activity`:", findSnippetById(snippets, "dba_active_slow_queries").sql);
    }
    if (/nặng|dung lượng|size|lớn nhất|largest/.test(lower)) {
      return wrapOffline("Top 20 bảng chiếm nhiều dung lượng nhất (Data + Index):", findSnippetById(snippets, "dba_largest_tables").sql);
    }
    if (/unused|không dùng|thừa/.test(lower)) {
      return wrapOffline("Danh sách Index không được sử dụng (`idx_scan = 0`):", findSnippetById(snippets, "dba_unused_indexes").sql);
    }
    if (/bloat|vacuum|dead/.test(lower)) {
      return wrapOffline("Kiểm tra Dead Tuples & trạng thái Autovacuum:", findSnippetById(snippets, "dba_table_bloat").sql);
    }
    if (/cache|buffer/.test(lower)) {
      return wrapOffline("Kiểm tra Cache Hit Ratio của database hiện tại:", findSnippetById(snippets, "dba_cache_hit").sql);
    }
    if (/join|khóa ngoại|foreign|liên kết|quan hệ/.test(lower)) {
      return wrapOffline("Gợi ý JOIN dựa trên Foreign Key thực tế của `" + p.name + "`:", findSnippetById(snippets, "fk_join").sql);
    }
    if (/tăng trưởng|growth|so sánh/.test(lower)) {
      return wrapOffline("Báo cáo tăng trưởng theo tháng bằng Window Function `LAG()`:", findSnippetById(snippets, "growth_lag").sql);
    }
    if (/lũy kế|running|tích lũy/.test(lower)) {
      return wrapOffline("Tổng lũy kế theo ngày bằng `SUM() OVER`:", findSnippetById(snippets, "running_total").sql);
    }
    if (/theo ngày|hàng ngày|tháng|trend|xu hướng|30 ngày|7 ngày/.test(lower)) {
      return wrapOffline("Thống kê dữ liệu theo ngày trên `" + p.name + "`:", findSnippetById(snippets, "daily_trend").sql);
    }
    if (/đếm|count|nhóm|group|phân bố|thống kê/.test(lower)) {
      return wrapOffline("Thống kê số lượng & phần trăm theo `" + p.groupCol + "` trên `" + p.name + "`:", findSnippetById(snippets, "count_by_group").sql);
    }
    if (/upsert|conflict/.test(lower)) {
      return wrapOffline("Mẫu `UPSERT` chuẩn PostgreSQL cho `" + p.name + "`:", findSnippetById(snippets, "upsert").sql);
    }
    if (/json/.test(lower)) {
      return wrapOffline("Mẫu truy vấn JSONB cho `" + p.name + "`:", findSnippetById(snippets, "jsonb_query").sql);
    }
    if (/null|trống|rỗng/.test(lower)) {
      return wrapOffline("Kiểm tra tỷ lệ NULL trên `" + p.name + "`:", findSnippetById(snippets, "null_audit").sql);
    }

    // Default helpful schema-aware query
    var lim = customLimit || 20;
    var cols = p.columns.slice(0, 8).join(",\n  ");
    var defaultSql =
      "SELECT\n  " + cols + "\n" +
      "FROM " + p.name + "\n" +
      "ORDER BY " + p.pk + " DESC\n" +
      "LIMIT " + lim + ";";

    return (
      "Gợi ý nhanh (Offline Smart Mode) cho bảng `" + p.name + "`:\n\n" +
      "```sql\n" + defaultSql + "\n```\n\n" +
      "💡 *Mẹo: Nhấn **⚙ AI Settings** để kết nối Gemini / OpenAI / Claude hoặc Ollama local nếu bạn muốn AI tự viết SQL từ mọi câu hỏi ngôn ngữ tự nhiên phức tạp.*"
    );
  }

  function buildOfflineErrorDiagnosis(sql, errorText, profile) {
    var tips = [];
    var lowerErr = (errorText || "").toLowerCase();

    if (lowerErr.indexOf("does not exist") !== -1) {
      tips.push("- Kiểm tra lại chính tả tên bảng hoặc cột (PostgreSQL phân biệt chữ hoa/thường nếu đặt trong dấu ngoặc kép `\"\"`).");
      if (profile.columns.length) {
        tips.push("- Các cột hợp lệ của `" + profile.name + "`: `" + profile.columns.slice(0, 12).join("`, `") + "`.");
      }
    }
    if (lowerErr.indexOf("must appear in the group by") !== -1) {
      tips.push("- Mọi cột trong `SELECT` không nằm trong hàm tổng hợp (`COUNT`, `SUM`, `AVG`...) bắt buộc phải liệt kê trong `GROUP BY`.");
    }
    if (lowerErr.indexOf("syntax error") !== -1) {
      tips.push("- Kiểm tra thiếu dấu phẩy `,`, thiếu ngoặc đơn `)`, hoặc dùng nháy kép `\"\"` thay vì nháy đơn `''` cho chuỗi.");
    }
    if (lowerErr.indexOf("invalid input syntax") !== -1) {
      tips.push("- Kiểu dữ liệu truyền vào không khớp với kiểu cột (ví dụ: ép kiểu rõ bằng `::integer`, `::uuid`, hoặc `::timestamp`).");
    }
    if (!tips.length) {
      tips.push("- Hãy kiểm tra schema bảng/cột và thử chạy lại với `LIMIT 50`.");
      tips.push("- Cấu hình **AI Settings** (Gemini / OpenAI / Claude / Ollama) để AI tự động viết lại câu SQL đã sửa lỗi hoàn chỉnh.");
    }

    var out = "**Phân tích lỗi PostgreSQL (Offline Mode):**\n";
    if (errorText) {
      out += "> `" + errorText + "`\n\n";
    }
    out += tips.join("\n");
    if (sql) {
      out += "\n\nSQL đã được định dạng lại để dễ rà lỗi:\n```sql\n" + formatSQL(sql) + "\n```";
    }
    return out;
  }

  function buildOfflineExplain(sql, profile) {
    if (!sql) {
      return "Trình soạn thảo đang trống. Hãy nhập một câu SQL hoặc chọn mẫu từ **SQL Snippets** rồi nhấn **Explain**.";
    }
    var refs = extractTableReferences(sql);
    var tableNames = refs.tables.map(function (t) { return "`" + SchemaStore.getDisplayTableName(t) + "`"; });
    var notes = [];
    if (/\bSELECT\s+\*/i.test(sql)) notes.push("- Đang dùng `SELECT *`: nên chỉ định rõ các cột cần thiết để giảm I/O.");
    if (/\bJOIN\b/i.test(sql)) notes.push("- Có phép `JOIN`: đảm bảo các cột trong điều kiện `ON` đã có index.");
    if (/\bGROUP\s+BY\b/i.test(sql)) notes.push("- Có gom nhóm `GROUP BY` để tổng hợp dữ liệu.");
    if (/\bORDER\s+BY\b/i.test(sql) && !/\bLIMIT\b/i.test(sql)) notes.push("- Có `ORDER BY` nhưng chưa có `LIMIT` — có thể tốn bộ nhớ sort trên bảng lớn.");
    if (!/\bWHERE\b/i.test(sql) && /\b(UPDATE|DELETE)\b/i.test(sql)) notes.push("- ⚠️ **CẢNH BÁO:** Câu lệnh `UPDATE`/`DELETE` chưa có mệnh đề `WHERE`!");

    return (
      "**Tóm tắt nhanh câu SQL (Offline Mode):**\n" +
      (tableNames.length ? "- Bảng liên quan: " + tableNames.join(", ") + "\n" : "") +
      (notes.length ? notes.join("\n") + "\n" : "- Truy vấn đọc dữ liệu cơ bản trên `" + profile.name + "`.\n") +
      "\nChạy `EXPLAIN (ANALYZE, BUFFERS)` để xem chi tiết execution plan:\n```sql\nEXPLAIN (ANALYZE, BUFFERS)\n" + sql + "\n```"
    );
  }

  function buildOfflineOptimize(sql, profile) {
    var suggestions = [];
    if (!sql) {
      return wrapOffline(
        "Chưa có SQL trong editor — dưới đây là query kiểm tra các bảng thiếu Index (High Seq Scan):",
        findSnippetById(getSnippets(profile.name), "dba_missing_indexes").sql
      );
    }

    if (/\bSELECT\s+\*/i.test(sql)) {
      suggestions.push("1. **Tránh `SELECT *`**: liệt kê cột cụ thể để hỗ trợ Index-Only Scan và giảm băng thông.");
    }
    if (/\bLIKE\s+'%/i.test(sql) || /\bILIKE\s+'%/i.test(sql)) {
      suggestions.push("2. **Leading wildcard `LIKE '%...'`**: B-Tree index không dùng được; hãy cân nhắc `pg_trgm` GIN index (`CREATE INDEX CONCURRENTLY ... USING gin (col gin_trgm_ops)`).");
    }
    if (/\bOFFSET\s+\d+/i.test(sql)) {
      suggestions.push("3. **Phân trang bằng `OFFSET`**: chậm dần khi trang sâu; nên chuyển sang Keyset Pagination (`WHERE id < last_id ORDER BY id DESC LIMIT 50`).");
    }
    if (!/\bLIMIT\b/i.test(sql) && /^\s*SELECT\b/i.test(sql)) {
      suggestions.push("4. **Thiếu `LIMIT`**: thêm `LIMIT 100` khi khám phá dữ liệu để tránh tải toàn bộ bảng.");
    }
    if (!suggestions.length) {
      suggestions.push("1. Kiểm tra `EXPLAIN (ANALYZE, BUFFERS)` để phát hiện `Seq Scan` trên bảng lớn.");
      suggestions.push("2. Đảm bảo các cột trong `WHERE`, `JOIN ON`, và `ORDER BY` đều có composite index phù hợp.");
    }

    var optimized = sql;
    if (!/\bLIMIT\b/i.test(sql) && /^\s*SELECT\b/i.test(sql)) {
      optimized = sql.replace(/;\s*$/, "") + "\nLIMIT 100;";
    }

    return (
      "**Gợi ý tối ưu PostgreSQL (Offline Mode):**\n" +
      suggestions.join("\n") +
      "\n\nQuery phân tích thực thi chi tiết:\n```sql\nEXPLAIN (ANALYZE, BUFFERS)\n" + optimized + "\n```"
    );
  }

  function findSnippetById(snippets, id) {
    for (var i = 0; i < snippets.length; i++) {
      if (snippets[i].id === id) return snippets[i];
    }
    return snippets[0];
  }

  function wrapOffline(title, sql) {
    return title + "\n\n```sql\n" + sql + "\n```";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  global.SqlIntellisense = {
    SchemaStore: SchemaStore,
    getSnippets: getSnippets,
    getContextualQuickSuggestions: getContextualQuickSuggestions,
    createSmartCompleter: createSmartCompleter,
    extractTableReferences: extractTableReferences,
    formatSQL: formatSQL,
    generateOfflineResponse: generateOfflineResponse
  };
})(window);
