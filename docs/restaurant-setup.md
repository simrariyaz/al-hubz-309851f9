# Al Hubz service setup

## Current state
The customer menu, cart, checkout and tracking screens are implemented. Admin sign-in uses a server-side password secret and an encrypted, HttpOnly, SameSite session. Orders and analytics are never seeded or faked. n8n was not connected, so live order creation, retrieval, tracking, status changes and analytics cannot yet be verified.

Lovable Cloud is enabled for secure server-side features; Google Sheets remains the sole order source. No order table is created in Cloud.

## Required settings
- `AL_HUBZ_ADMIN_PASSWORD`: initial supplied password is stored securely. Change it through Project Settings → Secrets before publishing. There is no public registration.
- `AL_HUBZ_SESSION_SECRET`: generated securely; rotate it to invalidate all staff sessions.
- `AL_HUBZ_N8N_WEBHOOK_BASE_URL`: your n8n Cloud production webhook base, ending in `/webhook`, without an endpoint name.
- `AL_HUBZ_WEBHOOK_SECRET`: a strong shared value, also configured as Header Auth (`X-Al-Hubz-Secret`) on **every** n8n webhook. Never expose these workflows without authentication.
- Alternatively link the n8n App connection. The website then uses the n8n gateway and connection credentials. Webhook Header Auth still requires the shared secret above: n8n API credentials do not authenticate webhooks.

## Spreadsheet
Create **Al Hubz — Restaurant Orders** with an **Orders** sheet:
`Order ID | Created At | Customer Name | Phone Number | Items JSON | Subtotal | Total Amount | Order Status | Special Instructions | Last Updated`
Each order occupies one row. Preserve phone numbers as plain text. Items JSON is an array of `{id,name,unit_price,quantity}`. ISO timestamps must include timezone.

## Five production workflows
Use Webhook → processing → Google Sheets → Respond to Webhook. All workflows require shared Header Auth; only the app server knows it. Bind the same spreadsheet to every Google Sheets node. Workflow and sheet IDs must come from your own n8n instance, never invented.

### POST al-hubz-create-order
1. Validate `order_id`, customer name, 10-digit Indian phone, item IDs, integer quantities and totals against the catalogue. Set initial status `Order Placed`.
2. Search by Order ID first. Repeated requests with identical payload return the existing record; conflicting payloads return 409. Configure concurrency/serialization for this workflow so concurrent retries cannot append duplicate rows; Google Sheets has no unique constraint.
3. Append the row with Created At and Last Updated. Return success **after** the append completes.
4. Return `{success:true,order_id,status:"Order Placed"}`. Failure returns non-2xx and `{success:false,message}`.

### GET al-hubz-get-orders
Read rows and normalize to `{success:true,orders:[order]}`. `order` fields are `order_id`, `created_at`, `customer_name`, `phone_number`, parsed `items`, numeric `subtotal`, numeric `total_amount`, `status`, `special_instructions`, `last_updated`. Return the full dataset or implement and wire pagination before the sheet exceeds response limits. App-side filtering/search uses these real rows.

### POST al-hubz-update-order
Receive `{order_id,status}`. Validate status against Order Placed, Order Confirmed, Preparing, Almost Ready, Ready, Completed, Cancelled. Find and update **the existing row**, never append. Set Last Updated. Return `{success:true,order_id,status}` only after the update is committed.

### POST al-hubz-track-order
Receive `{order_id,phone_number}`. Match **both** exactly. Return `{success:true,order}` with only that customer's record. Use the same normalized order shape as above. Return 404 for no match; never return all orders. The app checks the ID and phone again before displaying anything.

### GET al-hubz-analytics
Read actual rows, filter dates in Asia/Kolkata and aggregate sales, orders, products and customers. Return `{success:true,metrics}`. This workflow remains to be provisioned; the current analytics screen calculates from the same verified order records returned by get-orders, avoiding a second spreadsheet read. Cancelled orders are excluded from revenue, AOV and product/customer sales; total order counts include cancellation.

## Reliability and launch checklist
- Publish all five workflows only when configured and requested. Production `/webhook/` URLs are required, not editor `/webhook-test/` URLs.
- Confirm create, list, track and update operate on the same spreadsheet and preserve a single row per Order ID.
- Add provider-side spam/brute-force protection before launch; custom password sign-in currently has no persistent attempt limiter.
- Change the initial admin password to a strong password. Rotate the session secret after changing credentials to end existing sessions.
- Test a real order through checkout, confirm the saved row, track it, change status as staff, and refresh tracking. Tests without these connections cannot establish live end-to-end success.
- Add approved restaurant address, phone and opening hours; none were supplied, so none are invented.
- Add approved beverage photos/menu and confirm all sample dish prices with the owner.
- Generate table QR codes only after publishing, pointing to the final public URL with `/#menu`. No preview QR is generated.
- Cart is intentionally in memory, not an order database; it survives navigation but not a full reload.
- Refresh is on demand; no short polling loop consumes spreadsheet quota.
- Same-origin server functions use the framework's CSRF middleware. No browser credentialed cross-origin requests or permissive CORS are required.

## Verification completed
Unit tests cover empty-order rejection, customer/phone validation, unknown dishes, catalogue totals, valid/invalid statuses and real-record analytics. Browser checks must verify loaded photos, cart quantity totals, retained cart on missing connection and protected staff pages. Actual successful order/status flows remain blocked on the production services.
