var appInfo             = {};
var appFeatures         = {};
var editor              = null;
var connected           = false;
var bookmarks           = {};
var default_rows_limit  = 100;
var currentObject       = null;
var autocompleteObjects = [];
var inputResizing       = false;
var inputResizeOffset   = null;

var filterOptions = {
  "equal":      "= 'DATA'",
  "not_equal":  "!= 'DATA'",
  "greater":    "> 'DATA'" ,
  "greater_eq": ">= 'DATA'",
  "less":       "< 'DATA'",
  "less_eq":    "<= 'DATA'",
  "like":       "LIKE 'DATA'",
  "ilike":      "ILIKE 'DATA'",
  "null":       "IS NULL",
  "not_null":   "IS NOT NULL"
};

function getSessionId() {
  var id = sessionStorage.getItem("session_id");

  if (!id) {
    id = guid();
    sessionStorage.setItem("session_id", id);
  }

  return id;
}

function setRowsLimit(num) {
  localStorage.setItem("rows_limit", num);
}

function getRowsLimit() {
  return parseInt(localStorage.getItem("rows_limit") || default_rows_limit);
}

function getPaginationOffset() {
  var page  = $(".current-page").data("page");
  var limit = getRowsLimit();
  return (page - 1) * limit;
}

function getPagesCount(rowsCount) {
  var limit = getRowsLimit();
  var num = parseInt(rowsCount / limit);

  if ((num * limit) < rowsCount) {
    num++;
  }

  return num;
}

function apiCall(method, path, params, cb) {
  var timeout = appFeatures.query_timeout;
  if (timeout == null) {
    timeout = 300; // in seconds
  }

  $.ajax({
    timeout: timeout * 1000, // in milliseconds
    url: "api" + path,
    method: method,
    cache: false,
    data: params,
    headers: {
      "x-session-id": getSessionId()
    },
    success: cb,
    error: function(xhr, status, data) {
      switch(status) {
        case "error":
          if (xhr.readyState == 0) { // 0 = UNSENT
            showErrorBanner("Sorry, something went wrong with your request. Refresh the page and try again!");
          }
          break;
        case "timeout":
          return cb({ error: "Query timeout after " + timeout + "s" });
      }

      var responseText;
      try {
        responseText = jQuery.parseJSON(xhr.responseText);
      }
      catch {
        responseText = { error: "Failed to parse the JSON response." };
      }
      cb(responseText);
    }
  });
}

function getInfo(cb)                        { apiCall("get", "/info", {}, cb); }
function getConnection(cb)                  { apiCall("get", "/connection", {}, cb); }
function getServerSettings(cb)              { apiCall("get", "/server_settings", {}, cb); }
function getSchemas(cb)                     { apiCall("get", "/schemas", {}, cb); }
function getObjects(cb)                     { apiCall("get", "/objects", {}, cb); }
function getTables(cb)                      { apiCall("get", "/tables", {}, cb); }
function getTableRows(table, opts, cb)      { apiCall("get", "/tables/" + table + "/rows", opts, cb); }
function getTableStructure(table, opts, cb) { apiCall("get", "/tables/" + table, opts, cb); }
function getTableIndexes(table, cb)         { apiCall("get", "/tables/" + table + "/indexes", {}, cb); }
function getTableConstraints(table, cb)     { apiCall("get", "/tables/" + table + "/constraints", {}, cb); }
function getTablesStats(cb)                 { apiCall("get", "/tables_stats", {}, cb); }
function getFunction(id, cb)                { apiCall("get", "/functions/" + id, {}, cb); }
function getHistory(cb)                     { apiCall("get", "/history", {}, cb); }
function getBookmarks(cb)                   { apiCall("get", "/bookmarks", {}, cb); }
function executeQuery(query, cb)            { apiCall("post", "/query", { query: query }, cb); }
function explainQuery(query, cb)            { apiCall("post", "/explain", { query: query }, cb); }
function analyzeQuery(query, cb)            { apiCall("post", "/analyze", { query: query }, cb); }
function disconnect(cb)                     { apiCall("post", "/disconnect", {}, cb); }

function encodeQuery(query) {
  return Base64.encode(query).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, ".");
}

function showErrorBanner(text) {
  if (window.errBannerTimeout != null) {
    clearTimeout(window.errBannerTimeout);
  }

  window.errBannerTimeout = setTimeout(function() {
    $("#error_banner").fadeOut("fast").text("");
  }, 3000);

  $("#error_banner").text(text).show();
}

function buildSchemaSection(name, objects) {
  var section = "";

  var titles = {
    "table":             "Tables",
    "view":              "Views",
    "materialized_view": "Materialized Views",
    "function":          "Functions",
    "sequence":          "Sequences"
  };

  var icons = {
    "table":             '<i class="fa fa-table"></i>',
    "view":              '<i class="fa fa-table"></i>',
    "materialized_view": '<i class="fa fa-table"></i>',
    "function":          '<i class="fa fa-bolt"></i>',
    "sequence":          '<i class="fa fa-circle-o"></i>'
  };

  var klass = "";
  if (name == "public") klass = "expanded";

  section += "<div class='schema " + klass + "'>";
  section += "<div class='schema-name'><i class='fa fa-folder-o'></i><i class='fa fa-folder-open-o'></i> " + name + "</div>";
  section += "<div class='schema-container'>";

  ["table", "view", "materialized_view", "function", "sequence"].forEach(function(group) {
    group_klass = "";
    if (name == "public" && group == "table") group_klass = "expanded";

    section += "<div class='schema-group " + group_klass + "'>";
    section += "<div class='schema-group-title'><i class='fa fa-chevron-right'></i><i class='fa fa-chevron-down'></i> " + titles[group] + " <span class='schema-group-count'>" + objects[group].length + "</span></div>";
    section += "<ul data-group='" + group + "'>";

    if (objects[group]) {
      objects[group].forEach(function(item) {
        var id = name + "." + item.name;

        // Use function OID since multiple functions with the same name might exist
        if (group == "function") {
          id = item.oid;
        }

        section += "<li class='schema-item schema-" + group + "' data-type='" + group + "' data-id='" + id + "' data-name='" + item.name + "'>" + icons[group] + "&nbsp;" + item.name + "</li>";
      });
      section += "</ul></div>";
    }
  });

  section += "</div></div>";

  return section;
}

function loadLocalQueries() {
  if (!appFeatures.local_queries) return;

  $("body").on("click", "a.load-local-query", function(e) {
    var id = $(this).data("id");

    apiCall("get", "/local_queries/" + id, {}, function(resp) {
      editor.setValue(resp.query);
      editor.clearSelection();
    });
  });

  apiCall("get", "/local_queries", {}, function(resp) {
    if (resp.error) return;

    var container = $("#load-query-dropdown").find(".dropdown-menu");

    resp.forEach(function(item) {
      var title = item.title || item.id;
      $("<li><a href='#' class='load-local-query' data-id='" + item.id + "'>" + title + "</a></li>").appendTo(container);
    });

    if (resp.length > 0) $("#load-local-query").prop("disabled", "");
    $("#load-query-dropdown").show();
  });
}

function loadSchemas() {
  $("#objects").html("");

  var emptyObjectList = function() {
    return {
      table: [],
      view: [],
      materialized_view: [],
      function: [],
      sequence: []
    }
  }

  getSchemas(function(schemasData) {
    if (schemasData.error) {
      alert("Error while fetching schemas: " + schemasData.error);
      return;
    }

    getObjects(function(data) {
      if (data.error) {
        alert("Error while fetching database objects: " + data.error);
        return;
      }

      if (Object.keys(data).length == 0) {
        data["public"] = emptyObjectList();
      }

      for (schemaName of schemasData) {
        // Allow users to see empty schemas if we dont have any objects in them
        if (!data[schemaName]) {
          data[schemaName] = emptyObjectList();
        }

        $(buildSchemaSection(schemaName, data[schemaName])).appendTo("#objects");
      }

      if (Object.keys(data).length == 1) {
        $(".schema").addClass("expanded");
      }

      if (Object.keys(data).length == 0) {
        var emptyCard = $(
          "<div class='sidebar-empty-state'>" +
            "<div class='empty-title'>Chưa có bảng nào</div>" +
            "<div class='empty-desc'>Database này đang trống. Bạn có thể tạo bảng mẫu ngay để thử Query & AI Suggest.</div>" +
            "<button type='button' class='sidebar-empty-btn' id='insert_sample_schema_btn'><svg class='ui-ico' viewBox='0 0 24 24'><path d='M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z'/></svg> Tạo bảng mẫu SQL</button>" +
          "</div>"
        );
        $("#objects").html(emptyCard);
      }

      // Clear out all autocomplete objects
      autocompleteObjects = [];
      for (schema in data) {
        for (kind in data[schema]) {
          if (!(kind == "table" || kind == "view" || kind == "materialized_view" || kind == "function")) {
            continue
          }

          for (item in data[schema][kind]) {
            autocompleteObjects.push({
              caption: data[schema][kind][item].name,
              value: data[schema][kind][item].name,
              meta: kind
            });
          }
        }
      }

      bindContextMenus();

      if (window.AIStudio) {
        window.AIStudio.refreshSchema();
      }
    });
  });
}

function escapeHtml(str) {
  if (str != null || str != undefined) {
    return jQuery("<div/>").text(str).html();
  }

  return "<span class='null'>null</span>";
}

function unescapeHtml(str){
  var e = document.createElement("div");
  e.innerHTML = str;
  return e.childNodes.length === 0 ? "" : e.childNodes[0].nodeValue;
}

function getCurrentObject() {
  return currentObject || { name: "", type: "" };
}

function resetTable() {
  $("#results_header").html("");
  $("#results_body").html("");
  $("#results_view").html("").hide();
  $("#apis_panel").hide();
  $("#sidebar_apis_nav").removeClass("active");
  if (window.StudioViews && window.StudioViews.hideAllStudioPanels) {
    window.StudioViews.hideAllStudioPanels();
  }

  $("#results").
    data("mode", "").
    removeClass("empty").
    removeClass("no-crop").
    show();
}

function performTableAction(table, action, el) {
  if (action == "truncate" || action == "delete") {
    var message = "Are you sure you want to " + action + " table " + table + " ?";
    if (!confirm(message)) return;
  }

  switch(action) {
    case "truncate":
      executeQuery("TRUNCATE TABLE " + table, function(data) {
        if (data.error) alert(data.error);
        resetTable();
      });
      break;
    case "delete":
      executeQuery("DROP TABLE " + table, function(data) {
        if (data.error) alert(data.error);
        loadSchemas();
        resetTable();
      });
      break;
    case "export":
      var format = el.data("format");
      var db = $("#current_database").text();
      var filename = db + "." + table + "." + format;
      var query = "SELECT * FROM " + table;
      openInNewWindow("api/query", { "format": format, "filename": filename, "query": query });
      break;
    case "dump":
      openInNewWindow("api/export", { "table": table });
      break;
    case "copy":
      copyToClipboard(table.split('.')[1]);
      break;
    case "analyze":
      executeQuery("ANALYZE " + table, function(data) {
        if (data.error) alert(data.error);
        resetTable();
      });
      break;
  }
}

