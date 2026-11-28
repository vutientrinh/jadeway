# Customers

Create, edit and soft-delete customers.

## Figma frames

- [Customers — Success](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136355)
- [Customers — Loading](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136374)
- [Customers — Empty](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136394)
- [Customers — Error](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136413)

## Layout and components

Desktop frame 1440 × 900: 240px navigation rail; header and primary action above the content panel. See [components](components.md) for shared controls. Loading uses skeleton rows; empty offers a next action; error explains failure and offers retry. Status uses a visible label and symbol. Form and detail empty states depend on missing choices or history rather than a nonexistent resource.

## Data and interactions

- API: GET/POST /customers; GET/PUT/DELETE /customers/{id}.
- Fields and validation: id, firstName, lastName, email and phoneNumber; all editable fields required, email validated.
- Interaction: Create/edit dialog and delete confirmation; preserve values on 400 or duplicate-email 409.
- Money uses decimal strings and decimal-safe arithmetic; render with Intl.NumberFormat without float conversion.
- Accessibility: keyboard access, visible focus, labeled controls, error associations and announcement; status is not color-only.

