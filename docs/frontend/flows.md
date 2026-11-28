# Phase 1 user flows

## Happy path

1. Create a customer with required details; confirm the returned record.
2. Create a product with a positive decimal-string price; confirm the returned record.
3. Create a `PENDING` order for the customer with one or more product/quantity items. Show a decimal-safe estimated total; the server snapshots prices and calculates the authoritative total. Current `POST /orders` returns no ID, so immediate detail navigation requires a contract change.
4. Select the pending order, choose a payment method and submit once. On `201`, open the returned payment ID. The server creates the payment and outbox event atomically and locks the order.
5. Poll payment detail until `COMPLETED` or `FAILED`; show status and, when available, server-provided history. `REFUNDED` is also terminal for polling. Executor and history are not yet available. A successful outbox publish does not itself prove payment completion.

## Failure paths

- **Validation:** preserve entered values, associate field errors with controls and focus the error summary; show a general error if the server does not supply field errors. Correct and resubmit.
- **Payment FAILED:** stop polling, display failure status; do not offer transitions from `FAILED`. Reason and retry/new-payment semantics are unknown; do not promise either. One payment per order currently prevents another creation.
- **Order locked:** hide edit/delete when payment existence is known; a stale view can still submit. On `409`, preserve input, explain the lock and reload current order/payment state. Status alone is not a substitute for a payment-existence contract.
- **Product used in an order:** confirm soft deletion and handle `404`/`409` or other failure without assuming a specific response. Current service deactivates the product without an explicit order-use check; order item price is snapshotted, but behavior of reading/editing orders referencing a deleted product needs backend confirmation. Refresh products and affected order; do not promise a conflict or deletion prevention.
- **Network ambiguity on payment creation:** do not automatically retry a potentially successful POST without a server idempotency contract; reconcile via server data and show an actionable error.
