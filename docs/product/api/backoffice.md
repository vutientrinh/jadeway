# Back office (support, finance, notifications) data contract

TASK-033 part B. MSW only (`frontend/src/mocks/backoffice`), registered next to the other admin handlers. All paths are
under `/api`. Errors are RFC 7807 problem+json like the other admin endpoints
(`401` no staff sign-in, `403` role not allowed, `404` unknown subject, `422` validation with `fieldErrors[]`).
Lists use `{content, page, size, totalElements, totalPages}`. Money is a whole-VND decimal string.

| Group                                  | Roles that may call it                                         |
| -------------------------------------- | -------------------------------------------------------------- |
| Internal notes, support summary        | `ADMIN`, `SUPPORT`                                             |
| Finance lists, report, finance summary | `ADMIN`, `FINANCE`                                             |
| Staff notifications                    | any staff role; each role sees only the items for its own area |

Read-only reuse (no change): `GET /admin/customers`, `GET /admin/customers/:id` (wallet balance + last 10 transactions),
`GET /admin/marketplace-orders`, `GET /admin/returns`, `GET /admin/returns/:id` (any staff role may read).

## Internal notes (support)

### `GET /api/admin/notes?subjectType=CUSTOMER|ORDER&subjectId=<id>`

Newest first. `400` if `subjectType` is missing or unknown, `404` if the customer / seller order does not exist.

```ts
type AdminNote = {
  id: string;
  subjectType: "CUSTOMER" | "ORDER";
  subjectId: string;
  text: string;
  author: { name: string; role: "ADMIN" | "SUPPORT" };
  createdAt: string; // ISO-8601
};
// response: AdminNote[]
```

### `POST /api/admin/notes`

Body `{ subjectType, subjectId, text }`. `text` is trimmed, 1–1000 characters, plain text (rendered as text, never HTML).
`201` with the created `AdminNote`. `404` unknown subject, `422` `fieldErrors: [{field: "text", message}]`.
Writes an audit entry (`note.add`). Notes are never edited or deleted.

## Support summary (home dashboard, fe-dev A2)

### `GET /api/admin/support/summary`

```ts
type SupportSummary = {
  openReturns: number; // REQUESTED + APPROVED + REJECTED + DISPUTED
  disputedReturns: number; // DISPUTED
  stuckOrders: number; // PAID and not shipped for more than 24 h (same rule as `slaBreached`)
};
```

Links: `/admin/marketplace/returns?status=DISPUTED`, `/admin/marketplace/orders?slaBreached=true`.

## Finance

### `GET /api/admin/finance/summary`

```ts
type FinanceSummary = {
  paymentVolume30d: string; // sum of SUCCEEDED intents, last 30 days
  succeeded30d: number;
  failedOrExpired30d: number; // FAILED + EXPIRED intents, last 30 days
  escrowHeld: string; // seller orders PAID..DELIVERED (money held until release)
  refundsPending: { count: number; amount: string };
};
```

### `GET /api/admin/finance/refunds?status=PENDING|REFUNDED&q&from&to&page&size`

Refunds come from returns that have a `refund` block. `status` default: all. `q` matches return number, order number,
customer name or phone. `from` / `to` (`yyyy-mm-dd`) filter on `refundedAt`, or `requestedAt` while still pending.
Newest first. `400` bad `status` or `from > to`.

```ts
type FinanceRefundRow = {
  id: string; // return id; detail = GET /api/admin/returns/:id
  returnNumber: string;
  orderId: string; // seller order id
  orderNumber: string;
  customer: { name: string; phone: string };
  seller: { id: string; name: string };
  amount: string;
  refundTo: "ORIGINAL" | "WALLET";
  status: "PENDING" | "REFUNDED"; // refund.status PENDING | SUCCEEDED
  requestedAt: string;
  refundedAt?: string;
  journalRef?: string;
};
```

### `GET /api/admin/finance/payments?status=FAILED|EXPIRED|CANCELLED|PROBLEM&method&q&from&to&page&size`

