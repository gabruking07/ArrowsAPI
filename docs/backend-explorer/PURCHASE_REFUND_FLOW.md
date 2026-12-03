# Purchase Refund Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Voided purchases are matched by keyed token hash. The system reverses recoverable purchased coins, records any shortfall as debt, marks the purchase refunded, and deactivates its entitlement. Refund handling and future debt recovery are ledgered and idempotent.

## Source references

- `server/src/modules/billing/play-refunds.ts`
- `server/src/database/models/Operations.ts`
- `server/src/modules/economy/wallet-ledger.ts`
- `server/src/routes/admin.ts`

## Limitations and release notes

Reversal is capped at outstanding grant and available balance; unrecovered coins remain debt.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
