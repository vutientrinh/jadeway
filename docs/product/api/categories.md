# Catalog category contract

`GET /api/catalog/categories` is public and returns the flat category list in display order. The list has at most two levels: top-level categories have `parentId: null`; sub-categories refer to their parent's `id`. Sub-categories are real browseable categories, and each seeded leaf has LIVE products.

```ts
type Category = {
  id: string;
  slug: string;
  name: string;
  parentId: string | null;
  iconName: string; // lowercase Lucide icon key
  attributes?: string[];
  productCount?: number; // LIVE products in this category; parents include child categories
};
```

Order is the response array order; no `sortOrder` field is defined. Clients can build the tree by attaching each row to the row whose `id` matches its `parentId`, preserving response order. `productCount` is additive and reflects LIVE products only. The catalog's `category=<parent slug>` filter includes products in its direct children.

For highlighted category previews, clients may use `GET /api/catalog/products?category=<slug>&sort=best_selling&size=4`. The commerce hook caches this result for five minutes and accepts a null slug to defer fetching until the category is in view or focused.
