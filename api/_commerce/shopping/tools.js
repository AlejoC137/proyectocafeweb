// Ported from shopping-agent/core/shopping_agent/tools/registry.py (Apache-2.0)

export function buildShoppingTools(config) {
  const tools = [
    {
      name: "search_products",
      description: "Search the Proyecto Café menu by keyword, category, or price range.",
      input_schema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search keywords (e.g. 'latte', 'desayuno', 'tarta')." },
          category: { type: "string", description: "Optional GRUPO or SUB_GRUPO filter." },
          min_price: { type: "number", description: "Optional minimum price in COP." },
          max_price: { type: "number", description: "Optional maximum price in COP." },
          limit: { type: "integer", description: "Max results (1-12).", default: 8 },
          status: { type: "string", description: "Short progress label for the user." },
        },
        required: ["query"],
      },
    },
    {
      name: "get_product_details",
      description: "Get full details for one menu product id returned in this session.",
      input_schema: {
        type: "object",
        properties: {
          product_id: { type: "string" },
          status: { type: "string" },
        },
        required: ["product_id"],
      },
    },
    {
      name: "present_products",
      description: "Display a curated carousel/grid of menu products seen in this session.",
      input_schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          picks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                product_id: { type: "string" },
                reason: { type: "string" },
              },
              required: ["product_id", "reason"],
            },
          },
        },
        required: ["picks"],
      },
    },
    {
      name: "present_comparison",
      description: "Display a side-by-side comparison table of 2-4 products seen in this session.",
      input_schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          dimensions: { type: "array", items: { type: "string" } },
          recommended_product_id: { type: "string" },
          entries: {
            type: "array",
            items: {
              type: "object",
              properties: {
                product_id: { type: "string" },
                pros: { type: "array", items: { type: "string" } },
                cons: { type: "array", items: { type: "string" } },
                best_for: { type: "string" },
              },
              required: ["product_id"],
            },
          },
        },
        required: ["entries"],
      },
    },
    {
      name: "present_guide",
      description: "Display a structured guide or recommendation breakdown.",
      input_schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          sections: {
            type: "array",
            items: {
              type: "object",
              properties: {
                heading: { type: "string" },
                body: { type: "string" },
              },
              required: ["heading", "body"],
            },
          },
        },
        required: ["title", "sections"],
      },
    },
    {
      name: "present_suggestions",
      description: "Show quick-reply suggestion chips to the customer.",
      input_schema: {
        type: "object",
        properties: {
          suggestions: { type: "array", items: { type: "string" } },
        },
        required: ["suggestions"],
      },
    },
  ];

  if (config.enableCart) {
    tools.push(
      {
        name: "get_cart",
        description: "Read the customer's current cart.",
        input_schema: { type: "object", properties: { status: { type: "string" } } },
      },
      {
        name: "add_to_cart",
        description: "Add a product seen in this session to the cart.",
        input_schema: {
          type: "object",
          properties: {
            product_id: { type: "string" },
            quantity: { type: "integer", minimum: 1 },
            status: { type: "string" },
          },
          required: ["product_id", "quantity"],
        },
      },
      {
        name: "update_cart_item",
        description: "Set quantity for a product already in the cart.",
        input_schema: {
          type: "object",
          properties: {
            product_id: { type: "string" },
            quantity: { type: "integer", minimum: 1 },
          },
          required: ["product_id", "quantity"],
        },
      },
      {
        name: "remove_from_cart",
        description: "Remove a product from the cart.",
        input_schema: {
          type: "object",
          properties: { product_id: { type: "string" } },
          required: ["product_id"],
        },
      },
      {
        name: "checkout",
        description: "Render the checkout card for the customer's current cart. Never places an order itself.",
        input_schema: {
          type: "object",
          properties: { note: { type: "string" } },
        },
      }
    );
  }

  if (config.enableOrders) {
    tools.push({
      name: "get_orders",
      description: "List the customer's recent orders.",
      input_schema: { type: "object", properties: { limit: { type: "integer" } } },
    });
  }

  if (config.enablePolicies) {
    tools.push({
      name: "search_policies",
      description: "Search store policies, hours, allergens, and delivery rules.",
      input_schema: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
      },
    });
  }

  // Mark the last tool with cache_control for prompt caching
  if (tools.length > 0) {
    tools[tools.length - 1].cache_control = { type: "ephemeral" };
  }
  return tools;
}