function performViewAction(view, action, el) {
  if (action == "delete") {
    var message = "Are you sure you want to " + action + " view " + view + " ?";
    if (!confirm(message)) return;
  }

  switch(action) {
    case "delete":
      executeQuery("DROP VIEW " + view, function(data) {
        if (data.error) alert(data.error);
        loadSchemas();
        resetTable();
      });
      break;
    case "export":
      var format = el.data("format");
      var db = $("#current_database").text();
      var filename = db + "." + view + "." + format;
      var query = "SELECT * FROM " + view;
      openInNewWindow("api/query", { "format": format, "filename": filename, "query": query });
      break;
    case "copy":
      copyToClipboard(view.split('.')[1]);
      break;
    case "copy_def":
      executeQuery("SELECT pg_get_viewdef('" + view + "', true);", function(data) {
        if (data.error) {
          alert(data.error);
          return;
        }
        copyToClipboard(data.rows[0]);
      });
      break;
    case "view_def":
      executeQuery("SELECT pg_get_viewdef('" + view + "', true);", function(data) {
        if (data.error) {
          alert(data.error);
          return;
        }
        showViewDefinition(view, data.rows[0]);
      });
      break;
  }
}

function performRowAction(action, value) {
  if (action == "stop_query") {
    if (!confirm("Are you sure you want to stop the query?")) return;
    executeQuery("SELECT pg_cancel_backend(" + value + ");", function(data) {
      if (data.error) alert(data.error);
      setTimeout(showActivityPanel, 1000);
    });
  }
}

function sortArrow(direction) {
  switch (direction) {
    case "ASC":
      return "&#x25B2;";
    case "DESC":
      return "&#x25BC;";
    default:
      return "";
  }
}

function buildTable(results, sortColumn, sortOrder, options) {
  if (!options) options = {};
  var action = options.action;

  resetTable();

  if (results.error) {
    $("#results_header").html("");
    $("#results_body").html(
      "<tr><td class='query-error-cell'><strong>ERROR:</strong> " + escapeHtml(results.error) +
      " <button type='button' class='btn btn-xs ai-fix-inline-btn' id='ai_fix_last_error'><i class='fa fa-magic'></i> Fix with AI</button></td></tr>"
    );
    if (window.AIStudio) {
      window.AIStudio.setLastError(results.error);
    }
    return;
  }

  if (window.AIStudio) {
    window.AIStudio.setLastError("");
  }

  if (results.rows.length == 0) {
    $("#results_header").html("");
    $("#results_body").html("<tr><td>No records found</td></tr>");
    if (results.stats) {
      $("#result-rows-count").html(results.stats.query_duration_ms + " ms");
    } else {
      $("#result-rows-count").html("");
    }
    $("#results").addClass("empty");
    return;
  }

  var cols = "";
  var rows = "";

  results.columns.forEach(function(col) {
    if (col === sortColumn) {
      cols += "<th class='table-header-col active' data-name='" + col + "' data-order=" + sortOrder + ">" + col + "&nbsp;" + sortArrow(sortOrder) + "</th>";
    } else {
      cols += "<th class='table-header-col' data-name='" + col + "'>" + col + "</th>";
    }
  });

  // No header to make the column non-sortable
  if (action) {
    cols += "<th></th>";

    // Determine which column contains the data attribute
    action.dataColumn = results.columns.indexOf(action.data);
  }

  results.rows.forEach(function(row) {
    var r = "";

    // Add all actual row data here
    for (i in row) {
      r += "<td data-col='" + i + "'><div>" + escapeHtml(row[i]) + "</div></td>";
    }

    // Add row action button
    if (action) {
      r += "<td><a class='btn btn-xs btn-" + action.style + " row-action' data-action='" + action.name + "' data-value='" + row[action.dataColumn] + "' href='#'>" + action.title + "</a></td>";
    }

    rows += "<tr>" + r + "</tr>";
  });

  $("#results_header").html(cols);
  $("#results_body").html(rows);

  // Show number of rows rendered on the page
  if (results.stats) {
    $("#result-rows-count").html(results.stats.rows_count + " rows in " + results.stats.query_duration_ms + " ms");
  } else {
    $("#result-rows-count").html(results.rows.length + " rows");
  }
}

function setCurrentTab(id) {
  // Pagination should only be visible on rows tab
  if (id != "table_content") {
    $("#body").removeClass("with-pagination");
  }

  $("#nav ul li.selected").removeClass("selected");
  $("#" + id).addClass("selected");

  // Persist tab selection into the session storage
  sessionStorage.setItem("tab", id);
}

function showQueryHistory() {
  getHistory(function(data) {
    var rows = [];

    for(i in data) {
      rows.unshift([parseInt(i) + 1, data[i].query, data[i].timestamp]);
    }

    buildTable({ columns: ["id", "query", "timestamp"], rows: rows });

    setCurrentTab("table_history");
    $("#input").hide();
    $("#body").prop("class", "full");
    $("#results").addClass("no-crop");
  });
}

function showTableIndexes() {
  var name = getCurrentObject().name;

  if (name.length == 0) {
    alert("Please select a table!");
    return;
  }

  getTableIndexes(name, function(data) {
    setCurrentTab("table_indexes");
    buildTable(data);

    $("#input").hide();
    $("#body").prop("class", "full");
    $("#results").addClass("no-crop");
  });
}

function showTableConstraints() {
  var name = getCurrentObject().name;

  if (name.length == 0) {
    alert("Please select a table!");
    return;
  }

  getTableConstraints(name, function(data) {
    setCurrentTab("table_constraints");
    buildTable(data);

    $("#input").hide();
    $("#body").prop("class", "full");
    $("#results").addClass("no-crop");
  });
}

function showTableInfo() {
  var name = getCurrentObject().name;

  if (name.length == 0) {
    alert("Please select a table!");
    return;
  }

  apiCall("get", "/tables/" + name + "/info", {}, function(data) {
    $(".table-information .lines").show();
    $("#table_total_size").text(data.total_size);
    $("#table_data_size").text(data.data_size);
    $("#table_index_size").text(data.index_size);
    $("#table_rows_count").text(data.rows_count);
    $("#table_encoding").text("Unknown");
  });

  buildTableFilters(name, getCurrentObject().type);
}

function updatePaginator(pagination) {
  if (!pagination) {
    $(".current-page").data("page", 1).data("pages", 1);
    $("button.page").text("1 of 1");
    $(".prev-page, .next-page").prop("disabled", "disabled");
    return;
  }

  $(".current-page").
    data("page", pagination.page).
    data("pages", pagination.pages_count);

  if (pagination.page > 1) {
    $(".prev-page").prop("disabled", "");
  }
  else {
    $(".prev-page").prop("disabled", "disabled");
  }

  if (pagination.pages_count > 1 && pagination.page < pagination.pages_count) {
    $(".next-page").prop("disabled", "");
  }
  else {
    $(".next-page").prop("disabled", "disabled");
  }

  $("#total_records").text(pagination.rows_count);
  if (pagination.pages_count == 0) pagination.pages_count = 1;
  $("button.page").text(pagination.page + " of " + pagination.pages_count);
}

function showTableContent(sortColumn, sortOrder) {
  var name = getCurrentObject().name;

  if (name.length == 0) {
    alert("Please select a table!");
    return;
  }

  if (getCurrentObject().type == "function") {
    alert("Cant view rows for a function");
    return;
  }

  var opts = {
    limit:       getRowsLimit(),
    offset:      getPaginationOffset(),
    sort_column: sortColumn,
    sort_order:  sortOrder
  };

  var filter = {
    column: $(".filters select.column").val(),
    op:     $(".filters select.filter").val(),
    input:  $(".filters input").val()
  };

  // Apply filtering only if column is selected
  if (filter.column && filter.op) {
    var where = [
      '"' + filter.column + '"',
      filterOptions[filter.op].replace("DATA", filter.input)
    ].join(" ");

    opts["where"] = where;
  }

  getTableRows(name, opts, function(data) {
    $("#input").hide();
    $("#body").prop("class", "with-pagination");

    buildTable(data, sortColumn, sortOrder);
    setCurrentTab("table_content");
    updatePaginator(data.pagination);

    $("#results").data("mode", "browse").data("table", name);
  });
}

function showPaginatedTableContent() {
  var activeColumn = $("#results th.active");
  var sortColumn = null;
  var sortOrder = null;

  if (activeColumn.length) {
    sortColumn = activeColumn.data("name");
    sortOrder = activeColumn.data("order");
  }

  showTableContent(sortColumn, sortOrder);
}

function showDatabaseStats() {
  getTablesStats(function(data) {
    buildTable(data);

    setCurrentTab("table_structure");
    $("#input").hide();
    $("#body").prop("class", "full");
    $("#results").addClass("no-crop");
  });
}

function downloadDatabaseStats() {
  openInNewWindow("api/tables_stats", { format: "csv", export: "true" });
}

function showServerSettings() {
  getServerSettings(function(data) {
    buildTable(data);

    setCurrentTab("table_content");
    $("#input").hide();
    $("#body").prop("class", "full");
    $("#results").addClass("no-crop");
  });
}

function showTableStructure() {
  var name = getCurrentObject().name;

  if (name.length == 0) {
    alert("Please select a table!");
    return;
  }

  setCurrentTab("table_structure");

  $("#input").hide();
  $("#body").prop("class", "full");

  getTableStructure(name, { type: getCurrentObject().type }, function(data) {
    if (getCurrentObject().type == "function") {
      var name = data.rows[0][data.columns.indexOf("proname")];
      var definition = data.rows[0][data.columns.indexOf("functiondef")];
      showFunctionDefinition(name, definition);
      return
    }

    buildTable(data);
    $("#results").addClass("no-crop");
  });
}

function showViewDefinition(viewName, viewDefintion) {
  setCurrentTab("table_structure");
  renderResultsView("View definition for: <strong>" + viewName + "</strong>", viewDefintion);
}

function showFunctionDefinition(functionName, definition) {
  setCurrentTab("table_structure");
  renderResultsView("Function definition for: <strong>" + functionName + "</strong>", definition)
}

function renderResultsView(title, content) {
  $("#results").addClass("no-crop");
  $("#input").hide();
  $("#body").prop("class", "full");
  $("#results").hide();

  var title = $("<div/>").prop("class", "title").html(title);
  var content = $("<pre/>").text(content);

  $("<div/>").
    html("<i class='fa fa-copy'></i>").
    addClass("copy").
    appendTo(content);

  $("#results_view").html("");
  title.appendTo("#results_view");
  content.appendTo("#results_view");
  $("#results_view").show();
}

function showQueryPanel() {
  if (!$("#table_query").hasClass("selected")) {
    resetTable();
  }

  setCurrentTab("table_query");
  editor.focus();

  $("#input").show();
  $("#body").prop("class", "");
  resizeInput($("#input").height() || 300);
}

function showConnectionPanel() {
  setCurrentTab("table_connection");
  $("#input").hide();
  $("#body").addClass("full");

  getConnection(function(data) {
    var rows = [];

    for(key in data) {
      rows.push([key, data[key]]);
    }

    buildTable({
      columns: ["attribute", "value"],
      rows: rows
    });
  });
}

function showActivityPanel() {
  var options = {
    action: {
      name: "stop_query",
      title: "stop",
      data: "pid",
      style: "danger"
    }
  }

  setCurrentTab("table_activity");
  $("#input").hide();
  $("#body").addClass("full");

  apiCall("get", "/activity", {}, function(data) {
    buildTable(data, null, null, options);
  });
}

var apisPanelState = {
  data: null,
  category: "All"
};

function resolveApiSamplePath(rawPath) {
  var sampleTable = (currentObject && currentObject.name) ? currentObject.name : "";
  if (!sampleTable && apisPanelState.data && apisPanelState.data.table_endpoints && apisPanelState.data.table_endpoints.length) {
    sampleTable = apisPanelState.data.table_endpoints[0].table;
  }
  if (!sampleTable) sampleTable = "users";
  return rawPath.replace(":table", encodeURIComponent(sampleTable)).replace(":id", "1");
}

