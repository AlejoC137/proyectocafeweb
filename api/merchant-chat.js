import { sharedSessionStore } from "./commerce/common/sessions.js";
import { AgentEvent, toSse } from "./commerce/common/streaming.js";
import { ProyectoCafeMerchantBackend } from "./commerce/merchant/backend.js";
import { createMerchantState, MerchantAgent } from "./commerce/merchant/agent.js";

export const sharedMerchantBackend = new ProyectoCafeMerchantBackend();
let _agent = null;
function getAgent() {
  if (!_agent) _agent = new MerchantAgent({ backend: sharedMerchantBackend });
  return _agent;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    return res.status(500).json({ error: "GEMINI_API_KEY no configurada en el servidor" });
  }

  const { message } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: "message es requerido" });
  }

  const sessionId = req.headers["x-session-id"] || req.body?.sessionId || null;
  // TODO: Resolve authenticated staff principal from Supabase Auth / Staff CC
  const record = sharedSessionStore.start({
    sessionId,
    principalId: "staff_dev",
    role: "merchant",
    createState: createMerchantState,
  });

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Session-Id", record.sessionId);

  const expectedVersion = record.version;
  const messages = [...record.messages];
  const state = record.state;

  try {
    const agent = getAgent();
    for await (const event of agent.streamTurn(messages, record, state, String(message).trim())) {
      res.write(toSse(event));
    }
    sharedSessionStore.writeMessages(record.sessionId, messages);
    sharedSessionStore.writeState(record.sessionId, state, expectedVersion);
  } catch (err) {
    console.error("merchant-chat error:", err);
    res.write(toSse(AgentEvent.error("Error procesando tu solicitud en el asistente de operaciones.")));
  } finally {
    res.end();
  }
}
