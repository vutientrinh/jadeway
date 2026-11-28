# Shopper navigation data contract

These read endpoints require an authenticated shopper. The MSW implementation is shared with the app mock handler array.

## `GET /api/me/notifications?page&size`

Returns a paged list derived from the signed-in shopper's mock order, refund, and wallet top-up events. Entries are ordered newest first. Read state is retained by notification ID in the commerce mock DB.

```ts
type Notification = {
  id: string;
  kind: "ORDER" | "PAYMENT" | "WALLET" | "ACCOUNT";
  title: string;
  body: string;
  href: string;
  createdAt: string; // ISO-8601
  readAt: string | null; // ISO-8601 or unread
};
```

## `GET /api/me/notifications/unread-count`

Returns `{ count: number }` for the signed-in shopper.

## `POST /api/me/notifications/read`

Accepts exactly one form: `{ ids: string[] }` to mark matching notifications owned by the shopper, or `{ all: true }` to mark all currently available notifications. Unknown or other shoppers' IDs are ignored. The request is idempotent and returns `204 No Content`.

## `GET /api/me/orders/summary`

Returns order counts for the signed-in shopper:

```ts
type OrderSummary = {
  toPay: number; // PENDING_PAYMENT
  toShip: number; // PAID, CONFIRMED, PACKED
  toReceive: number; // SHIPPED
  toConfirm: number; // DELIVERED
};
```

## Order list status filters

`GET /api/me/orders?status=TO_PAY|TO_SHIP|TO_RECEIVE|TO_CONFIRM` supports the navigation hub statuses. Existing `tab=` filters remain supported. Unknown values in `status` return `400`.
