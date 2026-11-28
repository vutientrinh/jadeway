# Event monitor

Inspect outbox delivery and retries.

## Figma frames

- [Event monitor — Success](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136981)
- [Event monitor — Loading](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-137001)
- [Event monitor — Empty](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-137021)
- [Event monitor — Error](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-137040)

## Layout and components

Desktop frame 1440 × 900: 240px navigation rail; header and primary action above the content panel. See [components](components.md) for shared controls. Loading uses skeleton rows; empty offers a next action; error explains failure and offers retry. Status uses a visible label and symbol. Form and detail empty states depend on missing choices or history rather than a nonexistent resource.

## Data and interactions

- API: PROPOSED read-only outbox list/detail endpoints.
- Fields and validation: Proposed event type, status, attempts and next retry; no payload contents.
- Interaction: Refresh/filter and open detail; publication does not mean payment completion.
- Money uses decimal strings and decimal-safe arithmetic; render with Intl.NumberFormat without float conversion.
- Accessibility: keyboard access, visible focus, labeled controls, error associations and announcement; status is not color-only.

