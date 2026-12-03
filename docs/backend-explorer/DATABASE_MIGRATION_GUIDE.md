# Database Migration Guide

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Model defaults do not replace migrations. The current wallet debt migration is dry-run by default and restricts production writes to the arrows_prod database with explicit confirmation. Back up, run read-only audits, rehearse on a replica and inspect counts before applying.

## Source references

- `server/src/scripts/migrate-wallet-debt.ts`
- `server/src/scripts/audit-wallets.ts`
- `server/src/config/env.ts`

## Limitations and release notes

There is no complete versioned migration framework for all historic collections.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
