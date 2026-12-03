# Wallet Reconciliation

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Use `npm --prefix server run db:check-indexes` and `db:audit-wallets` for read-only checks. `db:migrate-safe` defaults to dry-run and guards production writes. Compare purchase/refund sources with coin_transactions; fix discrepancies using audited admin adjustments, never direct balance edits.

## Source references

- `server/src/scripts/audit-wallets.ts`
- `server/src/scripts/check-indexes.ts`
- `server/src/scripts/migrate-wallet-debt.ts`
- `server/src/modules/billing/play-refunds.ts`

## Limitations and release notes

Back up and rehearse write migrations against a production-like replica.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
