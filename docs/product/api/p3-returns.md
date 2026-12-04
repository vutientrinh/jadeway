# P3 returns and disputes API contract (Lead decision 2026-12-04)

Mock-first (MSW), same rules as `p2-commerce.md` (base `/api`, ProblemDetail errors, `PageResponse<T>`, whole-VND money strings,
ISO-8601 UTC, UUID ids, `Idempotency-Key` on money POSTs). Business rules: `business-rules.md` §8, flow F5 in
`flows-and-events.md`. Screens: W-21, W-22 (shopper), S-08 (seller), A-16 (admin), M-21 (app).

## Types (`src/features/commerce/types.ts`)

```ts
type ReturnReason = 'DAMAGED' | 'WRONG_ITEM' | 'NOT_AS_DESCRIBED' | 'CHANGED_MIND' | 'OTHER';
type ReturnStatus =
  | 'REQUESTED'   // shopper asked, waiting for the seller (deadline: sellerDeadline, 48 h)
  | 'APPROVED'    // seller accepted, shopper ships the goods back, seller confirms receipt
  | 'REJECTED'    // seller refused; shopper may escalate
  | 'DISPUTED'    // shopper escalated; waiting for platform support
  | 'REFUNDED'    // money returned to the shopper (final)
  | 'CLOSED'      // support decided RELEASE, or no refund (final)
  | 'CANCELLED';  // shopper withdrew before the seller decided (final)
type ReturnItem = { orderItemId: string; name: string; imageUrl: string; variantLabel: string;
  unitPrice: Money; quantity: number };
type ReturnSummary = { id: string; returnNumber: string;        // RET-260511-0007
  orderId: string; orderNumber: string; seller: SellerRef; status: ReturnStatus; reason: ReturnReason;
  itemCount: number; refundAmount: Money; createdAt: string; sellerDeadline?: string };
type ReturnDetail = ReturnSummary & {
  items: ReturnItem[]; comment?: string; photos: string[];       // photos = data URIs or file names (mock stores names)
  refundTo: 'ORIGINAL' | 'WALLET';
  rejectionReason?: string;
  timeline: { status: ReturnStatus | 'RECEIVED'; at: string; note?: string;
              actor: 'SHOPPER' | 'SELLER' | 'SUPPORT' | 'SYSTEM' }[];
  messages: { id: string; from: 'SHOPPER' | 'SELLER' | 'SUPPORT'; text: string; at: string }[];
  dispute?: { openedAt: string; note: string; outcome?: 'REFUND' | 'RELEASE'; decidedAt?: string; decisionNote?: string };
  refund?: { amount: Money; status: 'PENDING' | 'SUCCEEDED'; journalRef?: string };
  actions: ('CANCEL' | 'ESCALATE' | 'MESSAGE')[];               // shopper view only
};
```
Order detail items gain `id` (the `orderItemId`). Shopper order `actions` gains `RETURN` only when the order is
returnable (below).

## Rules
- A seller order is **returnable** when `DELIVERED`, `now < deliveredAt + 7 days` *(config)*, and at least one line has
  remaining quantity (quantity minus quantity in non-final or `REFUNDED` returns).
- `refundAmount` = sum of `unitPrice × quantity` of the returned lines. Shipping is not refunded in the mock.
- Seller order status follows the return: `RETURN_REQUESTED` while `REQUESTED | APPROVED | REJECTED(open) | DISPUTED`;
  `REFUNDED` when the return is `REFUNDED`; back to `DELIVERED` when `CANCELLED | CLOSED`. A seller order with an open
  return is never auto-`COMPLETED` (escrow release is blocked).
- Refund goes through the **payment port**: add `refund(userId, amount, refs) → {ok, journalRef?} | {ok:false, reason}`
  to `src/mocks/commerce/paymentPort.ts` (real ledger entry Dr 2030 escrow / Cr 2010 shopper wallet when the banking mock is
  connected; a fake until then). Both `refundTo` values credit the shopper wallet in the mock.
- Every status change appends to the return `timeline` and creates a notification for the other party through the
  existing notification mock (`docs/product/api/notifications.md`).

## Shopper (role `SHOPPER`)
- `GET /me/orders/{orderId}/returnable` → `{eligible: boolean, reason?: string, windowEndsAt?: string,
  items: {orderItemId, name, imageUrl, variantLabel, unitPrice, maxQuantity}[]}`
- `POST /me/returns {orderId, items: [{orderItemId, quantity}], reason, comment?, photos: string[] (max 5), refundTo}`
  → `ReturnDetail` (201). 422 not returnable / quantity above `maxQuantity` / no items; 409 duplicate (same idempotency key
  returns the first result).
- `GET /me/returns?status=OPEN|DONE&page=` → `PageResponse<ReturnSummary>` (`OPEN` = REQUESTED, APPROVED, REJECTED, DISPUTED)
- `GET /me/returns/{id}` → `ReturnDetail`
- `POST /me/returns/{id}/cancel` (only `REQUESTED`) · `POST /me/returns/{id}/messages {text}` →
  `ReturnDetail` · `POST /me/returns/{id}/escalate {note}` (only `REJECTED`) → `DISPUTED`

## Seller (role `SELLER_OWNER` / `SELLER_STAFF`; own shop only, buyer name masked like seller orders)
- `GET /seller/returns?status=TO_DECIDE|WAITING_GOODS|DISPUTED|DONE&page=` → `PageResponse<ReturnSummary & {buyer: string}>`
  (`TO_DECIDE` = REQUESTED, `WAITING_GOODS` = APPROVED, `DONE` = REFUNDED, CLOSED, CANCELLED, REJECTED)
- `GET /seller/returns/{id}` → `ReturnDetail` without `actions`, plus `buyer` (masked) and `orderId` link
- `POST /seller/returns/{id}/approve {note?}` → `APPROVED` · `POST /seller/returns/{id}/reject {reason}` (reason required)
  → `REJECTED` · `POST /seller/returns/{id}/confirm-received` (only `APPROVED`) → refund runs → `REFUNDED` ·
  `POST /seller/returns/{id}/messages {text}`
- Dev-only: `POST /dev/returns/{id}/expire-deadline` makes a `REQUESTED` return auto-`APPROVED` (the 48 h rule).

## Admin (staff roles ADMIN, SUPPORT; FINANCE read only)
- `GET /admin/returns?status=&q=&sellerSlug=&page=` → `PageResponse<ReturnSummary & {customer: {name, phone}}>`
- `GET /admin/returns/{id}` → `ReturnDetail` + `customer {id, name, phone}`, `sellerOrderId`, `paymentMethod`
- `POST /admin/returns/{id}/decide {outcome: 'REFUND' | 'RELEASE', note}` (only `DISPUTED`) → `REFUNDED` or `CLOSED`;
  writes an admin audit entry like the other admin mutations; `POST /admin/returns/{id}/messages {text}` (from SUPPORT).

## Seed (mock)
Seeded shoppers 0900000001-3 each have at least one `DELIVERED` seller order inside the window (returnable) and the mock holds
returns in every status: `REQUESTED` (with deadline), `APPROVED`, `REJECTED`, `DISPUTED`, `REFUNDED`, `CLOSED`.
