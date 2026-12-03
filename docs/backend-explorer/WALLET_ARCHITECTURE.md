# Wallet Architecture

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Wallet.balance is spendable coins; Wallet.debtBalance records unrecovered refund coins. `applyWalletDelta` performs the CAS update and CoinTransaction write in one transaction. Credits repay debt first; spending is blocked while debt remains. Client account balances never merge local cached coins.

## Source references

- `server/src/modules/economy/wallet-ledger.ts`
- `server/src/database/models/Economy.ts`
- `server/src/modules/economy/routes.ts`
- `src/game/cloud.ts`

## Limitations and release notes

MongoDB transactions require a replica set or sharded cluster. Guest currency remains local and separate.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
