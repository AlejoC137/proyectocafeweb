# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start Vite dev server with HMR
npm run build     # Production build (generates dist/stats.html for bundle analysis)
npm run lint      # ESLint
npm run preview   # Preview production build locally
```

## Architecture Overview

This is a **React + Vite SPA** for managing a café business. It is a Spanish-language internal tool.

### Core layers

- **`src/body/views/`** — Feature pages, organized by domain (e.g., `ventaCompra/`, `agenda/`, `inventario/`)
- **`src/body/components/`** — Shared components scoped to the app shell (sidebar, menu, print layouts)
- **`src/components/ui/`** — Base UI primitives (shadcn/ui-style, built on Radix UI + Tailwind)
- **`src/redux/`** — All state management (see below)
- **`src/config/supabaseClient.js`** — Supabase client singleton
- **`src/hooks/`** — Custom React hooks
- **`src/utils/`** — Utility functions and message templates

### Routing (App.jsx)

React Router v6 with `React.lazy()` + `Suspense` on every route for code splitting. Default route (`/`) is `StaffPortal`. Notable patterns:
- Parameterized detail routes: `/receta/:id`, `/item/:id`, `/evento/:id/:tab?`, `/staff-details/:cc`
- Optional date param: `/DiaResumen/:date?`

### State management (Redux)

The store (`src/redux/store.js`) is a hybrid:
- **`legacyReducer`** — older switch/case reducers, still used broadly
- **`employeeSlice`** — modern RTK slice for staff data

Async data fetching uses Redux Thunk with Supabase calls inside the thunk bodies. All domain action files follow the pattern `actions-<Domain>.js` (e.g., `actions-VentasCompras.js`, `actions-Proveedores.js`).

The store's serializable check middleware is customized to allow Supabase `Date` and `File` objects in state.

### Backend

- **Supabase** (PostgreSQL) is the primary database. The client is in `src/config/supabaseClient.js` and uses `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`.
- **OpenAI** is integrated for AI features (key: `OPENAI_API_KEY`).
- SQL migration/schema files live under `src/supaBaseRows/`.

### UI system

- **TailwindCSS 3** with a custom café-themed color palette (see `tailwind.config.js`)
- **shadcn/ui** components (Radix UI primitives), configured via `components.json`
- **Framer Motion** for animations; **Lucide React** for icons
- Path alias `@` → `./src` (configured in both `vite.config.js` and `jsconfig.json`)

### Build chunking

`vite.config.js` manually splits vendor chunks (`react-router`, `redux`, `radix-ui`, `framer-motion`, `supabase`, PDF libs, XLSX) for better caching. Production strips `console.log` and `debugger`.

## Environment variables

Copy `.env.example` and fill in:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
OPENAI_API_KEY=
GEMINI_API_KEY=
```

## Commerce agent decision record

- **Reference:** `C:\Users\Alejandro\Desktop\REA\commerce-agents-main` (Node.js ESM port into `api/commerce/`)
- **Roles:** Both `shopping-agent` (customer storefront) and `merchant-agent` (staff back-office portal)
- **Engine / Client:** Google Gemini API (`GEMINI_API_KEY` / `GOOGLE_API_KEY`) via `GeminiMessagesAdapter` (`api/commerce/common/geminiClient.js`) and Vercel serverless SSE routes (`api/shopping-chat.js`, `api/merchant-chat.js`, `api/merchant-change.js`), model `gemini-2.5-flash`
- **Identity & Context:** `X-Session-Id` header; guest principal for shopping, staff operator for merchant (TODO: bind Supabase Auth / Staff CC); timezone `America/Bogota`; currency `COP`
- **Sessions:** In-memory `SessionStore` with versioned compare-and-set (TODO: persist in Supabase `commerce_sessions` table for multi-instance Vercel)
- **Posture & UI:** Single store (`Proyecto Café`), `components` renderer mode in `src/components/commerce/` (Tailwind + shadcn/ui)
- **Shopping Backend (`ProyectoCafeStorefrontBackend`):**
  - Live: `search_products`, `get_product_details` (Supabase `Menu`)
  - Session-backed: `get_cart`, `add_to_cart`, `update_cart_item`, `remove_from_cart` (`checkout` handoff stubbed with TODO for `Comanda`/Rappi)
  - Stubs: `get_orders`, `get_order`, `search_policies` (returning unavailable with TODOs)
- **Merchant Backend (`ProyectoCafeMerchantBackend`):**
  - Live reads: `get_business_snapshot`, `query_metrics` (`Ventas`, `Compras`), `search_listings`, `get_listing`, `get_pricing_context` (`Menu`, `Recetas`), `get_inventory_alerts` (derived from `ItemsAlmacen`)
  - Live staged writes: `stage_inventory_action`, `stage_listing_update`, `stage_price_update`, `apply_change` (`ItemsAlmacen`, `Menu`)
  - Stubs: `get_order_issues` (empty list + `note`), `stage_promotion`, `stage_campaign` (`ChangeNotApplicable` until v2)
- **Merchant Approval:** `require_host_approval: true`, `approval_surface: "Portal approval button (Approve / Discard)"`, guardrails on max price delta (20%), max restock (500), and protected fields (`_id`, `currency`)
- **v1 Skills Index:**
  - Shopping indexed: `search-discovery`, `purchase-research` | `_staged`: `planning-goals`, `customer-care`, `memory-personalization`
  - Merchant indexed: `performance-insights`, `inventory-operations` | `_staged`: `catalog-listings`, `pricing-promotions`, `marketing-campaigns`
- **Lexicon & Domain Notes:** Spanish + English café vocabulary (`menú`, `café`, `bebida`, `postre`, `inventario`, `stock`, `ventas`, `margen`, `receta`); `domain_search_notes`: filter by `SUB_GRUPO` / `GRUPO` in `Menu` and `COP` prices.
