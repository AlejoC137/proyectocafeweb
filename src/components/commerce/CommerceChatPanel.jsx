import React, { useState, useRef } from "react";
import { Send, Loader2, Sparkles } from "lucide-react";
import { CommerceCard } from "./CommerceCards";

export function CommerceChatPanel({ role = "merchant", title }) {
  const endpoint = role === "shopping" ? "/api/shopping-chat" : "/api/merchant-chat";
  const [sessionId, setSessionId] = useState(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState([]);
  const bottomRef = useRef(null);

  const sendMessage = async (textOverride = null) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    if (!textOverride) setInput("");

    const assistantTurn = { role: "assistant", text: "", cards: [], status: [] };
    setTurns((prev) => [...prev, { role: "user", text }, assistantTurn]);
    setLoading(true);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sessionId ? { "X-Session-Id": sessionId } : {}),
        },
        body: JSON.stringify({ message: text, sessionId }),
      });

      const returnedSid = res.headers.get("X-Session-Id");
      if (returnedSid) setSessionId(returnedSid);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";

        for (const chunk of parts) {
          const eventMatch = chunk.match(/^event:\s*(.+)$/m);
          const dataMatch = chunk.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;
          const evType = eventMatch[1].trim();
          const data = JSON.parse(dataMatch[1]);

          setTurns((prev) => {
            const copy = [...prev];
            const last = { ...copy[copy.length - 1] };
            if (evType === "text_delta") {
              last.text = (last.text || "") + data.text;
            } else if (evType === "ui") {
              last.cards = [...(last.cards || []), { component: data.component, payload: data.payload }];
            } else if (evType === "tool_result") {
              last.status = [...(last.status || []), `${data.tool}: ${data.summary}`];
            } else if (evType === "change_update") {
              last.cards = (last.cards || []).map((c) =>
                c.component === "change_preview" && c.payload?.change?.change_id === data.change.change_id
                  ? { ...c, payload: { ...c.payload, change: data.change } }
                  : c
              );
            } else if (evType === "error") {
              last.text = (last.text || "") + `\nError: ${data.message}`;
            }
            copy[copy.length - 1] = last;
            return copy;
          });
        }
      }
    } catch (err) {
      setTurns((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = { role: "assistant", text: `Error de conexión: ${err.message}`, cards: [] };
        return copy;
      });
    } finally {
      setLoading(false);
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleChangeAction = async (changeId, action) => {
    if (!sessionId) return;
    const res = await fetch("/api/merchant-change", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Session-Id": sessionId },
      body: JSON.stringify({ sessionId, change_id: changeId, action }),
    });
    const data = await res.json();
    if (data.change) {
      setTurns((prev) =>
        prev.map((t) => ({
          ...t,
          cards: (t.cards || []).map((c) =>
            c.component === "change_preview" && c.payload?.change?.change_id === data.change.change_id
              ? { ...c, payload: { ...c.payload, change: data.change } }
              : c
          ),
        }))
      );
    }
  };

  return (
    <div className="flex h-[540px] flex-col rounded-2xl border border-stone-200 bg-stone-50 shadow-sm">
      <div className="flex items-center gap-2 border-b border-stone-200 bg-white px-4 py-3 rounded-t-2xl">
        <Sparkles className="h-4 w-4 text-amber-700" />
        <h3 className="text-sm font-semibold text-stone-900">
          {title || (role === "shopping" ? "Asistente de Menú — Proyecto Café" : "Asistente Operativo — Proyecto Café")}
        </h3>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {turns.map((t, idx) => (
          <div key={idx} className={`flex flex-col ${t.role === "user" ? "items-end" : "items-start"}`}>
            {t.text && (
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm ${
                  t.role === "user" ? "bg-amber-800 text-white" : "bg-white text-stone-800 border border-stone-200"
                }`}
              >
                {t.text}
              </div>
            )}
            {(t.cards || []).map((c, cIdx) => (
              <div key={cIdx} className="w-full max-w-[95%]">
                <CommerceCard
                  component={c.component}
                  payload={c.payload}
                  onSuggestionClick={(s) => sendMessage(s)}
                  onChangeAction={handleChangeAction}
                />
              </div>
            ))}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2 border-t border-stone-200 bg-white p-3 rounded-b-2xl"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={role === "shopping" ? "Pregunta por cafés, desayunos o precios..." : "Pregunta por ventas, stock bajo o cambios..."}
          className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center justify-center rounded-lg bg-amber-800 p-2 text-white hover:bg-amber-900 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
