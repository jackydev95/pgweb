'use strict';

const fs = require('fs');
const path = require('path');
const { safeStorage } = require('electron');

const DEFAULT_MODELS = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-sonnet-latest',
  ollama: 'qwen2.5-coder:7b',
  custom: 'gpt-4o-mini',
};

const DEFAULT_BASE_URLS = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  ollama: 'http://127.0.0.1:11434',
  custom: 'https://openrouter.ai/api/v1',
};

function maskKey(key) {
  if (!key || typeof key !== 'string') return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function encryptSecret(plain) {
  if (!plain) return { encrypted: false, value: '' };
  try {
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      return {
        encrypted: true,
        value: safeStorage.encryptString(plain).toString('base64'),
      };
    }
  } catch {
    // Fall back to plain storage if OS keychain is unavailable.
  }
  return { encrypted: false, value: plain };
}

function decryptSecret(record) {
  if (!record || !record.value) return '';
  if (!record.encrypted) return record.value;
  try {
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(record.value, 'base64'));
    }
  } catch {
    return '';
  }
  return '';
}

function validateBaseUrl(rawUrl, fallback) {
  const value = (rawUrl || '').trim() || fallback;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Base URL không hợp lệ: "${value}"`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Base URL chỉ hỗ trợ giao thức http:// hoặc https://');
  }
  return value.replace(/\/+$/, '');
}

function isLocalHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1';
  } catch {
    return false;
  }
}

class AIService {
  constructor(userDataPath) {
    this.configPath = path.join(userDataPath, 'ai-config.json');
  }

  loadRawConfig() {
    const defaults = {
      provider: 'gemini',
      model: DEFAULT_MODELS.gemini,
      baseUrl: DEFAULT_BASE_URLS.gemini,
      language: 'vi',
      apiKeyRecord: { encrypted: false, value: '' },
    };

    try {
      const raw = fs.readFileSync(this.configPath, 'utf8');
      const parsed = JSON.parse(raw);
      const provider = DEFAULT_MODELS[parsed.provider] ? parsed.provider : 'gemini';
      return {
        provider,
        model: parsed.model || DEFAULT_MODELS[provider],
        baseUrl: parsed.baseUrl || DEFAULT_BASE_URLS[provider],
        language: parsed.language === 'en' ? 'en' : 'vi',
        apiKeyRecord: parsed.apiKeyRecord || { encrypted: false, value: '' },
      };
    } catch {
      return defaults;
    }
  }

  getPublicConfig() {
    const raw = this.loadRawConfig();
    const apiKey = decryptSecret(raw.apiKeyRecord);
    const configured =
      raw.provider === 'ollama' ||
      (raw.provider === 'custom' && isLocalHttpUrl(raw.baseUrl))
        ? true
        : Boolean(apiKey);
    return {
      provider: raw.provider,
      model: raw.model,
      baseUrl: raw.baseUrl,
      language: raw.language,
      hasApiKey: Boolean(apiKey),
      maskedApiKey: maskKey(apiKey),
      configured,
      defaults: {
        models: DEFAULT_MODELS,
        baseUrls: DEFAULT_BASE_URLS,
      },
    };
  }

  saveConfig(input) {
    const existing = this.loadRawConfig();
    const provider = DEFAULT_MODELS[input.provider] ? input.provider : existing.provider;
    const model = (input.model || '').trim() || DEFAULT_MODELS[provider];
    const baseUrl = validateBaseUrl(input.baseUrl, DEFAULT_BASE_URLS[provider]);
    const language = input.language === 'en' ? 'en' : 'vi';

    let apiKeyRecord = existing.apiKeyRecord;
    if (input.clearApiKey) {
      apiKeyRecord = { encrypted: false, value: '' };
    } else if (typeof input.apiKey === 'string' && input.apiKey.trim().length > 0) {
      apiKeyRecord = encryptSecret(input.apiKey.trim());
    }

    const next = {
      provider,
      model,
      baseUrl,
      language,
      apiKeyRecord,
    };

    fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(next, null, 2), { mode: 0o600 });
    return this.getPublicConfig();
  }

  resolveRuntimeConfig(override) {
    const stored = this.loadRawConfig();
    if (!override) {
      return {
        provider: stored.provider,
        model: stored.model,
        baseUrl: stored.baseUrl,
        language: stored.language,
        apiKey: decryptSecret(stored.apiKeyRecord),
      };
    }

    const provider = DEFAULT_MODELS[override.provider] ? override.provider : stored.provider;
    const providedKey = typeof override.apiKey === 'string' ? override.apiKey.trim() : '';
    const apiKey = providedKey || decryptSecret(stored.apiKeyRecord);
    return {
      provider,
      model: (override.model || '').trim() || DEFAULT_MODELS[provider],
      baseUrl: validateBaseUrl(override.baseUrl, DEFAULT_BASE_URLS[provider]),
      language: override.language === 'en' ? 'en' : stored.language,
      apiKey,
    };
  }

  buildSystemPrompt({ schemaText, currentQuery, selectedTable, lastError, mode, language }) {
    const langInstruction =
      language === 'en'
        ? 'Respond concisely in English.'
        : 'Trả lời ngắn gọn, rõ ràng bằng tiếng Việt (giữ nguyên tên bảng, cột và cú pháp SQL chuẩn PostgreSQL).';

    const modeGuides = {
      complete:
        'Task: Complete the user SQL query at the cursor. Return ONLY the clean SQL completion or full improved SQL inside a single ```sql ... ``` code block with at most 1 short sentence of explanation.',
      fix:
        'Task: Diagnose the PostgreSQL error, explain the root cause in 1-2 sentences, and provide the corrected runnable PostgreSQL query in a ```sql ... ``` block.',
      explain:
        'Task: Explain step-by-step what the current SQL query does, potential edge cases, and performance considerations.',
      optimize:
        'Task: Analyze the current SQL query for PostgreSQL performance. Suggest specific rewritten SQL, missing indexes (`CREATE INDEX CONCURRENTLY ...`), and explain why each change helps.',
      generate:
        'Task: Generate an accurate, production-ready PostgreSQL query for the user request using the provided schema. Put the runnable SQL in a ```sql ... ``` block and briefly explain key parts.',
      chat:
        'Task: Help the user manage, query, debug, and optimize their PostgreSQL database. Always put runnable SQL in ```sql ... ``` fenced code blocks.',
    };

    const sections = [
      'You are Database Management AI, an expert PostgreSQL DBA and SQL Copilot embedded in a desktop database studio.',
      langInstruction,
      modeGuides[mode] || modeGuides.chat,
      'Rules:',
      '- Use ONLY tables and columns from the schema context when schema is provided; never invent non-existent columns.',
      '- Prefer standard PostgreSQL syntax (CTEs, window functions, ILIKE, date_trunc, JSONB operators, LIMIT).',
      '- Add a clear warning before any destructive SQL (DELETE, UPDATE without WHERE, DROP, TRUNCATE).',
    ];

    if (selectedTable) {
      sections.push(`\nCurrently selected table: ${selectedTable}`);
    }
    if (schemaText) {
      sections.push(`\nDatabase Schema Context:\n${schemaText.slice(0, 14000)}`);
    }
    if (currentQuery) {
      sections.push(`\nCurrent SQL in Editor:\n\`\`\`sql\n${currentQuery.slice(0, 4000)}\n\`\`\``);
    }
    if (lastError) {
      sections.push(`\nLast PostgreSQL Error:\n${lastError.slice(0, 1500)}`);
    }

    return sections.join('\n');
  }

  async callProvider(cfg, systemPrompt, messages, { temperature = 0.2, maxTokens = 1600 } = {}) {
    if (cfg.provider !== 'ollama' && cfg.provider !== 'custom' && !cfg.apiKey) {
      throw new Error(`Chưa cấu hình API Key cho provider "${cfg.provider}". Hãy mở AI Settings để nhập API Key hoặc chọn Ollama.`);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);

    try {
      if (cfg.provider === 'gemini') {
        const base = cfg.baseUrl.replace(/\/+$/, '');
        const url = `${base}/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
        const contents = messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(m.content || '') }],
        }));

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature,
              maxOutputTokens: maxTokens,
            },
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error?.message || `Gemini API error (HTTP ${res.status})`);
        }
        const text = (data?.candidates?.[0]?.content?.parts || [])
          .map((p) => p.text || '')
          .join('')
          .trim();
        if (!text) throw new Error('Gemini returned an empty response.');
        return text;
      }

      if (cfg.provider === 'anthropic') {
        const base = cfg.baseUrl.replace(/\/+$/, '');
        const res = await fetch(`${base}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': cfg.apiKey,
            'anthropic-version': '2023-06-01',
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: cfg.model,
            max_tokens: maxTokens,
            temperature,
            system: systemPrompt,
            messages: messages.map((m) => ({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: String(m.content || ''),
            })),
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error?.message || `Anthropic API error (HTTP ${res.status})`);
        }
        const text = (data?.content || [])
          .map((block) => (block.type === 'text' ? block.text : ''))
          .join('')
          .trim();
        if (!text) throw new Error('Anthropic returned an empty response.');
        return text;
      }

      if (cfg.provider === 'ollama') {
        const base = cfg.baseUrl.replace(/\/+$/, '');
        const res = await fetch(`${base}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: cfg.model,
            stream: false,
            options: { temperature },
            messages: [
              { role: 'system', content: systemPrompt },
              ...messages.map((m) => ({
                role: m.role === 'assistant' ? 'assistant' : 'user',
                content: String(m.content || ''),
              })),
            ],
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || `Ollama error (HTTP ${res.status})`);
        }
        const text = (data?.message?.content || '').trim();
        if (!text) throw new Error('Ollama returned an empty response.');
        return text;
      }

      // OpenAI & Custom OpenAI-compatible
      const base = cfg.baseUrl.replace(/\/+$/, '');
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.apiKey) {
        headers.Authorization = `Bearer ${cfg.apiKey}`;
      }
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: cfg.model,
          temperature,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: systemPrompt },
            ...messages.map((m) => ({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: String(m.content || ''),
            })),
          ],
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error?.message || `API error (HTTP ${res.status})`);
      }
      const text = (data?.choices?.[0]?.message?.content || '').trim();
      if (!text) throw new Error('AI provider returned an empty response.');
      return text;
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new Error('AI request timed out after 45 seconds.');
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }

  async testConnection(overrideConfig) {
    const cfg = this.resolveRuntimeConfig(overrideConfig);
    const reply = await this.callProvider(
      cfg,
      'You are a connectivity test responder. Reply with exactly: OK',
      [{ role: 'user', content: 'ping' }],
      { temperature: 0, maxTokens: 16 }
    );
    return {
      ok: true,
      provider: cfg.provider,
      model: cfg.model,
      reply: reply.slice(0, 80),
    };
  }

  async chat(payload) {
    const cfg = this.resolveRuntimeConfig();
    const systemPrompt = this.buildSystemPrompt({
      schemaText: payload.schemaText || '',
      currentQuery: payload.currentQuery || '',
      selectedTable: payload.selectedTable || '',
      lastError: payload.lastError || '',
      mode: payload.mode || 'chat',
      language: cfg.language,
    });

    const history = Array.isArray(payload.messages) ? payload.messages.slice(-12) : [];
    const text = await this.callProvider(cfg, systemPrompt, history, {
      temperature: payload.mode === 'complete' ? 0.1 : 0.25,
      maxTokens: 1800,
    });

    return {
      text,
      provider: cfg.provider,
      model: cfg.model,
    };
  }

  async completeSql(payload) {
    const cfg = this.resolveRuntimeConfig();
    const systemPrompt = [
      'You are a PostgreSQL inline SQL autocomplete engine.',
      'Return ONLY the SQL query or completion inside plain text (no markdown fences, no prose, no explanations).',
      'Use ONLY real tables and columns from the schema context.',
      payload.selectedTable ? `Selected table: ${payload.selectedTable}` : '',
      payload.schemaText ? `Schema:\n${payload.schemaText.slice(0, 12000)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const prompt = [
      'Complete or suggest the best PostgreSQL query based on the current editor content.',
      'SQL before cursor:',
      payload.sqlBefore || '(empty - suggest a useful starter query for the selected table)',
      payload.sqlAfter ? `SQL after cursor:\n${payload.sqlAfter}` : '',
      'Return the complete runnable SQL query only.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const raw = await this.callProvider(
      cfg,
      systemPrompt,
      [{ role: 'user', content: prompt }],
      { temperature: 0.1, maxTokens: 600 }
    );

    // Strip markdown code fences if the model included them anyway.
    const cleaned = raw
      .replace(/^```(?:sql|postgresql|pgsql)?\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    return {
      sql: cleaned,
      provider: cfg.provider,
      model: cfg.model,
    };
  }
}

module.exports = {
  AIService,
  DEFAULT_MODELS,
  DEFAULT_BASE_URLS,
};