function buildCurlCommand(baseUrl, method, path) {
  var cleanBase = String(baseUrl || window.location.origin).replace(/\/+$/, "");
  var fullUrl = cleanBase + path;
  if (method === "POST") {
    return "curl -X POST \"" + fullUrl + "\"";
  }
  return "curl \"" + fullUrl + "\"";
}

function renderApisList() {
  var container = $("#apis_list").empty();
  var data = apisPanelState.data;
  if (!data) return;

  var q = $.trim($("#apis_search_input").val() || "").toLowerCase();
  var cat = apisPanelState.category;
  var baseUrl = data.base_url || window.location.origin;

  var items = [];
  if (cat === "LiveTables") {
    var tbls = data.table_endpoints || [];
    for (var t = 0; t < tbls.length; t++) {
      var tb = tbls[t];
      items.push(
        { method: "GET", path: tb.rows_path, category: "LiveTables", description: "Đọc 50 dòng đầu từ bảng " + tb.table, safe_auto_run: true },
        { method: "GET", path: tb.schema_path, category: "LiveTables", description: "Cấu trúc cột của bảng " + tb.table, safe_auto_run: true },
        { method: "GET", path: tb.info_path, category: "LiveTables", description: "Dung lượng & ước lượng số dòng của " + tb.table, safe_auto_run: true }
      );
    }
  } else {
    var all = data.endpoints || [];
    for (var i = 0; i < all.length; i++) {
      if (cat === "All" || all[i].category === cat) {
        items.push(all[i]);
      }
    }
    if (cat === "All" && data.table_endpoints && data.table_endpoints.length) {
      var firstTables = data.table_endpoints.slice(0, 6);
      for (var k = 0; k < firstTables.length; k++) {
        items.push({
          method: "GET",
          path: firstTables[k].rows_path,
          category: "LiveTables",
          description: "REST API đọc dữ liệu trực tiếp bảng " + firstTables[k].table,
          safe_auto_run: true
        });
      }
    }
  }

  var filtered = items.filter(function(item) {
    if (!q) return true;
    return (
      item.path.toLowerCase().indexOf(q) !== -1 ||
      item.description.toLowerCase().indexOf(q) !== -1 ||
      item.method.toLowerCase().indexOf(q) !== -1 ||
      (item.params && item.params.toLowerCase().indexOf(q) !== -1)
    );
  });

  if (!filtered.length) {
    container.append(
      $("<div class='api-card'/>").text(
        cat === "LiveTables"
          ? "Database hiện tại chưa có bảng nào. Hãy tạo bảng hoặc chọn database khác để xem Live Table APIs."
          : "Không tìm thấy API endpoint phù hợp."
      )
    );
    return;
  }

  for (var idx = 0; idx < filtered.length; idx++) {
    (function(item) {
      var resolvedPath = resolveApiSamplePath(item.path);
      var card = $("<div class='api-card'/>");
      var top = $("<div class='api-card-top'/>");
      var main = $("<div class='api-card-main'/>").append(
        $("<span/>").addClass("api-method").addClass(item.method.toLowerCase()).text(item.method),
        $("<code class='api-path'/>").text(resolvedPath),
        $("<span class='api-cat-pill'/>").text(item.category)
      );

      var actions = $("<div class='api-card-actions'/>");
      var copyBtn = $("<button type='button' class='btn btn-xs btn-default'/>")
        .html("<i class='fa fa-copy'></i> Copy curl")
        .on("click", function() {
          copyToClipboard(buildCurlCommand(baseUrl, item.method, resolvedPath));
          var btn = $(this);
          btn.html("<i class='fa fa-check'></i> Copied");
          setTimeout(function() { btn.html("<i class='fa fa-copy'></i> Copy curl"); }, 1200);
        });
      actions.append(copyBtn);

      var respBox = $("<div class='api-response-box'/>");
      var respHead = $("<div class='api-response-head'/>");
      var respPre = $("<pre/>");
      respBox.append(respHead, respPre);

      if (item.method === "GET" && item.safe_auto_run) {
        var testBtn = $("<button type='button' class='btn btn-xs btn-primary'/>")
          .html("<i class='fa fa-play'></i> Test API")
          .on("click", function() {
            var btn = $(this);
            var start = Date.now();
            btn.prop("disabled", true).html("<i class='fa fa-spinner fa-spin'></i> Testing...");
            var apiSubPath = resolvedPath.replace(/^\/?api/, "");
            apiCall("get", apiSubPath, {}, function(resp) {
              btn.prop("disabled", false).html("<i class='fa fa-play'></i> Test API");
              var ms = Date.now() - start;
              respHead.text("GET " + resolvedPath + " · " + ms + " ms");
              respPre.text(JSON.stringify(resp, null, 2));
              respBox.addClass("open");
            });
          });
        actions.append(testBtn);
      }

      top.append(main, actions);
      card.append(top);
      card.append($("<div class='api-card-desc'/>").text(item.description));
      if (item.params) {
        card.append($("<div class='api-card-params'/>").html("Params: <code>" + escapeHtml(item.params) + "</code>"));
      }
      card.append(respBox);
      container.append(card);
    })(filtered[idx]);
  }
}

function loadEndpointsCatalog(renderPanel) {
  apiCall("get", "/endpoints", {}, function(data) {
    if (!data || data.error) return;
    apisPanelState.data = data;
    var count = (data.endpoints ? data.endpoints.length : 0);
    $("#sidebar_apis_count").text(count);
    if (renderPanel) {
      $("#apis_base_url").text(data.base_url || window.location.origin);
      var tableCount = data.table_endpoints ? data.table_endpoints.length : 0;
      $("#apis_meta_summary").text(
        (data.server_version || "PostgreSQL Localhost") +
        (data.current_db ? " · DB: " + data.current_db : "") +
        " · " + count + " endpoints · " + tableCount + " live table APIs"
      );
      renderApisList();
    }
  });
}

function showAPIsPanel() {
  resetTable();
  setCurrentTab("table_apis");
  $("#sidebar_apis_nav").addClass("active");
  $("#input").hide();
  $("#body").prop("class", "full");
  $("#results").hide();
  $("#apis_panel").show();
  loadEndpointsCatalog(true);
}

function showQueryProgressMessage() {
  $("#run, #explain-dropdown-toggle, #csv, #json, #xml, #load-local-query").prop("disabled", true);
  $("#explain-dropdown").removeClass("open");
  $("#query_progress").show();
}

function hideQueryProgressMessage() {
  $("#run, #explain-dropdown-toggle, #csv, #json, #xml, #load-local-query").prop("disabled", false);
  $("#query_progress").hide();
}

function getEditorSelection() {
  // Return the exact selection if user has one
  var query = $.trim(editor.getSelectedText());
  if (query.length > 0) {
    return query;
  }

  query = editor.getValue();

  // Determine which query we should run when there are multiple queries without a delimiter
  if (query.indexOf(";") == -1) {
    var subquery = getSubquery(query, editor.getCursorPosition());

    if (subquery) {
      // Highlight query selection so user knows what is being executed
      if (subquery.numChunks > 1) {
        editor.selection.setSelectionRange({
          start: { row: subquery.startRow, column: 0 },
          end: { row: subquery.endRow, column: 0 },
        })
      }

      return subquery.text;
    }
  }

  return query;
}

function getSubquery(text, cursor) {
  var lines = text.split("\n");
  var startRow = undefined;
  var numChunks = 0;
  var ranges = [];

  for (i = 0; i < lines.length; i++) {
    if (lines[i].trim().length == 0) {
      if (startRow >= 0 && cursor.row >= startRow && cursor.row <= i) {
        ranges.push([startRow, i]);
      }

      numChunks++;
      startRow = undefined;
      continue;
    }

    if (startRow === undefined) {
      startRow = i;
    }

    if (i == lines.length - 1) {
      ranges.push([startRow, i + 1]);
      numChunks++;
    }
  }

  if (ranges.length > 0) {
    return {
      text: lines.slice(ranges[0][0], ranges[0][1]).join("\n"),
      startRow: ranges[0][0],
      endRow: ranges[0][1],
      numChunks: numChunks
    };
  }
}

function runQuery() {
  setCurrentTab("table_query");
  showQueryProgressMessage();

  var query = getEditorSelection();
  if (query.length == 0) {
    hideQueryProgressMessage();
    return;
  }

  executeQuery(query, function(data) {
    buildTable(data);

    hideQueryProgressMessage();
    $("#input").show();
    $("#body").removeClass("full");
    $("#results").data("mode", "query");

    if (query.toLowerCase().indexOf("explain") != -1) {
      $("#results").addClass("no-crop");
    }

    // Reload objects list if anything was created/deleted
    if (query.match(/(create|drop)\s/i)) {
      loadSchemas();
    }
  });
}

function runExplain() {
  setCurrentTab("table_query");
  showQueryProgressMessage();

  var query = getEditorSelection();
  if (query.length == 0) {
    hideQueryProgressMessage();
    return;
  }

  explainQuery(query, function(data) {
    buildTable(data);

    hideQueryProgressMessage();
    $("#input").show();
    $("#body").removeClass("full");
    $("#results").addClass("no-crop");
  });
}

function runAnalyze() {
  setCurrentTab("table_query");
  showQueryProgressMessage();

  var query = getEditorSelection();
  if (query.length == 0) {
    hideQueryProgressMessage();
    return;
  }

  analyzeQuery(query, function(data) {
    buildTable(data);

    hideQueryProgressMessage();
    $("#input").show();
    $("#body").removeClass("full");
    $("#results").addClass("no-crop");
  });
}

function generateURL(path, params) {
  var url = new URL(window.location.href.split("#")[0]);

  url.pathname += path;
  for (key in params) {
    url.searchParams.append(key, params[key]);
  }

  // Automatically append session id so we dont have to do that everywhere
  url.searchParams.append("_session_id", getSessionId());

  return url.toString();
}

function openInNewWindow(path, params) {
  var url = generateURL(path, params);
  var win = window.open(url, '_blank');
  win.focus();
}

function exportTo(format) {
  var query = getEditorSelection();
  if (query.length == 0) {
    return;
  }

  setCurrentTab("table_query");

  openInNewWindow("api/query", {
    "format": format,
    "query": encodeQuery(query)
  })
}

// Fetch all unique values for the selected column in the table
function showUniqueColumnsValues(table, column, showCounts) {
  var query = 'SELECT DISTINCT "' + column + '" FROM ' + table;

  // Display results ordered by counts.
  // This could be slow on large sets without an index.
  if (showCounts) {
    query = 'SELECT DISTINCT "' + column + '", COUNT(1) AS total_count FROM ' + table + ' GROUP BY "' + column + '" ORDER BY total_count DESC';
  }

  executeQuery(query, function(data) {
    $("#input").hide();
    $("#body").prop("class", "full");
    $("#results").data("mode", "query");
    buildTable(data);
  });
}

// Show numeric stats on the field
function showFieldNumStats(table, column) {
  var query = 'SELECT count(1), min(' + column + '), max(' + column + '), avg(' + column + ') FROM ' + table;

  executeQuery(query, function(data) {
    $("#input").hide();
    $("#body").prop("class", "full");
    $("#results").data("mode", "query");
    buildTable(data);
  });
}

function buildTableFilters(name, type) {
  getTableStructure(name, { type: type }, function(data) {
    if (data.rows.length == 0) {
      $("#pagination .filters").hide();
    }
    else {
      $("#pagination .filters").show();
    }

    $("#pagination select.column").html("<option value='' selected>Select column</option>");

    for (var i = 0; i < data.rows.length; i++) {
      var row = data.rows[i];

      var el = $("<option/>").attr("value", row[0]).text(row[0]);
      $("#pagination select.column").append(el);
    }
  });
}

var objectAutocompleter = {
  getCompletions: function (editor, session, pos, prefix, callback) {
    callback(null, autocompleteObjects);
  }
}

