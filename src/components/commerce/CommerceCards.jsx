import React from "react";
import { Check, X, ShoppingBag, TrendingUp, AlertTriangle, BookOpen, Scale } from "lucide-react";

const formatCOP = (val) =>
  val == null ? "—" : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(val);

export function CommerceCard({ component, payload, onSuggestionClick, onChangeAction }) {
  switch (component) {
    case "products":
      return (
        <div className="my-2 rounded-xl border border-stone-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-800">
            <ShoppingBag className="h-4 w-4 text-amber-700" />
            <span>{payload.title || "Recomendados"}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(payload.items || []).map(({ product, reason }) => (
              <div key={product.product_id} className="rounded-lg border border-stone-100 bg-stone-50 p-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-stone-900">{product.name}</span>
                  <span className="shrink-0 font-bold text-amber-800">{formatCOP(product.price)}</span>
                </div>
                {product.category && <div className="mt-0.5 text-[11px] text-stone-500">{product.category}</div>}
                {reason && <p className="mt-1 text-stone-700">{reason}</p>}
              </div>
            ))}
          </div>
        </div>
      );

    case "comparison":
      return (
        <div className="my-2 rounded-xl border border-stone-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-800">
            <Scale className="h-4 w-4 text-amber-700" />
            <span>{payload.title || "Comparación"}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(payload.entries || []).map((e) => (
              <div key={e.product_id} className="rounded-lg border border-stone-100 bg-stone-50 p-2.5 text-xs">
                <div className="flex justify-between font-semibold text-stone-900">
                  <span>{e.product?.name}</span>
                  <span>{formatCOP(e.product?.price)}</span>
                </div>
                {e.best_for && <div className="mt-1 text-[11px] text-amber-800">Ideal para: {e.best_for}</div>}
                {e.pros?.length > 0 && <div className="mt-1 text-emerald-700">+ {e.pros.join(", ")}</div>}
                {e.cons?.length > 0 && <div className="mt-0.5 text-rose-700">- {e.cons.join(", ")}</div>}
              </div>
            ))}
          </div>
        </div>
      );

    case "guide":
      return (
        <div className="my-2 rounded-xl border border-stone-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-800">
            <BookOpen className="h-4 w-4 text-amber-700" />
            <span>{payload.title}</span>
          </div>
          <div className="space-y-2 text-xs text-stone-700">
            {(payload.sections || []).map((s, idx) => (
              <div key={idx}>
                <div className="font-semibold text-stone-900">{s.heading}</div>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      );

    case "checkout":
      return (
        <div className="my-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs shadow-sm">
          <div className="font-semibold text-amber-950">Resumen para Checkout</div>
          <div className="mt-1 space-y-1 text-stone-700">
            {(payload.cart?.items || []).map((i) => (
              <div key={i.product_id} className="flex justify-between">
                <span>
                  {i.name} x{i.quantity}
                </span>
                <span>{formatCOP((i.price || 0) * i.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between border-t border-amber-200 pt-2 font-bold text-stone-900">
            <span>Subtotal</span>
            <span>{formatCOP(payload.cart?.subtotal)}</span>
          </div>
          <div className="mt-2 text-[11px] text-amber-800">
            El pago y la comanda se completan en el flujo de caja de Proyecto Café.
          </div>
        </div>
      );

    case "metrics":
      return (
        <div className="my-2 rounded-xl border border-stone-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-800">
            <TrendingUp className="h-4 w-4 text-emerald-700" />
            <span>{payload.title}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(payload.picks || []).map((p, idx) => (
              <div key={idx} className="rounded-lg bg-stone-50 p-2 text-xs">
                <div className="text-stone-500">{p.label}</div>
                <div className="mt-0.5 text-sm font-bold text-stone-900">
                  {p.currency ? formatCOP(p.value) : p.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case "digest":
      return (
        <div className="my-2 rounded-xl border border-stone-200 bg-white p-3 shadow-sm">
          <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-stone-800">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span>{payload.title}</span>
          </div>
          {payload.summary && <p className="mb-2 text-xs text-stone-600">{payload.summary}</p>}
          <div className="space-y-1.5 text-xs">
            {(payload.items || []).map((it) => (
              <div key={it.id} className="rounded border border-stone-100 bg-stone-50 p-2">
                <div className="font-semibold text-stone-900">{it.title}</div>
                <div className="text-stone-600">{it.detail}</div>
              </div>
            ))}
          </div>
        </div>
      );

    case "change_preview": {
      const chg = payload.change;
      if (!chg) return null;
      const isStaged = chg.status === "staged";
      return (
        <div className="my-2 rounded-xl border border-amber-300 bg-amber-50/70 p-3 text-xs shadow-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-stone-900">
              Propuesta: {chg.kind} ({chg.change_id})
            </span>
            <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium uppercase text-stone-700">
              {chg.status}
            </span>
          </div>
          {chg.note && <p className="mt-1 text-stone-700">{chg.note}</p>}
          <pre className="mt-2 max-h-32 overflow-auto rounded bg-white p-2 text-[11px] text-stone-700">
            {JSON.stringify(chg.items || chg.fields, null, 2)}
          </pre>
          {isStaged && onChangeAction && (
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => onChangeAction(chg.change_id, "approve")}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <Check className="h-3.5 w-3.5" /> Aprobar y aplicar
              </button>
              <button
                type="button"
                onClick={() => onChangeAction(chg.change_id, "discard")}
                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
              >
                <X className="h-3.5 w-3.5" /> Descartar
              </button>
            </div>
          )}
        </div>
      );
    }

    case "suggestions":
      return (
        <div className="my-2 flex flex-wrap gap-1.5">
          {(payload.suggestions || []).map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSuggestionClick?.(s)}
              className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs text-stone-700 hover:bg-stone-100"
            >
              {s}
            </button>
          ))}
        </div>
      );

    default:
      return null;
  }
}
