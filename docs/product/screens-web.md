# Web screens

Each screen: **ID · route · purpose · content · actions · states/rules · features**. Every list
screen has loading skeleton, empty (with action), no-results (clear filters) and error (retry)
states; filters/sort/page live in the URL; money via the shared formatter; statuses as icon +
label. Phase = first phase the screen is needed.

There are **four web apps** (one codebase can host them as separate route trees / builds):

| App | Users | Base path | Starts |
| --- | --- | --- | --- |
| Storefront + personal banking | Guest, shopper | `/` | P1 (wallet) / P2 (shop) |
| Seller portal | Seller owner, seller staff | `/seller` | P2 |
| Admin / ERP | Platform staff by role | `/admin` | P0 (today's `frontend/`) |
| Bank-sim console | Learner playing "the bank" | separate small app | P1 |

---

## A. Storefront + personal banking (shopper web)

### Auth
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| W-01 | `/register` | Phone, password (strength meter), accept terms | Submit → OTP screen; phone already used → inline error | IAM-01 |
| W-02 | `/verify-otp` | 6-digit OTP, countdown, resend | 5 wrong → lock 15 min; resend after 60 s | IAM-01, IAM-07 |
| W-03 | `/login` | Phone/email + password, "forgot password" | New device → OTP; lockout message with time left | IAM-02, IAM-09 |
| W-04 | `/forgot-password` | Phone → OTP → new password | | IAM-03 |

### Shopping
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| W-10 | `/` | Home: search bar, category strip, banners, deals, recommended products, recently viewed | Click product/category; guest allowed | CAT-06/07 |
| W-11 | `/search?q=&cat=` | Results grid/list, facets (category, price range, rating, seller location), sort | Add to cart from card; infinite scroll or pages | CAT-06 |
| W-12 | `/c/:slug` | Category page = search pre-filtered + sub-categories | | CAT-03/06 |
| W-13 | `/p/:slug` | Product detail: gallery, title, price, variant pickers, stock left, seller card, shipping estimate, description, specs, reviews | Choose variant → Add to cart / Buy now; out of stock → disabled + "notify me" | CAT-07, ORD-01 |
| W-14 | `/shop/:seller` | Seller shop: banner, rating, response time, products, categories | Follow shop (P7) | CAT-07 |
| W-15 | `/cart` | Items grouped by seller, qty stepper, per-item price & stock warnings, select items, subtotal | Remove, move to wishlist, checkout selected; price changed → banner | ORD-01 |
| W-16 | `/checkout` | Address (choose/add), per-seller block (items, shipping option + fee, note), voucher, payment method (Wallet with balance / VietQR / Card), order summary (items, shipping, discount, **total**) | Place order (idempotent); wallet insufficient → "Top up X" shortcut; reservation timer 15:00 | ORD-02/03, PAY-02/03/04 |
| W-17 | `/pay/:intentId` | Payment step: VietQR (QR + amount + reference + countdown), card 3DS OTP, wallet OTP | Poll/SSE until SUCCEEDED/FAILED/EXPIRED; retry another method on failure | PAY-02/03/04 |
| W-18 | `/orders/success/:orderId` | Confirmation: order number(s) per seller, total, next steps | View order, continue shopping | ORD-04 |
| W-19 | `/me/orders?status=` | My orders: tabs (To pay, To ship, Shipping, Delivered, Returns, Cancelled), seller-order cards | Pay now, cancel, track, confirm received, return, review | ORD-05/06 |
| W-20 | `/me/orders/:id` | Order detail: status timeline, items, shipping tracking, payment info, refund info, invoice | Cancel (before ship), request return (within window), contact seller | ORD-05, FUL-03, RET-01 |
| W-21 | `/me/returns/new?order=` | Return form: pick items/qty, reason, photos, refund destination | Submit → return detail | RET-01 |
| W-22 | `/me/returns/:id` | Return/dispute timeline, messages, outcome | Escalate to dispute | RET-01/03 |

### Wallet (personal banking)
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| W-30 | `/wallet` | Balance (available, held), KYC tier + limits used this month (progress bars), quick actions (Top up, Send, Request, Withdraw, My QR), recent transactions | Hide/show balance; tier 0 → "Verify to open wallet" | WAL-02, WAL-10 |
| W-31 | `/wallet/top-up` | Amount (presets 100k/200k/500k), method (VietQR / linked bank / card), fee 0, result preview | Create → W-32 | WAL-03/04 |
| W-32 | `/wallet/top-up/:id` | VietQR, reference, countdown, status live | Copy reference; open bank-sim link (dev); success → balance animates | WAL-03 |
| W-33 | `/wallet/send` | Step 1 recipient (phone/username/QR upload, recent contacts, shows recipient's masked name to confirm) → Step 2 amount + note (shows available and remaining limit) → Step 3 review → OTP if > 2M | Self-transfer blocked; over limit → inline error | WAL-07, IAM-07 |
| W-34 | `/wallet/receipt/:txId` | Transfer receipt: amount, from/to (masked), time, reference, status | Share / download image | WAL-15 |
| W-35 | `/wallet/request` | Request money from contact: amount, note; list of incoming/outgoing requests | Accept (→ send flow prefilled) / decline / cancel | WAL-14 |
| W-36 | `/wallet/withdraw` | Choose linked bank, amount, fee, ETA | OTP; name mismatch → blocked | WAL-09 |
| W-37 | `/wallet/banks` | Linked bank accounts list, link new (bank, account no., name check via bank-sim) | Unlink with OTP | WAL-08 |
| W-38 | `/wallet/statement` | Date range, type filter (top-up, payment, refund, transfer in/out, withdraw), running balance, totals in/out | Export CSV/PDF; row → transaction detail | WAL-05/06 |
| W-39 | `/wallet/tx/:id` | Transaction detail: status timeline, counterparty, reference, linked order | Report a problem | WAL-06 |
| W-40 | `/wallet/qr` | My QR (static: receive any amount; dynamic: fixed amount) | Download / share link | WAL-13 |

### Account
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| W-50 | `/me` | Profile, addresses | Edit, add address, default address | KYC-01 |
| W-51 | `/me/verify` | KYC wizard: tier 1 form → tier 2 eKYC (ID front/back upload, selfie, review status) | Pending / approved / rejected with reason + retry | KYC-02/03 |
| W-52 | `/me` (Profile tab) | Change password. No separate security page (user decision 2026-12-01); OTP method, devices list and login history are deferred | Change password; `/me/security` redirects to `/me` | IAM-06/07 |
| W-53 | `/me/notifications` | Notification center (orders, wallet, promotions) + preferences | Mark read, open target | NOT-01 |
| W-54 | `/help` | FAQ, contact support, open ticket on order/transaction | | RET-03 |

---

## B. Seller portal (`/seller`)

| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| S-01 | `/seller/onboarding` | Wizard: shop info → owner eKYC → business docs → bank account → commission terms → submit; status page while under review | Save draft per step | CAT-01 |
| S-02 | `/seller` | Dashboard: today's orders to confirm/ship, revenue (gross, net), pending escrow, wallet balance, low stock, performance (cancel rate, late ship rate) | Shortcuts to queues | STL-03 |
| S-03 | `/seller/products` | Product table: image, name, SKUs, price, stock, status (draft/pending/live/rejected), sales | Create, edit, duplicate, hide, bulk price/stock | CAT-04 |
| S-04 | `/seller/products/new`, `/:id` | Product editor: category & attributes, title, images, description, variants matrix (SKU, price, stock, weight), shipping, preview | Save draft / submit for review; validation per field | CAT-04 |
| S-05 | `/seller/inventory` | Stock per SKU: on-hand, reserved, available, movements log | Adjust with reason, import CSV | FUL-01 |
| S-06 | `/seller/orders?status=` | Order queue tabs: To confirm (24h SLA countdown), To pack, Ready to ship, Shipping, Delivered, Cancelled, Returns | Confirm/reject, print packing slip, hand over (creates shipment), bulk actions | ORD-07, FUL-03 |
| S-07 | `/seller/orders/:id` | Seller order detail: items, buyer (masked), address, timeline, shipment tracking, money breakdown (gross, commission, VAT, net, escrow status) | Same actions as queue | ORD-07, STL-03 |
| S-08 | `/seller/returns` | Return requests: reason, photos, deadline | Accept / reject with reason, confirm received | RET-02 |
| S-09 | `/seller/finance` | Seller wallet: available, pending escrow (by expected release date), settlements list, fees, withdrawals | Withdraw (OTP), download settlement report | STL-03/04, WAL-05 |
| S-10 | `/seller/finance/settlements/:id` | Settlement line: seller order, gross, commission, VAT, vouchers, net, journal reference | | STL-02 |
| S-11 | `/seller/invoices` | Commission e-invoices from platform | Download | ERP-06 |
| S-12 | `/seller/promotions` | Seller vouchers | Create, pause | PRM-01 |
| S-13 | `/seller/settings` | Shop profile, bank accounts, staff & permissions, notification prefs | Invite staff | IAM-04 |

---

## C. Admin / ERP (`/admin`) — menu grouped by department; RBAC hides what a role can't use

### Overview & customers
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| A-01 | `/admin` | Exec dashboard: GMV, orders, payment success rate, wallet float (total liabilities vs bank), new users, take rate, alerts count; period selector | Drill into each metric | ERP-08 |
| A-02 | `/admin/customers` | Customer list: name, phone, KYC tier, wallet balance, status, risk flag | Search, filter by tier/status | KYC-06 |
| A-03 | `/admin/customers/:id` | Customer 360: profile, KYC docs, wallet & limits, transactions, orders, devices, alerts, notes, audit | Lock/unlock account, freeze wallet (maker-checker), reset limits | KYC-06 |
| A-04 | `/admin/kyc` | KYC review queue: submitted date, sim score, watchlist hit | Open case: compare ID vs selfie, approve/reject with reason | KYC-04/05 |

### Marketplace
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| A-10 | `/admin/sellers` | Sellers list: status, rating, GMV, balance, violations | Approve, suspend, change commission plan | CAT-02, STL-06 |
| A-11 | `/admin/sellers/:id` | Seller 360: onboarding docs, products, orders, finance, payouts, cases | | CAT-02 |
| A-12 | `/admin/catalog/categories` | Category tree editor with attributes and commission rate | Drag/reorder, add attribute | CAT-03 |
| A-13 | `/admin/catalog/moderation` | Listings waiting review | Approve/reject with reason | CAT-05 |
| A-14 | `/admin/orders` | All orders (parent + seller), filters (status, seller, payment method, date), SLA breaches | Open, cancel with reason, force refund (maker-checker) | ORD-09 |
| A-15 | `/admin/orders/:id` | Order detail with full saga timeline (all events with correlationId), payments, shipments, returns | Re-drive stuck step | ORD-09, REC-03 |
| A-16 | `/admin/returns` | Returns and disputes queue | Decide dispute, refund / release | RET-03 |

### Payments & banking (finance ops)
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| A-20 | `/admin/payments` | Payment intents (today's Payments screen grows into this) with split view | Refund, view events | PAY-06, PAY-05 |
| A-21 | `/admin/wallets` | Wallet accounts: owner, type, balance, held, status | Freeze/unfreeze, view statement | WAL-11 |
| A-22 | `/admin/transfers` | Top-ups, P2P transfers, withdrawals with status and risk flags | Retry payout, reverse (maker-checker) | WAL-03/07/09 |
| A-23 | `/admin/ledger` | Ledger explorer: chart of accounts with balances, journal entries, "trace" a reference across entries; trial balance check (debits = credits) | Export | WAL-11 |
| A-24 | `/admin/ledger/adjustments` | Manual adjustment requests: maker creates, checker approves | Approve / reject | WAL-12 |
| A-25 | `/admin/settlements` | Escrow pending by release date, released settlements, commission earned | Run release job (dev) | STL-01/02 |
| A-26 | `/admin/payouts` | Payout requests: amount, seller, bank, status, approval needed | Approve / reject (maker-checker) | STL-05 |
| A-27 | `/admin/reconciliation` | Daily runs: matched %, breaks by type; break detail with candidate matches | Link, adjust, write-off (all audited) | REC-01/02 |

### Risk & compliance
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| A-30 | `/admin/risk/alerts` | Alerts: rule, subject, amount, score, status | Assign, open case | RSK-02/03 |
| A-31 | `/admin/risk/cases/:id` | Case: timeline of subject's activity, held transactions, notes | Release / reject held tx, freeze, close case | RSK-03 |
| A-32 | `/admin/risk/rules` | Rule list with thresholds and hit counts | Enable/disable, edit threshold (audited) | RSK-02 |
| A-33 | `/admin/audit` | Audit log: who, what, when, before/after diff | Filter, export | RSK-01 |

### ERP — inventory, purchasing, accounting, HR
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| A-40 | `/admin/warehouses` | Warehouses, stock by warehouse, transfers | Create transfer | FUL-05 |
| A-41 | `/admin/inventory` | SKU stock (first-party + sellers), movements, low-stock | Adjust, stock count session | FUL-01/05/06 |
| A-42 | `/admin/suppliers` | Supplier list and detail (contacts, bank, terms) | CRUD | ERP-01 |
| A-43 | `/admin/purchase-orders` | PO list by status; PO editor (supplier, lines, expected date, total) | Submit, approve, send, receive (goods receipt per line), close | ERP-02 |
| A-44 | `/admin/ap` | Supplier invoices, 3-way match status, payments | Match, pay via bank-sim | ERP-03 |
| A-45 | `/admin/accounting/journals` | GL journals auto-posted from events + manual journals | Post manual (maker-checker) | ERP-04 |
| A-46 | `/admin/accounting/reports` | Trial balance, P&L, balance sheet, VAT report, by period | Close period, export | ERP-05 |
| A-47 | `/admin/invoices` | E-invoices (sim) issued: commission, first-party sales | Re-issue, cancel with reason | ERP-06 |
| A-48 | `/admin/staff` | Staff, departments, roles; role editor (permission matrix) | Invite, deactivate, assign role | ERP-07, IAM-04/05 |

### Platform & operations
| ID | Route | Purpose / content | Actions & rules | Features |
| --- | --- | --- | --- | --- |
| A-50 | `/admin/settings` | Config: KYC limits, fees, commission defaults, TTLs, OTP thresholds, return window | Edit (audited, some maker-checker) | RSK-04 |
| A-51 | `/admin/notifications` | Templates (email/SMS/push), sent log (sim outbox) | Edit template, resend | NOT-02/03 |
| A-52 | `/admin/events` | Event monitor (today's screen grows): outbox, topics, consumer lag, retry/DLT messages | Replay DLT message, view payload | REC-03 |
| A-53 | `/admin/promotions` | Platform vouchers, flash sales | Create, schedule | PRM-01/02 |

---

## D. Bank-sim console (separate small app)

| ID | Purpose / content | Actions | Features |
| --- | --- | --- | --- |
| B-01 | Bank customers & accounts (pre-seeded, one per test user) with balances | Create account, deposit "cash" | SIM-01 |
| B-02 | Make a transfer: to VietQR reference (top-up / checkout) or any account | Pay → emits event to platform | SIM-01, WAL-03, PAY-03 |
| B-03 | Card simulator: test cards (success, decline, insufficient, 3DS), 3DS challenge page | Approve/decline challenge | SIM-03 |
| B-04 | Incoming payouts from platform | Accept / reject | SIM-02 |
| B-05 | Statements & settlement files per day | Publish statement now | SIM-02, REC-01 |
| B-06 | Failure injection panel: delay N s, decline %, timeout, duplicate callback, out-of-order | Toggle per scenario | SIM-04 |
