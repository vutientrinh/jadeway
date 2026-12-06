# Jadeway — overview (read this first)

> Updated 2026-12-05. One page: what the project is, where every doc lives, what is done, what is next.

Jadeway is a learning project: a **marketplace with a built-in e-wallet and payment platform**.
Many sellers sell to shoppers; shoppers pay from a wallet (or by QR); the platform holds the money
until delivery, then pays the seller minus commission. External parties (banks, carriers, eKYC) are
simulated; the rules and the money flow are real.

## Status

| Part | Stack | Built by | State | Tests (2026-12-05) |
| --- | --- | --- | --- | --- |
| `backend/` | Spring Boot 4.1, PostgreSQL 17, Kafka, Flyway | you, with step-by-step guides | Payment flow is real: outbox, executor, reconciliation, dead letter topic. No auth, no marketplace / wallet / ledger APIs yet | 26 green |
| `frontend/` | React 19, Vite, TanStack Query, Tailwind v4, MSW | AI team | Whole web product on a **mock API**: storefront, seller portal, banking, admin, returns | 341 green |
| `apps/` | Expo SDK 58, Expo Router | AI team | Shopper mobile app on the shared mock server: shopping, orders, wallet, returns | 131 green, `tsc` clean |
| `tools/mock-server/` | Node | AI team | Fake backend on `:4010`, reuses `frontend/src/mocks` for the app | — |

Web and app run on mocks. To use the real backend, the backend must first implement the API in
`docs/product/api/`, starting with auth.

## Next, in order

1. **Backend:** `backend/docs/security-auth-guide.md` (JWT login, roles, migration V5), then the Redis OTP guide, then operations (roadmap Task 6).
2. **Web + app:** the open items in `frontend/docs/README.md` and `apps/docs/README.md` (checks, account hub, motion, i18n, back office by role, money-out slice).
3. **Join the halves:** switch web (`VITE_MOCK=0`) and app (`EXPO_PUBLIC_API_URL`) to the real backend, endpoint by endpoint.

## Docs map

```
docs/                          shared by all three parts
  OVERVIEW.md                  this file
  product/                     WHAT we build (the spec)
    README.md                  client brief, actors, system map, glossary
    features.md                feature catalog with IDs (IAM-01, WAL-03, ...)
    business-rules.md          money, wallet, ledger, escrow, refunds, state machines
    flows-and-events.md        workflows and the Kafka event catalog
    screens-web.md             every web screen (W-, S-, A-, B- ids)
    screens-mobile.md          every app screen (M- ids)
    roadmap.md                 phases P0-P5
    api/                       API contracts the mocks implement and the backend must build
    overview.html              visual one-page version of the product plan (draft v0.1)
  design/                      HOW it looks (web + app)
    DESIGN.md                  the rules: colour, type, money, status, components
    DESIGN-PLAN-v2.md          the full design plan behind DESIGN.md
    assets.md, brand/, illustrations/   logo, icons, empty/success art
  i18n/                        English + Vietnamese strings and glossary

backend/docs/                  README.md (to do) · DONE.md (finished) · roadmap · guides not built yet
frontend/docs/                 README.md (to do) · DONE.md (finished) · HOW-IT-WORKS.md
apps/docs/                     README.md (to do) · DONE.md (finished)
```

## Where to start

| I want to… | Read |
| --- | --- |
| understand the product | `docs/product/README.md`, then `features.md` and `business-rules.md` |
| work on the backend | `backend/docs/README.md`, then the guide it points to |
| work on the web | `frontend/docs/README.md`, `frontend/docs/HOW-IT-WORKS.md`, `docs/product/screens-web.md` |
| work on the app | `apps/docs/README.md`, `docs/product/screens-mobile.md` |
| build or change an API | `docs/product/api/` (the contract), then `backend/docs/README.md` |
| style a screen | `docs/design/DESIGN.md` |
| translate | `docs/i18n/` |

## Docs rules (so this stays clean)

- Each of `backend/`, `frontend/`, `apps/` has its own `docs/` folder with `README.md` (what is left to do) and `DONE.md` (what is finished).
- When a task is finished: add 3–5 lines to that folder's `DONE.md`, tick it off in its `README.md`, update the Status table here, and delete the task's one-off plan or guide. Git history keeps it.
- Root `docs/` holds only what all parts share: the product spec, the design rules and assets, i18n.
- Team process files (`team/`, `CLAUDE.md`, `AGENTS.md`, `PROJECT.md`, `docs/migration/`) are local-only and not in the repo.

## Cleanup log (2026-12-05)

Removed because finished or superseded (all still in git history):
backend guides for Tasks 4, 5 and 7 and `docs/backend/p0-backend-guide.md` (now `backend/docs/DONE.md`);
`frontend/src/features/*/PLAN.md` (now `frontend/docs/DONE.md`); `docs/frontend/` (early admin inventory,
replaced by `docs/product/`); the early per-screen design notes, `tokens.md` and `tokens.json` in
`docs/design/` (replaced by `DESIGN.md`, which now carries their component rules).