function initEditor() {
  var writeQueryTimeout = null;

  editor = ace.edit("custom_query");
  editor.setOptions({
    enableBasicAutocompletion: true,
    enableLiveAutocompletion: true,
  });
  editor.completers.push(objectAutocompleter);
  if (window.SqlIntellisense && window.SqlIntellisense.createSmartCompleter) {
    editor.completers.push(
      window.SqlIntellisense.createSmartCompleter(function() {
        return getCurrentObject().name;
      })
    );
  }

  editor.setFontSize(13);
  editor.setTheme("ace/theme/tomorrow");
  editor.setShowPrintMargin(false);
  editor.getSession().setMode("ace/mode/pgsql");
  editor.getSession().setTabSize(2);
  editor.getSession().setUseSoftTabs(true);

  editor.commands.addCommands([{
    name: "run_query",
    bindKey: {
      win: "Ctrl-Enter",
      mac: "Command-Enter"
    },
    exec: function(editor) {
      runQuery();
    }
  }, {
    name: "explain_query",
    bindKey: {
      win: "Ctrl-E",
      mac: "Command-E"
    },
    exec: function(editor) {
      runExplain();
    }
  }, {
    name: "ai_suggest",
    bindKey: {
      win: "Ctrl-K",
      mac: "Command-K"
    },
    exec: function() {
      if (window.AIStudio) {
        window.AIStudio.triggerInlineSuggest();
      }
    }
  }, {
    name: "format_sql",
    bindKey: {
      win: "Ctrl-Shift-F",
      mac: "Command-Shift-F"
    },
    exec: function() {
      if (window.AIStudio) {
        window.AIStudio.formatCurrentSql();
      }
    }
  }]);

  editor.on("change", function() {
    if (writeQueryTimeout) {
      clearTimeout(writeQueryTimeout);
    }

    writeQueryTimeout = setTimeout(function() {
      localStorage.setItem("pgweb_query", editor.getValue());
      if (window.AIStudio && window.AIStudio.renderSqlSuggestions) {
        window.AIStudio.renderSqlSuggestions();
      }
    }, 250);
  });

  // Auto-open SQL autocomplete immediately after typing "." (alias.col) or SQL clauses
  editor.commands.on("afterExec", function(e) {
    if (!e || !e.command || e.command.name !== "insertstring") return;
    var ch = e.args;
    if (ch !== "." && ch !== " ") return;
    var pos = editor.getCursorPosition();
    var lineBefore = editor.getSession().getLine(pos.row).slice(0, pos.column);
    var shouldTrigger =
      (ch === "." && /[a-zA-Z_][\w$]*\.$/.test(lineBefore)) ||
      (ch === " " && /\b(SELECT|FROM|JOIN|WHERE|AND|OR|ON|GROUP\s+BY|ORDER\s+BY|HAVING|UPDATE|INTO|SET)\s+$/i.test(lineBefore));
    if (shouldTrigger) {
      setTimeout(function() {
        if (editor && !(editor.completer && editor.completer.activated)) {
          editor.execCommand("startAutocomplete");
        }
      }, 20);
    }
  });

  var query = localStorage.getItem("pgweb_query");
  if (query && query.length > 0) {
    editor.setValue(query);
    editor.clearSelection();
  }
}

function addShortcutTooltips() {
  if (navigator.userAgent.indexOf("OS X") > 0) {
    $("#run").attr("title", "Shortcut: ⌘+Enter");
    $("#explain").attr("title", "Shortcut: ⌘+E");
  }
  else {
    $("#run").attr("title", "Shortcut: Ctrl+Enter");
    $("#explain").attr("title", "Shortcut: Ctrl+E");
  }
}

// Get the latest release from Github API
function getLatestReleaseInfo(current) {
  try {
    $.get("https://api.github.com/repos/jackydev95/pgweb/releases/latest", function(release) {
      if (release && release.name && release.name != current.version) {
        var message = "Update available. Check out " + release.tag_name + " on <a target='_blank' href='" + release.html_url + "'>Github</a>";
        $(".connection-settings .update").html(message).fadeIn();
      }
    }).fail(function() {
      // Ignore when no GitHub releases have been published yet.
    });
  }
  catch(error) {
    console.log("Cant get last release from github:", error);
  }
}

function isAutoConnectLocalhostEnabled() {
  var saved = localStorage.getItem("dbai_auto_connect_localhost");
  return saved === null ? true : saved === "1";
}

function getSavedLocalhostConfig() {
  try {
    var raw = localStorage.getItem("dbai_last_localhost_conn");
    if (raw) return JSON.parse(raw);
  } catch (e) {
    // ignore
  }
  return {};
}

function getConnectionHistory() {
  try {
    var raw = localStorage.getItem("dbai_conn_history");
    if (raw) {
      var parsed = JSON.parse(raw);
      return {
        hosts: Array.isArray(parsed.hosts) ? parsed.hosts : [],
        ports: Array.isArray(parsed.ports) ? parsed.ports : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
        dbs:   Array.isArray(parsed.dbs)   ? parsed.dbs   : [],
        urls:  Array.isArray(parsed.urls)  ? parsed.urls  : []
      };
    }
  } catch (e) {
    // ignore
  }
  return { hosts: [], ports: [], users: [], dbs: [], urls: [] };
}

function pushUniqueHistory(arr, val, limit) {
  var v = $.trim(val || "");
  if (!v) return arr;
  var filtered = arr.filter(function(item) { return item !== v; });
  filtered.unshift(v);
  return filtered.slice(0, limit || 10);
}

function recordConnectionHistory(host, port, user, db, url) {
  var h = getConnectionHistory();
  if (host) h.hosts = pushUniqueHistory(h.hosts, host, 8);
  if (port) h.ports = pushUniqueHistory(h.ports, port, 6);
  if (user) h.users = pushUniqueHistory(h.users, user, 8);
  if (db)   h.dbs   = pushUniqueHistory(h.dbs, db, 15);
  if (url)  h.urls  = pushUniqueHistory(h.urls, url, 8);
  try {
    localStorage.setItem("dbai_conn_history", JSON.stringify(h));
  } catch (e) {
    // ignore
  }
}

function saveLocalhostConfigIfLocal(host, port, user, db, sslmode) {
  recordConnectionHistory(host, port, user, db, "");
  var h = $.trim(host || "").toLowerCase();
  if (h === "localhost" || h === "127.0.0.1" || h === "::1") {
    try {
      localStorage.setItem("dbai_last_localhost_conn", JSON.stringify({
        host: $.trim(host),
        port: $.trim(port) || "5432",
        user: $.trim(user),
        db: $.trim(db),
        sslmode: sslmode || "disable"
      }));
    } catch (e) {
      // ignore
    }
  }
}

function closeAllInputCombos(exceptWrap) {
  $(".input-combo-wrap.open").each(function() {
    if (!exceptWrap || this !== exceptWrap) {
      $(this).removeClass("open");
    }
  });
}

function attachInputCombo(inputSelector, getItemsFn, onSelectFn) {
  var $input = $(inputSelector);
  var $wrap = $input.closest(".input-combo-wrap");
  var $menu = $wrap.find(".input-combo-menu");
  var $toggle = $wrap.find(".input-combo-toggle");
  if (!$input.length || !$wrap.length) return;

  function render(filterText) {
    var items = getItemsFn() || [];
    var currentVal = $.trim($input.val() || "");
    var q = $.trim(filterText || "").toLowerCase();

    var filtered = q
      ? items.filter(function(item) {
          return item.value.toLowerCase().indexOf(q) !== -1 ||
            (item.label && item.label.toLowerCase().indexOf(q) !== -1) ||
            (item.badge && item.badge.toLowerCase().indexOf(q) !== -1);
        })
      : items;

    $menu.empty();
    if (!filtered.length) {
      $menu.append($("<div class='input-combo-empty'/>").text("Không có mục gợi ý — tiếp tục nhập tự do"));
      return;
    }

    for (var i = 0; i < filtered.length; i++) {
      (function(item) {
        var row = $("<div class='input-combo-item'/>")
          .toggleClass("selected", item.value === currentVal);
        var main = $("<div class='combo-main'/>");
        if (item.iconHtml) {
          main.append(item.iconHtml);
        }
        main.append($("<span/>").text(item.label || item.value));
        row.append(main);
        if (item.badge) {
          row.append($("<span class='combo-badge'/>").text(item.badge));
        }
        row.on("mousedown", function(e) {
          e.preventDefault();
          $input.val(item.value).trigger("change");
          $wrap.removeClass("open");
          if (onSelectFn) onSelectFn(item);
        });
        $menu.append(row);
      })(filtered[i]);
    }
  }

  $toggle.on("mousedown", function(e) {
    e.preventDefault();
    if ($input.prop("disabled")) return;
    var wasOpen = $wrap.hasClass("open");
    closeAllInputCombos($wrap[0]);
    if (wasOpen) {
      $wrap.removeClass("open");
    } else {
      render("");
      $wrap.addClass("open");
      $input.focus();
    }
  });

  $input.on("focus", function() {
    if ($input.prop("disabled")) return;
    closeAllInputCombos($wrap[0]);
    render("");
    $wrap.addClass("open");
  });

  $input.on("input", function() {
    if ($input.prop("disabled")) return;
    render($input.val());
    $wrap.addClass("open");
  });

  $input.on("blur", function() {
    setTimeout(function() {
      $wrap.removeClass("open");
    }, 150);
  });

  $input.on("keydown", function(e) {
    if (e.key === "Escape") {
      $wrap.removeClass("open");
      return;
    }
    if (!$wrap.hasClass("open")) return;
    var $items = $menu.find(".input-combo-item");
    if (!$items.length) return;
    var curIdx = $items.index($items.filter(".selected").first());

    if (e.key === "ArrowDown") {
      e.preventDefault();
      var nextIdx = (curIdx + 1) % $items.length;
      $items.removeClass("selected").eq(nextIdx).addClass("selected")[0].scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      var prevIdx = curIdx <= 0 ? $items.length - 1 : curIdx - 1;
      $items.removeClass("selected").eq(prevIdx).addClass("selected")[0].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && curIdx >= 0) {
      e.preventDefault();
      $items.eq(curIdx).trigger("mousedown");
    }
  });
}

function getActiveDiscoveredInstance() {
  if (!discoveredLocalhostInstances.length) return null;
  var curPort = $.trim($("#pg_port").val());
  for (var i = 0; i < discoveredLocalhostInstances.length; i++) {
    if (discoveredLocalhostInstances[i].port === curPort) {
      return discoveredLocalhostInstances[i];
    }
  }
  return discoveredLocalhostInstances[0];
}

var PRESET_CONNECTIONS = [
  {
    name: "peach_identity",
    url: "postgresql://peach_identity:local-development-only@localhost:5433/peach_identity?sslmode=disable",
    host: "localhost",
    port: "5433",
    user: "peach_identity",
    password: "local-development-only",
    db: "peach_identity",
    sslmode: "disable",
    badge: "Local :5433"
  }
];

function applyPresetConnectionToStandardForm(preset) {
  if (!preset) return;
  $("#pg_host").val(preset.host);
  $("#pg_port").val(preset.port);
  $("#pg_user").val(preset.user);
  $("#pg_password").val(preset.password || "");
  $("#pg_db").val(preset.db);
  $("#connection_ssl").val(preset.sslmode || "disable");
}

