(function (global, $) {
  "use strict";

  var AI_OPEN_KEY = "dbai_sidebar_open";

  var state = {
    config: {
      provider: "gemini",
      model: "gemini-2.5-flash",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      language: "vi",
      hasApiKey: false,
      maskedApiKey: "",
      configured: false,
      defaults: {
        models: {
          gemini: "gemini-2.5-flash",
          openai: "gpt-4o-mini",
          anthropic: "claude-3-5-sonnet-latest",
          ollama: "qwen2.5-coder:7b",
          custom: "gpt-4o-mini"
        },
        baseUrls: {
          gemini: "https://generativelanguage.googleapis.com/v1beta",
          openai: "https://api.openai.com/v1",
          anthropic: "https://api.anthropic.com/v1",
          ollama: "http://127.0.0.1:11434",
          custom: "https://openrouter.ai/api/v1"
        }
      }
    },
    messages: [],
    busy: false,
    lastError: "",
    activeSnippetCategory: "All"
  };

  function hasDesktopAI() {
    return Boolean(global.pgwebDesktop && global.pgwebDesktop.ai);
  }

  function getSelectedTableName() {
    if (typeof getCurrentObject === "function") {
      var obj = getCurrentObject();
      if (obj && obj.name) return obj.name;
    }
    return "";
  }

  function getEditorSql() {
    if (typeof editor !== "undefined" && editor) {
      return editor.getValue() || "";
    }
    return "";
  }

  function setEditorSql(sql, shouldRun) {
    if (typeof showQueryPanel === "function") {
      showQueryPanel();
    }
    if (typeof editor !== "undefined" && editor) {
      editor.setValue(sql, -1);
      editor.clearSelection();
      editor.focus();
    }
    if (shouldRun && typeof runQuery === "function") {
      runQuery();
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Render Markdown text + interactive SQL cards with Copy / Insert / Run actions.
   */
  function renderAssistantMarkdown(text) {
    var container = $("<div/>");
    var raw = String(text || "");
    var codeBlockRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    var lastIndex = 0;
    var match;

    while ((match = codeBlockRegex.exec(raw)) !== null) {
      if (match.index > lastIndex) {
        appendFormattedProse(container, raw.slice(lastIndex, match.index));
      }
      var lang = (match[1] || "sql").toLowerCase();
      var code = match[2].trim();
      container.append(buildSqlCard(code, lang));
      lastIndex = codeBlockRegex.lastIndex;
    }

    if (lastIndex < raw.length) {
      appendFormattedProse(container, raw.slice(lastIndex));
    }

    return container;
  }

  function appendFormattedProse(container, prose) {
    var trimmed = prose.trim();
    if (!trimmed) return;
    var paragraphs = trimmed.split(/\n{2,}/);
    for (var i = 0; i < paragraphs.length; i++) {
      var block = paragraphs[i].trim();
      if (!block) continue;

      var lines = block.split("\n");
      var isList = lines.every(function (l) {
        return /^(\s*[-*•]|\s*\d+\.)\s+/.test(l);
      });

      if (isList) {
        var ul = $("<ul/>");
        for (var j = 0; j < lines.length; j++) {
          var itemText = lines[j].replace(/^(\s*[-*•]|\s*\d+\.)\s+/, "");
          ul.append($("<li/>").html(formatInlineMarkdown(itemText)));
        }
        container.append(ul);
      } else {
        container.append(
          $("<p/>").html(
            lines.map(formatInlineMarkdown).join("<br/>")
          )
        );
      }
    }
  }

  function formatInlineMarkdown(line) {
    var html = escapeHtml(line);
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    return html;
  }

  function buildSqlCard(code, lang) {
    var isSql = !lang || lang === "sql" || lang === "pgsql" || lang === "postgresql";
    var card = $("<div/>").addClass("ai-sql-card");
    var header = $("<div/>").addClass("ai-sql-card-header");
    header.append($("<span/>").text(isSql ? "PostgreSQL" : lang.toUpperCase()));

    var actions = $("<div/>").addClass("ai-sql-card-actions");

    var copyBtn = $("<button type='button' class='ai-sql-btn'/>")
      .html("<i class='fa fa-copy'></i> Copy")
      .on("click", function () {
        copyToClipboard(code, copyBtn);
      });
    actions.append(copyBtn);

    if (isSql) {
      var insertBtn = $("<button type='button' class='ai-sql-btn'/>")
        .html("<i class='fa fa-level-up'></i> Insert")
        .on("click", function () {
          setEditorSql(code, false);
        });
      var runBtn = $("<button type='button' class='ai-sql-btn run'/>")
        .html("<i class='fa fa-play'></i> Run")
        .on("click", function () {
          setEditorSql(code, true);
        });
      actions.append(insertBtn, runBtn);
    }

    header.append(actions);
    card.append(header);
    card.append($("<pre/>").text(code));
    return card;
  }

  function copyToClipboard(text, btn) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        flashCopied(btn);
      }).catch(function () {
        fallbackCopy(text, btn);
      });
    } else {
      fallbackCopy(text, btn);
    }
  }

  function fallbackCopy(text, btn) {
    var ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
    flashCopied(btn);
  }

  function flashCopied(btn) {
    if (!btn) return;
    var old = btn.html();
    btn.html("<i class='fa fa-check'></i> Copied");
    setTimeout(function () { btn.html(old); }, 1400);
  }

  function updateProviderBadge() {
    var badge = $("#ai_provider_badge");
    if (hasDesktopAI() && state.config.configured) {
      badge
        .text(state.config.provider.toUpperCase() + " · " + state.config.model)
        .addClass("online");
    } else {
      badge
        .text("Offline Smart SQL Mode (bấm ⚙ để nối AI)")
        .removeClass("online");
    }
  }

  function appendClauseToEditor(clause) {
    if (typeof editor === "undefined" || !editor) return;
    var current = (editor.getValue() || "").trim();
    var hasSemi = /;\s*$/.test(current);
    var base = current.replace(/;\s*$/, "");
    var nextSql = base ? (base + "\n" + clause + (hasSemi ? ";" : "")) : clause;
    setEditorSql(nextSql, false);
  }

  function renderSqlSuggestions() {
    var container = $("#sql_suggest_chips");
    if (!container.length || !global.SqlIntellisense || !global.SqlIntellisense.getContextualQuickSuggestions) {
      return;
    }

    var sql = getEditorSql();
    var selected = getSelectedTableName();
    var items = global.SqlIntellisense.getContextualQuickSuggestions(sql, selected);
    container.empty();

    for (var i = 0; i < items.length; i++) {
      (function (item) {
        var chip = $("<button type='button' class='sql-suggest-chip'/>")
          .text(item.label)
          .attr("title", item.title || item.sql)
          .on("click", function () {
            if (item.action === "append_clause") {
              appendClauseToEditor(item.sql);
            } else {
              setEditorSql(item.sql, false);
            }
          });
        container.append(chip);
      })(items[i]);
    }

    var aiChip = $("<button type='button' class='sql-suggest-chip ai'/>")
      .html('<svg class="ui-ico" viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg> AI Suggest (⌘K)')
      .attr("title", "Để AI hoàn thiện hoặc gợi ý câu SQL từ ngữ cảnh hiện tại")
      .on("click", triggerInlineSuggest);
    container.append(aiChip);
  }

  function getInlinePromptSuggestions(query) {
    var selected = getSelectedTableName();
    var store = global.SqlIntellisense && global.SqlIntellisense.SchemaStore;
    var p = store ? store.getTableProfile(selected) : { name: "bảng hiện tại" };
    var tblLabel = p && p.table ? p.name : "bảng đang chọn";

    var presets = [
      { text: "Lấy top 20 bản ghi mới nhất từ " + tblLabel, tag: "Query" },
      { text: "Thống kê số lượng & phần trăm theo nhóm trên " + tblLabel, tag: "Analytics" },
      { text: "Auto JOIN " + tblLabel + " theo khóa ngoại", tag: "JOIN" },
      { text: "Lọc dữ liệu 7 ngày gần nhất của " + tblLabel, tag: "Filter" },
      { text: "Tìm bản ghi trùng lặp trong " + tblLabel, tag: "Audit" },
      { text: "Tối ưu câu SQL hiện tại và gợi ý index", tag: "Optimize" },
      { text: "Kiểm tra top bảng chiếm dung lượng lớn nhất và unused index", tag: "DBA" },
      { text: "Giải thích chi tiết câu SQL hiện tại", tag: "Explain" }
    ];

    var q = String(query || "").trim().toLowerCase();
    if (!q) return presets;
    return presets.filter(function (item) {
      return item.text.toLowerCase().indexOf(q) !== -1 || item.tag.toLowerCase().indexOf(q) !== -1;
    });
  }

  function renderInlinePromptSuggestions() {
    var box = $("#ai_inline_suggest");
    if (!box.length) return;
    var query = $("#ai_inline_input").val() || "";
    var list = getInlinePromptSuggestions(query);
    box.empty();

    if (!list.length) {
      box.removeClass("open");
      return;
    }

    for (var i = 0; i < list.length; i++) {
      (function (item) {
        var row = $("<div class='ai-inline-suggest-item'/>")
          .append(
            $("<span/>").text(item.text),
            $("<span class='tag'/>").text(item.tag)
          )
          .on("mousedown", function (e) {
            e.preventDefault();
            $("#ai_inline_input").val("");
            box.removeClass("open");
            sendPrompt(item.text, "generate");
          });
        box.append(row);
      })(list[i]);
    }

    box.addClass("open");
  }

  function updateSchemaStrip() {
    var store = global.SqlIntellisense && global.SqlIntellisense.SchemaStore;
    if (!store) return;
    var count = store.tables.length;
    var fkCount = store.foreignKeys.length;
    var selected = getSelectedTableName();
    var text = count > 0
      ? "Schema: " + count + " tables · " + fkCount + " FKs" + (selected ? " · Active: " + selected : "")
      : "Chưa tải schema (kết nối DB để bật auto-suggest theo bảng/cột)";
    $("#ai_context_info").text(text);
  }

  function setSidebarOpen(open) {
    if (open) {
      $("body").addClass("ai-open");
      $("#toggle_ai_sidebar").addClass("active");
      localStorage.setItem(AI_OPEN_KEY, "1");
    } else {
      $("body").removeClass("ai-open");
      $("#toggle_ai_sidebar").removeClass("active");
      localStorage.setItem(AI_OPEN_KEY, "0");
    }
    if (typeof editor !== "undefined" && editor) {
      setTimeout(function () { editor.resize(); }, 50);
    }
  }

  function toggleSidebar() {
    setSidebarOpen(!$("body").hasClass("ai-open"));
  }

  function setConnected(isConnected) {
    if (isConnected) {
      $("body").addClass("db-connected");
      var saved = localStorage.getItem(AI_OPEN_KEY);
      setSidebarOpen(saved === null ? true : saved === "1");
    } else {
      $("body").removeClass("db-connected");
      setSidebarOpen(false);
    }
    updateSchemaStrip();
  }

  function appendMessage(role, content, meta, isError) {
    var box = $("#ai_messages");
    var el = $("<div/>").addClass("ai-msg").addClass(role);
    if (isError) el.addClass("error");

    if (role === "user") {
      el.text(content);
    } else {
      el.append(renderAssistantMarkdown(content));
      if (meta) {
        el.append($("<div/>").addClass("ai-msg-meta").text(meta));
      }
    }

    box.append(el);
    box.scrollTop(box[0].scrollHeight);
    return el;
  }

  function showWelcomeMessage() {
    $("#ai_messages").empty();
    state.messages = [];
    appendMessage(
      "assistant",
      "Xin chào! Mình là **Database Management AI**.\n\n" +
      "- Gõ `Ctrl+Space` trong SQL editor để tự động gợi ý **bảng, cột theo alias (`u.`), khóa ngoại `JOIN`**, và **SQL snippets**.\n" +
      "- Nhấn **✨ AI Suggest (`⌘K`/`Ctrl+K`)** để gợi ý hoàn thiện câu SQL tại con trỏ.\n" +
      "- Hoặc mô tả yêu cầu bằng tiếng Việt/Anh ngay bên dưới (ví dụ: *\"Top 10 bản ghi mới nhất\"*, *\"Tìm bản ghi trùng lặp\"*, *\"Tối ưu query hiện tại\"*)."
    );
  }

  async function sendPrompt(promptText, mode) {
    var text = (promptText || "").trim();
    if (!text || state.busy) return;

    setSidebarOpen(true);
    state.busy = true;
    $("#ai_send_btn").prop("disabled", true).text("Đang nghĩ...");

    appendMessage("user", text);
    state.messages.push({ role: "user", content: text });

    var thinkingEl = appendMessage("assistant", "⏳ Đang phân tích schema & sinh SQL...");

    var store = global.SqlIntellisense && global.SqlIntellisense.SchemaStore;
    var selectedTable = getSelectedTableName();
    var currentQuery = getEditorSql();
    var schemaText = store ? store.toCompactPromptText(selectedTable) : "";

    try {
      var replyText = "";
      var metaLabel = "Offline Smart Engine";

      if (hasDesktopAI() && state.config.configured) {
        var res = await global.pgwebDesktop.ai.chat({
          messages: state.messages.slice(-10),
          schemaText: schemaText,
          currentQuery: currentQuery,
          selectedTable: selectedTable,
          lastError: state.lastError,
          mode: mode || "chat"
        });

        if (res && res.ok) {
          replyText = res.text;
          metaLabel = res.provider.toUpperCase() + " · " + res.model;
        } else {
          throw new Error((res && res.error) || "AI request failed");
        }
      } else {
        replyText = global.SqlIntellisense.generateOfflineResponse(text, {
          selectedTable: selectedTable,
          currentQuery: currentQuery,
          lastError: state.lastError,
          mode: mode || "chat"
        });
      }

      thinkingEl.remove();
      appendMessage("assistant", replyText, metaLabel);
      state.messages.push({ role: "assistant", content: replyText });
    } catch (err) {
      thinkingEl.remove();
      var fallback = global.SqlIntellisense.generateOfflineResponse(text, {
        selectedTable: selectedTable,
        currentQuery: currentQuery,
        lastError: state.lastError,
        mode: mode || "chat"
      });
      appendMessage(
        "assistant",
        "⚠️ **Không gọi được AI provider:** " + err.message + "\n\n---\n" + fallback,
        "Fallback · Offline Smart Engine",
        true
      );
    } finally {
      state.busy = false;
      $("#ai_send_btn").prop("disabled", false).html('<svg class="ui-ico" viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg> Gửi');
    }
  }

  async function triggerInlineSuggest() {
    if (typeof editor === "undefined" || !editor) return;
    var btn = $("#ai_suggest_btn");
    var oldHtml = btn.html();
    btn.prop("disabled", true).html("<i class='fa fa-spinner fa-spin'></i> Suggesting...");

    var fullSql = editor.getValue() || "";
    var cursor = editor.getCursorPosition();
    var doc = editor.getSession().getDocument();
    var offset = doc.positionToIndex(cursor);
    var sqlBefore = fullSql.slice(0, offset);
    var sqlAfter = fullSql.slice(offset);
    var selectedTable = getSelectedTableName();
    var store = global.SqlIntellisense && global.SqlIntellisense.SchemaStore;
    var schemaText = store ? store.toCompactPromptText(selectedTable) : "";

    try {
      if (hasDesktopAI() && state.config.configured) {
        var res = await global.pgwebDesktop.ai.completeSql({
          sqlBefore: sqlBefore,
          sqlAfter: sqlAfter,
          schemaText: schemaText,
          selectedTable: selectedTable
        });
        if (res && res.ok && res.sql) {
          editor.setValue(res.sql, -1);
          editor.clearSelection();
          editor.focus();
          return;
        }
      }

      // Offline smart completion fallback:
      // If editor is empty, insert a schema-aware starter query; otherwise open Ace autocomplete.
      if (!fullSql.trim()) {
        var profile = store ? store.getTableProfile(selectedTable) : null;
        var cols = profile ? profile.columns.slice(0, 6).join(",\n  ") : "*";
        var starter =
          "SELECT\n  " + cols + "\n" +
          "FROM " + (profile ? profile.name : "your_table") + "\n" +
          "ORDER BY " + (profile ? profile.pk : "id") + " DESC\n" +
          "LIMIT 100;";
        editor.setValue(starter, -1);
        editor.clearSelection();
        editor.focus();
      } else {
        editor.execCommand("startAutocomplete");
      }
    } catch (err) {
      if (typeof showErrorBanner === "function") {
        showErrorBanner("AI Suggest error: " + err.message);
      }
    } finally {
      btn.prop("disabled", false).html(oldHtml);
    }
  }

  function formatCurrentSql() {
    if (typeof editor === "undefined" || !editor) return;
    var sql = editor.getValue();
    if (!sql || !sql.trim()) return;
    var formatted = global.SqlIntellisense.formatSQL(sql);
    editor.setValue(formatted, -1);
    editor.clearSelection();
    editor.focus();
  }

  /* ---------------- SQL Snippets Modal ---------------- */

  function openSnippetsModal() {
    renderSnippetsList();
    $("#ai_snippets_modal").addClass("open");
    $("#ai_snippets_search").val("").focus();
  }

  function closeSnippetsModal() {
    $("#ai_snippets_modal").removeClass("open");
  }

  function renderSnippetsList() {
    var selected = getSelectedTableName();
    var all = global.SqlIntellisense.getSnippets(selected);
    var query = ($("#ai_snippets_search").val() || "").trim().toLowerCase();
    var cat = state.activeSnippetCategory;

    var grid = $("#ai_snippet_grid").empty();
    var filtered = all.filter(function (item) {
      if (cat !== "All" && item.category !== cat) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().indexOf(query) !== -1 ||
        item.description.toLowerCase().indexOf(query) !== -1 ||
        item.trigger.toLowerCase().indexOf(query) !== -1 ||
        item.sql.toLowerCase().indexOf(query) !== -1
      );
    });

    if (!filtered.length) {
      grid.append($("<p/>").css({ color: "#777", padding: "16px 0" }).text("Không tìm thấy SQL snippet phù hợp."));
      return;
    }

    for (var i = 0; i < filtered.length; i++) {
      (function (item) {
        var card = $("<div/>").addClass("ai-snippet-item");
        var head = $("<div/>").addClass("ai-snippet-item-head");
        var info = $("<div/>");
        info.append(
          $("<strong/>").text(item.title),
          $("<span/>").addClass("ai-snippet-badge").text(item.category),
          $("<span/>").addClass("ai-snippet-badge").text("gõ: " + item.trigger),
          $("<div/>").addClass("desc").text(item.description)
        );

        var btns = $("<div/>").addClass("ai-sql-card-actions");
        var insertBtn = $("<button type='button' class='btn btn-xs btn-default'/>")
          .html("<i class='fa fa-level-up'></i> Insert")
          .on("click", function () {
            setEditorSql(item.sql, false);
            closeSnippetsModal();
          });
        var runBtn = $("<button type='button' class='btn btn-xs btn-primary'/>")
          .html("<i class='fa fa-play'></i> Run")
          .on("click", function () {
            setEditorSql(item.sql, true);
            closeSnippetsModal();
          });
        btns.append(insertBtn, runBtn);

        head.append(info, btns);
        card.append(head);
        card.append($("<pre/>").text(item.sql));
        grid.append(card);
      })(filtered[i]);
    }
  }

  /* ---------------- AI Settings Modal ---------------- */

  async function loadAIConfig() {
    if (!hasDesktopAI()) {
      updateProviderBadge();
      return;
    }
    try {
      var cfg = await global.pgwebDesktop.ai.getConfig();
      if (cfg) {
        state.config = cfg;
      }
    } catch (e) {
      // ignore
    }
    updateProviderBadge();
  }

  async function openSettingsModal() {
    await loadAIConfig();
    var c = state.config;
    $("#ai_cfg_provider").val(c.provider);
    $("#ai_cfg_model").val(c.model);
    $("#ai_cfg_baseurl").val(c.baseUrl);
    $("#ai_cfg_language").val(c.language || "vi");
    $("#ai_cfg_apikey").val("");
    $("#ai_cfg_apikey").attr(
      "placeholder",
      c.hasApiKey ? "Đã lưu (" + c.maskedApiKey + ") — để trống nếu giữ nguyên" : "Nhập API Key (Ollama không cần key)"
    );
    $("#ai_settings_status").text("").removeClass("ok err");
    $("#ai_settings_modal").addClass("open");
  }

  function closeSettingsModal() {
    $("#ai_settings_modal").removeClass("open");
  }

  function collectSettingsForm() {
    return {
      provider: $("#ai_cfg_provider").val(),
      model: $("#ai_cfg_model").val().trim(),
      baseUrl: $("#ai_cfg_baseurl").val().trim(),
      language: $("#ai_cfg_language").val(),
      apiKey: $("#ai_cfg_apikey").val().trim()
    };
  }

  async function saveSettingsForm() {
    var status = $("#ai_settings_status");
    if (!hasDesktopAI()) {
      status.text("AI Settings chỉ hỗ trợ khi chạy trong ứng dụng Electron.").addClass("err");
      return;
    }
    try {
      var res = await global.pgwebDesktop.ai.saveConfig(collectSettingsForm());
      if (res && res.ok === false) {
        status.text("✗ " + (res.error || "Lưu cấu hình thất bại")).removeClass("ok").addClass("err");
        return;
      }
      state.config = (res && res.config) ? res.config : res;
      updateProviderBadge();
      status.text("✓ Đã lưu cấu hình AI thành công!").removeClass("err").addClass("ok");
      setTimeout(closeSettingsModal, 700);
    } catch (err) {
      status.text("Lỗi khi lưu: " + err.message).removeClass("ok").addClass("err");
    }
  }

  async function testSettingsConnection() {
    var status = $("#ai_settings_status");
    if (!hasDesktopAI()) {
      status.text("AI Provider chỉ khả dụng trong ứng dụng Electron.").addClass("err");
      return;
    }
    status.text("⏳ Đang kiểm tra kết nối...").removeClass("ok err");
    var res = await global.pgwebDesktop.ai.testConnection(collectSettingsForm());
    if (res && res.ok) {
      status
        .text("✓ Kết nối thành công (" + res.provider + " · " + res.model + ")")
        .removeClass("err")
        .addClass("ok");
    } else {
      status
        .text("✗ " + ((res && res.error) || "Kết nối thất bại"))
        .removeClass("ok")
        .addClass("err");
    }
  }

  var PROVIDER_MODEL_PRESETS = {
    gemini: [
      { value: "gemini-2.5-flash", badge: "Nhanh · Khuyên dùng" },
      { value: "gemini-2.5-pro", badge: "Mạnh · SQL phức tạp" },
      { value: "gemini-2.0-flash", badge: "Nhẹ" }
    ],
    openai: [
      { value: "gpt-4o-mini", badge: "Nhanh · Tiết kiệm" },
      { value: "gpt-4.1", badge: "Mạnh" },
      { value: "gpt-4.1-mini", badge: "Cân bằng" },
      { value: "o4-mini", badge: "Reasoning" }
    ],
    anthropic: [
      { value: "claude-3-5-sonnet-latest", badge: "Khuyên dùng" },
      { value: "claude-3-7-sonnet-latest", badge: "Mạnh" },
      { value: "claude-3-5-haiku-latest", badge: "Nhanh" }
    ],
    ollama: [
      { value: "qwen2.5-coder:7b", badge: "Local SQL" },
      { value: "qwen2.5-coder:14b", badge: "Local Pro" },
      { value: "llama3.2", badge: "Local General" },
      { value: "deepseek-coder-v2", badge: "Local Code" }
    ],
    custom: [
      { value: "gpt-4o-mini", badge: "OpenAI-compat" },
      { value: "deepseek-chat", badge: "DeepSeek" },
      { value: "google/gemini-2.5-flash", badge: "OpenRouter" }
    ]
  };

  function bindModelCombo() {
    var $input = $("#ai_cfg_model");
    var $wrap = $input.closest(".input-combo-wrap");
    var $menu = $wrap.find(".input-combo-menu");
    var $toggle = $wrap.find(".input-combo-toggle");
    if (!$input.length || !$wrap.length) return;

    function render(filterText) {
      var provider = $("#ai_cfg_provider").val() || "gemini";
      var items = PROVIDER_MODEL_PRESETS[provider] || PROVIDER_MODEL_PRESETS.gemini;
      var q = $.trim(filterText || "").toLowerCase();
      var currentVal = $.trim($input.val() || "");
      var list = q
        ? items.filter(function (m) {
            return m.value.toLowerCase().indexOf(q) !== -1 || m.badge.toLowerCase().indexOf(q) !== -1;
          })
        : items;

      $menu.empty();
      if (!list.length) {
        $menu.append($("<div class='input-combo-empty'/>").text("Nhập tên model tùy chỉnh"));
        return;
      }
      for (var i = 0; i < list.length; i++) {
        (function (m) {
          var row = $("<div class='input-combo-item'/>")
            .toggleClass("selected", m.value === currentVal)
            .append(
              $("<div class='combo-main'/>").append($("<span/>").text(m.value)),
              $("<span class='combo-badge'/>").text(m.badge)
            )
            .on("mousedown", function (e) {
              e.preventDefault();
              $input.val(m.value);
              $wrap.removeClass("open");
            });
          $menu.append(row);
        })(list[i]);
      }
    }

    $toggle.on("mousedown", function (e) {
      e.preventDefault();
      var wasOpen = $wrap.hasClass("open");
      if (wasOpen) {
        $wrap.removeClass("open");
      } else {
        render("");
        $wrap.addClass("open");
        $input.focus();
      }
    });
    $input.on("focus", function () {
      render("");
      $wrap.addClass("open");
    });
    $input.on("input", function () {
      render($input.val());
      $wrap.addClass("open");
    });
    $input.on("blur", function () {
      setTimeout(function () { $wrap.removeClass("open"); }, 150);
    });
  }

  function bindEvents() {
    $("#toggle_ai_sidebar").on("click", function (e) {
      e.preventDefault();
      toggleSidebar();
    });

    $("#ai_floating_btn").on("click", function () {
      setSidebarOpen(true);
      setTimeout(function () { $("#ai_prompt_input").focus(); }, 50);
    });

    $("#ai_inline_ask_btn").on("click", function () {
      var input = $("#ai_inline_input");
      var text = input.val();
      $("#ai_inline_suggest").removeClass("open");
      if (!text.trim()) {
        setSidebarOpen(true);
        $("#ai_prompt_input").focus();
        return;
      }
      input.val("");
      sendPrompt(text, "generate");
    });

    $("#ai_inline_input")
      .on("focus input", function () {
        renderInlinePromptSuggestions();
      })
      .on("blur", function () {
        setTimeout(function () {
          $("#ai_inline_suggest").removeClass("open");
        }, 150);
      })
      .on("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          $("#ai_inline_ask_btn").click();
        } else if (e.key === "Escape") {
          $("#ai_inline_suggest").removeClass("open");
        }
      });

    $("#ai_close_sidebar").on("click", function () {
      setSidebarOpen(false);
    });

    $("#ai_clear_chat").on("click", showWelcomeMessage);
    $("#ai_open_settings").on("click", openSettingsModal);
    $("#ai_suggest_btn").on("click", triggerInlineSuggest);
    $("#ai_format_btn").on("click", formatCurrentSql);
    $("#ai_snippets_btn").on("click", openSnippetsModal);

    $("#ai_optimize_btn").on("click", function () {
      var sql = getEditorSql().trim();
      var prompt = sql
        ? "Hãy phân tích và tối ưu câu SQL hiện tại trong editor, gợi ý index nếu cần."
        : "Gợi ý các câu SQL kiểm tra bảng thiếu index và bảng nặng nhất.";
      sendPrompt(prompt, "optimize");
    });

    // Quick chips
    $(document).on("click", ".ai-chip", function () {
      var prompt = $(this).data("prompt");
      var mode = $(this).data("mode") || "chat";
      sendPrompt(prompt, mode);
    });

    // Fix with AI button inside SQL error result
    $(document).on("click", "#ai_fix_last_error", function () {
      sendPrompt("Sửa lỗi PostgreSQL cho câu SQL hiện tại.", "fix");
    });

    // Send prompt
    $("#ai_send_btn").on("click", function () {
      var input = $("#ai_prompt_input");
      var text = input.val();
      if (!text.trim()) return;
      input.val("");
      sendPrompt(text, "generate");
    });

    $("#ai_prompt_input").on("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        $("#ai_send_btn").click();
      }
    });

    // Snippets modal
    $("#ai_snippets_close, #ai_snippets_done").on("click", closeSnippetsModal);
    $("#ai_snippets_modal").on("click", function (e) {
      if (e.target === this) closeSnippetsModal();
    });
    $("#ai_snippets_search").on("input", renderSnippetsList);
    $(document).on("click", ".ai-snippet-tab", function () {
      $(".ai-snippet-tab").removeClass("active");
      $(this).addClass("active");
      state.activeSnippetCategory = $(this).data("category");
      renderSnippetsList();
    });

    // Settings modal
    $("#ai_settings_close, #ai_settings_cancel").on("click", closeSettingsModal);
    $("#ai_settings_modal").on("click", function (e) {
      if (e.target === this) closeSettingsModal();
    });
    $("#ai_settings_save").on("click", saveSettingsForm);
    $("#ai_settings_test").on("click", testSettingsConnection);

    $("#ai_cfg_provider").on("change", function () {
      var provider = $(this).val();
      var defaults = state.config.defaults;
      if (defaults && defaults.models && defaults.models[provider]) {
        $("#ai_cfg_model").val(defaults.models[provider]);
      }
      if (defaults && defaults.baseUrls && defaults.baseUrls[provider]) {
        $("#ai_cfg_baseurl").val(defaults.baseUrls[provider]);
      }
    });

    // Global keyboard shortcuts
    $(document).on("keydown", function (e) {
      var mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        toggleSidebar();
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        openSnippetsModal();
      } else if (e.key === "Escape") {
        closeSnippetsModal();
        closeSettingsModal();
      }
    });

    // Refresh context strip & live SQL suggestions whenever sidebar selection changes
    $(document).on("click", "#objects li", function () {
      setTimeout(function () {
        updateSchemaStrip();
        renderSqlSuggestions();
      }, 60);
    });
  }

  function init() {
    bindEvents();
    bindModelCombo();
    showWelcomeMessage();
    loadAIConfig();
    renderSqlSuggestions();

    if (global.SqlIntellisense && global.SqlIntellisense.SchemaStore) {
      global.SqlIntellisense.SchemaStore.onChange(function () {
        updateSchemaStrip();
        renderSqlSuggestions();
      });
    }

    // Keep Connect screen clean & centered by default; AI sidebar auto-opens once connected.
    setSidebarOpen(false);
  }

  global.AIStudio = {
    init: init,
    setConnected: setConnected,
    refreshSchema: function () {
      if (global.SqlIntellisense && global.SqlIntellisense.SchemaStore) {
        global.SqlIntellisense.SchemaStore.load(function () {
          updateSchemaStrip();
          renderSqlSuggestions();
        });
      }
    },
    renderSqlSuggestions: renderSqlSuggestions,
    resetSchema: function () {
      if (global.SqlIntellisense && global.SqlIntellisense.SchemaStore) {
        global.SqlIntellisense.SchemaStore.reset();
      }
    },
    setLastError: function (errMsg) {
      state.lastError = errMsg || "";
    },
    triggerInlineSuggest: triggerInlineSuggest,
    formatCurrentSql: formatCurrentSql,
    openSnippetsModal: openSnippetsModal,
    openSettingsModal: openSettingsModal
  };

  $(document).ready(init);
})(window, jQuery);
