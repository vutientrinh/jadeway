# Campaign API contract

`GET /api/campaigns` returns the public, read-only home campaign list. No authentication is required.

```ts
type Campaign = {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  href: string;
  image: string;
  tone: "brand" | "deal" | "neutral";
};
```

The response is a JSON array of campaigns, currently seeded with three English-language entries.
`href` is an app-relative destination. `image` is a browser-renderable image URL (the mock uses
transparent inline SVG data URIs so the hero slide background shows through; production may use
hosted image URLs). The endpoint has no query parameters or write operations.

`tone` is presentation metadata mapped to design tokens: `brand`, `deal`, or `neutral`; clients
must resolve these names through the active theme rather than introduce campaign-specific colors.
