(function (global, $) {
  "use strict";

  var THEME_STORAGE_KEY = "dbai_accent_theme";
  var SIDEBAR_COLLAPSE_KEY = "dbai_sidebar_collapsed";
  var DEFAULT_ACCENT = "#008ddd";

  var THEME_PRESETS = [
    { id: "cobalt_studio", name: "Cobalt Studio", tag: "Default · Clean Tech", desc: "Tông xanh Cobalt #008ddd hiện đại, độ tương phản rõ nét cho SQL & Data Grid.", radius: "10px", surface: "#f7fafd", hex: "#008ddd", hover: "#0072b5", dark: "#005b96", soft: "#eef7fd", soft2: "#e2f2fc", border: "#cde4f5" },
    { id: "linear_indigo", name: "Linear Indigo", tag: "SaaS · Ultra-Crisp", desc: "Phong cách Linear/SaaS tinh gọn với Indigo sắc sảo và bo góc gọn 8px.", radius: "8px", surface: "#f8f9ff", hex: "#4f46e5", hover: "#4338ca", dark: "#3730a3", soft: "#eef2ff", soft2: "#e0e7ff", border: "#c7d2fe" },
    { id: "supabase_emerald", name: "Supabase Emerald", tag: "Database · Developer", desc: "Cảm hứng Database Studio với tông Emerald xanh ngọc dịu mắt cho dev.", radius: "8px", surface: "#f6fcf9", hex: "#059669", hover: "#047857", dark: "#065f46", soft: "#ecfdf5", soft2: "#d1fae5", border: "#a7f3d0" },
    { id: "vercel_slate", name: "Vercel Minimal Slate", tag: "Monochrome · Sharp", desc: "Tối giản chuẩn developer, bo góc sắc 6px, độ tập trung cao vào dữ liệu.", radius: "6px", surface: "#f8fafc", hex: "#1e293b", hover: "#0f172a", dark: "#020617", soft: "#f1f5f9", soft2: "#e2e8f0", border: "#cbd5e1" },
    { id: "stripe_violet", name: "Stripe Violet", tag: "Fintech · Soft Modern", desc: "Mềm mại với bo góc 12px và tím Violet sang trọng cho dashboard fintech.", radius: "12px", surface: "#faf8ff", hex: "#7c3aed", hover: "#6d28d9", dark: "#5b21b6", soft: "#f5f3ff", soft2: "#ede9fe", border: "#ddd6fe" },
    { id: "amber_ops", name: "Amber Enterprise Ops", tag: "Analytics · High-Vis", desc: "Sắc cam hổ phách nổi bật dành cho hệ thống monitoring, vận hành & BI.", radius: "10px", surface: "#fffdf7", hex: "#d97706", hover: "#b45309", dark: "#92400e", soft: "#fffbeb", soft2: "#fef3c7", border: "#fde68a" }
  ];

  var PG_TYPES = [
    "BIGSERIAL", "SERIAL", "UUID", "TEXT", "VARCHAR(255)",
    "INTEGER", "BIGINT", "NUMERIC(12,2)", "BOOLEAN",
    "TIMESTAMPTZ", "TIMESTAMP", "DATE", "JSONB"
  ];

  var ICON_GALLERY = [
    { name: "database", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>' },
    { name: "sparkles-ai", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z"/></svg>' },
    { name: "schema-grid", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>' },
    { name: "diagram-erd", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><rect x="2" y="3" width="8" height="6" rx="1.5"/><rect x="14" y="15" width="8" height="6" rx="1.5"/><path d="M10 6h4a2 2 0 0 1 2 2v7"/></svg>' },
    { name: "api-code", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 16l4-4-4-4"/><path d="M6 8l-4 4 4 4"/><path d="M14.5 4l-5 16"/></svg>' },
    { name: "design-palette", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="9.5" cy="9.5" r="1"/><circle cx="14.5" cy="9.5" r="1"/><circle cx="9.5" cy="14.5" r="1"/><path d="M16 14.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z"/></svg>' },
    { name: "terminal-sql", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>' },
    { name: "play-run", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><polygon points="6 3 20 12 6 21 6 3" fill="currentColor" stroke="none"/></svg>' },
    { name: "bolt-optimize", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>' },
    { name: "shield-key", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>' },
    { name: "search-explain", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' },
    { name: "chat-ai", svg: '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' }
  ];

  var studioState = {
    schemaView: "live", // "live" | "blueprints"
    schemaFilter: "All",
    blueprintCategory: "All",
    activeBlueprintId: null,
    diagramMode: "erd", // "erd" | "architecture"
    diagramSource: "live", // "live" | blueprintId
    zoom: 1,
    nodePositions: {},
    highlightedTable: null,
    designerColumns: []
  };

  function getSchemaStore() {
    return global.SqlIntellisense ? global.SqlIntellisense.SchemaStore : null;
  }

  function getBlueprintsApi() {
    return global.DbBlueprints || null;
  }

  function getActiveDiagramSource() {
    if (studioState.diagramSource && studioState.diagramSource !== "live") {
      var bpApi = getBlueprintsApi();
      var bpSchema = bpApi ? bpApi.getSchema(studioState.diagramSource) : null;
      if (bpSchema) return bpSchema;
    }
    return getSchemaStore();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function copyTextWithFeedback(text, $btn, origHtml) {
    if (typeof copyToClipboard === "function") {
      copyToClipboard(text);
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () {});
    }
    if ($btn) {
      var prev = origHtml || $btn.html();
      $btn.html("<i class='fa fa-check'></i> Copied");
      setTimeout(function () { $btn.html(prev); }, 1200);
    }
  }

  function openQueryWithSql(sql, runNow) {
    if (typeof showQueryPanel === "function") {
      showQueryPanel();
    }
    if (typeof editor !== "undefined" && editor) {
      editor.setValue(sql, -1);
      editor.clearSelection();
      editor.focus();
    }
    if (runNow && typeof runQuery === "function") {
      runQuery();
    }
  }

  function buildSampleEcommerceDDL() {
    return (
      "CREATE TABLE IF NOT EXISTS users (\n" +
      "  id BIGSERIAL PRIMARY KEY,\n" +
      "  email TEXT NOT NULL UNIQUE,\n" +
      "  full_name TEXT NOT NULL,\n" +
      "  role TEXT NOT NULL DEFAULT 'customer',\n" +
      "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n" +
      ");\n\n" +
      "CREATE TABLE IF NOT EXISTS products (\n" +
      "  id BIGSERIAL PRIMARY KEY,\n" +
      "  sku TEXT NOT NULL UNIQUE,\n" +
      "  name TEXT NOT NULL,\n" +
      "  price NUMERIC(12, 2) NOT NULL DEFAULT 0,\n" +
      "  stock INTEGER NOT NULL DEFAULT 0,\n" +
      "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n" +
      ");\n\n" +
      "CREATE TABLE IF NOT EXISTS orders (\n" +
      "  id BIGSERIAL PRIMARY KEY,\n" +
      "  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n" +
      "  status TEXT NOT NULL DEFAULT 'pending',\n" +
      "  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,\n" +
      "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n" +
      ");\n\n" +
      "CREATE TABLE IF NOT EXISTS order_items (\n" +
      "  id BIGSERIAL PRIMARY KEY,\n" +
      "  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,\n" +
      "  product_id BIGINT NOT NULL REFERENCES products(id),\n" +
      "  quantity INTEGER NOT NULL DEFAULT 1,\n" +
      "  unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0\n" +
      ");\n\n" +
      "CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);\n" +
      "CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);"
    );
  }

  /* ========================================================================
     1. DB SCHEMA STUDIO & VISUAL TABLE DESIGNER
     ======================================================================== */

  function generateTableDDL(tbl, foreignKeys) {
    var display = tbl.schema && tbl.schema !== "public"
      ? '"' + tbl.schema + '"."' + tbl.name + '"'
      : '"' + tbl.name + '"';
    var lines = [];
    var pks = [];
    var cols = tbl.columns || [];

    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      var def = '  "' + c.name + '" ' + c.type.toUpperCase();
      if (!c.nullable) def += " NOT NULL";
      if (c.default) def += " DEFAULT " + c.default;
      lines.push(def);
      if (c.pk) pks.push('"' + c.name + '"');
    }

    if (pks.length) {
      lines.push("  PRIMARY KEY (" + pks.join(", ") + ")");
    }

    var fks = (foreignKeys || []).filter(function (f) {
      return f.source_schema === tbl.schema && f.source_table === tbl.name;
    });
    for (var j = 0; j < fks.length; j++) {
      var fk = fks[j];
      var tgt = fk.target_schema && fk.target_schema !== "public"
        ? '"' + fk.target_schema + '"."' + fk.target_table + '"'
        : '"' + fk.target_table + '"';
      lines.push(
        '  CONSTRAINT "' + fk.constraint + '" FOREIGN KEY ("' + fk.source_column + '") REFERENCES ' + tgt + ' ("' + fk.target_column + '")'
      );
    }

    var ddl = "CREATE TABLE " + display + " (\n" + lines.join(",\n") + "\n);";
    if (tbl.indexes && tbl.indexes.length) {
      for (var k = 0; k < tbl.indexes.length; k++) {
        var idx = tbl.indexes[k];
        if (idx.definition && idx.definition.indexOf("PRIMARY") === -1 && !/_pkey$/i.test(idx.name)) {
          ddl += "\n" + idx.definition + ";";
        }
      }
    }
    return ddl;
  }

  function generateFullDatabaseDDL() {
    var store = getSchemaStore();
    if (!store || !store.tables.length) return "-- Database has no tables yet.";
    var chunks = ["-- Generated by Database Management AI\n"];
    for (var i = 0; i < store.tables.length; i++) {
      chunks.push(generateTableDDL(store.tables[i], store.foreignKeys));
    }
    return chunks.join("\n\n");
  }

  function renderSchemaPanel() {
    $(".schema-view-tab").removeClass("active");
    $('.schema-view-tab[data-view="' + studioState.schemaView + '"]').addClass("active");

    if (studioState.schemaView === "blueprints") {
      $("#schema_live_section").hide();
      $("#schema_blueprints_section").show();
      renderBlueprintsGallery();
      return;
    }

    $("#schema_blueprints_section").hide();
    $("#schema_live_section").show();

    var store = getSchemaStore();
    var tables = store ? store.tables : [];
    var fks = store ? store.foreignKeys : [];

    // Compute stats
    var schemaSet = {};
    var totalCols = 0;
    var totalIndexes = 0;
    var totalRows = 0;
    for (var i = 0; i < tables.length; i++) {
      schemaSet[tables[i].schema || "public"] = true;
      totalCols += (tables[i].columns || []).length;
      totalIndexes += (tables[i].indexes || []).length;
      totalRows += Number(tables[i].estimated_rows || 0);
    }
    var schemaNames = Object.keys(schemaSet).sort();

    $("#schema_stat_tables").text(tables.length);
    $("#schema_stat_columns").text(totalCols);
    $("#schema_stat_fks").text(fks.length);
    $("#schema_stat_indexes").text(totalIndexes);
    $("#schema_stat_rows").text(totalRows.toLocaleString());

    // Schema tabs
    var tabsBox = $("#schema_filter_tabs").empty();
    var allList = ["All"].concat(schemaNames);
    if (allList.indexOf(studioState.schemaFilter) === -1) {
      studioState.schemaFilter = "All";
    }
    for (var s = 0; s < allList.length; s++) {
      (function (name) {
        var btn = $("<button type='button' class='apis-cat-tab'/>")
          .text(name === "All" ? "Tất cả (" + tables.length + ")" : name)
          .toggleClass("active", studioState.schemaFilter === name)
          .on("click", function () {
            studioState.schemaFilter = name;
            renderSchemaPanel();
          });
        tabsBox.append(btn);
      })(allList[s]);
    }

    var q = $.trim($("#schema_search_input").val() || "").toLowerCase();
    var grid = $("#schema_cards_grid").empty();

    if (!tables.length) {
      var bpApi = getBlueprintsApi();
      var featuredHtml = "";
      if (bpApi && bpApi.all && bpApi.all.length) {
        featuredHtml = "<div class='blueprint-quick-grid'>";
        for (var bi = 0; bi < bpApi.all.length; bi++) {
          var bp = bpApi.all[bi];
          featuredHtml +=
            "<div class='blueprint-quick-tile'>" +
              "<div class='bp-quick-top'><span class='schema-badge'>" + escapeHtml(bp.category) + "</span><strong>" + escapeHtml(bp.shortName) + "</strong></div>" +
              "<div class='bp-quick-meta'>" + escapeHtml(bp.badge) + "</div>" +
              "<div class='bp-quick-actions'>" +
                "<button type='button' class='btn btn-xs btn-default bp-preview-erd-btn' data-bp='" + escapeHtml(bp.id) + "'><i class='fa fa-sitemap'></i> Xem ERD</button>" +
                "<button type='button' class='btn btn-xs btn-primary bp-open-detail-btn' data-bp='" + escapeHtml(bp.id) + "'><i class='fa fa-bolt'></i> Dùng mẫu</button>" +
              "</div>" +
            "</div>";
        }
        featuredHtml += "</div>";
      }

      var empty = $(
        "<div class='studio-empty-hero'>" +
          "<h4>Chưa có bảng nào trong database hiện tại</h4>" +
          "<p>Chọn ngay một <strong>Mẫu thiết kế DB chuẩn</strong> bên dưới (Game, Web E-Commerce, SaaS, CMS, Fintech, Booking) để xem sơ đồ ERD hoặc tạo bảng tự động, hoặc dùng <strong>Visual Table Designer</strong>.</p>" +
          "<div class='studio-empty-actions'>" +
            "<button type='button' class='btn btn-sm btn-primary' id='schema_empty_new_table'><i class='fa fa-plus'></i> Visual Table Designer</button>" +
            "<button type='button' class='btn btn-sm btn-default' id='schema_empty_open_blueprints'><i class='fa fa-cubes'></i> Xem toàn bộ Mẫu DB chuẩn</button>" +
          "</div>" +
          featuredHtml +
        "</div>"
      );
      grid.append(empty);
      return;
    }

    // Build outgoing FK lookup by table+column
    var fkLookup = {};
    for (var f = 0; f < fks.length; f++) {
      var fk = fks[f];
      var key = (fk.source_schema + "." + fk.source_table + "." + fk.source_column).toLowerCase();
      fkLookup[key] = fk.target_table + "." + fk.target_column;
    }

    var filtered = tables.filter(function (tbl) {
      if (studioState.schemaFilter !== "All" && tbl.schema !== studioState.schemaFilter) return false;
      if (!q) return true;
      if (tbl.name.toLowerCase().indexOf(q) !== -1) return true;
      return (tbl.columns || []).some(function (c) {
        return c.name.toLowerCase().indexOf(q) !== -1 || c.type.toLowerCase().indexOf(q) !== -1;
      });
    });

    if (!filtered.length) {
      grid.append($("<div class='api-card'/>").text("Không tìm thấy bảng hoặc cột phù hợp."));
      return;
    }

    for (var t = 0; t < filtered.length; t++) {
      (function (tbl) {
        var displayName = store.getDisplayTableName(tbl);
        var card = $("<div class='schema-table-card'/>");

        var head = $("<div class='schema-card-head'/>");
        var left = $("<div class='schema-card-title'/>").append(
          $("<span class='schema-badge'/>").text(tbl.schema),
          $("<strong/>").text(tbl.name),
          $("<span class='schema-rows-pill'/>").text("~" + Number(tbl.estimated_rows || 0).toLocaleString() + " rows")
        );

        var actions = $("<div class='schema-card-actions'/>");
        var ddlBtn = $("<button type='button' class='btn btn-xs btn-default' title='Copy CREATE TABLE DDL'/>")
          .html("<i class='fa fa-copy'></i> DDL")
          .on("click", function () {
            copyTextWithFeedback(generateTableDDL(tbl, fks), $(this));
          });
        var erdBtn = $("<button type='button' class='btn btn-xs btn-default' title='Xem trong ER Diagram'/>")
          .html("<i class='fa fa-sitemap'></i> ERD")
          .on("click", function () {
            studioState.highlightedTable = displayName;
            studioState.diagramMode = "erd";
            showDiagramPanel();
          });
        var queryBtn = $("<button type='button' class='btn btn-xs btn-primary' title='Query bảng này'/>")
          .html("<i class='fa fa-play'></i> Query")
          .on("click", function () {
            openQueryWithSql("SELECT *\nFROM " + displayName + "\nLIMIT 100;", true);
          });
        actions.append(ddlBtn, erdBtn, queryBtn);
        head.append(left, actions);
        card.append(head);

        var colList = $("<div class='schema-col-list'/>");
        var cols = tbl.columns || [];
        for (var ci = 0; ci < cols.length; ci++) {
          var col = cols[ci];
          var fkKey = (tbl.schema + "." + tbl.name + "." + col.name).toLowerCase();
          var fkTarget = fkLookup[fkKey];

          var row = $("<div class='schema-col-row'/>");
          var nameCell = $("<div class='schema-col-name'/>");
          if (col.pk) nameCell.append($("<span class='col-tag pk'/>").text("PK"));
          if (fkTarget) nameCell.append($("<span class='col-tag fk' title='FK -> " + escapeHtml(fkTarget) + "'/>").text("FK"));
          nameCell.append($("<span/>").text(col.name));
          if (fkTarget) {
            nameCell.append($("<span class='col-fk-ref'/>").text("→ " + fkTarget));
          }

          var metaCell = $("<div class='schema-col-meta'/>").append(
            $("<code/>").text(col.type),
            col.nullable ? $("<span class='col-null'>NULL</span>") : $("<span class='col-notnull'>NOT NULL</span>")
          );
          row.append(nameCell, metaCell);
          colList.append(row);
        }
        card.append(colList);

        if (tbl.indexes && tbl.indexes.length) {
          var idxFoot = $("<div class='schema-card-foot'/>");
          idxFoot.append($("<span class='foot-label'/>").text("Indexes (" + tbl.indexes.length + "): "));
          for (var ii = 0; ii < tbl.indexes.length; ii++) {
            idxFoot.append($("<code class='idx-chip'/>").text(tbl.indexes[ii].name));
          }
          card.append(idxFoot);
        }

        grid.append(card);
      })(filtered[t]);
    }
  }

  /* ---------------- Production DB Blueprints Gallery & Modal ---------------- */

  function getServerDatabaseSet() {
    var set = {};
    $("#sidebar_db_select option").each(function () {
      var v = $.trim($(this).val());
      if (v) set[v] = true;
    });
    return set;
  }

  function provisionAllSampleDatabases() {
    var bpApi = getBlueprintsApi();
    if (!bpApi || !bpApi.all || !bpApi.all.length) return;
    var $btn = $("#blueprints_provision_all_btn");
    var $status = $("#blueprints_provision_status");
    var existing = getServerDatabaseSet();
    var queue = bpApi.all.slice();
    var origDb = $.trim($("#current_database").text());
    var doneCount = 0;
    var createdCount = 0;

    $btn.prop("disabled", true);
    $status.text("⏳ Đang khởi tạo các mẫu database trên server...").removeClass("ok err");

    function next() {
      if (!queue.length) {
        $btn.prop("disabled", false);
        if (origDb) {
          apiCall("post", "/switchdb", { db: origDb }, function () {
            if (typeof loadSidebarDatabases === "function") loadSidebarDatabases(origDb);
            if (typeof loadSchemas === "function") loadSchemas();
            $status.text("✓ Hoàn tất! Đã sẵn sàng tất cả " + doneCount + " database mẫu (" + createdCount + " tạo mới). Chọn ngay ở dropdown DB góc trái!").removeClass("err").addClass("ok");
            setTimeout(renderBlueprintsGallery, 250);
          });
        } else {
          if (typeof loadSidebarDatabases === "function") loadSidebarDatabases();
          $status.text("✓ Đã khởi tạo xong " + doneCount + " database mẫu!").removeClass("err").addClass("ok");
          setTimeout(renderBlueprintsGallery, 250);
        }
        return;
      }

      var bp = queue.shift();
      var dbName = bp.defaultDbName;
      $status.text("⏳ (" + (doneCount + 1) + "/" + bpApi.all.length + ") Đang chuẩn bị database \"" + dbName + "\"...").removeClass("ok err");

      function seedIntoDb() {
        apiCall("post", "/switchdb", { db: dbName }, function (swResp) {
          if (swResp && swResp.error) {
            doneCount++;
            next();
            return;
          }
          var sql = bpApi.getFullSql(bp.id, true);
          executeQuery(sql, function () {
            doneCount++;
            next();
          });
        });
      }

      if (existing[dbName]) {
        seedIntoDb();
      } else {
        apiCall("post", "/databases", { name: dbName, encoding: "UTF8" }, function (crResp) {
          if (!crResp || !crResp.error) createdCount++;
          seedIntoDb();
        });
      }
    }

    next();
  }

  function renderBlueprintsGallery() {
    var bpApi = getBlueprintsApi();
    var grid = $("#blueprints_cards_grid").empty();
    if (!bpApi || !bpApi.all) return;
    var existingDbs = getServerDatabaseSet();
    var currentDb = $.trim($("#current_database").text());

    // Category pills
    var cats = ["All"];
    for (var i = 0; i < bpApi.all.length; i++) {
      if (cats.indexOf(bpApi.all[i].category) === -1) cats.push(bpApi.all[i].category);
    }
    var catBox = $("#blueprints_cat_tabs").empty();
    for (var c = 0; c < cats.length; c++) {
      (function (cat) {
        var count = cat === "All" ? bpApi.all.length : bpApi.list(cat).length;
        var btn = $("<button type='button' class='apis-cat-tab'/>")
          .text(cat === "All" ? "Tất cả (" + count + ")" : cat + " (" + count + ")")
          .toggleClass("active", studioState.blueprintCategory === cat)
          .on("click", function () {
            studioState.blueprintCategory = cat;
            renderBlueprintsGallery();
          });
        catBox.append(btn);
      })(cats[c]);
    }

    var q = $.trim($("#blueprints_search_input").val() || "").toLowerCase();
    var list = bpApi.list(studioState.blueprintCategory).filter(function (bp) {
      if (!q) return true;
      var hay = (bp.name + " " + bp.category + " " + bp.summary + " " + bp.tables.map(function (t) { return t.name; }).join(" ")).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (!list.length) {
      grid.append($("<div class='api-card'/>").text("Không tìm thấy mẫu DB nào phù hợp."));
      return;
    }

    for (var idx = 0; idx < list.length; idx++) {
      (function (bp) {
        var hasDb = Boolean(existingDbs[bp.defaultDbName]);
        var isCurrent = currentDb === bp.defaultDbName;
        var card = $("<div class='blueprint-card'/>").toggleClass("ready-db", hasDb);
        var metaRow = $("<div class='blueprint-card-meta'/>").append(
          $("<span class='schema-badge'/>").text(bp.category),
          $("<span class='schema-rows-pill'/>").text(bp.badge)
        );
        if (hasDb) {
          metaRow.append(
            $("<span class='bp-ready-pill'/>").html("<i class='fa fa-check-circle'></i> " + escapeHtml(bp.defaultDbName))
          );
        }
        var head = $("<div class='blueprint-card-head'/>").append(
          metaRow,
          $("<h4/>").text(bp.name),
          $("<p/>").text(bp.summary)
        );

        var tablesWrap = $("<div class='blueprint-tables-strip'/>");
        for (var ti = 0; ti < bp.tables.length; ti++) {
          tablesWrap.append($("<code class='idx-chip'/>").text(bp.tables[ti].name));
        }

        var tipBox = $("<div class='blueprint-tip'/>").append(
          $("<strong>Thiết kế chuẩn: </strong>"),
          $("<span/>").text((bp.bestPractices && bp.bestPractices[0]) || "")
        );

        var primaryBtn = hasDb
          ? $("<button type='button' class='btn btn-xs btn-primary bp-switch-db-btn'/>")
              .attr("data-db", bp.defaultDbName)
              .html(isCurrent ? "<i class='fa fa-check'></i> Đang mở" : "<i class='fa fa-database'></i> Mở DB này")
          : $("<button type='button' class='btn btn-xs btn-primary bp-apply-quick-btn'/>")
              .attr("data-bp", bp.id)
              .html("<i class='fa fa-bolt'></i> Tạo &amp; Apply");

        var footer = $("<div class='blueprint-card-actions'/>").append(
          $("<button type='button' class='btn btn-xs btn-default bp-preview-erd-btn'/>")
            .attr("data-bp", bp.id)
            .html("<i class='fa fa-sitemap'></i> Xem ERD"),
          $("<button type='button' class='btn btn-xs btn-default bp-open-detail-btn'/>")
            .attr("data-bp", bp.id)
            .html("<i class='fa fa-code'></i> Chi tiết &amp; DDL"),
          primaryBtn
        );

        card.append(head, tablesWrap, tipBox, footer);
        grid.append(card);
      })(list[idx]);
    }
  }

  function openBlueprintDetailModal(bpId) {
    var bpApi = getBlueprintsApi();
    var bp = bpApi ? bpApi.getById(bpId) : null;
    if (!bp) return;

    studioState.activeBlueprintId = bp.id;
    $("#bp_modal_title").text(bp.name);
    $("#bp_modal_badge").text(bp.category + " · " + bp.badge);
    $("#bp_modal_summary").text(bp.summary);
    $("#bp_modal_new_db_name").val(bp.defaultDbName || (bp.id + "_db"));
    $("#bp_modal_include_seed").prop("checked", true);
    $("#bp_modal_status").text("").removeClass("ok err");

    // Best practices
    var bpList = $("#bp_modal_practices").empty();
    for (var i = 0; i < (bp.bestPractices || []).length; i++) {
      bpList.append($("<li/>").text(bp.bestPractices[i]));
    }

    // Compact table structure overview
    var tblGrid = $("#bp_modal_tables").empty();
    for (var t = 0; t < bp.tables.length; t++) {
      var tbl = bp.tables[t];
      var tCard = $("<div class='bp-mini-table'/>");
      tCard.append($("<div class='bp-mini-head'/>").text(tbl.name + " (" + tbl.columns.length + " cols)"));
      var ul = $("<div class='bp-mini-cols'/>");
      for (var ci = 0; ci < tbl.columns.length; ci++) {
        var col = tbl.columns[ci];
        var row = $("<div class='bp-mini-col'/>");
        var left = $("<span/>");
        if (col.pk) left.append($("<span class='col-tag pk'/>").text("PK"), " ");
        left.append(document.createTextNode(col.name));
        row.append(left, $("<code/>").text(col.type));
        ul.append(row);
      }
      tCard.append(ul);
      tblGrid.append(tCard);
    }

    updateBlueprintModalSqlPreview();
    $("#blueprint_detail_modal").addClass("open");
  }

  function closeBlueprintDetailModal() {
    $("#blueprint_detail_modal").removeClass("open");
  }

  function updateBlueprintModalSqlPreview() {
    var bpApi = getBlueprintsApi();
    if (!bpApi || !studioState.activeBlueprintId) return;
    var includeSeed = $("#bp_modal_include_seed").is(":checked");
    $("#bp_modal_ddl_preview").text(bpApi.getFullSql(studioState.activeBlueprintId, includeSeed));
  }

  function applyBlueprintToCurrentDb(bpId, includeSeed, $statusEl, onSuccess) {
    var bpApi = getBlueprintsApi();
    var bp = bpApi ? bpApi.getById(bpId) : null;
    if (!bp) return;

    var sql = bpApi.getFullSql(bpId, includeSeed);
    if ($statusEl) {
      $statusEl.text("⏳ Đang áp dụng mẫu \"" + bp.shortName + "\" vào database hiện tại...").removeClass("ok err");
    }

    executeQuery(sql, function (resp) {
      if (resp && resp.error) {
        if ($statusEl) $statusEl.text("✗ " + resp.error).removeClass("ok").addClass("err");
        else alert("Apply blueprint failed: " + resp.error);
        return;
      }

      if ($statusEl) {
        $statusEl.text("✓ Đã áp dụng mẫu \"" + bp.shortName + "\" thành công!").removeClass("err").addClass("ok");
      }
      if (typeof loadSchemas === "function") loadSchemas();
      if (global.SqlIntellisense && global.SqlIntellisense.SchemaStore) {
        global.SqlIntellisense.SchemaStore.load(function () {
          studioState.diagramSource = "live";
          studioState.schemaView = "live";
          studioState.nodePositions = {};
          syncDiagramSourceSelect();
          if ($("#schema_panel").is(":visible")) renderSchemaPanel();
          if ($("#diagram_panel").is(":visible")) renderDiagramPanel();
          if (onSuccess) onSuccess();
        });
      } else if (onSuccess) {
        onSuccess();
      }
    });
  }

  function createDbAndApplyBlueprint() {
    var bpId = studioState.activeBlueprintId;
    var dbName = $.trim($("#bp_modal_new_db_name").val());
    var includeSeed = $("#bp_modal_include_seed").is(":checked");
    var $status = $("#bp_modal_status");

    if (!bpId) return;
    if (!dbName || !/^[a-zA-Z0-9_-]{1,63}$/.test(dbName)) {
      $status.text("Tên database không hợp lệ (chỉ dùng chữ, số, _, - tối đa 63 ký tự).").removeClass("ok").addClass("err");
      $("#bp_modal_new_db_name").focus();
      return;
    }

    $status.text("⏳ Đang tạo database mới \"" + dbName + "\"...").removeClass("ok err");
    apiCall("post", "/databases", { name: dbName, encoding: "UTF8" }, function (createResp) {
      if (createResp && createResp.error) {
        $status.text("✗ Tạo DB lỗi: " + createResp.error).removeClass("ok").addClass("err");
        return;
      }
      $status.text("⏳ Đang chuyển sang \"" + dbName + "\" và khởi tạo bảng...").removeClass("ok err");
      apiCall("post", "/switchdb", { db: dbName }, function (swResp) {
        if (swResp && swResp.error) {
          $status.text("✗ Chuyển DB lỗi: " + swResp.error).removeClass("ok").addClass("err");
          return;
        }
        var newDb = swResp.current_database || dbName;
        $("#current_database").text(newDb);
        if (typeof loadSidebarDatabases === "function") loadSidebarDatabases(newDb);

        applyBlueprintToCurrentDb(bpId, includeSeed, $status, function () {
          setTimeout(function () {
            closeBlueprintDetailModal();
            showDiagramPanel();
          }, 500);
        });
      });
    });
  }

  function previewBlueprintDiagram(bpId) {
    studioState.diagramSource = bpId;
    studioState.diagramMode = "erd";
    studioState.nodePositions = {};
    studioState.highlightedTable = null;
    studioState.zoom = 1;
    $("#diagram_zoom_label").text("100%");
    showDiagramPanel();
  }

  function syncDiagramSourceSelect() {
    var $sel = $("#diagram_source_select");
    if (!$sel.length) return;
    if ($sel.children().length === 0) {
      $sel.append($("<option/>").val("live").text("Live Database (hiện tại)"));
      var bpApi = getBlueprintsApi();
      if (bpApi && bpApi.all) {
        for (var i = 0; i < bpApi.all.length; i++) {
          var bp = bpApi.all[i];
          $sel.append($("<option/>").val(bp.id).text("Mẫu chuẩn: " + bp.shortName + " (" + bp.category + ")"));
        }
      }
    }
    $sel.val(studioState.diagramSource || "live");
  }

  /* ---------------- Visual Table Designer Modal ---------------- */

  function openTableDesignerModal() {
    $("#designer_table_name").val("");
    $("#designer_schema_name").val("public");
    $("#designer_status").text("").removeClass("ok err");
    studioState.designerColumns = [
      { name: "id", type: "BIGSERIAL", pk: true, notNull: true, unique: false, defaultVal: "", fkRef: "" },
      { name: "name", type: "TEXT", pk: false, notNull: true, unique: false, defaultVal: "", fkRef: "" },
      { name: "created_at", type: "TIMESTAMPTZ", pk: false, notNull: true, unique: false, defaultVal: "NOW()", fkRef: "" }
    ];
    renderDesignerColumns();
    updateDesignerPreview();
    $("#table_designer_modal").addClass("open");
    setTimeout(function () { $("#designer_table_name").focus(); }, 40);
  }

  function closeTableDesignerModal() {
    $("#table_designer_modal").removeClass("open");
  }

  function getExistingFkOptions() {
    var store = getSchemaStore();
    var opts = [""];
    if (!store) return opts;
    for (var i = 0; i < store.tables.length; i++) {
      var t = store.tables[i];
      var cols = t.columns || [];
      for (var j = 0; j < cols.length; j++) {
        if (cols[j].pk) {
          opts.push(store.getDisplayTableName(t) + "(" + cols[j].name + ")");
        }
      }
    }
    return opts;
  }

  function renderDesignerColumns() {
    var tbody = $("#designer_cols_body").empty();
    var fkOpts = getExistingFkOptions();

    for (var i = 0; i < studioState.designerColumns.length; i++) {
      (function (idx, col) {
        var tr = $("<tr/>");

        var nameIn = $("<input type='text' class='form-control input-sm'/>")
          .val(col.name)
          .attr("placeholder", "column_name")
          .on("input", function () { col.name = $(this).val(); updateDesignerPreview(); });

        var typeSel = $("<select class='form-control input-sm'/>");
        for (var ti = 0; ti < PG_TYPES.length; ti++) {
          typeSel.append($("<option/>").val(PG_TYPES[ti]).text(PG_TYPES[ti]).prop("selected", col.type === PG_TYPES[ti]));
        }
        typeSel.on("change", function () { col.type = $(this).val(); updateDesignerPreview(); });

        var pkChk = $("<input type='checkbox'/>").prop("checked", col.pk).on("change", function () {
          col.pk = $(this).is(":checked");
          if (col.pk) col.notNull = true;
          renderDesignerColumns();
          updateDesignerPreview();
        });

        var nnChk = $("<input type='checkbox'/>").prop("checked", col.notNull).on("change", function () {
          col.notNull = $(this).is(":checked");
          updateDesignerPreview();
        });

        var uqChk = $("<input type='checkbox'/>").prop("checked", col.unique).on("change", function () {
          col.unique = $(this).is(":checked");
          updateDesignerPreview();
        });

        var defIn = $("<input type='text' class='form-control input-sm'/>")
          .val(col.defaultVal)
          .attr("placeholder", "vd: NOW(), 0")
          .on("input", function () { col.defaultVal = $(this).val(); updateDesignerPreview(); });

        var fkSel = $("<select class='form-control input-sm'/>");
        for (var fi = 0; fi < fkOpts.length; fi++) {
          fkSel.append($("<option/>").val(fkOpts[fi]).text(fkOpts[fi] || "— Không —").prop("selected", col.fkRef === fkOpts[fi]));
        }
        fkSel.on("change", function () { col.fkRef = $(this).val(); updateDesignerPreview(); });

        var delBtn = $("<button type='button' class='btn btn-xs btn-default' title='Xóa cột'>&times;</button>")
          .on("click", function () {
            studioState.designerColumns.splice(idx, 1);
            renderDesignerColumns();
            updateDesignerPreview();
          });

        tr.append(
          $("<td/>").append(nameIn),
          $("<td/>").append(typeSel),
          $("<td class='text-center'/>").append(pkChk),
          $("<td class='text-center'/>").append(nnChk),
          $("<td class='text-center'/>").append(uqChk),
          $("<td/>").append(defIn),
          $("<td/>").append(fkSel),
          $("<td class='text-center'/>").append(delBtn)
        );
        tbody.append(tr);
      })(i, studioState.designerColumns[i]);
    }
  }

  function buildDesignerDDL() {
    var tableName = $.trim($("#designer_table_name").val()) || "new_table";
    var schemaName = $.trim($("#designer_schema_name").val()) || "public";
    var full = schemaName !== "public" ? '"' + schemaName + '"."' + tableName + '"' : '"' + tableName + '"';
    var lines = [];
    var pks = [];

    for (var i = 0; i < studioState.designerColumns.length; i++) {
      var c = studioState.designerColumns[i];
      var cname = $.trim(c.name);
      if (!cname) continue;
      var line = '  "' + cname + '" ' + c.type;
      if (c.notNull) line += " NOT NULL";
      if (c.unique && !c.pk) line += " UNIQUE";
      if ($.trim(c.defaultVal)) line += " DEFAULT " + $.trim(c.defaultVal);
      if (c.fkRef) line += " REFERENCES " + c.fkRef;
      lines.push(line);
      if (c.pk) pks.push('"' + cname + '"');
    }

    if (pks.length === 1) {
      lines = lines.map(function (l) {
        return l.indexOf('  ' + pks[0] + ' ') === 0 ? l + " PRIMARY KEY" : l;
      });
    } else if (pks.length > 1) {
      lines.push("  PRIMARY KEY (" + pks.join(", ") + ")");
    }

    return "CREATE TABLE " + full + " (\n" + lines.join(",\n") + "\n);";
  }

  function updateDesignerPreview() {
    $("#designer_ddl_preview").text(buildDesignerDDL());
  }

  function executeDesignerTable() {
    var tableName = $.trim($("#designer_table_name").val());
    var $status = $("#designer_status");
    if (!tableName) {
      $status.text("Vui lòng nhập tên bảng.").removeClass("ok").addClass("err");
      $("#designer_table_name").focus();
      return;
    }
    var ddl = buildDesignerDDL();
    $status.text("⏳ Đang tạo bảng \"" + tableName + "\"...").removeClass("ok err");
    executeQuery(ddl, function (resp) {
      if (resp && resp.error) {
        $status.text("✗ " + resp.error).removeClass("ok").addClass("err");
        return;
      }
      $status.text("✓ Đã tạo bảng \"" + tableName + "\" thành công!").removeClass("err").addClass("ok");
      if (typeof loadSchemas === "function") loadSchemas();
      setTimeout(function () {
        closeTableDesignerModal();
        if (global.SqlIntellisense && global.SqlIntellisense.SchemaStore) {
          global.SqlIntellisense.SchemaStore.load(function () {
            renderSchemaPanel();
            renderDiagramPanel();
          });
        }
      }, 450);
    });
  }

  /* ========================================================================
     2. INTERACTIVE ER DIAGRAM & SYSTEM ARCHITECTURE DIAGRAM
     ======================================================================== */

  function generateMermaidERD(sourceOverride) {
    var store = sourceOverride || getActiveDiagramSource();
    if (!store || !store.tables.length) {
      return "erDiagram\n  %% Chưa có bảng nào trong database";
    }
    var lines = ["erDiagram"];
    for (var i = 0; i < store.tables.length; i++) {
      var t = store.tables[i];
      var safeTbl = t.name.replace(/[^a-zA-Z0-9_]/g, "_");
      lines.push("  " + safeTbl + " {");
      var cols = t.columns || [];
      for (var j = 0; j < cols.length; j++) {
        var c = cols[j];
        var safeType = (c.type || "text").replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_]/g, "");
        var keyTag = c.pk ? " PK" : "";
        lines.push("    " + safeType + " " + c.name + keyTag);
      }
      lines.push("  }");
    }
    for (var k = 0; k < store.foreignKeys.length; k++) {
      var fk = store.foreignKeys[k];
      var src = fk.source_table.replace(/[^a-zA-Z0-9_]/g, "_");
      var tgt = fk.target_table.replace(/[^a-zA-Z0-9_]/g, "_");
      lines.push("  " + tgt + " ||--o{ " + src + " : \"" + fk.source_column + "\"");
    }
    return lines.join("\n");
  }

  function generateMermaidArchitecture() {
    var store = getSchemaStore();
    var dbName = $.trim($("#current_database").text()) || "postgres";
    var tblCount = store ? store.tables.length : 0;
    var fkCount = store ? store.foreignKeys.length : 0;
    return [
      "flowchart LR",
      '  UI["Electron Desktop UI\\n(Database Management AI)"] --> API["Go Sidecar REST API\\n(127.0.0.1 · 29+ Endpoints)"]',
      '  UI --> AI["Electron AI Service\\n(Gemini / OpenAI / Claude / Ollama)"]',
      '  API --> PG[("PostgreSQL Localhost\\nDB: ' + dbName + ' · ' + tblCount + ' Tables · ' + fkCount + ' FKs")]',
      '  PG --> SCHEMA["/api/schema_context\\nLive Autocomplete & ERD"]'
    ].join("\n");
  }

  function computeAutoLayout(tables) {
    var positions = {};
    var colsPerRow = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(tables.length))));
    var colWidth = 285;
    var rowGap = 40;
    var rowHeights = {};

    for (var i = 0; i < tables.length; i++) {
      var row = Math.floor(i / colsPerRow);
      var colCount = Math.min((tables[i].columns || []).length, 10);
      var estHeight = 46 + colCount * 24 + 18;
      rowHeights[row] = Math.max(rowHeights[row] || 180, estHeight);
    }

    var rowY = {};
    var accY = 36;
    for (var r = 0; r <= Math.floor((tables.length - 1) / colsPerRow); r++) {
      rowY[r] = accY;
      accY += (rowHeights[r] || 200) + rowGap;
    }

    for (var idx = 0; idx < tables.length; idx++) {
      var rowIdx = Math.floor(idx / colsPerRow);
      var colIdx = idx % colsPerRow;
      var key = tables[idx].schema + "." + tables[idx].name;
      positions[key] = {
        x: 40 + colIdx * colWidth,
        y: rowY[rowIdx]
      };
    }

    return positions;
  }

  function drawErdConnectors() {
    var store = getActiveDiagramSource();
    var svgEl = document.getElementById("erd_edges_svg");
    if (!svgEl || !store) return;

    var ns = "http://www.w3.org/2000/svg";
    while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);

    // Arrowhead marker
    var defs = document.createElementNS(ns, "defs");
    var marker = document.createElementNS(ns, "marker");
    marker.setAttribute("id", "erd-arrow");
    marker.setAttribute("markerWidth", "9");
    marker.setAttribute("markerHeight", "9");
    marker.setAttribute("refX", "7");
    marker.setAttribute("refY", "3.5");
    marker.setAttribute("orient", "auto");
    var poly = document.createElementNS(ns, "polygon");
    poly.setAttribute("points", "0 0, 8 3.5, 0 7");
    poly.setAttribute("fill", "var(--brand)");
    marker.appendChild(poly);
    defs.appendChild(marker);
    svgEl.appendChild(defs);

    var fks = store.foreignKeys || [];
    var maxX = 1100;
    var maxY = 680;

    $(".erd-node").each(function () {
      var $n = $(this);
      var x = parseFloat($n.css("left")) || 0;
      var y = parseFloat($n.css("top")) || 0;
      maxX = Math.max(maxX, x + $n.outerWidth() + 120);
      maxY = Math.max(maxY, y + $n.outerHeight() + 120);
    });

    $("#erd_canvas_stage").css({ width: maxX + "px", height: maxY + "px" });
    svgEl.setAttribute("width", maxX);
    svgEl.setAttribute("height", maxY);
    svgEl.setAttribute("viewBox", "0 0 " + maxX + " " + maxY);

    for (var i = 0; i < fks.length; i++) {
      var fk = fks[i];
      var srcKey = fk.source_schema + "." + fk.source_table;
      var tgtKey = fk.target_schema + "." + fk.target_table;
      var $src = $('.erd-node[data-key="' + cssAttrEscape(srcKey) + '"]');
      var $tgt = $('.erd-node[data-key="' + cssAttrEscape(tgtKey) + '"]');
      if (!$src.length || !$tgt.length) continue;

      var sx = parseFloat($src.css("left")) || 0;
      var sy = parseFloat($src.css("top")) || 0;
      var sw = $src.outerWidth();
      var sh = $src.outerHeight();

      var tx = parseFloat($tgt.css("left")) || 0;
      var ty = parseFloat($tgt.css("top")) || 0;
      var tw = $tgt.outerWidth();
      var th = $tgt.outerHeight();

      var srcRow = $src.find('.erd-col[data-col="' + cssAttrEscape(fk.source_column) + '"]');
      var tgtRow = $tgt.find('.erd-col[data-col="' + cssAttrEscape(fk.target_column) + '"]');

      var y1 = srcRow.length ? sy + srcRow.position().top + srcRow.outerHeight() / 2 : sy + sh / 2;
      var y2 = tgtRow.length ? ty + tgtRow.position().top + tgtRow.outerHeight() / 2 : ty + th / 2;

      var x1, x2, c1x, c2x;
      if (sx + sw <= tx) {
        x1 = sx + sw;
        x2 = tx;
        var dx = Math.max(45, (x2 - x1) * 0.45);
        c1x = x1 + dx;
        c2x = x2 - dx;
      } else if (tx + tw <= sx) {
        x1 = sx;
        x2 = tx + tw;
        var dx2 = Math.max(45, (x1 - x2) * 0.45);
        c1x = x1 - dx2;
        c2x = x2 + dx2;
      } else {
        x1 = sx + sw;
        x2 = tx + tw;
        c1x = Math.max(x1, x2) + 60;
        c2x = Math.max(x1, x2) + 60;
      }

      var isHighlighted =
        !studioState.highlightedTable ||
        studioState.highlightedTable === fk.source_table ||
        studioState.highlightedTable === fk.target_table ||
        studioState.highlightedTable === srcKey ||
        studioState.highlightedTable === tgtKey;

      var path = document.createElementNS(ns, "path");
      path.setAttribute("d", "M " + x1 + " " + y1 + " C " + c1x + " " + y1 + ", " + c2x + " " + y2 + ", " + x2 + " " + y2);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", isHighlighted ? "var(--brand)" : "#cbd8e5");
      path.setAttribute("stroke-width", isHighlighted ? "2.2" : "1.4");
      path.setAttribute("marker-end", "url(#erd-arrow)");
      svgEl.appendChild(path);

      // Start dot (many side)
      var dot = document.createElementNS(ns, "circle");
      dot.setAttribute("cx", x1);
      dot.setAttribute("cy", y1);
      dot.setAttribute("r", "4");
      dot.setAttribute("fill", isHighlighted ? "var(--brand)" : "#cbd8e5");
      svgEl.appendChild(dot);

      // Relationship label pill
      var midX = (x1 + x2) / 2;
      var midY = (y1 + y2) / 2 - 6;
      var label = document.createElementNS(ns, "text");
      label.setAttribute("x", midX);
      label.setAttribute("y", midY);
      label.setAttribute("text-anchor", "middle");
      label.setAttribute("font-size", "10");
      label.setAttribute("font-family", "monospace");
      label.setAttribute("fill", isHighlighted ? "#005b96" : "#8ba0b4");
      label.textContent = fk.source_column + " → " + fk.target_column;
      svgEl.appendChild(label);
    }
  }

  function cssAttrEscape(val) {
    return String(val || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  }

  function makeNodeDraggable($node, key) {
    var $head = $node.find(".erd-node-head");
    $head.on("mousedown", function (e) {
      e.preventDefault();
      var startX = e.clientX;
      var startY = e.clientY;
      var origX = parseFloat($node.css("left")) || 0;
      var origY = parseFloat($node.css("top")) || 0;
      $node.addClass("dragging");

      function onMove(ev) {
        var nx = Math.max(12, origX + (ev.clientX - startX) / studioState.zoom);
        var ny = Math.max(12, origY + (ev.clientY - startY) / studioState.zoom);
        $node.css({ left: nx + "px", top: ny + "px" });
        studioState.nodePositions[key] = { x: nx, y: ny };
        drawErdConnectors();
      }

      function onUp() {
        $node.removeClass("dragging");
        $(document).off("mousemove", onMove);
        $(document).off("mouseup", onUp);
      }

      $(document).on("mousemove", onMove);
      $(document).on("mouseup", onUp);
    });
  }

  function renderErdCanvas() {
    var store = getActiveDiagramSource();
    var stage = $("#erd_nodes_layer").empty();
    var tables = store ? store.tables : [];
    var fks = store ? store.foreignKeys : [];
    var isBlueprint = Boolean(store && store.blueprint);

    $("#diagram_arch_view").hide();
    $("#diagram_erd_viewport").show();

    if (isBlueprint) {
      $("#diagram_preview_name").text(store.blueprint.name + " (" + store.blueprint.badge + ")");
      $("#diagram_preview_banner").show();
    } else {
      $("#diagram_preview_banner").hide();
    }

    if (!tables.length) {
      $("#erd_edges_svg").empty();
      stage.append(
        "<div class='studio-empty-hero' style='max-width:560px;margin:36px auto'>" +
          "<h4>Database hiện tại chưa có bảng để vẽ ER Diagram</h4>" +
          "<p>Bạn có thể chọn xem ngay các <strong>sơ đồ mẫu thiết kế chuẩn</strong> (Game, Web E-Commerce, SaaS, CMS, Fintech, Booking) mà không cần tạo bảng, hoặc áp dụng trực tiếp vào DB.</p>" +
          "<div class='studio-empty-actions'>" +
            "<button type='button' class='btn btn-sm btn-primary bp-preview-erd-btn' data-bp='game_rpg'><i class='fa fa-gamepad'></i> Xem mẫu DB Game</button>" +
            "<button type='button' class='btn btn-sm btn-default bp-preview-erd-btn' data-bp='web_ecommerce'><i class='fa fa-shopping-cart'></i> Xem mẫu Web E-Commerce</button>" +
            "<button type='button' class='btn btn-sm btn-default bp-preview-erd-btn' data-bp='web_saas'><i class='fa fa-cloud'></i> Xem mẫu Web SaaS</button>" +
          "</div>" +
        "</div>"
      );
      return;
    }

    var fkSourceMap = {};
    for (var f = 0; f < fks.length; f++) {
      fkSourceMap[(fks[f].source_schema + "." + fks[f].source_table + "." + fks[f].source_column).toLowerCase()] = true;
    }

    var defaults = computeAutoLayout(tables);
    for (var i = 0; i < tables.length; i++) {
      (function (tbl) {
        var key = tbl.schema + "." + tbl.name;
        var pos = studioState.nodePositions[key] || defaults[key];
        studioState.nodePositions[key] = pos;

        var display = store.getDisplayTableName(tbl);
        var $node = $("<div class='erd-node'/>")
          .attr("data-key", key)
          .css({ left: pos.x + "px", top: pos.y + "px" })
          .toggleClass("highlighted", studioState.highlightedTable === display || studioState.highlightedTable === key);

        var $head = $("<div class='erd-node-head'/>").append(
          $("<span class='erd-node-title'/>").text(display),
          $("<span class='erd-node-count'/>").text((tbl.columns || []).length + " cols")
        );

        var $body = $("<div class='erd-node-body'/>");
        var cols = (tbl.columns || []).slice(0, 14);
        for (var ci = 0; ci < cols.length; ci++) {
          var c = cols[ci];
          var isFk = Boolean(fkSourceMap[(key + "." + c.name).toLowerCase()]);
          var $row = $("<div class='erd-col'/>").attr("data-col", c.name);
          var $left = $("<span class='erd-col-left'/>");
          if (c.pk) $left.append($("<span class='col-tag pk'/>").text("PK"));
          if (isFk) $left.append($("<span class='col-tag fk'/>").text("FK"));
          $left.append($("<span/>").text(c.name));
          $row.append($left, $("<span class='erd-col-type'/>").text(c.type));
          $body.append($row);
        }
        if ((tbl.columns || []).length > 14) {
          $body.append($("<div class='erd-col more'/>").text("+ " + (tbl.columns.length - 14) + " more columns..."));
        }

        $node.append($head, $body);
        $node.on("click", function () {
          studioState.highlightedTable = studioState.highlightedTable === display ? null : display;
          $(".erd-node").removeClass("highlighted");
          if (studioState.highlightedTable) $node.addClass("highlighted");
          drawErdConnectors();
        });

        makeNodeDraggable($node, key);
        stage.append($node);
      })(tables[i]);
    }

    $("#erd_canvas_stage").css("transform", "scale(" + studioState.zoom + ")");
    setTimeout(drawErdConnectors, 20);
  }

  function renderArchitectureDiagram() {
    var store = getSchemaStore();
    var dbName = $.trim($("#current_database").text()) || "postgres";
    var tblCount = store ? store.tables.length : 0;
    var fkCount = store ? store.foreignKeys.length : 0;
    var serverVer = (store && store.raw && store.raw.server_version) || "PostgreSQL Localhost";
    var baseUrl = window.location.origin;
    var aiBadge = $("#ai_provider_badge").text() || "Offline Smart SQL Mode";

    $("#diagram_erd_viewport").hide();
    var archBox = $("#diagram_arch_view").show().empty();

    archBox.html(
      "<div class='arch-diagram-grid'>" +
        "<div class='arch-node'>" +
          "<div class='arch-node-badge'>LAYER 1 · DESKTOP UI</div>" +
          "<h4>Electron Studio</h4>" +
          "<p>SQL Editor + Smart Autocomplete, DB Schema Studio, ER Diagram, APIs Explorer & Design System.</p>" +
          "<div class='arch-pills'><span>Ace SQL</span><span>27 Snippets</span><span>Cobalt UI</span></div>" +
        "</div>" +
        "<div class='arch-arrow'>→</div>" +
        "<div class='arch-node highlight'>" +
          "<div class='arch-node-badge'>LAYER 2 · GO SIDECAR</div>" +
          "<h4>Pgweb Local API Engine</h4>" +
          "<p><code>" + escapeHtml(baseUrl) + "</code><br/>29+ REST Endpoints, Schema Introspection & Auto Localhost Discovery.</p>" +
          "<div class='arch-pills'><span>/api/query</span><span>/api/schema_context</span><span>/api/endpoints</span></div>" +
        "</div>" +
        "<div class='arch-arrow'>→</div>" +
        "<div class='arch-node'>" +
          "<div class='arch-node-badge'>LAYER 3 · DATA STORE</div>" +
          "<h4>" + escapeHtml(serverVer) + "</h4>" +
          "<p>Database: <strong>" + escapeHtml(dbName) + "</strong><br/>" + tblCount + " Tables · " + fkCount + " Foreign Keys (Docker / Localhost).</p>" +
          "<div class='arch-pills'><span>localhost:5432</span><span>pg_dump</span><span>SSL / SSH</span></div>" +
        "</div>" +
      "</div>" +
      "<div class='arch-ai-row'>" +
        "<div class='arch-node ai'>" +
          "<div class='arch-node-badge'>AI COPILOT LAYER · IPC SECURE BRIDGE</div>" +
          "<h4>Electron Main AIService (safeStorage Keychain)</h4>" +
          "<p>Active: <strong>" + escapeHtml(aiBadge) + "</strong> — hỗ trợ Google Gemini, OpenAI, Anthropic Claude, Ollama Local & Offline SQL Engine.</p>" +
        "</div>" +
      "</div>" +
      "<div class='arch-mermaid-card'>" +
        "<div class='arch-mermaid-head'><span>Mermaid System Architecture</span><button type='button' class='btn btn-xs btn-default' id='copy_arch_mermaid'><i class='fa fa-copy'></i> Copy Mermaid</button></div>" +
        "<pre id='arch_mermaid_code'>" + escapeHtml(generateMermaidArchitecture()) + "</pre>" +
      "</div>"
    );
  }

  function exportDiagramAsSVG() {
    var store = getActiveDiagramSource();
    var tables = store ? store.tables : [];
    var fks = store ? store.foreignKeys : [];
    var defaults = computeAutoLayout(tables);
    var maxX = 1000;
    var maxY = 600;
    var parts = [];

    for (var i = 0; i < tables.length; i++) {
      var tbl = tables[i];
      var key = tbl.schema + "." + tbl.name;
      var pos = studioState.nodePositions[key] || defaults[key];
      var cols = (tbl.columns || []).slice(0, 12);
      var h = 38 + cols.length * 22 + 10;
      var w = 230;
      maxX = Math.max(maxX, pos.x + w + 80);
      maxY = Math.max(maxY, pos.y + h + 80);

      parts.push('<rect x="' + pos.x + '" y="' + pos.y + '" width="' + w + '" height="' + h + '" rx="8" fill="#ffffff" stroke="#b8ddf6" stroke-width="1.5"/>');
      parts.push('<rect x="' + pos.x + '" y="' + pos.y + '" width="' + w + '" height="30" rx="8" fill="#008ddd"/>');
      parts.push('<text x="' + (pos.x + 10) + '" y="' + (pos.y + 19) + '" fill="#ffffff" font-family="sans-serif" font-size="12" font-weight="bold">' + escapeHtml(store.getDisplayTableName(tbl)) + '</text>');
      for (var c = 0; c < cols.length; c++) {
        var cy = pos.y + 48 + c * 22;
        var label = (cols[c].pk ? "[PK] " : "") + cols[c].name;
        parts.push('<text x="' + (pos.x + 10) + '" y="' + cy + '" fill="#152536" font-family="monospace" font-size="11">' + escapeHtml(label) + '</text>');
        parts.push('<text x="' + (pos.x + w - 10) + '" y="' + cy + '" text-anchor="end" fill="#5b7891" font-family="monospace" font-size="10">' + escapeHtml(cols[c].type) + '</text>');
      }
    }

    var edgeParts = [];
    for (var f = 0; f < fks.length; f++) {
      var fk = fks[f];
      var sPos = studioState.nodePositions[fk.source_schema + "." + fk.source_table] || defaults[fk.source_schema + "." + fk.source_table];
      var tPos = studioState.nodePositions[fk.target_schema + "." + fk.target_table] || defaults[fk.target_schema + "." + fk.target_table];
      if (!sPos || !tPos) continue;
      var x1 = sPos.x + 230;
      var y1 = sPos.y + 40;
      var x2 = tPos.x;
      var y2 = tPos.y + 40;
      edgeParts.push('<path d="M ' + x1 + ' ' + y1 + ' C ' + ((x1 + x2) / 2) + ' ' + y1 + ', ' + ((x1 + x2) / 2) + ' ' + y2 + ', ' + x2 + ' ' + y2 + '" fill="none" stroke="#008ddd" stroke-width="2"/>');
    }

    var svgString =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + maxX + '" height="' + maxY + '" viewBox="0 0 ' + maxX + ' ' + maxY + '">\n' +
      '<rect width="100%" height="100%" fill="#f7fbfe"/>\n' +
      edgeParts.join("\n") + "\n" +
      parts.join("\n") + "\n</svg>";

    var blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    var dlUrl = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = dlUrl;
    a.download = ($.trim($("#current_database").text()) || "database") + "-erd.svg";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(dlUrl); }, 1000);
  }

  function renderDiagramPanel() {
    syncDiagramSourceSelect();
    $(".diagram-mode-btn").removeClass("active");
    $('.diagram-mode-btn[data-mode="' + studioState.diagramMode + '"]').addClass("active");
    if (studioState.diagramMode === "system") {
      $("#diagram_erd_controls, #diagram_preview_banner, #diagram_erd_viewport, #diagram_arch_view").hide();
      $("#system_designer_view").show();
      if (global.SystemDesigner && global.SystemDesigner.mount) {
        global.SystemDesigner.mount();
      }
    } else if (studioState.diagramMode === "architecture") {
      $("#diagram_erd_controls, #diagram_preview_banner, #diagram_erd_viewport, #system_designer_view").hide();
      renderArchitectureDiagram();
    } else {
      $("#system_designer_view, #diagram_arch_view").hide();
      $("#diagram_erd_controls").css("display", "inline-flex");
      renderErdCanvas();
    }
  }

  /* ========================================================================
     3. BUILT-IN DESIGN SYSTEM & LIVE THEME ENGINE
     ======================================================================== */

  function shadeHex(hex, percent) {
    var clean = hex.replace("#", "");
    if (clean.length !== 6) return hex;
    var num = parseInt(clean, 16);
    var r = Math.min(255, Math.max(0, ((num >> 16) & 255) + Math.round(2.55 * percent)));
    var g = Math.min(255, Math.max(0, ((num >> 8) & 255) + Math.round(2.55 * percent)));
    var b = Math.min(255, Math.max(0, (num & 255) + Math.round(2.55 * percent)));
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function mixWithWhite(hex, ratio) {
    var clean = hex.replace("#", "");
    if (clean.length !== 6) return "#eef7fd";
    var num = parseInt(clean, 16);
    var r = Math.round(((num >> 16) & 255) * (1 - ratio) + 255 * ratio);
    var g = Math.round(((num >> 8) & 255) * (1 - ratio) + 255 * ratio);
    var b = Math.round((num & 255) * (1 - ratio) + 255 * ratio);
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function applyAccentTheme(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) hex = DEFAULT_ACCENT;
    var preset = THEME_PRESETS.find(function (p) { return p.hex.toLowerCase() === hex.toLowerCase(); });
    var hover = preset ? preset.hover : shadeHex(hex, -12);
    var dark = preset ? preset.dark : shadeHex(hex, -22);
    var soft = preset ? preset.soft : mixWithWhite(hex, 0.92);
    var soft2 = preset ? preset.soft2 : mixWithWhite(hex, 0.85);
    var border = preset ? preset.border : mixWithWhite(hex, 0.72);
    var radius = (preset && preset.radius) ? preset.radius : "10px";
    var surface = (preset && preset.surface) ? preset.surface : "#f7fafd";

    var root = document.documentElement.style;
    root.setProperty("--brand", hex);
    root.setProperty("--brand-hover", hover);
    root.setProperty("--brand-dark", dark);
    root.setProperty("--brand-soft", soft);
    root.setProperty("--brand-soft-2", soft2);
    root.setProperty("--brand-border", border);
    root.setProperty("--surface-muted", surface);
    root.setProperty("--radius-md", radius);

    // Sync nav gradient & primary elements dynamically via style tag
    var styleEl = document.getElementById("dbai_dynamic_theme");
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "dbai_dynamic_theme";
      document.head.appendChild(styleEl);
    }
    styleEl.textContent =
      "#nav { background: linear-gradient(90deg, " + hover + " 0%, " + hex + " 55%, " + shadeHex(hex, 8) + " 100%) !important; }\n" +
      "#sidebar .current-database { background: linear-gradient(90deg, " + dark + " 0%, " + hover + " 100%) !important; }\n" +
      ".brand-logo-badge, .ai-brand-icon, .ai-floating-btn, .ai-inline-btn, .ai-send-btn, #input .actions #run.btn-primary, #connection_window .open-connection, .sidebar-dock-btn.active, .sidebar-dock-btn:hover { background: linear-gradient(135deg, " + shadeHex(hex, 6) + " 0%, " + hover + " 100%) !important; border-color: " + hover + " !important; color: #ffffff !important; }\n" +
      ".ai-modal-header { background: linear-gradient(90deg, " + hover + " 0%, " + hex + " 100%) !important; }\n" +
      ".ai-msg.user { background: linear-gradient(135deg, " + shadeHex(hex, 6) + " 0%, " + hover + " 100%) !important; }\n";

    try {
      localStorage.setItem(THEME_STORAGE_KEY, hex);
    } catch (e) { /* ignore */ }

    $("#ds_custom_color").val(hex);
    $(".ds-preset-btn").each(function () {
      $(this).toggleClass("active", $(this).data("hex").toLowerCase() === hex.toLowerCase());
    });
  }

  function renderDesignSystemPanel() {
    var currentHex = localStorage.getItem(THEME_STORAGE_KEY) || DEFAULT_ACCENT;

    // UI Design System Template Cards (visual mini-mockups)
    var uiTplGrid = $("#ds_ui_templates_grid").empty();
    for (var ut = 0; ut < THEME_PRESETS.length; ut++) {
      (function (p) {
        var isActive = p.hex.toLowerCase() === currentHex.toLowerCase();
        var card = $("<div class='ds-ui-tpl-card'/>").toggleClass("active", isActive);
        var preview = $(
          "<div class='ds-tpl-preview' style='background:" + p.surface + ";border-color:" + p.border + ";border-radius:" + p.radius + "'>" +
            "<div class='ds-tpl-prev-nav' style='background:linear-gradient(90deg," + p.hover + "," + p.hex + ")'>" +
              "<span></span><span></span><span></span>" +
            "</div>" +
            "<div class='ds-tpl-prev-body'>" +
              "<div class='ds-tpl-prev-side' style='background:" + p.soft + ";border-color:" + p.border + "'></div>" +
              "<div class='ds-tpl-prev-main'>" +
                "<div class='ds-tpl-prev-btn' style='background:" + p.hex + ";border-radius:" + p.radius + "'></div>" +
                "<div class='ds-tpl-prev-line' style='background:" + p.border + "'></div>" +
                "<div class='ds-tpl-prev-line short' style='background:" + p.soft2 + "'></div>" +
              "</div>" +
            "</div>" +
          "</div>"
        );
        var body = $("<div class='ds-tpl-info'/>").append(
          $("<div class='ds-tpl-top'/>").append(
            $("<strong/>").text(p.name),
            $("<span class='schema-rows-pill'/>").text(p.tag || "")
          ),
          $("<p/>").text(p.desc || ""),
          $("<div class='ds-tpl-foot'/>").append(
            $("<code/>").text(p.hex + " · " + (p.radius || "10px")),
            $("<button type='button' class='btn btn-xs " + (isActive ? "btn-default" : "btn-primary") + "'/>")
              .text(isActive ? "Đang dùng" : "Áp dụng")
              .on("click", function () {
                applyAccentTheme(p.hex);
                renderDesignSystemPanel();
              })
          )
        );
        card.append(preview, body);
        uiTplGrid.append(card);
      })(THEME_PRESETS[ut]);
    }

    // System Design Templates Quick Picker inside Design tab
    var sysQuick = $("#ds_sys_templates_quick").empty();
    if (global.SystemDesigner && global.SystemDesigner.templates) {
      var tpls = global.SystemDesigner.templates;
      var keys = Object.keys(tpls).filter(function (k) { return k !== "blank"; });
      for (var si = 0; si < keys.length; si++) {
        (function (tpl) {
          var tile = $("<div class='ds-sys-tpl-tile'/>").append(
            $("<div class='ds-tpl-top'/>").append(
              $("<span class='schema-badge'/>").text(tpl.category || "System"),
              $("<span class='schema-rows-pill'/>").text(tpl.nodes.length + " nodes")
            ),
            $("<strong/>").text(tpl.name),
            $("<p/>").text(tpl.summary || ""),
            $("<button type='button' class='btn btn-xs btn-primary'/>")
              .html("<i class='fa fa-object-group'></i> Mở trên Canvas")
              .on("click", function () {
                showSystemDesignPanel();
                if (global.SystemDesigner) global.SystemDesigner.loadTemplate(tpl.id);
              })
          );
          sysQuick.append(tile);
        })(tpls[keys[si]]);
      }
    }

    // Theme Presets
    var presetsBox = $("#ds_theme_presets").empty();
    for (var i = 0; i < THEME_PRESETS.length; i++) {
      (function (p) {
        var btn = $("<button type='button' class='ds-preset-btn'/>")
          .attr("data-hex", p.hex)
          .toggleClass("active", p.hex.toLowerCase() === currentHex.toLowerCase())
          .append(
            $("<span class='ds-swatch-dot'/>").css("background", p.hex),
            $("<span/>").text(p.name)
          )
          .on("click", function () {
            applyAccentTheme(p.hex);
            renderDesignSystemPanel();
          });
        presetsBox.append(btn);
      })(THEME_PRESETS[i]);
    }
    $("#ds_custom_color").val(currentHex);

    // Token Swatches
    var computed = getComputedStyle(document.documentElement);
    var tokens = [
      { name: "--brand", label: "Brand Primary", val: computed.getPropertyValue("--brand").trim() || currentHex },
      { name: "--brand-hover", label: "Brand Hover", val: computed.getPropertyValue("--brand-hover").trim() || "#0072b5" },
      { name: "--brand-dark", label: "Brand Dark", val: computed.getPropertyValue("--brand-dark").trim() || "#005b96" },
      { name: "--brand-soft", label: "Soft Surface", val: computed.getPropertyValue("--brand-soft").trim() || "#eef7fd" },
      { name: "--brand-border", label: "Brand Border", val: computed.getPropertyValue("--brand-border").trim() || "#cde4f5" },
      { name: "--surface-muted", label: "Muted Canvas", val: "#f7fafd" },
      { name: "--text-main", label: "Text Primary", val: "#152536" },
      { name: "--text-muted", label: "Text Muted", val: "#5b7288" },
      { name: "--code-surface", label: "SQL Card Dark", val: "#13202e" },
      { name: "--status-online", label: "Online / Success", val: "#17a34a" },
      { name: "--status-warn", label: "Warning / Auth", val: "#d97706" },
      { name: "--status-danger", label: "Error / Danger", val: "#b4232d" }
    ];

    var swatchGrid = $("#ds_color_tokens").empty();
    for (var t = 0; t < tokens.length; t++) {
      (function (tk) {
        var card = $("<button type='button' class='ds-token-card' title='Bấm để copy mã màu'/>")
          .append(
            $("<div class='ds-token-color'/>").css("background", tk.val),
            $("<div class='ds-token-info'/>").append(
              $("<strong/>").text(tk.label),
              $("<code/>").text(tk.val),
              $("<span/>").text(tk.name)
            )
          )
          .on("click", function () {
            copyTextWithFeedback(tk.val, $(this).find("code"), tk.val);
          });
        swatchGrid.append(card);
      })(tokens[t]);
    }

    // Icon Gallery
    var iconGrid = $("#ds_icon_gallery").empty();
    for (var ic = 0; ic < ICON_GALLERY.length; ic++) {
      (function (item) {
        var tile = $("<button type='button' class='ds-icon-tile' title='Bấm để copy SVG'/>")
          .append(item.svg, $("<span/>").text(item.name))
          .on("click", function () {
            copyTextWithFeedback(item.svg, $(this).find("span"), item.name);
          });
        iconGrid.append(tile);
      })(ICON_GALLERY[ic]);
    }
  }

  function exportDesignTokensCSS() {
    var cs = getComputedStyle(document.documentElement);
    return [
      ":root {",
      "  --brand: " + (cs.getPropertyValue("--brand").trim() || DEFAULT_ACCENT) + ";",
      "  --brand-hover: " + (cs.getPropertyValue("--brand-hover").trim() || "#0072b5") + ";",
      "  --brand-dark: " + (cs.getPropertyValue("--brand-dark").trim() || "#005b96") + ";",
      "  --brand-soft: " + (cs.getPropertyValue("--brand-soft").trim() || "#eef7fd") + ";",
      "  --brand-border: " + (cs.getPropertyValue("--brand-border").trim() || "#cde4f5") + ";",
      "  --surface: #ffffff;",
      "  --surface-muted: #f7fafd;",
      "  --text-main: #152536;",
      "  --text-muted: #5b7288;",
      "  --border-subtle: #e2ecf5;",
      "  --radius-sm: 6px;",
      "  --radius-md: 10px;",
      "  --radius-lg: 16px;",
      "}"
    ].join("\n");
  }

  /* ========================================================================
     NAVIGATION CONTROLLERS
     ======================================================================== */

  function hideAllStudioPanels() {
    $("#schema_panel, #diagram_panel, #design_system_panel").hide();
    $(".sidebar-dock-btn").removeClass("active");
  }

  function activateStudioPanel(tabId, dockId, panelId, renderFn) {
    if (typeof resetTable === "function") resetTable();
    hideAllStudioPanels();
    if (typeof setCurrentTab === "function") setCurrentTab(tabId);
    $(dockId).addClass("active");
    $("#input").hide();
    $("#body").prop("class", "full");
    $("#results").hide();
    $(panelId).show();
    if (renderFn) renderFn();
  }

  function showSchemaPanel() {
    activateStudioPanel("table_schema", "#dock_schema_btn", "#schema_panel", function () {
      var store = getSchemaStore();
      if (store && !store.tables.length) {
        store.load(renderSchemaPanel);
      } else {
        renderSchemaPanel();
      }
    });
  }

  function showDiagramPanel() {
    if (studioState.diagramMode === "system") {
      studioState.diagramMode = "erd";
    }
    activateStudioPanel("table_diagram", "#dock_diagram_btn", "#diagram_panel", function () {
      var store = getSchemaStore();
      if (store && !store.tables.length) {
        store.load(renderDiagramPanel);
      } else {
        renderDiagramPanel();
      }
    });
  }

  function showSystemDesignPanel() {
    studioState.diagramMode = "system";
    activateStudioPanel("table_system", "#dock_diagram_btn", "#diagram_panel", renderDiagramPanel);
  }

  function showDesignSystemPanel() {
    activateStudioPanel("table_design", "#dock_design_btn", "#design_system_panel", renderDesignSystemPanel);
  }

  function syncCollapsedDbName() {
    var db = $.trim($("#current_database").text());
    if (db) $("#collapsed_db_name").text(db);
  }

  function setSidebarCollapsed(collapsed) {
    $("body").toggleClass("sidebar-collapsed", Boolean(collapsed));
    $("#toggle_left_sidebar").attr("aria-expanded", collapsed ? "false" : "true");
    syncCollapsedDbName();
    try {
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch (e) { /* ignore */ }
    setTimeout(function () {
      if (typeof editor !== "undefined" && editor && typeof editor.resize === "function") {
        editor.resize();
      }
      if ($("#diagram_panel").is(":visible") && studioState.diagramMode === "erd") {
        drawErdConnectors();
      } else if ($("#system_designer_view").is(":visible") && global.SystemDesigner) {
        global.SystemDesigner.render();
      }
    }, 220);
  }

  function toggleSidebarCollapsed() {
    setSidebarCollapsed(!$("body").hasClass("sidebar-collapsed"));
  }

  function bindStudioEvents() {
    $("#toggle_left_sidebar").on("click", toggleSidebarCollapsed);
    $("#sidebar_collapse_btn").on("click", function () { setSidebarCollapsed(true); });
    $("#collapsed_db_pill").on("click", function () { setSidebarCollapsed(false); });

    $("#table_schema, #dock_schema_btn").on("click", showSchemaPanel);
    $("#table_diagram, #dock_diagram_btn").on("click", showDiagramPanel);
    $("#table_system, #ds_open_system_designer").on("click", showSystemDesignPanel);
    $("#table_design, #dock_design_btn").on("click", showDesignSystemPanel);

    // Schema Studio controls
    $(document).on("click", ".schema-view-tab", function () {
      studioState.schemaView = $(this).data("view") || "live";
      renderSchemaPanel();
    });
    $("#schema_search_input").on("input", renderSchemaPanel);
    $("#blueprints_search_input").on("input", renderBlueprintsGallery);
    $("#schema_refresh_btn").on("click", function () {
      var store = getSchemaStore();
      if (store) store.load(renderSchemaPanel);
    });
    $("#schema_new_table_btn").on("click", openTableDesignerModal);
    $("#schema_export_ddl_btn").on("click", function () {
      copyTextWithFeedback(generateFullDatabaseDDL(), $(this));
    });
    $(document).on("click", "#schema_empty_new_table", openTableDesignerModal);
    $(document).on("click", "#schema_empty_open_blueprints", function () {
      studioState.schemaView = "blueprints";
      renderSchemaPanel();
    });
    $(document).on("click", "#schema_empty_seed, #diagram_seed_ecommerce", function () {
      openQueryWithSql(buildSampleEcommerceDDL(), true);
    });

    // Blueprint actions & modal
    $("#blueprints_provision_all_btn").on("click", provisionAllSampleDatabases);
    $(document).on("click", ".bp-switch-db-btn", function () {
      var db = $(this).data("db");
      if (db && typeof switchDatabaseTo === "function") {
        studioState.schemaView = "live";
        switchDatabaseTo(db);
      }
    });
    $(document).on("click", ".bp-preview-erd-btn", function () {
      var bpId = $(this).data("bp");
      if (bpId) previewBlueprintDiagram(bpId);
    });
    $(document).on("click", ".bp-open-detail-btn, .bp-apply-quick-btn", function () {
      var bpId = $(this).data("bp");
      if (bpId) openBlueprintDetailModal(bpId);
    });
    $("#bp_modal_close, #bp_modal_cancel").on("click", closeBlueprintDetailModal);
    $("#blueprint_detail_modal").on("click", function (e) {
      if (e.target === this) closeBlueprintDetailModal();
    });
    $("#bp_modal_include_seed").on("change", updateBlueprintModalSqlPreview);
    $("#bp_modal_copy_sql").on("click", function () {
      var bpApi = getBlueprintsApi();
      if (!bpApi || !studioState.activeBlueprintId) return;
      copyTextWithFeedback(bpApi.getFullSql(studioState.activeBlueprintId, $("#bp_modal_include_seed").is(":checked")), $(this));
    });
    $("#bp_modal_copy_mermaid").on("click", function () {
      var bpApi = getBlueprintsApi();
      var bpSchema = bpApi ? bpApi.getSchema(studioState.activeBlueprintId) : null;
      if (bpSchema) copyTextWithFeedback(generateMermaidERD(bpSchema), $(this));
    });
    $("#bp_modal_preview_erd").on("click", function () {
      var id = studioState.activeBlueprintId;
      closeBlueprintDetailModal();
      if (id) previewBlueprintDiagram(id);
    });
    $("#bp_modal_open_editor").on("click", function () {
      var bpApi = getBlueprintsApi();
      if (!bpApi || !studioState.activeBlueprintId) return;
      var sql = bpApi.getFullSql(studioState.activeBlueprintId, $("#bp_modal_include_seed").is(":checked"));
      closeBlueprintDetailModal();
      openQueryWithSql(sql, false);
    });
    $("#bp_modal_apply_current").on("click", function () {
      var id = studioState.activeBlueprintId;
      var includeSeed = $("#bp_modal_include_seed").is(":checked");
      applyBlueprintToCurrentDb(id, includeSeed, $("#bp_modal_status"), function () {
        setTimeout(function () {
          closeBlueprintDetailModal();
          showSchemaPanel();
        }, 500);
      });
    });
    $("#bp_modal_create_and_apply").on("click", createDbAndApplyBlueprint);

    // Diagram source selector & preview banner controls
    $("#diagram_source_select").on("change", function () {
      studioState.diagramSource = $(this).val() || "live";
      studioState.diagramMode = "erd";
      studioState.nodePositions = {};
      studioState.highlightedTable = null;
      renderDiagramPanel();
    });
    $("#diagram_preview_apply").on("click", function () {
      if (studioState.diagramSource && studioState.diagramSource !== "live") {
        openBlueprintDetailModal(studioState.diagramSource);
      }
    });
    $("#diagram_preview_back_live").on("click", function () {
      studioState.diagramSource = "live";
      studioState.nodePositions = {};
      studioState.highlightedTable = null;
      renderDiagramPanel();
    });

    // Visual Table Designer modal
    $("#designer_close, #designer_cancel").on("click", closeTableDesignerModal);
    $("#table_designer_modal").on("click", function (e) {
      if (e.target === this) closeTableDesignerModal();
    });
    $("#designer_table_name, #designer_schema_name").on("input", updateDesignerPreview);
    $("#designer_add_col").on("click", function () {
      studioState.designerColumns.push({
        name: "col_" + (studioState.designerColumns.length + 1),
        type: "TEXT",
        pk: false,
        notNull: false,
        unique: false,
        defaultVal: "",
        fkRef: ""
      });
      renderDesignerColumns();
      updateDesignerPreview();
    });
    $("#designer_insert_sql").on("click", function () {
      var ddl = buildDesignerDDL();
      closeTableDesignerModal();
      openQueryWithSql(ddl, false);
    });
    $("#designer_execute_btn").on("click", executeDesignerTable);

    // Diagram controls
    $(document).on("click", ".diagram-mode-btn", function () {
      studioState.diagramMode = $(this).data("mode");
      if (typeof setCurrentTab === "function") {
        setCurrentTab(studioState.diagramMode === "system" ? "table_system" : "table_diagram");
      }
      renderDiagramPanel();
    });
    $("#diagram_zoom_in").on("click", function () {
      studioState.zoom = Math.min(1.5, Number((studioState.zoom + 0.1).toFixed(2)));
      $("#erd_canvas_stage").css("transform", "scale(" + studioState.zoom + ")");
      $("#diagram_zoom_label").text(Math.round(studioState.zoom * 100) + "%");
    });
    $("#diagram_zoom_out").on("click", function () {
      studioState.zoom = Math.max(0.5, Number((studioState.zoom - 0.1).toFixed(2)));
      $("#erd_canvas_stage").css("transform", "scale(" + studioState.zoom + ")");
      $("#diagram_zoom_label").text(Math.round(studioState.zoom * 100) + "%");
    });
    $("#diagram_auto_layout").on("click", function () {
      studioState.nodePositions = {};
      studioState.zoom = 1;
      studioState.highlightedTable = null;
      $("#diagram_zoom_label").text("100%");
      renderDiagramPanel();
    });
    $("#diagram_copy_mermaid").on("click", function () {
      var code = studioState.diagramMode === "architecture" ? generateMermaidArchitecture() : generateMermaidERD();
      copyTextWithFeedback(code, $(this));
    });
    $("#diagram_export_svg").on("click", exportDiagramAsSVG);
    $(document).on("click", "#copy_arch_mermaid", function () {
      copyTextWithFeedback(generateMermaidArchitecture(), $(this));
    });

    // Design System controls
    $("#ds_custom_color").on("input", function () {
      applyAccentTheme($(this).val());
      renderDesignSystemPanel();
    });
    $("#ds_reset_theme").on("click", function () {
      applyAccentTheme(DEFAULT_ACCENT);
      renderDesignSystemPanel();
    });
    $("#ds_copy_css_tokens").on("click", function () {
      copyTextWithFeedback(exportDesignTokensCSS(), $(this));
    });

    $(document).on("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebarCollapsed();
        return;
      }
      if (e.key === "Escape") {
        closeTableDesignerModal();
        closeBlueprintDetailModal();
      }
    });
  }

  function init() {
    var savedAccent = localStorage.getItem(THEME_STORAGE_KEY);
    if (savedAccent && savedAccent !== DEFAULT_ACCENT) {
      applyAccentTheme(savedAccent);
    }
    var savedCollapsed = localStorage.getItem(SIDEBAR_COLLAPSE_KEY);
    if (savedCollapsed === "1") {
      setSidebarCollapsed(true);
    }
    bindStudioEvents();

    // Keep collapsed DB badge synced whenever current_database changes
    var dbEl = document.getElementById("current_database");
    if (dbEl && typeof MutationObserver !== "undefined") {
      new MutationObserver(syncCollapsedDbName).observe(dbEl, { childList: true, characterData: true, subtree: true });
    }
    syncCollapsedDbName();

    var store = getSchemaStore();
    if (store) {
      store.onChange(function () {
        if ($("#schema_panel").is(":visible")) renderSchemaPanel();
        if ($("#diagram_panel").is(":visible")) renderDiagramPanel();
      });
    }
  }

  global.StudioViews = {
    init: init,
    hideAllStudioPanels: hideAllStudioPanels,
    setSidebarCollapsed: setSidebarCollapsed,
    toggleSidebarCollapsed: toggleSidebarCollapsed,
    showSchemaPanel: showSchemaPanel,
    showDiagramPanel: showDiagramPanel,
    showSystemDesignPanel: showSystemDesignPanel,
    showDesignSystemPanel: showDesignSystemPanel,
    openBlueprintDetailModal: openBlueprintDetailModal,
    previewBlueprintDiagram: previewBlueprintDiagram,
    generateMermaidERD: generateMermaidERD,
    generateFullDatabaseDDL: generateFullDatabaseDDL
  };

  $(document).ready(init);
})(window, jQuery);
