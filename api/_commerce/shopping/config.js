// Ported from shopping-agent/core/shopping_agent/config.py (Apache-2.0)

export class ShoppingAgentConfig {
  constructor(overrides = {}) {
    this.brandName = "Proyecto Café";
    this.assistantName = "el asistente de Proyecto Café";
    this.brandVoice = "cálido, conciso y claro (responde en el idioma del cliente, español por defecto)";
    this.model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    this.maxTokens = 4096;
    this.currency = "COP";
    this.timezone = "America/Bogota";

    this.domainSearchNotes =
      "El catálogo proviene de la tabla Menu de Proyecto Café. Los precios están en COP. " +
      "Puedes filtrar por categoría usando GRUPO o SUB_GRUPO (ej. CAFE, BEBIDAS, TARDEO, DESAYUNOS, POSTRES).";

    this.enableCart = true;
    this.enableOrders = true;
    this.enablePolicies = true;
    this.enableFulfillment = true;
    this.enableDisclosures = false;

    this.maxQuantityPerItem = 24;
    this.maxCartLines = 100;
    this.maxSearchLimit = 12;

    this.policyIntentTerms = [
      "return", "refund", "policy", "policies", "warranty", "cancel", "fee",
      "devolución", "reembolso", "política", "políticas", "garantía", "cancelar", "domicilio", "horario",
    ];
    this.orderIntentTerms = [
      "order", "orders", "delivery", "tracking", "shipment",
      "pedido", "pedidos", "orden", "domicilio", "envío", "estado", "comanda",
    ];

    Object.assign(this, overrides);
  }
}
