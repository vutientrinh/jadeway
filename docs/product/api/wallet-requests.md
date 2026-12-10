# Request money (wallet requests) data contract

Contract written by mobile-dev-2 (`team/reports/TASK-032-mobile-dev-2.md`), approved by the Lead. MSW implementation:
`frontend/src/mocks/banking.ts` (served to the app by `tools/mock-server`). Shopper sign-in required; errors are
problem+json. Amounts are whole-VND decimal strings. **Money never moves here**: accepting only records the decision, the
payer then sends the money through the normal `POST /api/wallets/me/transfers`.

```ts
type MoneyRequest = {
  id: string;
  direction: "INCOMING" | "OUTGOING";   // from the signed-in user's point of view
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";
  amount: string;
  note: string;                          // up to 140 characters, may be empty
  counterparty: {                        // the other person
    userId: string;
    maskedName: string;
    maskedPhone: string;
    phone?: string;                      // INCOMING only: full number, to prefill Send
  };
  createdAt: string;                     // ISO-8601
};
```

| Method + path | Request | Response | Errors |
| --- | --- | --- | --- |
| `GET /api/wallets/me/requests?direction=INCOMING\|OUTGOING` | | `200 MoneyRequest[]`, newest first | 400 bad `direction`, 401 |
| `POST /api/wallets/me/requests` | header `Idempotency-Key`; `{ fromUserId, amount, note }` | `201 MoneyRequest` (OUTGOING, PENDING). The same key and body returns the same response; the same key with another body is `409` | 400 no key / amount not a positive whole number / note over 140; 404 unknown `fromUserId`; 422 asking yourself; 401 |
| `POST /api/wallets/me/requests/{id}/accept` | | `200 MoneyRequest` (ACCEPTED), payer only | 404 (also for the wrong user); 409 not PENDING |
| `POST /api/wallets/me/requests/{id}/decline` | | `200 MoneyRequest` (DECLINED), payer only | 404; 409 |
| `POST /api/wallets/me/requests/{id}/cancel` | | `200 MoneyRequest` (CANCELLED), requester only | 404; 409 |

The payer also gets a shopper notification (`kind: "WALLET"`, `href: "/wallet/request"`) in `GET /api/me/notifications`.
One stored row serves both sides, so the payer's INCOMING view and the requester's OUTGOING view always agree on `status`.
