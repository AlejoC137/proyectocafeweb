import { sharedSessionStore } from "./common/sessions.js";
import { AgentEvent, toSse } from "./common/streaming.js";
import { ProyectoCafeStorefrontBackend } from "./shopping/backend.js";
import { createShoppingState, ShoppingAgent } from "./shopping/agent.js";
import { ProyectoCafeMerchantBackend } from "./merchant/backend.js";
import { createMerchantState, MerchantAgent } from "./merchant/agent.js";

const shoppingBackend = new ProyectoCafeStorefrontBackend();
const merchantBackend = new ProyectoCafeMerchantBackend();

let _shoppingAgent = null;
function getShoppingAgent() {
  if (!_shoppingAgent) _shoppingAgent = new ShoppingAgent({ backend: shoppingBackend });
  return _shoppingAgent;
}

let _merchantAgent = null;
function getMerchantAgent() {
  if (!_merchantAgent) _merchantAgent = new MerchantAgent({ backend: merchantBackend });
  return _merchantAgent;
}

async function handleShoppingChat(req, res) {
  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    return res.status(500).json({ error: "GEMINI_API_KEY no configurada en el servidor" });
  }

  const { message } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: "message es requerido" });
  }

  const sessionId = req.headers["x-session-id"] || req.body?.sessionId || null;
  const record = sharedSessionStore.start({
    sessionId,
    principalId: "guest",
    role: "shopping",
    createState: createShoppingState,
  });

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Session-Id", record.sessionId);

  const expectedVersion = record.version;
  const messages = [...record.messages];
  const state = record.state;

  try {
    const agent = getShoppingAgent();
    for await (const event of agent.streamTurn(messages, record, state, String(message).trim())) {
      res.write(toSse(event));
    }
    sharedSessionStore.writeMessages(record.sessionId, messages);
    sharedSessionStore.writeState(record.sessionId, state, expectedVersion);
  } catch (err) {
    console.error("shopping-chat error:", err);
    res.write(toSse(AgentEvent.error("Error procesando tu solicitud en el asistente de tienda.")));
  } finally {
    res.end();
  }
}

async function handleMerchantChat(req, res) {
  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    return res.status(500).json({ error: "GEMINI_API_KEY no configurada en el servidor" });
  }

  const { message } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: "message es requerido" });
  }

  const sessionId = req.headers["x-session-id"] || req.body?.sessionId || null;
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
    const agent = getMerchantAgent();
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

async function handleMerchantChange(req, res) {
  const sessionId = req.headers["x-session-id"] || req.body?.sessionId;
  const { change_id: changeId, action } = req.body || {};

  if (!sessionId || !changeId || !["approve", "discard"].includes(action)) {
    return res.status(400).json({ error: "sessionId, change_id, and action ('approve'|'discard') are required" });
  }

  const record = sharedSessionStore.read(sessionId);
  if (!record || record.role !== "merchant") {
    return res.status(404).json({ error: "Merchant session not found" });
  }

  try {
    if (action === "discard") {
      const discarded = merchantBackend.discardChange(changeId);
      return res.status(200).json({ change: discarded });
    }

    record.state.approvedChangeIds.add(changeId);
    const applied = await merchantBackend.applyChange(record, changeId);
    sharedSessionStore.writeState(record.sessionId, record.state, record.version);
    return res.status(200).json({ change: applied });
  } catch (err) {
    console.error("merchant-change error:", err);
    return res.status(500).json({ error: err.message });
  }
}

export async function handleCommerceRequest(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const action = req.query?.commerce;
  if (action === "shopping-chat") return handleShoppingChat(req, res);
  if (action === "merchant-chat") return handleMerchantChat(req, res);
  if (action === "merchant-change") return handleMerchantChange(req, res);

  return res.status(404).json({ error: "Unknown commerce route" });
}
