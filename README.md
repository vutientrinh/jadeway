# Jadeway

A learning-oriented marketplace, e-wallet and payment platform: a Spring Boot payment backend,
a React web app and an Expo mobile app, in one repository.

| Folder | What | Run it |
| --- | --- | --- |
| `backend/` | Payment service: Spring Boot 4, PostgreSQL, Kafka, transactional outbox | `cd backend; docker compose up -d` (API on `:8081`), tests `.\mvnw.cmd test` (needs Docker) |
| `frontend/` | Web app: Vite + React + TypeScript + TanStack Query | `cd frontend; npm ci; npm run dev` (`:5173`) |
| `apps/` | Mobile app: Expo + Expo Router | `cd apps; npm ci; npm run mock` then `npm start` |
| `tools/mock-server/` | Fake backend on `:4010`, reuses `frontend/src/mocks` | `cd tools/mock-server; npm ci; npm run mock` |
| `docs/` | Product plan (`docs/product/`), design (`docs/design/DESIGN.md`), API contracts | — |

Backend guides: [`backend/docs/`](backend/docs/).

History: combined on 2026-11-28 from the repos `payment`, `frontend` and `apps` (now archived),
with their full commit history.
