// Ported from merchant-agent/core/merchant_agent/tools/registry.py (Apache-2.0)

export function buildMerchantTools(config) {
  const tools = [
    {
      name: "get_business_snapshot",
      description: "Get headline business metrics (sales, orders, AOV, tips, purchases) from Ventas & Compras.",
      input_schema: {
        type: "object",
        properties: { period: { type: "string" }, status: { type: "string" } },
      },
    },
    {
      name: "query_metrics",
      description: "Query a time series metric ('sales', 'orders', or 'purchases_spend').",
      input_schema: {
        type: "object",
        properties: {
          metric: { type: "string" },
          period: { type: "string" },
          status: { type: "string" },
        },
        required: ["metric"],
      },
    },
    {
      name: "search_listings",
      description: "Search menu listings in Proyecto Café.",
      input_schema: {
        type: "object",
        properties: { query: { type: "string" }, limit: { type: "integer" }, status: { type: "string" } },
        required: ["query"],
      },
    },
    {
      name: "get_listing",
      description: "Get full details for one menu listing.",
      input_schema: {
        type: "object",
        properties: { listing_id: { type: "string" } },
        required: ["listing_id"],
      },
    },
    {
      name: "present_metrics",
      description: "Display a grounded KPI metrics card using values returned in this session.",
      input_schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          picks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                metric: { type: "string" },
                value: { type: "number" },
                currency: { type: "string" },
              },
              required: ["label", "metric", "value"],
            },
          },
        },
        required: ["title", "picks"],
      },
    },
    {
      name: "present_digest",
      description: "Display an operational digest of low-stock alerts or issues seen in this session.",
      input_schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          summary: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                title: { type: "string" },
                severity: { type: "string" },
                detail: { type: "string" },
              },
              required: ["id", "title", "detail"],
            },
          },
        },
        required: ["title", "items"],
      },
    },
    {
      name: "present_suggestions",
      description: "Show quick-reply suggestion chips to the operator.",
      input_schema: {
        type: "object",
        properties: { suggestions: { type: "array", items: { type: "string" } } },
        required: ["suggestions"],
      },
    },
  ];

  if (config.enableInventory) {
    tools.push(
      {
        name: "get_inventory_alerts",
        description: "Get low-stock alerts derived from ItemsAlmacen.",
        input_schema: { type: "object", properties: { status: { type: "string" } } },
      },
      {
        name: "stage_inventory_action",
        description: "Stage a restock or stock adjustment proposal (does not mutate DB until approved).",
        input_schema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  item_id: { type: "string" },
                  name: { type: "string" },
                  action: { type: "string", enum: ["restock", "set"] },
                  quantity: { type: "number" },
                },
                required: ["item_id", "action", "quantity"],
              },
            },
            note: { type: "string" },
          },
          required: ["items"],
        },
      }
    );
  }

  if (config.enablePricing) {
    tools.push(
      {
        name: "get_pricing_context",
        description: "Get price, recipe cost, and margin for a menu listing.",
        input_schema: {
          type: "object",
          properties: { listing_id: { type: "string" } },
          required: ["listing_id"],
        },
      },
      {
        name: "stage_price_update",
        description: "Stage a price update proposal for menu listings (max 20% delta).",
        input_schema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  listing_id: { type: "string" },
                  title: { type: "string" },
                  new_price: { type: "number" },
                },
                required: ["listing_id", "new_price"],
              },
            },
            note: { type: "string" },
          },
          required: ["items"],
        },
      }
    );
  }

  if (config.enableListingEdits) {
    tools.push({
      name: "stage_listing_update",
      description: "Stage a title, description, or status edit for a menu listing.",
      input_schema: {
        type: "object",
        properties: {
          listing_id: { type: "string" },
          fields: {
            type: "object",
            properties: {
              title: { type: "string" },
              description: { type: "string" },
              status: { type: "string" },
            },
          },
          note: { type: "string" },
        },
        required: ["listing_id", "fields"],
      },
    });
  }

  // Change queue tools
  tools.push(
    {
      name: "get_pending_changes",
      description: "List all currently staged changes awaiting approval.",
      input_schema: { type: "object", properties: {} },
    },
    {
      name: "apply_change",
      description: "Apply a staged change ONLY if the host portal has marked it approved.",
      input_schema: {
        type: "object",
        properties: { change_id: { type: "string" } },
        required: ["change_id"],
      },
    },
    {
      name: "discard_change",
      description: "Discard a staged change.",
      input_schema: {
        type: "object",
        properties: { change_id: { type: "string" } },
        required: ["change_id"],
      },
    }
  );

  if (tools.length > 0) {
    tools[tools.length - 1].cache_control = { type: "ephemeral" };
  }
  return tools;
}
