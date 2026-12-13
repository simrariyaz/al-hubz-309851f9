<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Restaurant architecture
- Keep cart state in a root React provider, not durable order storage; this preserves items through customer navigation without inventing saved orders.
- Keep the dish catalogue and price calculations in browser-safe shared modules; the server must recalculate totals from item IDs, never trust submitted prices.
- Use server functions with encrypted HttpOnly admin sessions and server-only secrets; every privileged function verifies the session independently of page guards.
- Route all real order operations through the two action-based n8n webhooks (customer and admin) to Google Sheets, via the single caller in `src/lib/restaurant.server.ts`; the admin key header is attached only there. Unavailable integrations must return explicit errors, never fabricated records or confirmations.
- Normalise raw sheet rows only in `src/lib/sheet-rows.ts`; blank cells stay null and non-JSON item text is kept as names, never parsed or given invented quantities.
- Read admin records through a shared TanStack Query cache; only the open orders dashboard polls (interval constant in `src/lib/orders-query.ts`, paused while the tab is hidden) because staff must see new orders without reloading.
- Derive all admin figures in `src/lib/analytics.ts` from real rows; the n8n analytics summary and its AI-written insights are displayed as reported, separately, never merged into computed figures. Each `get_analytics` read runs a paid model step in n8n, so it is fetched once per analytics visit and repeated only on an explicit user action.
