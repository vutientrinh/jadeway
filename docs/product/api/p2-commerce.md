# P2 commerce API contract (Lead decision 2026-11-05)

Mock-first (MSW); be-dev implements the same shapes later. Base `/api`. Errors: ProblemDetail with
`fieldErrors`. Lists: `PageResponse<T>` (`content, page, size, totalElements, totalPages`).
Money: whole-VND decimal strings (`"1790000"`). Times: ISO-8601 UTC. Ids: UUID strings;
human numbers: `orderNumber` like `ORD-260511-0042` (parent) and `ORD-260511-0042-A` (seller order).
All money POSTs take `Idempotency-Key`.

## Shared types (TypeScript names to use in `src/features/commerce/types.ts`)

```ts
type Money = string;
type SellerRef = { id: string; slug: string; name: string; location: string; rating: string };
type ProductSummary = { id; slug; name; imageUrl; price: Money; compareAtPrice?: Money;
  rating: string; ratingCount: number; soldCount: number; seller: SellerRef; inStock: boolean };
type Variant = { id; sku; options: Record<string,string>; price: Money; compareAtPrice?: Money;
  stock: number; weightGrams: number };
type ProductDetail = ProductSummary & { description: string; images: string[];
  attributes: {name: string; value: string}[]; options: {name: string; values: string[]}[];
  variants: Variant[]; category: {slug; name}; status: 'DRAFT'|'PENDING_REVIEW'|'LIVE'|'REJECTED'|'HIDDEN';
  video?: {url: string; posterUrl: string; durationSeconds: number} };
// video (G15, Lead 2026-12-10): at most ONE per product, mp4 H.264/AAC, ≤ 60 s, ≤ 50 MB, no transcoding;
// posterUrl = the first image. Screens: S-04 editor (video slot), W-13 / M-13 PDP (the first gallery item
// plays), A-13 moderation (play before approve). Uploads: api-contract item 14.
type SellerOrderStatus = 'PENDING_PAYMENT'|'PAID'|'CONFIRMED'|'PACKED'|'SHIPPED'|'DELIVERED'
  |'COMPLETED'|'CANCELLED'|'RETURN_REQUESTED'|'RETURNED'|'REFUNDED'|'DELIVERY_FAILED';
type PaymentIntentStatus = 'CREATED'|'PROCESSING'|'REQUIRES_ACTION'|'SUCCEEDED'|'FAILED'|'EXPIRED'|'CANCELLED';
```
Images in mock: generated inline SVG data URIs (no external hosts).

## Catalog (public, no auth)
- `GET /catalog/categories` → `[{id, slug, name, parentId, iconName}]` (2 levels)
- `GET /catalog/products?q=&category=&minPrice=&maxPrice=&minRating=&sellerSlug=&sort=relevance|newest|price_asc|price_desc|best_selling&page=&size=`
  → `PageResponse<ProductSummary>`
- `GET /catalog/products/{slug}` → `ProductDetail` (LIVE only; 404 otherwise)
- `GET /catalog/sellers/{slug}` → `{...SellerRef, description, logoUrl, bannerUrl, productCount, joinedAt, responseRate}`
- `GET /catalog/home` → `{banners:[{id,title,subtitle,href,imageUrl}], deals: ProductSummary[], recommended: ProductSummary[], categories}`

## Cart (shopper)
- `GET /cart` → `{groups:[{seller: SellerRef, items:[{id, variantId, productSlug, name, variantLabel,
  imageUrl, unitPrice, quantity, stock, selected, available, priceChangedFrom?: Money}]}],
  selectedCount, selectedSubtotal}`
- `POST /cart/items {variantId, quantity}` → cart · `PATCH /cart/items/{id} {quantity?, selected?}` → cart ·
  `DELETE /cart/items/{id}` → cart. Quantity > stock → 422.

## Checkout (shopper) — saga per `docs/product/flows-and-events.md` F3
- `POST /checkout/quote {cartItemIds, addressId, shippingOptionIds?: Record<sellerId,string>, voucherCode?}`
  → `{groups:[{seller, items, subtotal, shippingOptions:[{id, name, fee, etaDays}],
  selectedShippingOptionId, shippingFee}], itemsTotal, shippingTotal, discount, total,
  walletAvailable, warnings: string[]}`
- `POST /checkout {cartItemIds, addressId, shippingOptionIds, paymentMethod:'WALLET'|'VIETQR', notes?: Record<sellerId,string>}`
  → `{parentOrderId, orderNumber, sellerOrders:[{id, orderNumber, seller, total}], paymentIntent}`
  Mock: reserves stock for 15 min, creates PENDING_PAYMENT orders, removes items from cart.
- `paymentIntent = {id, method, status, amount, expiresAt, reference?, qrPayload?, otpRequired?, otpId?, failureReason?}`
- `GET /payment-intents/{id}` · `POST /payment-intents/{id}/confirm {otpId, code}` (wallet OTP when
  amount > 2,000,000) · `POST /payment-intents/{id}/cancel`
