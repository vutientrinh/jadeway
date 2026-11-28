# Product plan — Marketplace with e-wallet, payment platform and ERP

> Status: **DRAFT v0.1 (2026-11-05)** — written by the Lead acting as Client, BA and PM.
> Waiting for user review. Once approved it replaces the roadmap in `PROJECT.md` §5.
> Dev agents: read this file first, then the file for your area.

| File | What it contains | Main readers |
| --- | --- | --- |
| `README.md` (this) | Client brief, actors, system map, glossary, assumptions | everyone |
| `business-rules.md` | Money, wallet, ledger, KYC, limits, fees, escrow, refunds, state machines | BE, FE, QA |
| `features.md` | Feature catalog with IDs, priority and phase | everyone |
| `flows-and-events.md` | Step-by-step workflows and the Kafka event catalog | BE, FE |
| `screens-web.md` | Every web screen: storefront, seller portal, admin/ERP, bank simulator | FE, designer |
| `screens-mobile.md` | Every mobile screen: shopper app (+ seller lite later) | mobile, designer |
| `roadmap.md` | Phases, milestones, what you learn, acceptance demos | everyone |

---

## 1. Client brief (Client voice)

> "I want an online **marketplace** where many sellers sell to shoppers, on **web and mobile**.
> Shoppers have an **e-wallet** in our system: they top up from their bank, **1 VND paid in = 1 VND
> of balance**, and use it to buy things, send money to friends, and receive refunds. They can also
> pay by card or bank transfer (QR). We keep the shopper's money safe until the goods arrive, then
> pay the seller minus our commission. Sellers manage products, stock, orders and money in a
> **seller portal**. Our staff run everything from a **back-office ERP**: customers and KYC, sellers,
> orders, payments, refunds, warehouses, purchasing, accounting, reports, risk, and staff roles.
> Everything must be traceable: every VND that moves must be explainable."

Purpose for the team: **learn how e-commerce, payments and banking really work** — Kafka-driven
workflows, sagas, double-entry ledger, escrow, settlement, reconciliation — with real rules but
**simulated** external parties (banks, card network, carriers, e-invoice, eKYC).

## 2. Actors (BA)

| Actor | Channel | Main goals |
| --- | --- | --- |
| **Guest** | Web, mobile | Browse, search, view products and shops |
| **Shopper** | Web, mobile | Buy, pay (wallet/card/QR), track, return; top up, transfer, statements; KYC |
| **Seller owner / seller staff** | Seller portal (web), seller app later | Onboard shop, list products, manage stock, fulfil orders, see earnings, withdraw |
| **Platform staff** (support, ops, finance, risk, warehouse, purchasing, accountant, admin) | Admin/ERP web | Run the business; each role sees only its modules (RBAC) |
| **Bank simulator** (external system) | Own small web console + API | Plays "the bank / NAPAS / card network": holds real-world accounts, approves/declines, sends settlement statements |
| **Carrier simulator** (external) | API | Pick-up, in transit, delivered, failed delivery events |
| **System jobs** | — | Escrow release, payouts, reconciliation, expiry of unpaid orders, reports |

## 3. System map (target)

```
            Shopper web    Shopper mobile    Seller portal    Admin / ERP web    Bank-sim console
                 \              |                 |                 |                 |
                  +------------ API Gateway (auth, rate limit, routing) --------------+
                                |
   +-----------+-----------+----+-------+-------------+-------------+-----------+-------------+
   | Identity  | Customer  | Catalog &  | Order &     | Inventory & | Payment     | Wallet &    |
   | & Access  | & KYC     | Seller     | Checkout    | Fulfillment | (PSP)       | Ledger      |
   +-----------+-----------+------------+-------------+-------------+-------------+-------------+
   | Settlement & Payout | Returns & Disputes | Risk & Compliance | Notification | ERP: Purchasing,|
   |                     |                    |                   |              | Accounting, HR  |
   +---------------------+--------------------+-------------------+--------------+-----------------+
                                |  Kafka (domain events, outbox → topics → inbox)
                 Bank simulator ┘          Carrier simulator ┘        Reporting / read models
```

Recommended build shape (Lead decision, revisit per phase): start as **4–5 deployable services**
so Kafka is meaningful but ops stay small:

1. `commerce-service` — catalog, seller, cart, order, inventory, fulfillment, returns.
2. `payment-service` (grows from today's `payment/`) — payments, wallet, ledger, settlement, payout.
3. `bank-simulator` — external bank/NAPAS/card network with failure injection.
4. `identity-service` — users, auth, OTP, roles (can start inside commerce, extracted later).
5. `erp-service` — purchasing, accounting, invoices, reports (Phase 5).
Plus `notification-worker`. Each service owns its database schema; they talk via REST (queries,
commands that need an immediate answer) and Kafka (everything that happened).

## 4. Glossary

| Term | Meaning here |
| --- | --- |
| **Wallet** | A shopper's or seller's stored-value account in our ledger, in VND |
| **Top-up** | Bank-sim account → our platform bank account; we credit the wallet 1:1 |
| **Withdraw / payout** | Wallet → user's linked bank account (via bank-sim) |
| **Ledger / journal entry** | Immutable double-entry record; debits = credits; balances are derived from it |
| **Hold** | Money reserved in a wallet (not spendable) until captured or released |
| **Escrow** | Shopper's paid money kept by the platform until delivery + return window |
| **Settlement** | Moving escrowed money to the seller's wallet minus commission and fees |
| **Payment intent** | One attempt to collect money for a checkout, with a method and a state machine |
| **Parent order / seller order** | One checkout = one parent order split into one sub-order per seller |
| **Saga** | Multi-step workflow across services coordinated by events, with compensations |
| **Outbox / inbox** | Reliable publish (DB row → Kafka) and duplicate-safe consume |
| **Reconciliation** | Comparing our ledger with the bank-sim statement and flagging differences |
| **KYC tier** | Level of identity verification; decides wallet limits |

## 5. Assumptions (defaults — change any of them)

- Single currency **VND**, no decimals (amounts are whole VND, still carried as decimal strings).
- Commission default **5%** of item price per seller order (configurable per category/seller).
- Return window **7 days** after delivery; escrow released at the end of the window.
- Payment methods: **Wallet**, **Card (sim)**, **Bank transfer / VietQR (sim)**; COD later (Phase 8).
- Shipping fee from a simple table (weight × zone) via carrier simulator.
- Wallet limits inspired by Vietnamese e-wallet practice; all numbers are config, see
  `business-rules.md` §4.
- Language: Vietnamese + English UI. Time zone Asia/Ho_Chi_Minh.
- All external parties are simulated; no real money, no real banks.

## 6. Open questions for the client (answer when you can; defaults above apply until then)

1. Platform name and brand colors?
2. Does the platform also sell its own goods (first-party "Mall") using the ERP warehouses and
   purchasing? (Default: **yes** — this is what makes the ERP purchasing/warehouse modules useful.)
3. Can sellers be individuals, or businesses only? (Default: both; individuals need KYC tier 2.)
4. P2P: **confirmed by client** — users send money to each other inside the system (no transfers to
   other people's external bank accounts; withdraw only to own bank).
5. Loyalty points / vouchers funded by platform vs seller? (Default: both, Phase 8.)
