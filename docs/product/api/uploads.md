# Uploads and product video: mock contract

> Lead, 2026-12-10, from BA TASK-056 §2.3 (M-01 to M-07). This is the backend contract (`backend/docs/plan/api-contract.md` item 14, api-inventory §1.13, T8b). The web MSW and `tools/mock-server` implement it **now**, so the screens do not change when the real backend (MinIO) arrives.

## 1. Presign

`POST /api/uploads/presign`. You must be signed in; the purpose decides which role may use it.

Request:
```json
{ "purpose": "PRODUCT_IMAGE", "contentType": "image/jpeg", "size": 734003, "fileName": "front.jpg" }
```

`201` response:
```json
{
  "uploadId": "0190b6c8-…",
  "objectKey": "product-media/products/0190b6c8-….jpg",
  "uploadUrl": "/api/_mock/uploads/0190b6c8-…",
  "method": "PUT",
  "headers": { "Content-Type": "image/jpeg" },
  "expiresAt": "2026-12-10T10:15:00Z"
}
```

Errors (ProblemDetail, `detail` is shown to the user):

| Status | When | Example `detail` |
|---|---|---|
| 422 | type not allowed, or size over the limit | "Images must be JPG, PNG or WebP, up to 5 MB." |
| 403 | purpose not allowed for the role (a shopper asks for `PRODUCT_IMAGE`) | "You cannot upload this file." |
| 429 | more than 30 presigns per minute per user | "Too many uploads. Try again in a minute." |

## 2. Limits: one table, the same constants in the mock, the clients and the backend

| Purpose | Types | Max size | Max count | Who | Bucket (later) |
|---|---|---|---|---|---|
| `PRODUCT_IMAGE` | image/jpeg, image/png, image/webp | 5 MB | 9 per product | seller owner/staff | `product-media` (public) |
| `PRODUCT_VIDEO` | video/mp4 | 50 MB, ≤ 60 s | 1 per product | seller owner/staff | `product-media` (public) |
| `SHOP_LOGO`, `SHOP_BANNER` | images | 5 MB | 1 each | seller owner | `product-media/shops/` (public) |
| `SELLER_ID_IMAGE` | images | 5 MB | front + back | seller owner (onboarding) | `seller-documents` (private) |
| `SELLER_DOCUMENT` | images + application/pdf | 10 MB | 5 | seller owner (onboarding) | `seller-documents` (private) |
| `RETURN_PHOTO` | images | 5 MB | 5 per return | shopper | `return-evidence` (private) |

- Web: put these in one module, `src/lib/uploads.ts` (`UPLOAD_LIMITS`). Replace every `accept="image/*"` with the exact list.
- The old texts "1 MB each / 3 MB total" go away.
- The client checks the limits before presign, for a fast message; the server checks them again.
- No avatar upload: avatars stay initials. Campaign images stay seed-only. eKYC tier 2 photos stay mock (P4).

## 3. PUT the bytes

```ts
await fetch(uploadUrl, { method: "PUT", headers, body: file }); // NO Authorization header
```

- Mock: `PUT /api/_mock/uploads/{uploadId}` answers `200` with an empty body.
  - **Web MSW:** keep the bytes in IndexedDB (key = `uploadId`) and serve them back as an object URL, so a reload keeps the picture.
  - **mock-server:** keep the bytes in memory.
- Real backend: `uploadUrl` is a presigned MinIO URL on another host. That is why the client must never add `Authorization`, and must send exactly `headers`.
- Show upload progress for video. `fetch` has no upload progress, so use `XMLHttpRequest` for the PUT in `uploadFile()`.

## 4. Attach: entity writes take references, not data URIs or names

| Endpoint | Field before | Field now |
|---|---|---|
| `PUT /seller/onboarding/owner` | ID file names | `idFrontImage: {uploadId}`, `idBackImage: {uploadId}` |
| `PUT /seller/onboarding/documents` | `documentNames: string[]` | `documents: [{uploadId, name}]` |
| `POST/PUT /seller/products` | `images: string[]` (data URIs) | `images: [{uploadId} \| {url}]` (order = display order; `{url}` keeps an existing image) + `video?: {uploadId} \| null` |
| `PUT /seller/settings` | `logoUrl`, `bannerUrl` (data URIs) | `logo?: {uploadId}`, `banner?: {uploadId}` |
| `POST /me/returns` | `photos: string[]` | `photos: [{uploadId}]` |

The server (and the mock) checks on attach:
- the upload belongs to the caller;
- its purpose matches the field;
- it was not attached before.

Errors: `422` "This file cannot be used here." (unknown, already used, or wrong purpose), and `403` (someone else's upload).

Reads stay the same for public files: `images: string[]` (URLs). Private files come back as `{objectKey, name, contentType, size, url, expiresAt}`, where `url` is short-lived. The mock gives an object URL and an `expiresAt` 5 minutes ahead.

## 5. Product video

```ts
ProductDetail.video?: { url: string; posterUrl: string; durationSeconds: number }
```

- **Seller editor (S-04):** one video slot after the images:
  - pick an mp4;
  - the client reads the duration with a `<video>` element and rejects anything over 60 s;
  - show upload progress;
  - allow remove and replace.
- **PDP (W-13 web, M-13 app):** the video is the **first** gallery item.
  - It shows the poster (= first image) with a play button and plays inline with controls.
  - It never autoplays with sound.
  - With reduced motion, no autoplay at all.
- **Admin moderation (A-13):** the video plays in the review panel before approve.
- **Seed:** no seeded product has a video. The mock has no binary assets, so the demo starts by uploading one.

## 6. Small contract changes that ride along (BA TASK-056)

- **G12 "Confirm received":** `POST /me/orders/{id}/confirm-received` only records `receivedConfirmedAt`; the order stays `DELIVERED`. `COMPLETED` comes only from the daily job after the return window.
  - The mock gets a dev action that runs the job: `POST /api/dev/orders/complete-due`, plus a button in the web dev controls.
  - The label after confirming: "Received. Completes on <date>".
- **P0 payment form:** the web legacy `PaymentForm` sends an `Idempotency-Key` header, one key per submit attempt. Keep the same key when the user retries the same attempt.
- **Generated API types:** add `"api:types": "openapi-typescript http://localhost:8081/v3/api-docs -o src/api/schema.generated.d.ts"` to `frontend/package.json`. Do **not** touch `src/api/schema.d.ts`, and do not import the generated file yet.
