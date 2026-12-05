// Ported from merchant-agent/core/merchant_agent/config.py (Apache-2.0)

export class MerchantAgentConfig {
  constructor(overrides = {}) {
    this.brandName = "Proyecto Café";
    this.assistantName = "el asistente de operaciones de Proyecto Café";
    this.brandVoice = "directo, preciso y orientado a números (en español por defecto)";
    this.model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    this.maxTokens = 4096;
    this.currency = "COP";
    this.timezone = "America/Bogota";

    this.enableListingEdits = true;
    this.enableInventory = true;
    this.enablePricing = true;
    this.enableCampaigns = false; // Staged for v2

    // Guardrails
    this.maxItemsPerChange = 25;
    this.maxPriceDeltaPct = 20.0;
    this.maxRestockQuantity = 500;
    this.maxListingFieldChars = 2000;
    this.protectedFields = ["_id", "listing_id", "currency"];
    this.priceBearingFields = ["price", "Precio"];
    this.listingUpdateBlockedFields = ["price", "Precio", "stock", "STOCK"];

    // Host-enforced approval
    this.requireHostApproval = true;
    this.approvalSurface = "el botón Aprobar / Descartar del portal";
    this.stageShowsPreview = true;

    this.metricsIntentTerms = [
      "sales", "revenue", "orders", "margin", "profit", "cost",
      "ventas", "ingresos", "compras", "margen", "utilidad", "gastos", "ticket", "promedio",
    ];
    this.changeIntentTerms = [
      "price", "restock", "stock", "update", "pause",
      "precio", "reabastecer", "inventario", "stock", "actualizar", "pausar", "ajustar",
    ];

    Object.assign(this, overrides);
  }
}
