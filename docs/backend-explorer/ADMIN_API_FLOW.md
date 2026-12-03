> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [ADMIN_INTEGRATION_HANDOFF](ADMIN_INTEGRATION_HANDOFF.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Admin API flow

Admin routes are authenticated by requireAdminService at the /api/v1/admin router. Sensitive changes are recorded in ArrowsAudit with actor, action, target, reason or before/after values, and request ID where implemented.

```mermaid
flowchart TD
  Portal[Admin service caller] --> Signed[Signed X-Kt request]
  Signed --> Auth[requireAdminService]
  Auth --> Overview[Overview and player reads]
  Auth --> Review[Player status, inventory, migration review]
  Auth --> Economy[Wallet transactions]
  Auth --> Catalog[Cosmetic catalog]
  Auth --> Codes[Redeem codes]
  Auth --> Config[Game configuration]
  Auth --> Billing[Billing settings]
  Review --> Audit[Audit log]
  Economy --> Audit
  Catalog --> Audit
  Codes --> Audit
  Config --> Audit
  Billing --> Audit
```

The API exposes overview, filtered/paginated player listing and detail, status change, inventory grant/review, legacy migration coin review, purchase listing, wallet ledger adjustments, cosmetic management, redeem-code management, configuration publication, and billing settings. There is no standalone admin UI in this repository; this is an integration surface.

Migration approval records a review decision but does not credit the legacy claimed coin amount. Inventory approval can promote a legacy cosmetic claim. The false inventory approval branch reports not approved without mutating/rejecting the item. See AUTHORIZATION_FLOW.md and API_ENDPOINTS.md.

Source: [admin handlers](../../server/src/routes/admin.ts), [admin signing middleware](../../server/src/middleware/admin-service.ts), and [admin route modules](../../server/src/modules).
