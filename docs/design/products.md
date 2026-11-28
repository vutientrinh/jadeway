# Products

Manage the catalog.

## Figma frames

- [Products — Success](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136432)
- [Products — Loading](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136451)
- [Products — Empty](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136471)
- [Products — Error](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136490)

## Layout and components

Desktop frame 1440 × 900: 240px navigation rail; header and primary action above the content panel. See [components](components.md) for shared controls. Loading uses skeleton rows; empty offers a next action; error explains failure and offers retry. Status uses a visible label and symbol. Form and detail empty states depend on missing choices or history rather than a nonexistent resource.

## Data and interactions

- API: GET/POST /product; GET/PUT/DELETE /product/{id}; planned /products rename.
- Fields and validation: id, productName, productDescription, unitPrice; name/description required and price positive.
- Interaction: Create/edit and confirm deletion; handle 409 and clarify referenced-product behavior with backend.
- Money uses decimal strings and decimal-safe arithmetic; render with Intl.NumberFormat without float conversion.
- Accessibility: keyboard access, visible focus, labeled controls, error associations and announcement; status is not color-only.

