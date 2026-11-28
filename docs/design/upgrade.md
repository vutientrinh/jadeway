# UI upgrade: in-app directions

Each prototype uses mock data, shared money and status components, URL-backed controls, and read-only actions. Loading, empty, no-results and retry states are provided; mutation conflicts and permission states are not applicable. No invented payment transitions are shown.

## D — Stripe-grade overview
Light surfaces, an unboxed metric band and period comparison lead into one wide metric-switching area chart. A semantic recent-payments table with relative amount bars sits beside a stacked status breakdown. On mobile, metrics and lower sections stack. Payment detail uses a receipt and activity column.

## E — Ops console
A dark 48px rail and updating payment ticker frame a compact three-panel triage dashboard. Orders and payments use list/detail selection; J/K moves through the filtered list and Enter opens the selected record. On mobile, panels stack while the rail remains available. Status color is paired with labels and icons.

## F — Modern card workspace
A softly tinted workspace groups rounded KPI cards and their mini charts with an asymmetric status, methods, customers and recent-activity grid. Orders default to a status board with an accessible table toggle. Cards stack on mobile, and surfaces follow the application theme.

Self-review: the dashboards now use separate layout components and differ in silhouette as well as color. Avoided ornamental gradients and invented values; percentages use current mock data and money arithmetic uses Big.js. Browser screenshots and contrast measurements remain to be checked in an environment with browser access.
