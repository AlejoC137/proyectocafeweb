// Ported from merchant-agent/core/merchant_agent/backend.py & changes.py (Apache-2.0)
// Wired to Proyecto Café Supabase tables: Ventas, Compras, Menu, Recetas, ItemsAlmacen.

import crypto from "node:crypto";
import { getSupabaseServerClient } from "../common/supabaseServer.js";

export class ChangeNotApplicableError extends Error {}
export class GuardrailViolationError extends Error {}

function parseStockJson(raw) {
  if (!raw) return { minimo: 0, maximo: 0, actual: 0 };
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return { minimo: 0, maximo: 0, actual: 0 };
  }
}

function parseCostJson(raw) {
  if (!raw) return null;
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export class ProyectoCafeMerchantBackend {
  constructor() {
    this._changes = new Map();
  }

  async getBusinessSnapshot(session, period = "recent") {
    const supabase = getSupabaseServerClient();
    const [{ data: ventas, error: errV }, { data: compras, error: errC }] = await Promise.all([
      supabase.from("Ventas").select("_id,Date,Total_Ingreso,Tip,Pagado").limit(250),
      supabase.from("Compras").select("_id,Date,Valor,Categoria").limit(250),
    ]);
    if (errV) throw new Error(`Ventas query failed: ${errV.message}`);
    if (errC) throw new Error(`Compras query failed: ${errC.message}`);

    const totalSales = (ventas || []).reduce((s, v) => s + (Number(v.Total_Ingreso) || 0), 0);
    const totalTips = (ventas || []).reduce((s, v) => s + (Number(v.Tip) || 0), 0);
    const totalPurchases = (compras || []).reduce((s, c) => s + (Number(c.Valor) || 0), 0);
    const orderCount = (ventas || []).length;
    const aov = orderCount > 0 ? Math.round(totalSales / orderCount) : 0;

    return {
      period: period || "recent_250_records",
      currency: "COP",
      sales: totalSales,
      orders: orderCount,
      average_order_value: aov,
      tips: totalTips,
      purchases_spend: totalPurchases,
      traffic: null,
      conversion_rate: null,
      note: "Basado en los últimos registros de Ventas y Compras en Supabase. Tráfico y tasa de conversión no están disponibles (sin analytics web).",
    };
  }

  async queryMetrics(session, metric, period = "recent") {
    const supabase = getSupabaseServerClient();
    const m = String(metric || "sales").toLowerCase();

    if (m.includes("compra") || m.includes("spend") || m.includes("gasto")) {
      const { data, error } = await supabase.from("Compras").select("Date,Valor").limit(200);
      if (error) throw new Error(error.message);
      const byDate = new Map();
      for (const row of data || []) {
        const d = String(row.Date || "sin_fecha");
        byDate.set(d, (byDate.get(d) || 0) + (Number(row.Valor) || 0));
      }
      return {
        metric: "purchases_spend",
        period,
        currency: "COP",
        points: Array.from(byDate.entries()).slice(0, 30).map(([date, value]) => ({ date, value })),
      };
    }

    const { data, error } = await supabase.from("Ventas").select("Date,Total_Ingreso").limit(200);
    if (error) throw new Error(error.message);
    const byDate = new Map();
    for (const row of data || []) {
      const d = String(row.Date || "sin_fecha");
      byDate.set(d, (byDate.get(d) || 0) + (Number(row.Total_Ingreso) || 0));
    }
    return {
      metric: m.includes("order") || m.includes("pedido") ? "orders" : "sales",
      period,
      currency: "COP",
      points: Array.from(byDate.entries()).slice(0, 30).map(([date, value]) => ({ date, value })),
    };
  }

  async searchListings(session, query, limit = 8) {
    const supabase = getSupabaseServerClient();
    const qStr = String(query || "").trim();
    let q = supabase
      .from("Menu")
      .select("_id,NombreES,NombreEN,Precio,Estado,GRUPO,SUB_GRUPO,Receta")
      .limit(Math.min(Math.max(1, Number(limit) || 8), 15));

    if (qStr) {
      q = q.or(`NombreES.ilike.%${qStr}%,GRUPO.ilike.%${qStr}%,SUB_GRUPO.ilike.%${qStr}%`);
    }
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data || []).map((r) => ({
      listing_id: String(r._id),
      title: r.NombreES || r.NombreEN || "Sin nombre",
      price: r.Precio != null ? Number(r.Precio) : null,
      currency: "COP",
      status: r.Estado || "Activo",
      category: r.SUB_GRUPO || r.GRUPO || "GENERAL",
      recipe_id: r.Receta || null,
    }));
  }

  async getListing(session, listingId) {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase.from("Menu").select("*").eq("_id", listingId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    return {
      listing_id: String(data._id),
      title: data.NombreES || data.NombreEN || "Sin nombre",
      description: data.DescripcionMenuES || "",
      price: data.Precio != null ? Number(data.Precio) : null,
      currency: "COP",
      status: data.Estado || "Activo",
      category: data.SUB_GRUPO || data.GRUPO || "GENERAL",
      recipe_id: data.Receta || null,
    };
  }

  async getInventoryAlerts() {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("ItemsAlmacen")
      .select("_id,Nombre_del_producto,Area,UNIDADES,COSTO,STOCK,GRUPO")
      .limit(300);
    if (error) throw new Error(error.message);

    const alerts = [];
    for (const row of data || []) {
      const stock = parseStockJson(row.STOCK);
      const actual = Number(stock.actual) || 0;
      const minimo = Number(stock.minimo) || 0;
      if (minimo > 0 && actual <= minimo) {
        alerts.push({
          alert_id: `inv_${row._id}`,
          item_id: String(row._id),
          name: row.Nombre_del_producto || "Insumo",
          area: row.Area || "GENERAL",
          group: row.GRUPO || "GENERAL",
          units: row.UNIDADES || "un",
          current_stock: actual,
          min_stock: minimo,
          max_stock: Number(stock.maximo) || minimo * 2,
          severity: actual === 0 ? "critical" : "warning",
          kind: "low_stock",
        });
      }
    }
    return alerts.slice(0, 30);
  }

  async getOrderIssues() {
    return [];
  }

  async getPricingContext(session, listingId) {
    const listing = await this.getListing(session, listingId);
    if (!listing) return null;
    let unitCost = null;
    if (listing.recipe_id) {
      const supabase = getSupabaseServerClient();
      const { data: rec } = await supabase.from("Recetas").select("costo").eq("_id", listing.recipe_id).maybeSingle();
      const parsed = parseCostJson(rec?.costo);
      if (parsed?.vCMP != null) unitCost = Number(parsed.vCMP);
    }
    return {
      listing_id: listing.listing_id,
      title: listing.title,
      current_price: listing.price,
      currency: "COP",
      unit_cost: unitCost,
      margin_pct:
        listing.price && unitCost != null && listing.price > 0
          ? Number((((listing.price - unitCost) / listing.price) * 100).toFixed(1))
          : null,
    };
  }

  stageInventoryAction(session, items, note = null, config) {
    if (!items?.length) throw new GuardrailViolationError("Debes indicar al menos un insumo.");
    if (items.length > config.maxItemsPerChange) {
      throw new GuardrailViolationError(`Máximo ${config.maxItemsPerChange} ítems por cambio.`);
    }
    for (const it of items) {
      if (it.quantity != null && (it.quantity < 1 || it.quantity > config.maxRestockQuantity)) {
        throw new GuardrailViolationError(`La cantidad (${it.quantity}) excede el límite (${config.maxRestockQuantity}).`);
      }
    }
    const change = {
      change_id: `chg_${crypto.randomUUID().slice(0, 8)}`,
      kind: "inventory_action",
      status: "staged",
      operator_id: session.principalId || "staff",
      items,
      note,
      created_at: new Date().toISOString(),
    };
    this._changes.set(change.change_id, change);
    return change;
  }

  stagePriceUpdate(session, items, note = null, config, seenListings) {
    if (!items?.length) throw new GuardrailViolationError("Debes indicar al menos un producto.");
    for (const it of items) {
      const seen = seenListings[it.listing_id];
      if (seen?.price && it.new_price != null) {
        const deltaPct = Math.abs(((it.new_price - seen.price) / seen.price) * 100);
        if (deltaPct > config.maxPriceDeltaPct) {
          throw new GuardrailViolationError(
            `Cambio de precio (${deltaPct.toFixed(1)}%) supera el máximo permitido (${config.maxPriceDeltaPct}%).`
          );
        }
      }
    }
    const change = {
      change_id: `chg_${crypto.randomUUID().slice(0, 8)}`,
      kind: "price_update",
      status: "staged",
      operator_id: session.principalId || "staff",
      items,
      note,
      created_at: new Date().toISOString(),
    };
    this._changes.set(change.change_id, change);
    return change;
  }

  stageListingUpdate(session, listingId, fields, note = null, config) {
    for (const k of Object.keys(fields || {})) {
      if (config.protectedFields.includes(k) || config.listingUpdateBlockedFields.includes(k)) {
        throw new GuardrailViolationError(`El campo '${k}' está protegido y no se puede editar aquí.`);
      }
    }
    const change = {
      change_id: `chg_${crypto.randomUUID().slice(0, 8)}`,
      kind: "listing_update",
      status: "staged",
      operator_id: session.principalId || "staff",
      listing_id: listingId,
      fields,
      note,
      created_at: new Date().toISOString(),
    };
    this._changes.set(change.change_id, change);
    return change;
  }

  getPendingChanges() {
    return Array.from(this._changes.values()).filter((c) => c.status === "staged");
  }

  discardChange(changeId) {
    const chg = this._changes.get(changeId);
    if (!chg) throw new Error(`Cambio ${changeId} no encontrado.`);
    chg.status = "discarded";
    return chg;
  }

  async applyChange(session, changeId) {
    const chg = this._changes.get(changeId);
    if (!chg || chg.status !== "staged") {
      throw new Error(`El cambio ${changeId} no está en estado 'staged'.`);
    }
    const supabase = getSupabaseServerClient();

    if (chg.kind === "inventory_action") {
      for (const it of chg.items) {
        const { data: row, error: errRead } = await supabase
          .from("ItemsAlmacen")
          .select("_id,STOCK")
          .eq("_id", it.item_id)
          .maybeSingle();
        if (errRead) throw new Error(errRead.message);
        if (!row) continue;
        const stock = parseStockJson(row.STOCK);
        const current = Number(stock.actual) || 0;
        stock.actual = it.action === "set" ? Number(it.quantity) : current + Number(it.quantity || 0);
        const { error: errUpd } = await supabase
          .from("ItemsAlmacen")
          .update({ STOCK: JSON.stringify(stock), FECHA_ACT: new Date().toISOString().slice(0, 10) })
          .eq("_id", it.item_id);
        if (errUpd) throw new Error(errUpd.message);
      }
    } else if (chg.kind === "price_update") {
      for (const it of chg.items) {
        const { error } = await supabase.from("Menu").update({ Precio: Number(it.new_price) }).eq("_id", it.listing_id);
        if (error) throw new Error(error.message);
      }
    } else if (chg.kind === "listing_update") {
      const updateObj = {};
      if (chg.fields.title != null) updateObj.NombreES = chg.fields.title;
      if (chg.fields.description != null) updateObj.DescripcionMenuES = chg.fields.description;
      if (chg.fields.status != null) updateObj.Estado = chg.fields.status;
      if (Object.keys(updateObj).length > 0) {
        const { error } = await supabase.from("Menu").update(updateObj).eq("_id", chg.listing_id);
        if (error) throw new Error(error.message);
      }
    }

    chg.status = "applied";
    chg.applied_at = new Date().toISOString();
    return chg;
  }
}
