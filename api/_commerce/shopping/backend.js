// Ported from shopping-agent/core/shopping_agent/backend.py (Apache-2.0)
// Wired to Proyecto Café Supabase `Menu` table + session-backed cart.

import { getSupabaseServerClient } from "../common/supabaseServer.js";

export class NotOfferedError extends Error {}
export class UnavailableError extends Error {}
export class TemporarilyUnavailableError extends Error {}

function mapMenuRowToProduct(row) {
  return {
    product_id: String(row._id),
    name: row.NombreES || row.NombreEN || "Producto sin nombre",
    name_en: row.NombreEN || null,
    price: row.Precio != null ? Number(row.Precio) : null,
    currency: "COP",
    description: row.DescripcionMenuES || row.DescripcionMenuEN || "",
    category: row.SUB_GRUPO || row.GRUPO || "GENERAL",
    group: row.GRUPO || null,
    sub_group: row.SUB_GRUPO || null,
    in_stock: String(row.Estado || "Activo").toLowerCase() === "activo",
    image_url: row.Foto || null,
    attributes: {
      tipo: row.TipoES || null,
      subtipo: row.SubTipoES || null,
      dieta: row.DietaES || null,
      cuidado: row.CuidadoES || null,
    },
  };
}

export class ProyectoCafeStorefrontBackend {
  constructor() {
    this._carts = new Map();
  }

  _getOrCreateCart(sessionId) {
    if (!this._carts.has(sessionId)) {
      this._carts.set(sessionId, { items: [], currency: "COP", subtotal: 0 });
    }
    return this._carts.get(sessionId);
  }

  _recomputeCart(cart) {
    cart.subtotal = cart.items.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
    return {
      items: cart.items.map((i) => ({ ...i })),
      currency: cart.currency,
      subtotal: cart.subtotal,
      item_count: cart.items.reduce((sum, i) => sum + i.quantity, 0),
    };
  }

  async searchProducts(session, query, filters = null, limit = 8) {
    const supabase = getSupabaseServerClient();
    const clampedLimit = Math.min(Math.max(1, Number(limit) || 8), 12);

    let q = supabase
      .from("Menu")
      .select("_id,NombreES,NombreEN,Precio,DescripcionMenuES,DescripcionMenuEN,TipoES,SubTipoES,DietaES,CuidadoES,Estado,Foto,GRUPO,SUB_GRUPO")
      .eq("Estado", "Activo");

    if (filters?.category) {
      const cat = String(filters.category).trim();
      q = q.or(`GRUPO.ilike.%${cat}%,SUB_GRUPO.ilike.%${cat}%`);
    }

    const terms = String(query || "").trim();
    if (terms) {
      q = q.or(`NombreES.ilike.%${terms}%,NombreEN.ilike.%${terms}%,DescripcionMenuES.ilike.%${terms}%,GRUPO.ilike.%${terms}%,SUB_GRUPO.ilike.%${terms}%`);
    }

    if (filters?.max_price != null) {
      q = q.lte("Precio", Number(filters.max_price));
    }
    if (filters?.min_price != null) {
      q = q.gte("Precio", Number(filters.min_price));
    }

    const { data, error } = await q.limit(clampedLimit);
    if (error) throw new Error(`Supabase Menu search error: ${error.message}`);
    return (data || []).map(mapMenuRowToProduct);
  }

  async getProductDetails(session, productId) {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("Menu")
      .select("*")
      .eq("_id", productId)
      .maybeSingle();

    if (error) throw new Error(`Supabase Menu lookup error: ${error.message}`);
    if (!data) return null;
    return mapMenuRowToProduct(data);
  }

  async getCart(session) {
    const cart = this._getOrCreateCart(session.sessionId);
    return this._recomputeCart(cart);
  }

  async addToCart(session, productId, quantity, productRecord) {
    const cart = this._getOrCreateCart(session.sessionId);
    if (!productRecord?.in_stock) {
      throw new UnavailableError(`El producto ${productId} no está disponible en este momento.`);
    }
    const existing = cart.items.find((i) => i.product_id === productId);
    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.items.push({
        product_id: productId,
        name: productRecord.name,
        price: productRecord.price || 0,
        currency: "COP",
        quantity,
        image_url: productRecord.image_url || null,
      });
    }
    return this._recomputeCart(cart);
  }

  async updateCartItem(session, productId, quantity) {
    const cart = this._getOrCreateCart(session.sessionId);
    const existing = cart.items.find((i) => i.product_id === productId);
    if (existing) {
      existing.quantity = quantity;
    }
    return this._recomputeCart(cart);
  }

  async removeFromCart(session, productId) {
    const cart = this._getOrCreateCart(session.sessionId);
    cart.items = cart.items.filter((i) => i.product_id !== productId);
    return this._recomputeCart(cart);
  }

  async getPreferences() {
    return { dietary_notes: [], favorite_categories: [] };
  }

  async checkoutHandoff() {
    // TODO: Wire to Comanda creation or Rappi / payment link route
    return [];
  }

  async getOrders() {
    // TODO: Wire to customer order history in Ventas / Comanda once customer auth is added
    throw new TemporarilyUnavailableError("El historial de pedidos para clientes aún no está conectado.");
  }

  async getOrder() {
    // TODO: Wire to single order lookup in Ventas / Comanda
    throw new TemporarilyUnavailableError("La consulta de pedidos aún no está conectada.");
  }

  async searchPolicies() {
    // TODO: Wire to Proyecto Café FAQ / políticas (horarios, domicilios, alérgenos)
    throw new TemporarilyUnavailableError("Las políticas de la tienda aún no están conectadas.");
  }
}
