# Al Hubz delivery
- [x] Customer menu, cart, validated checkout and genuine order confirmation
- [x] Orders saved to Google Sheets through the n8n Customer API (create_order, track_order)
- [x] Order tracking with progress timeline, refresh and automatic updates
- [x] Secure admin login/logout, order dashboard with 15-second auto refresh, search, status/date filters and status updates through the n8n Admin API
- [x] Analytics with charts for revenue, orders, dishes and customers from real rows, plus the n8n summary
- [x] Tested end to end against the live services (order, sheet row, tracking, status change, logout, no data without login)
- [ ] n8n: save the full item list (with quantities and prices) in the Items JSON column — blocked: can only be changed inside the n8n Customer workflow
- [ ] n8n: reject a second create_order with an existing Order ID, and remove duplicate/blank test rows — blocked: n8n workflow and spreadsheet are outside this project
- [ ] Change the initial admin password, then publish and generate table QR codes — blocked: needs the owner's new password and a published address
