# Orders

Create, inspect and manage orders before payment.

## Figma frames

- [Orders list — Success](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136509)
- [Orders list — Loading](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136529)
- [Orders list — Empty](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136549)
- [Orders list — Error](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136568)
- [Orders create — Success](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136587)
- [Orders create — Loading](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136608)
- [Orders create — Empty](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136628)
- [Orders create — Error](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136647)
- [Orders detail — Success](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136666)
- [Orders detail — Loading](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136687)
- [Orders detail — Empty](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136707)
- [Orders detail — Error](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136726)

## Layout and components

Desktop frame 1440 × 900: 240px navigation rail; header and primary action above the content panel. See [components](components.md) for shared controls. Loading uses skeleton rows; empty offers a next action; error explains failure and offers retry. Status uses a visible label and symbol. Form and detail empty states depend on missing choices or history rather than a nonexistent resource.

## Data and interactions

- API: GET/POST /orders; GET/PUT/DELETE /orders/{id}; GET /customers and /product.
- Fields and validation: orderCode, customerId, items productId/quantity, snapshot price, orderAmount and status. Order code nonblank, customer and product required, items nonempty and quantity positive.
- Interaction: Live total is an estimate; server total is authoritative. On locked-order 409 retain input and refresh state. POST currently returns no ID.
- Money uses decimal strings and decimal-safe arithmetic; render with Intl.NumberFormat without float conversion.
- Accessibility: keyboard access, visible focus, labeled controls, error associations and announcement; status is not color-only.

