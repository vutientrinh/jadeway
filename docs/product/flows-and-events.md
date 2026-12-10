# Workflows and Kafka events

## 1. Messaging rules (apply to every service)

- **Transactional outbox:** a service writes its state change and the event row in one DB
  transaction; a relay publishes to Kafka. Never publish directly inside business logic.
- **Inbox / dedup:** consumers store `eventId` in an inbox table in the same transaction as their
  effect; duplicates are skipped. Delivery is at-least-once, effects are exactly-once.
- **Keys and ordering:** key = aggregate id (`orderId`, `paymentId`, `walletId`) so events of one
  aggregate stay in order on one partition.
- **Envelope:** `eventId (UUID), type, version, occurredAt, aggregateId, correlationId (checkout
  / saga id), causationId, payload`. JSON; schemas documented here; additive changes only,
  breaking change = new `version`.
- **Retries:** consumer retry topics with backoff (`<topic>.retry.1m`, `.retry.10m`), then
  `<topic>.dlt`; DLT is visible and replayable in the admin Event monitor.
- **Sagas** are orchestrated by a state machine inside the monolith (B6–B7, G33); events are the trail. Each step has a compensation; every saga has a timeout.

## 2. Topics

| Topic | Producer | Key | Main events |
| --- | --- | --- | --- |
| `identity.events` | identity | userId | UserRegistered, KycTierChanged, DeviceAdded |
| `catalog.events` | commerce | productId | ProductPublished, PriceChanged, SellerApproved |
| `order.events` | commerce | orderId | CheckoutStarted, OrderPlaced, SellerOrderConfirmed, OrderCancelled, OrderCompleted |
| `inventory.events` | commerce | skuId | StockReserved, StockReservationFailed, StockReleased, StockShipped |
| `payment.events` | payment | paymentId | PaymentIntentCreated, PaymentRequiresAction, PaymentSucceeded, PaymentFailed, PaymentExpired, RefundSucceeded |
| `wallet.events` | payment | walletId | WalletOpened, TopUpCompleted, TransferCompleted, WithdrawalRequested, WithdrawalCompleted, HoldPlaced, HoldReleased |
| `ledger.events` | payment | journalId | JournalPosted (feeds ERP accounting + reporting) |
| `settlement.events` | payment | sellerOrderId | EscrowFunded, EscrowReleased, SettlementPosted, PayoutRequested, PayoutCompleted |
| `shipping.events` | commerce | shipmentId | ShipmentCreated, PickedUp, InTransit, Delivered, DeliveryFailed |
| `return.events` | commerce | returnId | ReturnRequested, ReturnApproved, ReturnReceived, DisputeOpened, DisputeResolved |
| `banksim.events` | bank-sim | bankRef | IncomingTransferReceived, PayoutAccepted, PayoutRejected, StatementPublished |
| `risk.events` | risk | subjectId | AlertRaised, TransactionHeld, TransactionReleased |
| `notification.commands` | any | userId | SendNotification (email/SMS/push/in-app) |

## 3. Key workflows

### F1 — Register, basic KYC, wallet opened (P1)
1. Shopper registers with phone → OTP (sim) → `UserRegistered`.
2. Fills tier-1 info → `KycTierChanged(tier=1)`.
3. Payment-service consumes → opens wallet (sub-account of 2010) → `WalletOpened`.
4. Notification "Your wallet is ready".

### F2 — Top-up 100,000 ₫ via VietQR (P1)
1. Shopper: Wallet → Top-up → enters 100,000 → API creates `TopUpRequest(ref=TU8F3K2, PENDING,
   expires 15 min)` and returns VietQR payload.
2. Shopper opens **bank-sim console**, "scans"/enters the reference and pays from their sim bank
   account.
3. Bank-sim debits the user's bank account, credits the platform account, emits
   `IncomingTransferReceived(ref, amount)`.
4. Payment-service matches the reference, posts journal (Dr 1010 / Cr 2010), marks top-up
   COMPLETED → `TopUpCompleted`, `JournalPosted`.
5. App updates balance (poll or SSE). Edge cases to build and test: wrong amount (credit what was
   received + notify), unknown reference (suspense account + ops case), duplicate bank callback
   (inbox dedup), callback after expiry (still credit — money arrived).

