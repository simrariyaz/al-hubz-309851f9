# Al Hubz service setup

## How it works
Customer and staff pages call server functions only. The server calls two n8n workflows with `POST { "action": ... }`; Google Sheets is the only order store. Nothing is seeded, cached to disk or kept in browser storage.

| Secret | Used for |
| --- | --- |
| `N8N_ORDER_WEBHOOK_URL` | Customer API: `create_order`, `track_order` |
| `N8N_ADMIN_API_URL` | Admin API: `get_orders`, `update_order`, `get_analytics` |
| `N8N_ADMIN_API_KEY` | Sent as `x-alhubz-admin-key`, server-side, on Admin API calls only |
| `AL_HUBZ_ADMIN_PASSWORD` | Staff sign-in (username `admin`) |
| `AL_HUBZ_SESSION_SECRET` | Encrypts the 4-hour HttpOnly staff session; rotate to sign everyone out |

## Responses observed from the live workflows (13 Dec 2026)
- `create_order` → `{success, order_id, status, message}`.
- `track_order` → `{success, order_id, customer_name, status, total_amount}`; a wrong ID or phone gives `{success:false, message}`. Items and dates are not returned, so the tracking page shows status and total only.
- `get_orders` → a raw array of sheet rows keyed by column title (`Order ID`, `Created At`, …, plus `row_number`). Phone numbers arrive as numbers; dates arrive either as ISO or as `YYYY-MM-DD HH:mm:ss` (read as Indian time).
- `update_order` → `{success, message, order_id, status}`; unknown ID gives `{success:false}`.
- `get_analytics` → `{total_orders, total_revenue, average_order_value, status_counts, popular_products}` (all-time only).
- Admin API without the key → HTTP 403. Admin actions sent to the Customer API → empty reply.

## Changes needed inside n8n (cannot be made from this project)
1. **Keep item quantities.** The website sends `items_json` as `[{"item_id","name","price","qty"}]`, but the Customer workflow writes only comma-separated dish names to the *Items JSON* column. Write the received `items_json` string unchanged. Until then, dish quantities, dish sales and rankings exclude those orders (the analytics page says how many).
2. **Refuse duplicate Order IDs.** `create_order` appends a row every time; the sheet already holds repeated IDs and rows with no ID. Look up the Order ID first and return the existing order instead of appending. The website already guards against double taps and checks for a saved order before any retry.
3. **Update exactly one row.** With repeated IDs it is unclear which row `update_order` changes. Fixing point 2 and cleaning the test rows resolves this.
4. **Optional:** have `get_analytics` skip Cancelled orders and accept a date range. Its product counts currently differ from the sheet rows, so the dashboard shows it separately as "Summary from the restaurant service".
5. **Optional:** return 4xx for an unknown action on the Customer API instead of an empty 200.

## Before launch
- Delete the test rows (`AHZ-TEST-…`, rows without an ID, and the two "Website Test" orders, now Cancelled).
- Change the initial admin password in Project Settings → Secrets, then rotate the session secret.
- Sign-in has no attempt limiter; use a long password.
- Add approved restaurant address, phone, opening hours and confirm menu prices with the owner.
- Publish, then create table QR codes pointing at the published address.

## Behaviour notes
- Admin orders refresh every 15 seconds while the tab is visible, plus a manual Refresh. Tracking refreshes every 30 seconds until Completed or Cancelled.
- Revenue, averages, dish and customer figures exclude Cancelled orders and rows with a blank total; order counts include them.
- The cart lives in memory: it survives navigation, not a full reload, and is cleared only after a confirmed order.
