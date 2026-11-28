# Dashboard

Overview of payment counts and recent activity.

## Figma frames

- [Dashboard — Success](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136277)
- [Dashboard — Loading](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136297)
- [Dashboard — Empty](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136317)
- [Dashboard — Error](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136336)

## Layout and components

Desktop frame 1440 × 900: 240px navigation rail; header and primary action above the content panel. See [components](components.md) for shared controls. Loading uses skeleton rows; empty offers a next action; error explains failure and offers retry. Status uses a visible label and symbol. Form and detail empty states depend on missing choices or history rather than a nonexistent resource.

## Data and interactions

- API: GET /payments; PROPOSED aggregate and recent-order contract.
- Fields and validation: Status counts and recent payment id/status/method/orderId; amount and timestamps depend on enriched response.
- Interaction: Select a row to open payment detail.
- Money uses decimal strings and decimal-safe arithmetic; render with Intl.NumberFormat without float conversion.
- Accessibility: keyboard access, visible focus, labeled controls, error associations and announcement; status is not color-only.