function initConnectionCombos() {
  var dbIcon = '<svg class="ui-ico" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>';
  var hostIcon = '<svg class="ui-ico" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="8" rx="2"/><rect x="2" y="13" width="20" height="8" rx="2"/></svg>';
  var userIcon = '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';

  function dedupeItems(list) {
    var seen = {};
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var k = list[i].value;
      if (!k || seen[k]) continue;
      seen[k] = true;
      out.push(list[i]);
    }
    return out;
  }

  attachInputCombo("#pg_host", function() {
    var items = [];
    for (var i = 0; i < discoveredLocalhostInstances.length; i++) {
      var inst = discoveredLocalhostInstances[i];
      items.push({
        value: inst.host,
        label: inst.host,
        badge: inst.version + " :" + inst.port,
        iconHtml: hostIcon,
        instanceIndex: i
      });
    }
    items.push({ value: "localhost", label: "localhost", badge: "Local", iconHtml: hostIcon });
    items.push({ value: "127.0.0.1", label: "127.0.0.1", badge: "Loopback", iconHtml: hostIcon });
    var h = getConnectionHistory();
    for (var j = 0; j < h.hosts.length; j++) {
      items.push({ value: h.hosts[j], label: h.hosts[j], badge: "Recent", iconHtml: hostIcon });
    }
    return dedupeItems(items);
  }, function(item) {
    if (typeof item.instanceIndex === "number") {
      selectDiscoveredLocalhostInstance(item.instanceIndex);
    }
  });

  attachInputCombo("#pg_port", function() {
    var items = [];
    for (var i = 0; i < discoveredLocalhostInstances.length; i++) {
      var inst = discoveredLocalhostInstances[i];
      items.push({
        value: inst.port,
        label: inst.port,
        badge: "Active · " + (inst.databases ? inst.databases.length : 0) + " DB",
        instanceIndex: i
      });
    }
    items.push({ value: "5432", label: "5432", badge: "Default" });
    items.push({ value: "5433", label: "5433", badge: "Docker" });
    items.push({ value: "5434", label: "5434", badge: "Alt" });
    var h = getConnectionHistory();
    for (var j = 0; j < h.ports.length; j++) {
      items.push({ value: h.ports[j], label: h.ports[j], badge: "Recent" });
    }
    return dedupeItems(items);
  }, function(item) {
    if (typeof item.instanceIndex === "number") {
      selectDiscoveredLocalhostInstance(item.instanceIndex);
    }
  });

  attachInputCombo("#pg_user", function() {
    var items = [];
    for (var i = 0; i < discoveredLocalhostInstances.length; i++) {
      var inst = discoveredLocalhostInstances[i];
      if (inst.user) {
        items.push({ value: inst.user, label: inst.user, badge: "Localhost", iconHtml: userIcon });
      }
    }
    var h = getConnectionHistory();
    for (var j = 0; j < h.users.length; j++) {
      items.push({ value: h.users[j], label: h.users[j], badge: "Recent", iconHtml: userIcon });
    }
    for (var p = 0; p < PRESET_CONNECTIONS.length; p++) {
      items.push({
        value: PRESET_CONNECTIONS[p].user,
        label: PRESET_CONNECTIONS[p].user,
        badge: PRESET_CONNECTIONS[p].badge,
        iconHtml: userIcon,
        preset: PRESET_CONNECTIONS[p]
      });
    }
    items.push({ value: "postgres", label: "postgres", badge: "Default", iconHtml: userIcon });
    items.push({ value: "pgweb", label: "pgweb", badge: "Docker", iconHtml: userIcon });
    return dedupeItems(items);
  }, function(item) {
    if (item.preset) {
      applyPresetConnectionToStandardForm(item.preset);
    }
  });

  attachInputCombo("#pg_db", function() {
    var items = [];
    for (var p = 0; p < PRESET_CONNECTIONS.length; p++) {
      var pr = PRESET_CONNECTIONS[p];
      items.push({
        value: pr.db,
        label: pr.db,
        badge: pr.badge,
        iconHtml: dbIcon,
        preset: pr
      });
    }
    for (var i = 0; i < discoveredLocalhostInstances.length; i++) {
      var inst = discoveredLocalhostInstances[i];
      if (!inst.auth_required && inst.databases) {
        for (var k = 0; k < inst.databases.length; k++) {
          var dbName = inst.databases[k];
          items.push({
            value: dbName,
            label: dbName,
            badge: inst.host + ":" + inst.port,
            iconHtml: dbIcon,
            instanceIndex: i
          });
        }
      }
    }
    var h = getConnectionHistory();
    for (var j = 0; j < h.dbs.length; j++) {
      items.push({ value: h.dbs[j], label: h.dbs[j], badge: "Recent", iconHtml: dbIcon });
    }
    items.push({ value: "postgres", label: "postgres", badge: "Default", iconHtml: dbIcon });
    return dedupeItems(items);
  }, function(item) {
    if (item.preset) {
      applyPresetConnectionToStandardForm(item.preset);
    } else if (typeof item.instanceIndex === "number") {
      var inst = discoveredLocalhostInstances[item.instanceIndex];
      if (inst) {
        $("#pg_host").val(inst.host);
        $("#pg_port").val(inst.port);
        if (inst.user) $("#pg_user").val(inst.user);
        $("#connection_ssl").val(inst.sslmode || "disable");
      }
    }
    $(".localhost-db-pill").each(function() {
      $(this).toggleClass("active", $(this).data("db") === item.value);
    });
  });

  attachInputCombo("#connection_url", function() {
    var items = [];
    for (var p = 0; p < PRESET_CONNECTIONS.length; p++) {
      var pr = PRESET_CONNECTIONS[p];
      items.push({
        value: pr.url,
        label: pr.url,
        badge: pr.badge,
        iconHtml: dbIcon
      });
    }
    for (var i = 0; i < discoveredLocalhostInstances.length; i++) {
      var inst = discoveredLocalhostInstances[i];
      var dbs = inst.databases && inst.databases.length ? inst.databases : ["postgres"];
      for (var d = 0; d < dbs.length; d++) {
        var urlVal = "postgres://" + (inst.user || "postgres") + "@" + inst.host + ":" + inst.port + "/" + dbs[d] + "?sslmode=" + (inst.sslmode || "disable");
        items.push({
          value: urlVal,
          label: inst.host + ":" + inst.port + "/" + dbs[d],
          badge: inst.version,
          iconHtml: dbIcon
        });
      }
    }
    var h = getConnectionHistory();
    for (var j = 0; j < h.urls.length; j++) {
      items.push({ value: h.urls[j], label: h.urls[j], badge: "Recent", iconHtml: dbIcon });
    }
    return dedupeItems(items);
  });
}

function prefillLocalhostForm() {
  var saved = getSavedLocalhostConfig();
  if (!$("#pg_host").val()) {
    $("#pg_host").val(saved.host || "localhost");
  }
  if (!$("#pg_port").val()) {
    $("#pg_port").val(saved.port || "5432");
  }
  if (!$("#pg_user").val() && saved.user) {
    $("#pg_user").val(saved.user);
  }
  if (!$("#pg_db").val() && saved.db) {
    $("#pg_db").val(saved.db);
  }
  $("#connection_ssl").val(saved.sslmode || "disable");
  $("#auto_connect_startup").prop("checked", isAutoConnectLocalhostEnabled());
}

var discoveredLocalhostInstances = [];

function renderDiscoveredLocalhost(instances) {
  discoveredLocalhostInstances = Array.isArray(instances) ? instances : [];
  var dot = $("#localhost_status_dot");
  var title = $("#localhost_status_title");
  var instRow = $("#localhost_instance_row");
  var instSelect = $("#localhost_instance_select");
  var pillsBox = $("#localhost_db_pills");

  pillsBox.empty();
  instSelect.empty();

  if (!discoveredLocalhostInstances.length) {
    dot.removeClass("online").addClass("offline");
    title.text("Chưa thấy PostgreSQL đang chạy trên localhost (5432-5436)");
    instRow.hide();
    pillsBox.append(
      $("<span class='localhost-empty-note'/>").text("Bật Docker hoặc PostgreSQL local rồi nhấn ↻ để quét lại.")
    );
    return;
  }

  var totalDbs = 0;
  var openCount = 0;
  var firstReadyIdx = -1;

  for (var i = 0; i < discoveredLocalhostInstances.length; i++) {
    var inst = discoveredLocalhostInstances[i];
    var dbCount = inst.databases ? inst.databases.length : 0;
    totalDbs += dbCount;
    if (!inst.auth_required) {
      openCount++;
      if (firstReadyIdx === -1) firstReadyIdx = i;
    }
    instSelect.append(
      $("<option/>")
        .val(i)
        .text(
          inst.host + ":" + inst.port + " · " + inst.version +
          (inst.auth_required ? " (cần nhập user/pass)" : " (" + dbCount + " DBs)")
        )
    );
  }

  if (discoveredLocalhostInstances.length > 1) {
    instRow.show();
  } else {
    instRow.hide();
  }

  dot.removeClass("offline").addClass("online");
  title.text(
    "Phát hiện " + discoveredLocalhostInstances.length + " Localhost PostgreSQL · " +
    totalDbs + " database" + (totalDbs === 1 ? "" : "s")
  );

  // Auto-fill form from first authenticated instance (or first instance)
  selectDiscoveredLocalhostInstance(firstReadyIdx !== -1 ? firstReadyIdx : 0, true);

  // Render ALL databases across ALL discovered localhost instances so user sees everything immediately
  var saved = getSavedLocalhostConfig();
  var multiInst = discoveredLocalhostInstances.length > 1;

  for (var idx = 0; idx < discoveredLocalhostInstances.length; idx++) {
    (function (instItem, instIndex) {
      if (instItem.auth_required) {
        var matchedPreset = null;
        for (var pIdx = 0; pIdx < PRESET_CONNECTIONS.length; pIdx++) {
          if (String(PRESET_CONNECTIONS[pIdx].port) === String(instItem.port)) {
            matchedPreset = PRESET_CONNECTIONS[pIdx];
            break;
          }
        }
        if (matchedPreset) {
          var presetPill = $("<button type='button' class='localhost-db-pill'/>")
            .data("db", matchedPreset.db)
            .append(
              $("<i class='fa fa-database'/>"),
              $("<span/>").text(matchedPreset.db),
              $("<span class='pill-port'/>").text(":" + matchedPreset.port)
            )
            .attr("title", "Bấm để điền & kết nối " + matchedPreset.url)
            .on("click", function () {
              $(".localhost-db-pill").removeClass("active");
              $(this).addClass("active");
              applyPresetConnectionToStandardForm(matchedPreset);
              $("#connection_form").trigger("submit");
            });
          pillsBox.append(presetPill);
          return;
        }
        var lockedPill = $("<button type='button' class='localhost-db-pill auth-locked'/>")
          .append(
            $("<i class='fa fa-lock'/>"),
            $("<span/>").text(instItem.host + ":" + instItem.port + " (nhập user/pass)")
          )
          .attr("title", "Port " + instItem.port + " đang mở nhưng cần username/password riêng — bấm để điền Host/Port")
          .on("click", function () {
            selectDiscoveredLocalhostInstance(instIndex, false);
            $("#pg_user").focus();
          });
        pillsBox.append(lockedPill);
        return;
      }

      var dbs = instItem.databases || [];
      for (var d = 0; d < dbs.length; d++) {
        (function (dbName) {
          var pill = $("<button type='button' class='localhost-db-pill'/>")
            .data("db", dbName)
            .append(
              $("<i class='fa fa-database'/>"),
              $("<span/>").text(dbName),
              multiInst ? $("<span class='pill-port'/>").text(":" + instItem.port) : ""
            )
            .attr("title", "Bấm để kết nối vào database " + dbName + " (" + instItem.host + ":" + instItem.port + ")")
            .toggleClass("active", dbName === (saved.db || "postgres") && (!saved.port || saved.port === instItem.port))
            .on("click", function () {
              $(".localhost-db-pill").removeClass("active");
              $(this).addClass("active");
              $("#pg_host").val(instItem.host);
              $("#pg_port").val(instItem.port);
              $("#pg_user").val(instItem.user);
              $("#pg_db").val(dbName);
              $("#connection_ssl").val(instItem.sslmode || "disable");
              autoConnectLocalhost({
                silent: false,
                override: {
                  host: instItem.host,
                  port: instItem.port,
                  user: instItem.user,
                  db: dbName,
                  sslmode: instItem.sslmode || "disable"
                }
              });
            });
          pillsBox.append(pill);
        })(dbs[d]);
      }
    })(discoveredLocalhostInstances[idx], idx);
  }
}