- Dev-only: `POST /dev/payment-intents/{id}/simulate {outcome:'SUCCEEDED'|'FAILED'}` (until VietQR is
  wired to bank-sim in TASK-017).
- On SUCCEEDED: seller orders → PAID. On FAILED: orders stay PENDING_PAYMENT (see Addendum B). On EXPIRED or an explicit cancel: orders CANCELLED, stock released.
- Wallet charging goes through a **payment port** (`src/mocks/commerce/paymentPort.ts`:
  `charge(userId, amount, refs) → {ok} | {ok:false, reason}`); a fake implementation is used until
  TASK-017 connects it to the banking ledger (Dr 2010 shopper wallet / Cr 2030 escrow).

## Shopper orders
- `GET /me/orders?tab=TO_PAY|TO_SHIP|SHIPPING|DELIVERED|RETURNS|CANCELLED&page=` →
  `PageResponse<{id, orderNumber, parentOrderId, seller, status, itemsPreview:[{name, imageUrl,
  variantLabel, quantity}], itemCount, total, createdAt, actions: ('PAY'|'CANCEL'|'CONFIRM_RECEIVED'|'RETURN'|'TRACK')[]}>`
- `GET /me/orders/{id}` → summary + `items[{name, variantLabel, imageUrl, unitPrice, quantity, lineTotal}],
  shippingAddress, shippingFee, discount, total, payment{intentId, method, status, paidAt?},
  timeline[{status, at, note?}], shipment?{carrier, trackingNo, events[{status, at, location}]}`
- `POST /me/orders/{id}/cancel {reason}` (before SHIPPED) · `POST /me/orders/{id}/confirm-received` (records `receivedConfirmedAt`; COMPLETED only by the daily job after the return window, G12)
- Tab mapping: TO_PAY=PENDING_PAYMENT, TO_SHIP=PAID|CONFIRMED|PACKED, SHIPPING=SHIPPED,
  DELIVERED=DELIVERED|COMPLETED, RETURNS=RETURN_REQUESTED|RETURNED|REFUNDED, CANCELLED=CANCELLED.

## Seller portal (role `SELLER_OWNER` / `SELLER_STAFF`)
- `GET /seller/onboarding` · `PUT /seller/onboarding/{step}` (steps: `shop`, `owner`, `documents`,
  `bank`, `terms`) · `POST /seller/onboarding/submit` → `{status:'DRAFT'|'UNDER_REVIEW'|'APPROVED'|'REJECTED', rejectionReason?}`
  Dev-only `POST /dev/seller/onboarding/approve`.
- `GET /seller/dashboard` → `{toConfirm, toPack, readyToShip, revenueToday:{gross, net},
  revenue30d:{gross, net}, pendingEscrow, walletBalance, lowStockCount, cancelRate, lateShipRate,
  confirmDeadlines:[{orderId, orderNumber, dueAt}]}`
- `GET /seller/products?status=&q=&page=` → `PageResponse<ProductSummary & {status, variantCount, totalStock}>`
- `POST /seller/products` (draft) · `GET/PUT /seller/products/{id}` (ProductDetail editable fields) ·
  `POST /seller/products/{id}/submit|hide|unhide` (mock auto-approves review after 5 s)
- `GET /seller/inventory?q=&lowStock=` → rows `{variantId, sku, productName, variantLabel, onHand, reserved, available}` ·
  `POST /seller/inventory/{variantId}/adjust {delta, reason}` · `GET /seller/inventory/{variantId}/movements`
- `GET /seller/orders?status=TO_CONFIRM|TO_PACK|READY_TO_SHIP|SHIPPING|DELIVERED|CANCELLED|RETURNS&page=`
  · `GET /seller/orders/{id}` (incl. money breakdown `{gross, commission, vatOnCommission, net, escrowStatus}`, buyer masked)
  · `POST /seller/orders/{id}/confirm|reject {reason}|pack|handover` (handover creates shipment; carrier
  sim advances SHIPPED → DELIVERED in mock after 20 s)
- `GET/PUT /seller/settings` (shop profile, notification prefs)

## Seed data (mock)
3 approved sellers (e.g. "Saigon Gadget House" HCMC, "Hanoi Home & Living" HN, "Da Nang Outdoor"
DN), 1 seller in onboarding; 8 top categories with sub-categories; ~40 products with 1–6 variants,
realistic VND prices (39,000–24,990,000), some out of stock, some with compare-at price; ratings and
sold counts. Seller orders for the seeded shoppers (0900000001–3) in every status.

## Addendum A (Lead, 2026-11-05) — shapes left open
- **Address:** reuse the existing banking `Address` (`{id, recipient, phone, address, isDefault}`
  from `src/features/banking/types.ts`, endpoints `/me/addresses`). Orders store a snapshot:
  `shippingAddress: {recipient, phone, address}`. Mock checkout accepts any `addressId`; the commerce
  mock keeps its own default address per seeded shopper if it cannot read banking data.
