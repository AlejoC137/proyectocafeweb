import { sharedSessionStore } from "./commerce/common/sessions.js";
import { sharedMerchantBackend } from "./merchant-chat.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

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
      const discarded = sharedMerchantBackend.discardChange(changeId);
      return res.status(200).json({ change: discarded });
    }

    // Host approval mark before applying
    record.state.approvedChangeIds.add(changeId);
    const applied = await sharedMerchantBackend.applyChange(record, changeId);
    sharedSessionStore.writeState(record.sessionId, record.state, record.version);
    return res.status(200).json({ change: applied });
  } catch (err) {
    console.error("merchant-change error:", err);
    return res.status(500).json({ error: err.message });
  }
}
