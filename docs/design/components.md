# Components

[Component library in Figma](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136189)

- [Button](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136189): Variant Primary, Variant Secondary, Variant Destructive, Variant Disabled.
- [Input](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136198): State Default, State Filled, State Error, State Disabled.
- [Select](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136205): State Default, State Selected, State Error.
- [Badge](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136224): Status PENDING, Status PROCESSING, Status COMPLETED, Status FAILED, Status REFUNDED, Status PAYMENT_PROCESSING, Status PAID, Status PAYMENT_FAILED, Status CANCELLED.
- [Table](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136231): State Populated, State Empty, State Loading.
- [Dialog](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136236): State Confirm, State Conflict.
- [Card](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136241): Type Default, Type Stat.
- [Toast](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136246): State Success, State Error.
- [EmptyState](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136251): Type Default, Type Filtered.
- [ErrorState](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136254): Type Default.
- [Skeleton](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136259): Type Row, Type Card.
- [Sidebar](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136264): State Default, State Active.
- [MoneyText](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136269): Type Amount, Type Zero.
- [StatusTimeline](https://www.figma.com/design/gCzTgaq4CqW1y5hegGpwtP/Payment-Team?node-id=12068-136276): State Processing, State Failed, State Completed.

Use labels and icons for status, keyboard-operable controls and visible focus. MoneyText is right-aligned; use tabular numerals in implementation. Table pagination is server-driven when the contract is available. Dialogs return focus to their trigger; Toast announcements must not steal focus. Timeline entries come from server history, never inferred transitions.