- **Seller onboarding step payloads** (`PUT /seller/onboarding/{step}`), all fields strings unless noted:
  - `shop`: `{shopName, slug, description, location, contactPhone, contactEmail}`
  - `owner`: `{fullName, dateOfBirth, idNumber, idFrontImage, idBackImage}` (images = data URI or file name; mock stores names only)
  - `documents`: `{businessType: 'INDIVIDUAL'|'HOUSEHOLD'|'COMPANY', businessRegistrationNo?, taxCode?, documentNames: string[]}`
  - `bank`: `{bankName, accountNumber, accountHolder}` (holder must equal owner fullName, case/diacritics-insensitive → 422)
  - `terms`: `{acceptedCommissionPlan: 'STANDARD_5', acceptedAt}`
  - `GET /seller/onboarding` → `{status, currentStep, steps: {shop?, owner?, documents?, bank?, terms?}, rejectionReason?}`
- **Seller settings:** `{shopName, description, location, contactPhone, contactEmail, logoUrl?, bannerUrl?,
  notifications: {newOrder: boolean, lowStock: boolean, payout: boolean}}`
- **Seller product write (`POST/PUT /seller/products`)**: `{name, categorySlug, description, images: string[],
  attributes, options, variants: [{id?, sku, options, price, compareAtPrice?, stock, weightGrams}]}`
- Anything else unspecified: choose the obvious shape, keep it consistent with this file, and list it
  under "API / contract changes" in your report. That is **not** a blocker.

## Addendum B (Lead, 2026-11-05) — payment retry + admin marketplace
**Changes to the shopper contract (fe-dev-2 implements):**
- `PaymentIntent` gains `parentOrderId` and `orderNumber`. Shopper order summary/detail gains
  `paymentIntentId` (latest intent).
- Payment failure does **not** cancel the orders immediately: on FAILED/CANCELLED the seller orders
  stay `PENDING_PAYMENT` (stock stays reserved) until the reservation expires (15 min from checkout).
  New `POST /me/orders/{parentOrderId}/pay {paymentMethod}` → new `paymentIntent` for the same orders
  (409 if not PENDING_PAYMENT or reservation expired). On EXPIRED the orders are CANCELLED and stock released.
- Cart item: `available` = variant still exists and LIVE; separate `maxQuantity` (= current stock).

**Admin marketplace (staff roles ADMIN, SUPPORT, FINANCE; mock in `src/mocks/admin-marketplace/**`
reading/writing the commerce mock through `getDB()/saveDB()` and banking data read-only):**
- `GET /admin/customers?q=&kycTier=&page=` → `PageResponse<{id, fullName, phone, kycTier, status,
  walletBalance, ordersCount, totalSpent, createdAt}>`; `GET /admin/customers/{id}` → profile,
  addresses, wallet summary, recent wallet transactions (10), recent seller orders (10).
- `GET /admin/sellers?status=ONBOARDING|UNDER_REVIEW|APPROVED|REJECTED|SUSPENDED&q=&page=` → rows
  `{id, slug, name, status, ownerName, location, rating, productCount, gmv30d, commissionRatePercent, createdAt}`;
  `GET /admin/sellers/{id}` → row + onboarding steps data + recent orders + products summary;
  `POST /admin/sellers/{id}/approve | reject {reason} | suspend {reason} | reinstate`;
  `PUT /admin/sellers/{id}/commission {ratePercent}` (0–30, one decimal).
- `GET /admin/catalog/categories` (tree with `commissionRatePercent`, product counts);
  `POST /admin/catalog/categories {name, parentId?, commissionRatePercent}`; `PUT /admin/catalog/categories/{id}`.
- `GET /admin/catalog/moderation?status=PENDING_REVIEW|REJECTED&page=` → products with seller;
  `POST /admin/catalog/products/{id}/approve | reject {reason}`.
- `GET /admin/marketplace-orders?status=&sellerSlug=&paymentMethod=&from=&to=&q=&slaBreached=&page=`
  → seller-order rows `{id, orderNumber, parentOrderNumber, seller, customer{name, phone}, status, total,
  paymentMethod, createdAt, slaBreached}`; `GET /admin/marketplace-orders/{id}` → detail + `sagaEvents:
  [{type, service: 'commerce'|'payment'|'bank-sim'|'carrier', at, correlationId, summary}]` (derived from
  order timeline, payment intent and shipment), payment intent, shipment;
  `POST /admin/marketplace-orders/{id}/cancel {reason}` (before SHIPPED; refunds via payment port).
- All admin mutations write an audit entry (append to an `adminAudit` list in the admin-marketplace mock;
  fe-dev merges it into `/admin/audit-logs` later).
