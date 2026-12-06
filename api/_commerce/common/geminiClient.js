// Gemini REST adapter exposing a Messages-compatible `.messages.create(...)` interface
// so ShoppingAgent and MerchantAgent run on Google Gemini with zero extra npm packages.

import crypto from "node:crypto";

function sanitizeSchemaForGemini(schema) {
  if (!schema || typeof schema !== "object") return schema;
  const out = {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === "minimum" || k === "maximum" || k === "default" || k === "cache_control") continue;
    if (k === "properties" && v && typeof v === "object") {
      out.properties = {};
      for (const [pk, pv] of Object.entries(v)) {
        out.properties[pk] = sanitizeSchemaForGemini(pv);
      }
    } else if (k === "items" && v && typeof v === "object") {
      out.items = sanitizeSchemaForGemini(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function toGeminiRequest({ system, tools, messages, max_tokens }) {
  const systemText = Array.isArray(system)
    ? system.map((b) => b.text).join("\n\n")
    : String(system || "");

  // Track tool_use_id -> tool_name for functionResponse mapping
  const idToName = new Map();
  const contents = [];

  for (const msg of messages || []) {
    const role = msg.role === "assistant" ? "model" : "user";
    if (typeof msg.content === "string") {
      contents.push({ role, parts: [{ text: msg.content }] });
      continue;
    }
    if (Array.isArray(msg.content)) {
      const parts = [];
      for (const block of msg.content) {
        if (block.type === "text" && block.text) {
          parts.push({ text: block.text });
        } else if (block.type === "tool_use") {
          idToName.set(block.id, block.name);
          parts.push({
            functionCall: { name: block.name, args: block.input || {} },
          });
        } else if (block.type === "tool_result") {
          const fnName = idToName.get(block.tool_use_id) || "tool";
          parts.push({
            functionResponse: {
              name: fnName,
              response: { content: block.content, is_error: Boolean(block.is_error) },
            },
          });
        }
      }
      if (parts.length > 0) contents.push({ role, parts });
    }
  }

  const functionDeclarations = (tools || []).map((t) => ({
    name: t.name,
    description: t.description,
    parameters: sanitizeSchemaForGemini(t.input_schema),
  }));

  const body = {
    contents,
    generationConfig: {
      maxOutputTokens: max_tokens || 4096,
    },
  };
  if (systemText) {
    body.systemInstruction = { parts: [{ text: systemText }] };
  }
  if (functionDeclarations.length > 0) {
    body.tools = [{ functionDeclarations }];
  }
  return body;
}

export function fromGeminiResponse(geminiJson) {
  const candidate = geminiJson?.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  const content = [];
  let hasToolUse = false;

  for (const p of parts) {
    if (p.text) {
      content.push({ type: "text", text: p.text });
    } else if (p.functionCall) {
      hasToolUse = true;
      content.push({
        type: "tool_use",
        id: `call_${crypto.randomUUID().slice(0, 8)}`,
        name: p.functionCall.name,
        input: p.functionCall.args || {},
      });
    }
  }

  const meta = geminiJson?.usageMetadata || {};
  return {
    content,
    stop_reason: hasToolUse ? "tool_use" : "end_turn",
    usage: {
      input_tokens: meta.promptTokenCount || 0,
      output_tokens: meta.candidatesTokenCount || 0,
      cache_read_input_tokens: meta.cachedContentTokenCount || 0,
    },
  };
}

export class GeminiMessagesAdapter {
  constructor({ apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY, fetchImpl = fetch } = {}) {
    this.apiKey = apiKey;
    this.fetchImpl = fetchImpl;
    this.messages = {
      create: async (params) => this._create(params),
    };
  }

  async _create(params) {
    if (!this.apiKey) {
      throw new Error("GEMINI_API_KEY (o GOOGLE_API_KEY) no configurada en el servidor");
    }
    const model = params.model || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const body = toGeminiRequest(params);

    const res = await this.fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText}`);
    }

    const json = await res.json();
    return fromGeminiResponse(json);
  }
}