function selectDiscoveredLocalhostInstance(idx, keepAllPills) {
  var inst = discoveredLocalhostInstances[idx];
  if (!inst) return;

  $("#localhost_instance_select").val(String(idx));
  $("#pg_host").val(inst.host || "localhost");
  $("#pg_port").val(inst.port || "5432");
  if (inst.user) {
    $("#pg_user").val(inst.user);
  }
  $("#connection_ssl").val(inst.sslmode || "disable");

  var saved = getSavedLocalhostConfig();
  var preferredDb = (saved.db && inst.databases && inst.databases.indexOf(saved.db) !== -1)
    ? saved.db
    : ((inst.databases && inst.databases[0]) || "");
  if (preferredDb) {
    $("#pg_db").val(preferredDb);
  }
}

var createDbMode = "connected";

function openCreateDbModal(mode) {
  createDbMode = mode === "localhost" ? "localhost" : "connected";
  $("#create_db_name").val("");
  $("#create_db_encoding").val("UTF8");
  $("#create_db_template").val("");
  $("#create_db_owner").val("");
  $("#create_db_switch").prop("checked", true);
  $("#create_db_status").text("").removeClass("ok err");
  $("#create_db_submit").prop("disabled", false).text("Create Database");

  if (createDbMode === "localhost") {
    var h = $.trim($("#pg_host").val()) || "localhost";
    var p = $.trim($("#pg_port").val()) || "5432";
    $("#create_db_target_hint").text("Target: " + h + ":" + p);
  } else {
    $("#create_db_target_hint").text("Server: " + ($.trim($("#current_database").text()) || "active connection"));
  }

  $("#create_db_modal").addClass("open");
  setTimeout(function() { $("#create_db_name").focus(); }, 40);
}

function closeCreateDbModal() {
  $("#create_db_modal").removeClass("open");
}

function submitCreateDatabase() {
  var name = $.trim($("#create_db_name").val());
  var owner = $.trim($("#create_db_owner").val());
  var encoding = $("#create_db_encoding").val();
  var template = $("#create_db_template").val();
  var shouldSwitch = $("#create_db_switch").is(":checked");
  var $status = $("#create_db_status");
  var $btn = $("#create_db_submit");

  if (!name) {
    $status.text("Vui lòng nhập tên database.").removeClass("ok").addClass("err");
    $("#create_db_name").focus();
    return;
  }

  $btn.prop("disabled", true).text("Creating...");
  $status.text("⏳ Đang tạo database \"" + name + "\"...").removeClass("ok err");

  if (createDbMode === "localhost") {
    var host = $.trim($("#pg_host").val()) || "localhost";
    var port = $.trim($("#pg_port").val()) || "5432";
    var user = $.trim($("#pg_user").val());
    var password = $("#pg_password").val();
    var sslmode = $("#connection_ssl").val() || "disable";

    apiCall("post", "/localhost_create_database", {
      host: host,
      port: port,
      user: user,
      password: password,
      sslmode: sslmode,
      name: name,
      owner: owner,
      encoding: encoding,
      template: template
    }, function(resp) {
      $btn.prop("disabled", false).text("Create Database");
      if (resp.error) {
        $status.text("✗ " + resp.error).removeClass("ok").addClass("err");
        return;
      }

      $status.text("✓ Đã tạo database \"" + resp.database + "\"!").removeClass("err").addClass("ok");
      $("#pg_db").val(resp.database);
      loadLocalhostDiscovery();

      if (shouldSwitch) {
        setTimeout(function() {
          closeCreateDbModal();
          autoConnectLocalhost({
            silent: false,
            override: {
              host: resp.host || host,
              port: resp.port || port,
              user: resp.user || user,
              db: resp.database,
              sslmode: resp.sslmode || sslmode
            }
          });
        }, 350);
      } else {
        setTimeout(closeCreateDbModal, 700);
      }
    });
    return;
  }

  apiCall("post", "/databases", {
    name: name,
    owner: owner,
    encoding: encoding,
    template: template
  }, function(resp) {
    $btn.prop("disabled", false).text("Create Database");
    if (resp.error) {
      $status.text("✗ " + resp.error).removeClass("ok").addClass("err");
      return;
    }

    $status.text("✓ Đã tạo database \"" + resp.database + "\"!").removeClass("err").addClass("ok");
    if (shouldSwitch) {
      setTimeout(function() {
        closeCreateDbModal();
        switchDatabaseTo(resp.database);
      }, 350);
    } else {
      loadSidebarDatabases();
      setTimeout(closeCreateDbModal, 700);
    }
  });
}

function loadSidebarDatabases(currentDbName) {
  var $select = $("#sidebar_db_select");
  if (!$select.length) return;

  apiCall("get", "/databases", {}, function(dbs) {
    if (!Array.isArray(dbs)) return;
    var activeDb = currentDbName || $.trim($("#current_database").text());
    $select.empty();
    for (var i = 0; i < dbs.length; i++) {
      var name = dbs[i];
      $select.append(
        $("<option/>")
          .val(name)
          .text(name)
          .prop("selected", name === activeDb)
      );
    }
  });
}

function switchDatabaseTo(dbName) {
  if (!dbName) return;
  $("#sidebar_db_select").prop("disabled", true);
  apiCall("post", "/switchdb", { db: dbName }, function(resp) {
    $("#sidebar_db_select").prop("disabled", false);
    if (resp.error) {
      if (typeof showErrorBanner === "function") {
        showErrorBanner("Switch DB failed: " + resp.error);
      } else {
        alert(resp.error);
      }
      loadSidebarDatabases();
      return;
    }

    var newDb = resp.current_database || dbName;
    $("#current_database").text(newDb);
    saveLocalhostConfigIfLocal(
      $("#pg_host").val() || getSavedLocalhostConfig().host || "localhost",
      $("#pg_port").val() || getSavedLocalhostConfig().port || "5432",
      $("#pg_user").val() || getSavedLocalhostConfig().user || "postgres",
      newDb,
      $("#connection_ssl").val() || "disable"
    );
    resetTable();
    loadSchemas();
    loadLocalQueries();
    loadSidebarDatabases(newDb);
    loadEndpointsCatalog(false);
  });
}

function loadLocalhostDiscovery() {
  if (appFeatures && appFeatures.bookmarks_only) {
    $("#localhost_discovery_box").hide();
    return;
  }
  $("#localhost_discovery_box").show();
  $("#localhost_status_dot").removeClass("online offline");
  $("#localhost_status_title").text("Đang quét Localhost PostgreSQL...");
  $("#refresh_localhost_dbs i").addClass("fa-spin");

  var saved = getSavedLocalhostConfig();
  apiCall("get", "/discover_localhost", {
    host: "localhost",
    port: saved.port || "",
    user: saved.user || ""
  }, function(resp) {
    $("#refresh_localhost_dbs i").removeClass("fa-spin");
    if (!resp || resp.error) {
      renderDiscoveredLocalhost([]);
      return;
    }
    renderDiscoveredLocalhost(resp.instances || []);
  });
}

function autoConnectLocalhost(opts) {
  opts = opts || {};
  var silent = Boolean(opts.silent);
  var override = opts.override || null;
  var btn = $("#auto_connect_localhost");
  var saved = getSavedLocalhostConfig();

  var formHost = $.trim($("#pg_host").val());
  var formPort = $.trim($("#pg_port").val());
  var formUser = $.trim($("#pg_user").val());
  var formPass = $("#pg_password").val();
  var formDb   = $.trim($("#pg_db").val());
  var formSsl  = $("#connection_ssl").val();

  var useForm = !silent && (formHost === "" || formHost === "localhost" || formHost === "127.0.0.1" || formHost === "::1");
  var params = override ? {
    host: override.host || "localhost",
    port: override.port || "5432",
    user: override.user || "",
    password: formPass || "",
    db: override.db || "postgres",
    sslmode: override.sslmode || "disable"
  } : {
    host: (useForm && formHost) || saved.host || "localhost",
    port: (useForm && formPort) || saved.port || "5432",
    user: (useForm && formUser) || saved.user || "",
    password: useForm ? formPass : "",
    db: (useForm && formDb) || saved.db || "",
    sslmode: (useForm && formSsl) || saved.sslmode || "disable"
  };

  $("#connection_error").hide();
  $("#auto_connect_hint").hide();
  btn.prop("disabled", true).html("<i class='fa fa-spinner fa-spin'></i> Connecting to Localhost...");

  apiCall("post", "/connect_localhost", params, function(resp) {
    btn.prop("disabled", false).html('<svg class="ui-ico" viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg> Auto Connect Localhost');

    if (resp.error) {
      connected = false;
      if (silent) {
        showConnectionSettings();
        $(".connection-actions").show();
        $("#auto_connect_hint")
          .text("Auto-connect localhost: " + resp.error)
          .show();
      } else {
        $("#connection_error").text(resp.error).show();
      }
      return;
    }

    connected = true;
    saveLocalhostConfigIfLocal(
      resp.connected_host || params.host,
      resp.connected_port || params.port,
      resp.connected_user || params.user,
      resp.current_database || params.db,
      params.sslmode
    );

    loadSchemas();
    loadLocalQueries();

    $("#connection_window").hide();
    $("#current_database").text(resp.current_database);
    loadSidebarDatabases(resp.current_database);
    loadEndpointsCatalog(false);
    $("#main").show();
    if (window.AIStudio) window.AIStudio.setConnected(true);
    setTimeout(function() { resizeInput(parseInt(sessionStorage.getItem("input_height") || "340", 10)); }, 30);
    if (!appFeatures.session_lock) {
      $(".connection-actions").show();
    }
  });
}

function showConnectionSettings() {
  // Show the current postgres version
  $(".connection-settings .version").text("v" + appInfo.version).show();
  $("#connection_window").show();
  initConnectionWindow();
  prefillLocalhostForm();
  loadLocalhostDiscovery();

  // Check github release page for updates
  getLatestReleaseInfo(appInfo);

  getBookmarks(function(data) {
    if (data.error) {
      console.log("Error while fetching bookmarks:", data.error);
      return;
    }

    if (data.length > 0) {
      // Set bookmarks in global var
      bookmarks = data;

      // Remove all existing bookmark options
      $("#connection_bookmarks").html("");

      // Add blank option
      $("<option value=''>Select a bookmarked database to connect to</option>").appendTo("#connection_bookmarks");

      // Add all available bookmarks
      for (key of data) {
        $("<option value='" + key + "''>" + key + "</option>").appendTo("#connection_bookmarks");
      }

      $(".bookmarks").show();
    }
    else {
      if (appFeatures.bookmarks_only) {
        $("#connection_error").html("Running in <b>bookmarks-only</b> mode but <b>NO</b> bookmarks configured.").show();
        $(".open-connection").hide();
      } else {
        $(".bookmarks").hide();
      }
    }
  });
}

