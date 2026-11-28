# Ordered screen inventory

Routes are frontend proposals; API paths are current unless marked **PROPOSED**. Shared states: loading skeleton/progress, empty message with next action where applicable, recoverable error with retry, and success confirmation after mutations. Forms retain input on errors, expose field errors accessibly, and handle `409` separately. Monetary values are decimal strings, formatted with `Intl.NumberFormat` without float math; live calculations require decimal-safe arithmetic.

1. **Dashboard — `/`**. Purpose: payment overview and recent activity. Components: status summary cards, recent payments table. API: `GET /payments`; **PROPOSED** aggregation and recent-order contract. States: loading cards/table; empty no payments; error retry; success populated overview. Actions: open payments/detail. Amounts and recency depend on enriched payment response and reliable aggregation.
2. **Customers — `/customers`**. Purpose: manage customers. Components: table, create/edit form, delete confirmation. API: `GET/POST /customers`, `GET/PUT/DELETE /customers/{id}`. States: loading; empty create prompt; error/retry and validation/duplicate-email `409`; success table and mutation confirmation. Actions: create, edit, delete, refresh.
3. **Products — `/products`**. Purpose: manage products. Components: table, price form, delete confirmation. API: `GET/POST /product`, `GET/PUT/DELETE /product/{id}`; `/products` API rename planned. States: loading; empty create prompt; error/retry, validation and conflict; success table and mutation confirmation. Actions: create, edit, delete; handle existing order references as described in flows.
4. **Orders — `/orders`, `/orders/new`, `/orders/:id`**. Purpose: list/filter, create and inspect/manage orders. Components: status filter, table, customer and multi-item picker, decimal-safe total, detail, edit form and delete dialog. API: `GET/POST /orders`, `GET/PUT/DELETE /orders/{id}`, `GET /customers`, `GET /product`. States: loading; empty list/no matching filters or unavailable choices; error/retry, validation, missing reference and locked `409`; success list/detail and mutation confirmation. Actions: create, open, edit/delete when no payment exists, start payment for a pending order. Filter and create-to-detail navigation depend on backend contracts.
5. **Payments — `/payments`, `/payments/new`, `/payments/:id`**. Purpose: create and track payments. Components: status-filtered table, order/method form, detail, timeline and transition controls. API: `GET/POST /payments`, `GET /payments/{id}`, `PATCH /payments/{id}/status`, `GET /orders`, `GET /orders/{id}`; **PROPOSED** `GET /payments/{id}/history`. States: loading; empty list/no eligible orders/no history; error/retry, validation, duplicate/invalid-transition `409`; success creation and status update. Actions: select pending order, create, open detail, apply allowed status action. History is unavailable until the contract exists.
6. **Event monitor — `/events`**. Purpose: inspect outbox delivery. Components: status table, event detail, retry metadata. API: **PROPOSED** read-only outbox list/detail endpoints. States: loading; empty no events/filter matches; error/retry; success populated list/detail. Actions: filter, refresh, inspect. No replay or payload display is assumed.

## Payment status controls and polling

Server state remains authoritative; refresh after a `409` or stale transition and never optimistically invent timeline entries.

| Current | Allowed manual target actions |
| --- | --- |
| `PENDING` | `PROCESSING`, `FAILED` |
| `PROCESSING` | `COMPLETED`, `FAILED` |
| `COMPLETED` | `REFUNDED` |
| `FAILED`, `REFUNDED` | none |

Poll detail while `PENDING` or `PROCESSING`, stop on `COMPLETED`, `FAILED`, or `REFUNDED`; `COMPLETED` can still transition manually to `REFUNDED`. Stop on navigation away and surface polling errors with retry. The executor is required for automatic completion; avoid implying that it already exists.
