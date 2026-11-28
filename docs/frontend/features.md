# Phase 1 feature inventory

Confirmed against the current controllers and request DTOs. Routes below are current API paths; `/products` is a planned rename. All list endpoints currently return unpaginated arrays. Validation is server-authoritative; map `400` field errors when the proposed error contract exists and handle `404`/`409` without discarding form input.

Money is exchanged as decimal strings and formatted with `Intl.NumberFormat` without conversion to floating-point numbers; use decimal-safe arithmetic for live totals. Current `BigDecimal` response DTOs do not establish the required JSON string contract; see report.

## Dashboard
- Goal: inspect payment counts and amounts by status and recent payments.
- API: `GET /payments`; **PROPOSED** server aggregation/recent ordering contract. Current response: `id`, `status`, `method`, `orderId`; amount, currency and timestamps are absent.
- Validation: no input. Dependencies: payment response enrichment, pagination/filtering; aggregation and ordering contract needed for reliable totals and recency.

## Customers
- Goal: list, create, edit and soft-delete customers.
- API: `GET/POST /customers`, `GET/PUT/DELETE /customers/{id}`. Display `id`, `firstName`, `lastName`, `email`, `phoneNumber`; edit all except `id`.
- Create/update: all fields nonblank; `email` must satisfy backend `@Email`. Duplicate normalized email yields `409`.
- Dependencies: pagination/filtering and structured validation errors; OpenAPI for generated client.

## Products
- Goal: list, create, edit and soft-delete products.
- API: `GET/POST /product`, `GET/PUT/DELETE /product/{id}`; planned `/products` rename. Display `id`, `productName`, `productDescription`, `unitPrice`; edit all except `id`.
- Create/update: name and description nonblank; `unitPrice` required and positive. Product deletion currently deactivates the product; no order-use conflict check is explicit in the service.
- Dependencies: path rename, pagination/filtering, structured validation errors, decimal-string contract.

## Orders
- Goal: create an order with multiple items, inspect, filter, edit or delete before payment.
- API: `GET/POST /orders`, `GET/PUT/DELETE /orders/{id}`, `GET /customers`, `GET /product`. Response: `id`, `orderCode`, `status`, `orderAmount`, `customerId`, `items` (`productId`, `quantity`, snapshot `price`). Edit `orderCode`, `customerId`, items (`productId`, `quantity`).
- Create/update: `orderCode` nonblank, `customerId` required, items nonempty; each item requires `productId` and positive `quantity`. Selection can become stale: handle missing customer/product. After a payment exists, update/delete returns `409`.
- Dependencies: status filter and pagination, validation errors, decimal-string contract. Create currently returns `201` with no body or ID; detail navigation needs a contract change.

## Payments
- Goal: create for a pending order, monitor execution and use only valid status actions.
- API: `GET/POST /payments`, `GET /payments/{id}`, `PATCH /payments/{id}/status`, `GET /orders`, `GET /orders/{id}`; **PROPOSED** `GET /payments/{id}/history` for timeline.
- Current fields: `id`, `status`, `method`, `orderId`. Create requires `orderId` and `method` (`CARD`, `BANK_TRANSFER`, `EWALLET`); status patch requires `status`. Only one payment per order; server rejects invalid transitions and conflicts. Planned response fields: `amount`, `currency`, `createdAt`, `updatedAt`.
- Dependencies: executor, timeline, enriched response, pagination/filtering, validation errors, idempotency key, OpenAPI; status and history must remain server-authoritative.

## Event monitor
- Goal: inspect outbox delivery, attempts and next retry.
- API: **PROPOSED** read-only outbox list/detail API; no controller exists. Requested fields: event identifier/type, delivery status, attempts, next retry; timestamps and filtering subject to contract. Avoid displaying payloads containing sensitive data.
- Validation: no input. Dependencies: a defined monitor API and pagination/filtering. Do not infer publication or payment completion from one another.