function initConnectionWindow() {
  if (appFeatures.bookmarks_only) {
    $(".connection-group-switch").hide();
    $(".connection-scheme-group").hide();
    $(".connection-bookmarks-group").show();
    $(".connection-standard-group").hide();
    $(".connection-ssh-group").hide();
  } else {
    $(".connection-group-switch").show();
    $(".connection-scheme-group").hide();
    $(".connection-bookmarks-group").show();
    $(".connection-standard-group").show();
    $(".connection-ssh-group").hide();
  }
}

function getConnectionString() {
  var url  = $.trim($("#connection_url").val());
  var mode = $(".connection-group-switch button.active").attr("data");
  var ssl  = $("#connection_ssl").val();

  if (mode == "standard" || mode == "ssh") {
    var host = $("#pg_host").val();
    var port = $("#pg_port").val();
    var user = $("#pg_user").val();
    var pass = encodeURIComponent($("#pg_password").val());
    var db   = $("#pg_db").val();

    if (port.length == 0) {
      port = "5432";
    }

    url = "postgres://" + user + ":" + pass + "@" + host + ":" + port + "/" + db + "?sslmode=" + ssl;
  }
  else {
    var local = url.indexOf("localhost") != -1 || url.indexOf("127.0.0.1") != -1;

    if (local && url.indexOf("sslmode") == -1) {
      url += "?sslmode=" + ssl;
    }
  }

  return url;
}

// Add a context menu to the results table header columns
function bindTableHeaderMenu() {
  $("#results_header").contextmenu({
    scopes: "th",
    target: "#results_header_menu",
    before: function(e, element, target) {
      // Enable menu for browsing table rows view only.
      if ($("#results").data("mode") != "browse") {
        e.preventDefault();
        this.closemenu();
        return false;
      }
    },
    onItem: function(context, e) {
      var menuItem = $(e.target);

      switch(menuItem.data("action")) {
        case "copy_name":
          copyToClipboard($(context).data("name"));
          break;

        case "unique_values":
          showUniqueColumnsValues(
            $("#results").data("table"), // table name
            $(context).data("name"),     // column name
            menuItem.data("counts")      // display counts
          );
          break;

        case "num_stats":
          showFieldNumStats(
            $("#results").data("table"), // table name
            $(context).data("name")      // column name
          );
          break;
      }
    }
  });

  $("#results_body").contextmenu({
    scopes: "td",
    target: "#results_row_menu",
    before: function(e, element, target) {
      var browseMode = $("#results").data("mode");
      var isEmpty    = $("#results").hasClass("empty");
      var isAllowed  = browseMode == "browse" || browseMode == "query";

      if (isEmpty || !isAllowed) {
        e.preventDefault();
        this.closemenu();
        return false;
      }
    },
    onItem: function(context, e) {
      var menuItem = $(e.target);

      switch(menuItem.data("action")) {
        case "display_value":
          var value = $(context).text();
          $("#content_modal .content").text(value);
          $("#content_modal").show();
          break;
        case "copy_value":
          copyToClipboard($(context).text());
          break;
        case "filter_by_value":
          var colIdx   = $(context).data("col");
          var colValue = $(context).text();
          var colName  = $("#results_header th").eq(colIdx).data("name");

          $("select.column").val(colName);
          $("select.filter").val("equal");
          $("#table_filter_value").val(colValue);
          $("#rows_filter").submit();
      }
    }
  });
}

function bindCurrentDatabaseMenu() {
  $("#current_database").contextmenu({
    target: "#current_database_context_menu",
    onItem: function(context, e) {
      var menuItem = $(e.target);

      switch(menuItem.data("action")) {
        case "show_db_stats":
          showDatabaseStats();
          break;
        case "download_db_stats":
          downloadDatabaseStats();
          break;
        case "server_settings":
          showServerSettings();
          break;
        case "export":
          openInNewWindow("api/export");
          break;
      }
    }
  });
}

function bindDatabaseObjectsFilter() {
  var filterTimeout = null;

  $("#filter_database_objects").on("keyup", function (e) {
    clearTimeout(filterTimeout);

    var val = $(this).val().trim();

    // Reset search on ESC
    if (e.keyCode == 27 || val == "") {
      resetObjectsFilter();
      return;
    }

    $(".clear-objects-filter").show();
    $(".schema-group").addClass("expanded");

    filterTimeout = setTimeout(function() {
      filterObjectsByName(val)
    }, 200);
  });

  $(".clear-objects-filter").on("click", function(e) {
    resetObjectsFilter();
  });
}

function resetObjectsFilter() {
  $("#filter_database_objects").val("");
  $("#objects li.schema-item").show();
  $(".clear-objects-filter").hide();
}

function filterObjectsByName(query) {
  $("#objects li.schema-item").each(function (idx, el) {
    var item = $(el);
    var name = $(el).data("name");

    if (name.indexOf(query) < 0) {
      item.hide();
    } else {
      item.show();
    }
  });
}

function getQuotedSchemaTableName(table) {
  if (typeof table === "string" && table.indexOf(".") > -1) {
    var schemaTableComponents = table.split(".");
    return ['"', schemaTableComponents[0], '"."', schemaTableComponents[1], '"'].join('');
  }
  return table;
}

function bindContextMenus() {
  bindTableHeaderMenu();
  bindCurrentDatabaseMenu();

  $(".schema-group ul").each(function(id, el) {
    var group = $(el).data("group");

    if (group == "table") {
      $(el).contextmenu({
        target: "#tables_context_menu",
        scopes: "li.schema-table",
        onItem: function(context, e) {
          var el      = $(e.target);
          var table   = getQuotedSchemaTableName($(context[0]).data("id"));
          var action  = el.data("action");
          performTableAction(table, action, el);
        }
      });
    }

    if (group == "view") {
      $(el).contextmenu({
        target: "#view_context_menu",
        scopes: "li.schema-view",
        onItem: function(context, e) {
          var el      = $(e.target);
          var table   = getQuotedSchemaTableName($(context[0]).data("id"));
          var action  = el.data("action");
          performViewAction(table, action, el);
        }
      });
    }

    if (group == "materialized_view") {
      $(el).contextmenu({
        target: "#view_context_menu",
        scopes: "li.schema-materialized_view",
        onItem: function(context, e) {
          var el      = $(e.target);
          var table   = getQuotedSchemaTableName($(context[0]).data("id"));
          var action  = el.data("action");
          performViewAction(table, action, el);
        }
      });
    }
  });
}

function toggleDatabaseSearch() {
  $("#current_database").toggle();
  $("#database_search").toggle();
}

function enableDatabaseSearch(data) {
  var input = $("#database_search");

  input.typeahead("destroy");

  input.typeahead({
    source: data,
    minLength: 0,
    items: "all",
    autoSelect: false,
    fitToElement: true
  });

  input.typeahead("lookup").focus();

  input.on("focusout", function(e){
    toggleDatabaseSearch();
    input.off("focusout");
  });
}

function bindInputResizeEvents() {
  var height = sessionStorage.getItem("input_height");
  if (height) {
    resizeInput(height);
    checkInputSize();
  }

  $("body").on("mousemove", onInputResize);
  $("body").on("mouseup", endInputResize);
  $("#input_resize_handler").on("mousedown", beginInputResize);
  $(window).on("resize", checkInputSize);
}

function checkInputSize() {
  var inputHeight = $("#input").height();
  var bodyHeight = $("#body").height();

  if (bodyHeight == 0 || inputHeight == 0) return;

  if (inputHeight > bodyHeight || bodyHeight - inputHeight < 200) {
    resizeInput(bodyHeight - 200);
  }
}

function resizeInput(height) {
  if (height < 190) height = 190;

  var inlineBarHeight = $("#ai_inline_bar").is(":visible") ? $("#ai_inline_bar").outerHeight() : 0;
  var suggestBarHeight = $("#sql_suggest_bar").is(":visible") ? $("#sql_suggest_bar").outerHeight() : 0;
  var actionsHeight = $("#input .actions").outerHeight() || 48;
  var diff = actionsHeight + 6 + inlineBarHeight + suggestBarHeight;

  $("#input").height(height);
  $("#input .input-wrapper").height(height - diff);
  $("#custom_query").height(height - diff);
  $("#output").css("top", height + "px");

  if (editor) {
    editor.resize();
  }
}

function beginInputResize() {
  inputResizing = true;
  inputResizeOffset = $("#input").offset().top;

  $("html").css("cursor", "row-resize");
  $("#input_resize_handler").addClass("dragging");
}

function endInputResize() {
  if (!inputResizing) return;

  inputResizing = false;
  inputResizeOffset = null;

  $("html").css("cursor", "auto");
  $("#input_resize_handler").removeClass("dragging");

  // Save current settings for page reloads
  sessionStorage.setItem("input_height", $("#input").height());
}

function onInputResize(event) {
  if (!inputResizing) return;

  var computedHeight = event.clientY - inputResizeOffset;
  if (computedHeight < 180) computedHeight = 180;

  resizeInput(computedHeight);
}

function bindContentModalEvents() {
  var contentModal = document.getElementById("content_modal");

  $(window).on("click", function(e) {
    // Automatically hide the modal on any click outside of the modal window
    if (e.target && !contentModal.contains(e.target)) {
      $("#content_modal").hide();
    }
  });

  $("#content_modal .content-modal-action").on("click", function() {
    switch ($(this).data("action")) {
      case "copy":
        copyToClipboard($("#content_modal pre").text());
        break;
      case "close":
        $("#content_modal").hide();
        break;
    }
  });

  $("#results").on("dblclick", "td > div", function() {
    var value = unescapeHtml($(this).html());
    if (!value) return;

    $("#content_modal pre").html(value);
    $("#content_modal").show();
  })
}

