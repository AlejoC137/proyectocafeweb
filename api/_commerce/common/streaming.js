// Ported from commerce-common/commerce_common/streaming.py (Apache-2.0)

export const AgentEvent = {
  textDelta(text) {
    return { type: "text_delta", data: { text } };
  },
  toolCall(tool, id, input, label = null) {
    const data = { tool, id, input };
    if (label) data.label = label;
    return { type: "tool_call", data };
  },
  toolResult(tool, id, summary, { isError = false, status = null, reason = null, excerpt = null } = {}) {
    const data = {
      tool,
      id,
      summary,
      is_error: isError,
      status: status || (isError ? "error" : "ok"),
    };
    if (reason) data.reason = reason;
    if (excerpt != null) data.excerpt = excerpt;
    return { type: "tool_result", data };
  },
  ui(component, payload) {
    return { type: "ui", data: { component, payload } };
  },
  cartUpdate(cart) {
    return { type: "cart_update", data: { cart } };
  },
  changeUpdate(change) {
    return { type: "change_update", data: { change } };
  },
  turnComplete({ stopReason = "end_turn", usage = {}, elapsedMs = 0 } = {}) {
    return {
      type: "turn_complete",
      data: { stop_reason: stopReason, usage, elapsed_ms: elapsedMs },
    };
  },
  error(message) {
    return { type: "error", data: { message } };
  },
};

export function toSse(event) {
  return `event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`;
}

export class ToolOutcome {
  constructor({ content, isError = false, summary = "", status = null, reason = null, uiEvents = [], sideEffects = [] }) {
    this.content = content;
    this.isError = isError;
    this.summary = summary;
    this.status = status || (isError ? "error" : "ok");
    this.reason = reason;
    this.uiEvents = uiEvents;
    this.sideEffects = sideEffects;
  }
}