### F3 — Marketplace checkout with wallet (P2) — the main saga
```
Shopper ─ checkout ─> commerce: CheckoutStarted(correlationId)
commerce: create parent order + seller orders (PENDING_PAYMENT), reserve stock
   ├─ all reserved ──> StockReserved ──> OrderPlaced ──> payment: create PaymentIntent
   └─ any failed ───> StockReservationFailed ──> order CANCELLED, release others, tell shopper
payment (wallet): check limits + available ──> place hold ──> (OTP if over threshold)
   ├─ capture ──> journal Dr 2010 / Cr 2030 escrow per seller order ──> PaymentSucceeded
   └─ insufficient/declined ──> PaymentFailed
commerce on PaymentSucceeded: seller orders → PAID, stock reservation → committed,
                              notify sellers ("New order")
commerce on PaymentFailed: orders stay PENDING_PAYMENT, stock stays reserved ("Pay again")
commerce on PaymentExpired or explicit cancel: orders → CANCELLED, StockReleased
```
Timeouts: reservation TTL 15 min = payment intent expiry. Lesson points: idempotent checkout
(double click), concurrent last-item purchase, payment success arriving after order cancelled
(→ automatic refund, never lose money).

### F4 — Fulfillment, delivery, escrow release (P3)
1. Seller confirms → packs → "Hand over" → `ShipmentCreated` → carrier sim emits PickedUp,
   InTransit, Delivered.
2. On `Delivered`: seller order DELIVERED; return window starts (7 days; sim clock can be
   fast-forwarded in dev).
3. Daily job: window passed and no open return → `OrderCompleted` → payment-service releases
   escrow: Dr 2030 / Cr 2020 seller, Cr 4010 commission, Cr 2050 VAT → `EscrowReleased`,
   `SettlementPosted`.
4. ERP consumes `JournalPosted` → GL; e-invoice (sim) for commission.

### F5 — Return and refund (P3)
1. Shopper requests return (reason, photos) within window → `ReturnRequested` (escrow release blocked).
2. Seller approves → return shipment via carrier sim → `ReturnReceived`.
3. Payment-service refunds to original method (wallet: Dr 2030 / Cr 2010) → `RefundSucceeded`;
   stock RETURN movement; seller order REFUNDED.
4. Seller rejects → shopper can open dispute → support decides in admin → refund or release.

### F6 — Seller withdrawal (P3, approval in P4)
1. Seller requests withdraw 10,000,000 ₫ → OTP → `PayoutRequested`; journal Dr 2020 / Cr 2040.
2. Above threshold → finance staff approves (maker-checker).
3. Payment-service sends payout to bank-sim → `PayoutAccepted` → Dr 2040 / Cr 1010 →
   `PayoutCompleted`; `PayoutRejected` → reverse entry, notify seller.

### F7 — P2P transfer inside the system (P1; risk holds added in P4)
Sender chooses contact/phone/QR → amount + note → limits & risk check → OTP if > 2,000,000 →
single journal Dr 2010 A / Cr 2010 B → `TransferCompleted` → both notified. Risk hold →
`TransactionHeld` → analyst releases or rejects (reversal).

### F8 — Card payment with 3DS (P4)
Intent → card-sim authorize → `PaymentRequiresAction(3DS)` → shopper enters OTP in the card-sim
challenge page → capture → Dr 1020 / Cr 2030 → next day card-sim settlement file → Dr 1010 +
5010 / Cr 1020.

### F9 — Daily reconciliation (P6)
Bank-sim publishes statement → recon job matches every bank line to ledger lines on 1010 by
reference/amount/date → matched / unmatched-bank / unmatched-ledger / amount-mismatch → break list
in admin with "resolve" actions (link, adjust with maker-checker, write-off).

### F10 — Purchasing to stock (P5, first-party goods)
Buyer creates PO → manager approves → sent to supplier → warehouse receives (partial OK) → stock
RECEIPT movement → AP invoice matched (3-way match: PO / receipt / invoice) → payment to supplier
via bank-sim → GL postings (inventory, AP, bank).