Payment intents that did not succeed. `status` default and `PROBLEM`: `FAILED` + `EXPIRED`. `method`: `WALLET|VIETQR`.
`q` matches parent order number, customer name or phone. Newest first. `400` bad `status` / `method` / dates.

```ts
type FinancePaymentRow = {
  id: string; // payment intent id
  orderNumber: string; // parent order number
  customer: { name: string; phone: string };
  method: "WALLET" | "VIETQR";
  status:
    | "FAILED"
    | "EXPIRED"
    | "CANCELLED"
    | "SUCCEEDED"
    | "CREATED"
    | "PROCESSING"
    | "REQUIRES_ACTION";
  amount: string;
  failureReason?: string;
  createdAt: string; // first seller order of the parent order
  expiresAt: string;
};
```

### `GET /api/admin/finance/payments/:id`

`404` unknown intent.

```ts
type FinancePaymentDetail = FinancePaymentRow & {
  reference?: string;
  orders: {
    id: string;
    orderNumber: string;
    seller: string;
    status: string;
    total: string;
  }[];
  events: { type: string; at: string; summary: string }[]; // intent created, failed / expired, order moves
};
```

### `GET /api/admin/finance/reports/payments-by-day?from&to&method`

One row per day that has activity, oldest first. Default range: last 30 days. `400` if `from > to`, a bad date, or the
range is longer than 92 days. Only `SUCCEEDED` intents count towards `volume`; `refunded` sums refunds finished that day.

```ts
type PaymentsByDay = {
  from: string;
  to: string;
  rows: {
    date: string; // yyyy-mm-dd
    intents: number;
    succeeded: number;
    failed: number;
    expired: number;
    cancelled: number;
    volume: string;
    refunded: string;
  }[];
  totals: {
    intents: number;
    succeeded: number;
    failed: number;
    expired: number;
    cancelled: number;
    volume: string;
    refunded: string;
  };
};
```

**CSV export is built in the browser from this response** (no endpoint). Header:
`date,intents,succeeded,failed,expired,cancelled,volume_vnd,refunded_vnd`, one line per row, a final `total` line.
File name `payments-by-day_<from>_<to>.csv`.

## Staff notifications (A-51 page)

Same item shape as the shopper notifications; `kind` is `"MODERATION" | "RETURN" | "ORDER" | "PAYMENT" | "SELLER"`.
Items are derived from live mock data and filtered by role; read state is stored per signed-in staff user.

| Role      | Items                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------- |
| `ADMIN`   | products waiting for review, sellers under review, disputed returns, orders stuck > 24 h, refunds pending |
| `SUPPORT` | disputed / requested returns, orders stuck > 24 h                                                         |
| `FINANCE` | refunds pending, failed payments (last 7 days)                                                            |

### `GET /api/admin/notifications?page&size`

Newest first, `PageResponse<StaffNotification>`.

```ts
type StaffNotification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string; // absolute /admin/... path the role may open
  createdAt: string;
  readAt: string | null;
};
```

### `GET /api/admin/notifications/unread-count` → `{ count: number }`

### `POST /api/admin/notifications/read`

Body `{ ids: string[] }` or `{ all: true }`; unknown ids are ignored; idempotent; `204`.

## Frontend routes (relative to `/admin`)

| Path                                       | Page                      | Roles (for the guard table) |
| ------------------------------------------ | ------------------------- | --------------------------- |
| `support/lookup`                           | Customer + order lookup   | ADMIN, SUPPORT              |
| `finance/refunds`, `finance/refunds/:id`   | Refunds list and detail   | ADMIN, FINANCE              |
| `finance/payments`, `finance/payments/:id` | Failed / expired payments | ADMIN, FINANCE              |
| `finance/reports`                          | Payments by day + CSV     | ADMIN, FINANCE              |
| `notifications`                            | Staff notifications       | ADMIN, SUPPORT, FINANCE     |