$(document).ready(function() {
  bindInputResizeEvents();
  bindContentModalEvents();

  $("#table_content").on("click",     function() { showTableContent();     });
  $("#table_structure").on("click",   function() { showTableStructure();   });
  $("#table_indexes").on("click",     function() { showTableIndexes();     });
  $("#table_constraints").on("click", function() { showTableConstraints(); });
  $("#table_history").on("click",     function() { showQueryHistory();     });
  $("#table_query").on("click",       function() { showQueryPanel();       });
  $(document).on("click", "#insert_sample_schema_btn", function() {
    var sampleDDL =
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
      "INSERT INTO users (email, full_name, status) VALUES\n" +
      "  ('an@example.com', 'Nguyen Van An', 'active'),\n" +
      "  ('binh@example.com', 'Tran Thi Binh', 'active')\n" +
      "ON CONFLICT (email) DO NOTHING;";
    showQueryPanel();
    editor.setValue(sampleDDL, -1);
    editor.clearSelection();
    editor.focus();
  });

  $("#table_connection").on("click",  function() { showConnectionPanel();  });
  $("#table_activity").on("click",    function() { showActivityPanel();    });
  $("#table_apis, #sidebar_apis_nav").on("click", function() { showAPIsPanel(); });

  $("#apis_refresh_btn").on("click", function() {
    loadEndpointsCatalog(true);
  });
  $("#apis_copy_base").on("click", function() {
    var base = $("#apis_base_url").text();
    copyToClipboard(base);
    var btn = $(this);
    btn.html("<i class='fa fa-check'></i> Copied");
    setTimeout(function() { btn.html("<i class='fa fa-copy'></i> Copy Base URL"); }, 1200);
  });
  $("#apis_search_input").on("input", renderApisList);
  $(document).on("click", ".apis-cat-tab", function() {
    $(".apis-cat-tab").removeClass("active");
    $(this).addClass("active");
    apisPanelState.category = $(this).data("cat");
    renderApisList();
  });

  $("#run").on("click", function() {
    runQuery();
  });

  $("#explain").on("click", function() {
    runExplain();
  });

  $("#analyze").on("click", function() {
    runAnalyze();
  });

  $("#csv").on("click", function() {
    exportTo("csv");
  });

  $("#json").on("click", function() {
    exportTo("json");
  });

  $("#xml").on("click", function() {
    exportTo("xml");
  });

  $("#results_view").on("click", ".copy", function() {
    copyToClipboard($(this).parent().text());
  });

  $("#results").on("click", "tr", function(e) {
    $("#results tr.selected").removeClass();
    $(this).addClass("selected");
  });

  $("#objects").on("click", ".schema-group-title", function(e) {
    $(this).parent().toggleClass("expanded");
  });

  $("#objects").on("click", ".schema-name", function(e) {
    $(this).parent().toggleClass("expanded");
  });

  $("#objects").on("click", "li", function(e) {
    currentObject = {
      name: $(this).data("id"),
      type: $(this).data("type")
    };

    $("#objects li").removeClass("active");
    $(this).addClass("active");
    $(".current-page").data("page", 1);
    $(".filters select, .filters input").val("");

    if (currentObject.type == "function") {
      sessionStorage.setItem("tab", "table_structure");
    } else {
      showTableInfo();
    }

    switch(sessionStorage.getItem("tab")) {
      case "table_content":
        showTableContent();
        break;
      case "table_structure":
        showTableStructure();
        break;
      case "table_constraints":
        showTableConstraints();
        break;
      case "table_indexes":
        showTableIndexes();
        break;
      default:
        showTableContent();
    }
  });

  $("#results").on("click", "a.row-action", function(e) {
    e.preventDefault();

    var action = $(this).data("action");
    var value  = $(this).data("value");

    performRowAction(action, value);
  })

  $("#results").on("click", "th", function(e) {
    if (!$("#table_content").hasClass("selected")) return;

    var sortColumn = $(this).data("name");
    var sortOrder  = $(this).data("order") === "ASC" ? "DESC" : "ASC";

    $(this).data("order", sortOrder);
    showTableContent(sortColumn, sortOrder);
  });

  $("#refresh_tables").on("click", function() {
    loadSchemas();
  });

  $("#rows_filter").on("submit", function(e) {
    e.preventDefault();
    $(".current-page").data("page", 1);

    var column = $(this).find("select.column").val();
    var filter = $(this).find("select.filter").val();
    var query  = $.trim($(this).find("input").val());

    if (filter && filterOptions[filter].indexOf("DATA") > 0 && query == "") {
      alert("Please specify filter query");
      return
    }

    showTableContent();
  });

  $(".change-limit").on("click", function() {
    var limit = prompt("Please specify a new rows limit", getRowsLimit());

    if (limit && limit >= 1) {
      $(".current-page").data("page", 1);
      setRowsLimit(limit);
      showTableContent();
    }
  });

  $("select.filter").on("change", function(e) {
    var val = $(this).val();

    if (["null", "not_null"].indexOf(val) >= 0) {
      $(".filters input").hide().val("");
    }
    else {
      $(".filters input").show();
    }
  });

  $("button.reset-filters").on("click", function() {
    $(".filters select, .filters input").val("");
    showTableContent();
  });

  // Automatically prefill the filter if it's not set yet
  $("select.column").on("change", function() {
    if ($("select.filter").val() == "") {
      $("select.filter").val("equal");
      $("#table_filter_value").focus();
    }
  });

  $("#pagination .next-page").on("click", function() {
    var current = $(".current-page").data("page");
    var total   = $(".current-page").data("pages");

    if (total > current) {
      $(".current-page").data("page", current + 1);
      showPaginatedTableContent();

      if (current + 1 == total) {
        $(this).prop("disabled", "disabled");
      }
    }

    if (current > 1) {
      $(".prev-page").prop("disabled", "");
    }
  });

  $("#pagination .prev-page").on("click", function() {
    var current = $(".current-page").data("page");

    if (current > 1) {
      $(".current-page").data("page", current - 1);
      $(".next-page").prop("disabled", "");
      showPaginatedTableContent();
    }

    if (current == 1) {
      $(this).prop("disabled", "disabled");
    }
  });

  $("#current_database").on("click", function(e) {
    apiCall("get", "/databases", {}, function(resp) {
      toggleDatabaseSearch();
      enableDatabaseSearch(resp);
    });
  });

  $("#database_search").change(function(e) {
    var current = $("#database_search").typeahead("getActive");
    if (current && current == $("#database_search").val()) {
      apiCall("post", "/switchdb", { db: current }, function(resp) {
        if (resp.error) {
          alert(resp.error);
          return;
        };
        window.location.reload();
      });
    };
  });

  $("#edit_connection").on("click", function() {
    if (connected) {
      $("#close_connection_window").show();
    }

    showConnectionSettings();
  });

  $("#close_connection").on("click", function() {
    if (!confirm("Are you sure you want to disconnect?")) return;

    disconnect(function() {
      connected = false;
      $("#main").hide();
      if (window.AIStudio) {
        window.AIStudio.setConnected(false);
        window.AIStudio.resetSchema();
      }
      showConnectionSettings();
      resetTable();
      $("#close_connection_window").hide();
    });
  });

  $("#close_connection_window").on("click", function() {
    $("#connection_window").hide();
  });

  $("#connection_url").on("change", function() {
    if ($(this).val().indexOf("localhost") != -1) {
      $("#connection_ssl").val("disable");
    }
  });

  $("#pg_host").on("change", function() {
    var value = $(this).val();

    if (value.indexOf("localhost") != -1 || value.indexOf("127.0.0.1") != -1) {
      $("#connection_ssl").val("disable");
    }
  });

  $(".connection-group-switch button").on("click", function() {
    $(".connection-group-switch button").removeClass("active");
    $(this).addClass("active");

    switch($(this).attr("data")) {
      case "scheme":
        $(".connection-scheme-group").show();
        $(".connection-standard-group").hide();
        $(".connection-ssh-group").hide();
        return;
      case "standard":
        $(".connection-scheme-group").hide();
        $(".connection-standard-group").show();
        $(".connection-ssh-group").hide();
        return;
      case "ssh":
        $(".connection-scheme-group").hide();
        $(".connection-standard-group").show();
        $(".connection-ssh-group").show();
        return;
    }
  });

  $("#connection_bookmarks").on("change", function(e) {
    var selection = $(this).val();

    var inputs = [
      $("#connection_form input[type='text']"),
      $("#connection_form input[type='password']"),
      $("#connection_ssl"),
      $("#connection_form .input-combo-toggle")
    ];

    inputs.forEach(function(selector) {
      selector.val("").prop("disabled", selection == "" ? "" : "disabled");
    });
  });

  initConnectionCombos();

  $("#connection_form").on("submit", function(e) {
    e.preventDefault();

    var button = $(this).find("button.open-connection");
    var params = {};
    var bookmarkID = $.trim($("#connection_bookmarks").val());

    if (bookmarkID != "") {
      params["bookmark_id"] = $("#connection_bookmarks").val();
    }
    else {
      params.url = getConnectionString();
      if (params.url.length == 0) {
        return;
      }

      if ($(".connection-group-switch button.active").attr("data") == "ssh") {
        params["ssh"]              = 1
        params["ssh_host"]         = $("#ssh_host").val();
        params["ssh_port"]         = $("#ssh_port").val();
        params["ssh_user"]         = $("#ssh_user").val();
        params["ssh_password"]     = $("#ssh_password").val();
        params["ssh_key"]          = $("#ssh_key").val();
        params["ssh_key_password"] = $("#ssh_key_password").val()
      }
    }

    $("#connection_error").hide();
    button.prop("disabled", true).text("Please wait...");

    apiCall("post", "/connect", params, function(resp) {
      button.prop("disabled", false).html('<svg class="ui-ico" viewBox="0 0 24 24"><path d="M12 2v6M8 6v4a4 4 0 0 0 8 0V6"/><path d="M12 14v8"/><path d="M6 6h12"/></svg> Connect');

      if (resp.error) {
        connected = false;
        $("#connection_error").text(resp.error).show();
      }
      else {
        connected = true;
        var activeMode = $(".connection-group-switch button.active").attr("data");
        if (activeMode === "scheme") {
          recordConnectionHistory("", "", "", resp.current_database, params.url);
        }
        saveLocalhostConfigIfLocal(
          $("#pg_host").val(),
          $("#pg_port").val(),
          $("#pg_user").val(),
          resp.current_database || $("#pg_db").val(),
          $("#connection_ssl").val()
        );
        loadSchemas();
        loadLocalQueries();

        $("#connection_window").hide();
        $("#current_database").text(resp.current_database);
        loadSidebarDatabases(resp.current_database);
        loadEndpointsCatalog(false);
        $("#main").show();
        if (window.AIStudio) window.AIStudio.setConnected(true);
        setTimeout(function() { resizeInput(parseInt(sessionStorage.getItem("input_height") || "340", 10)); }, 30);
      }
    });
  });

  $("#auto_connect_localhost").on("click", function() {
    autoConnectLocalhost({ silent: false });
  });

  $("#refresh_localhost_dbs").on("click", function() {
    loadLocalhostDiscovery();
  });

  $("#localhost_instance_select").on("change", function() {
    selectDiscoveredLocalhostInstance(Number($(this).val()) || 0);
  });

  $("#sidebar_db_select").on("change", function() {
    var targetDb = $(this).val();
    if (targetDb && targetDb !== $.trim($("#current_database").text())) {
      switchDatabaseTo(targetDb);
    }
  });

  $("#sidebar_refresh_dbs").on("click", function() {
    loadSidebarDatabases();
  });

  $("#sidebar_create_db").on("click", function() {
    openCreateDbModal("connected");
  });

  $("#localhost_create_db_btn").on("click", function() {
    openCreateDbModal("localhost");
  });

  $("#create_db_close, #create_db_cancel").on("click", closeCreateDbModal);
  $("#create_db_modal").on("click", function(e) {
    if (e.target === this) closeCreateDbModal();
  });
  $("#create_db_form").on("submit", function(e) {
    e.preventDefault();
    submitCreateDatabase();
  });
  $(document).on("keydown", function(e) {
    if (e.key === "Escape") closeCreateDbModal();
  });

  $("#auto_connect_startup").on("change", function() {
    localStorage.setItem("dbai_auto_connect_localhost", $(this).is(":checked") ? "1" : "0");
  });

  initEditor();
  addShortcutTooltips();
  bindDatabaseObjectsFilter();

  // Set session from the url
  var reqUrl = new URL(window.location);
  var sessionId = reqUrl.searchParams.get("session");

  if (sessionId && sessionId != "") {
    sessionStorage.setItem("session_id", sessionId);
    window.history.pushState({}, document.title, window.location.pathname);
  }

  getInfo(function(resp) {
    if (resp.error) {
      alert("Unable to fetch app info: " + resp.error + ". Please reload the browser page.");
      return;
    }

    appInfo = resp.app;
    appFeatures = resp.features;

    getConnection(function(resp) {
      if (resp.error) {
        connected = false;
        if (!appFeatures.bookmarks_only && isAutoConnectLocalhostEnabled()) {
          autoConnectLocalhost({ silent: true });
          return;
        }
        showConnectionSettings();
        $(".connection-actions").show();
        return;
      }

      connected = true;
      loadSchemas();
      loadLocalQueries();

      $("#current_database").text(resp.current_database);
      loadSidebarDatabases(resp.current_database);
      loadEndpointsCatalog(false);
      $("#main").show();
      if (window.AIStudio) window.AIStudio.setConnected(true);
      setTimeout(function() { resizeInput(parseInt(sessionStorage.getItem("input_height") || "340", 10)); }, 30);

      if (!appFeatures.session_lock) {
        $(".connection-actions").show();
      }
    });
  });
});

