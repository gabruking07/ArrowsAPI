import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import {
  NativePurchases,
  PURCHASE_TYPE,
  Transaction,
} from '@capgo/native-purchases';
import { getCloudPurchaseAccountToken, getCloudPurchaseAvailability, verifyCloudPurchase } from './cloud';

// Fallback when Play product details are unavailable; the Play Console price is used when available.
export const REMOVE_ADS_PRODUCT_ID =
  (import.meta.env.VITE_IAP_REMOVE_ADS_ID as string | undefined)?.trim() ||
  'remove_ads';

export const DEFAULT_REMOVE_ADS_PRICE = '₹49';

export interface CoinPackProduct {
  productId: string;
  coins: number;
  defaultPrice: string;
  badge?: 'popular' | 'best_value';
}

function readEnvId(raw: string | undefined, fallback: string): string {
  const trimmed = raw?.trim();
  return trimmed || fallback;
}

export const COIN_PACKS: CoinPackProduct[] = [
  {
    productId: readEnvId(
      import.meta.env.VITE_IAP_COINS_1000_ID as string | undefined,
      'coins_1000'
    ),
    coins: 1000,
    defaultPrice: '₹19',
  },
  {
    productId: readEnvId(
      import.meta.env.VITE_IAP_COINS_3000_ID as string | undefined,
      'coins_3000'
    ),
    coins: 3000,
    defaultPrice: '₹49',
  },
  {
    productId: readEnvId(
      import.meta.env.VITE_IAP_COINS_7000_ID as string | undefined,
      'coins_7000'
    ),
    coins: 7000,
    defaultPrice: '₹99',
  },
  {
    productId: readEnvId(
      import.meta.env.VITE_IAP_COINS_15000_ID as string | undefined,
      'coins_15000'
    ),
    coins: 15000,
    defaultPrice: '₹199',
    badge: 'popular',
  },
  {
    productId: readEnvId(
      import.meta.env.VITE_IAP_COINS_40000_ID as string | undefined,
      'coins_40000'
    ),
    coins: 40000,
    defaultPrice: '₹499',
  },
  {
    productId: readEnvId(
      import.meta.env.VITE_IAP_COINS_100000_ID as string | undefined,
      'coins_100000'
    ),
    coins: 100000,
    defaultPrice: '₹999',
  },
  {
    productId: readEnvId(
      import.meta.env.VITE_IAP_COINS_250000_ID as string | undefined,
      'coins_250000'
    ),
    coins: 250000,
    defaultPrice: '₹1,999',
    badge: 'best_value',
  },
];

export function getDefaultCoinPackPrices(): Record<string, string> {
  const prices: Record<string, string> = {};
  for (const pack of COIN_PACKS) {
    prices[pack.productId] = pack.defaultPrice;
  }
  return prices;
}

export function getCoinPackByProductId(
  productId: string
): CoinPackProduct | undefined {
  return COIN_PACKS.find((p) => p.productId === productId);
}

export type RemoveAdsPurchaseOutcome =
  | { status: 'purchased' }
  | { status: 'paused' }
  | { status: 'pending' }
  | { status: 'canceled' }
  | { status: 'not_native' }
  | { status: 'unavailable' }
  | { status: 'error' };

export type CoinPackPurchaseOutcome =
  | { status: 'purchased'; coins: number; balance: number; revision?: number; transactionKey: string }
  | { status: 'paused' }
  | { status: 'pending' }
  | { status: 'canceled' }
  | { status: 'not_native' }
  | { status: 'unavailable' }
  | { status: 'error' };

export interface GrantedCoinPackTx {
  productId: string;
  coins: number;
  balance: number;
  transactionKey: string;
}

export type RestorePurchaseOutcome =
  | { status: 'restored' }
  | { status: 'none' }
  | { status: 'not_native' }
  | { status: 'error' };

export function isTransactionValidForProduct(
  tx: Transaction,
  productId: string
): boolean {
  if (tx.productIdentifier !== productId) return false;
  if (Capacitor.getPlatform() === 'android') {
    return tx.purchaseState === '1';
  }
  return !tx.revocationDate;
}

export function isTransactionValidForRemoveAds(tx: Transaction): boolean {
  return isTransactionValidForProduct(tx, REMOVE_ADS_PRODUCT_ID);
}

function getTransactionUniqueKey(tx: Transaction): string {
  return (
    tx.transactionId ||
    `${tx.productIdentifier}_${tx.purchaseDate}`
  );
}

class PurchasesService {
  private configured = false;

  public isNative(): boolean {
    return Capacitor.isNativePlatform();
  }

  private async ensureConfigured(): Promise<void> {
    if (!this.isNative() || this.configured) return;
    try {
      await NativePurchases.configure({ autoFinishTransactions: false });
      this.configured = true;
    } catch {
      // Older native plugin builds ignore or throw on configure; proceed gracefully
    }
  }

  private async acknowledgeIfNeeded(tx: Transaction): Promise<void> {
    if (!this.isNative()) return;
    if (Capacitor.getPlatform() !== 'android') return;
    if (tx.purchaseState !== '1' || tx.isAcknowledged !== false) return;

    const token = tx.purchaseToken || tx.transactionId;
    if (!token) return;
    try {
      await NativePurchases.acknowledgePurchase({ purchaseToken: token });
    } catch {
      // Will retry on next entitlement sync if Play service was temporarily unavailable
    }
  }

  private async consumeOrFinishCoinTx(tx: Transaction): Promise<void> {
    if (!this.isNative()) return;
    if (Capacitor.getPlatform() === 'android') {
      const token = tx.purchaseToken || tx.transactionId;
      if (!token) return;
      try {
        await NativePurchases.consumePurchase({ purchaseToken: token });
      } catch {
        // Retry on next syncPendingCoinPurchases if Play service was momentarily offline
      }
      return;
    }
    if (tx.needsFinish && tx.transactionId) {
      try {
        await NativePurchases.finishTransaction({
          transactionId: tx.transactionId,
        });
      } catch {
        // StoreKit transaction queue will retry if needed
      }
    }
  }

  public async fetchRemoveAdsPrice(): Promise<string> {
    if (!this.isNative()) {
      return DEFAULT_REMOVE_ADS_PRICE;
    }

    try {
      await this.ensureConfigured();
      const { isBillingSupported } = await NativePurchases.isBillingSupported();
      if (!isBillingSupported) {
        return DEFAULT_REMOVE_ADS_PRICE;
      }

      const { products } = await NativePurchases.getProducts({
        productIdentifiers: [REMOVE_ADS_PRODUCT_ID],
        productType: PURCHASE_TYPE.INAPP,
      });

      const match = products.find(
        (p) => p.identifier === REMOVE_ADS_PRODUCT_ID && Boolean(p.priceString)
      );
      return match?.priceString || DEFAULT_REMOVE_ADS_PRICE;
    } catch {
      return DEFAULT_REMOVE_ADS_PRICE;
    }
  }

  public async fetchCoinPackPrices(): Promise<Record<string, string>> {
    const prices = getDefaultCoinPackPrices();
    if (!this.isNative()) {
      return prices;
    }

    try {
      await this.ensureConfigured();
      const { isBillingSupported } = await NativePurchases.isBillingSupported();
      if (!isBillingSupported) {
        return prices;
      }

      const { products } = await NativePurchases.getProducts({
        productIdentifiers: COIN_PACKS.map((p) => p.productId),
        productType: PURCHASE_TYPE.INAPP,
      });

      for (const product of products) {
        if (product.priceString && product.identifier in prices) {
          prices[product.identifier] = product.priceString;
        }
      }
      return prices;
    } catch {
      return prices;
    }
  }

  public async syncRemoveAdsEntitlement(): Promise<boolean> {
    if (!this.isNative()) return false;

    try {
      await this.ensureConfigured();
      const { isBillingSupported } = await NativePurchases.isBillingSupported();
      if (!isBillingSupported) return false;

      const { purchases } = await NativePurchases.getPurchases({
        productType: PURCHASE_TYPE.INAPP,
      });
      const validTx = purchases.find(isTransactionValidForRemoveAds);
      if (validTx?.purchaseToken) {
        const result = await verifyCloudPurchase(REMOVE_ADS_PRODUCT_ID, validTx.purchaseToken);
        if (result.verified && result.entitlement === 'remove_ads') { await this.acknowledgeIfNeeded(validTx); return true; }
      }

      try {
        const { transactions } = await NativePurchases.getUnfinishedTransactions();
        const unfinishedValid = transactions.find(isTransactionValidForRemoveAds);
        if (unfinishedValid?.purchaseToken) {
          const result = await verifyCloudPurchase(REMOVE_ADS_PRODUCT_ID, unfinishedValid.purchaseToken);
          if (result.verified && result.entitlement === 'remove_ads') { await this.acknowledgeIfNeeded(unfinishedValid); return true; }
        }
      } catch {
        // Optional recovery check
      }

      return false;
    } catch {
      return false;
    }
  }

  public async syncPendingCoinPurchases(): Promise<GrantedCoinPackTx[]> {
    if (!this.isNative()) return [];

    try {
      await this.ensureConfigured();
      const { isBillingSupported } = await NativePurchases.isBillingSupported();
      if (!isBillingSupported) return [];

      const collected: Transaction[] = [];
      try {
        const { purchases } = await NativePurchases.getPurchases({
          productType: PURCHASE_TYPE.INAPP,
        });
        collected.push(...purchases);
      } catch {
        // Ignore query error and still check unfinished transactions
      }

      try {
        const { transactions } = await NativePurchases.getUnfinishedTransactions();
        collected.push(...transactions);
      } catch {
        // Optional recovery check
      }

      const seenKeys = new Set<string>();
      const granted: GrantedCoinPackTx[] = [];

      for (const tx of collected) {
        const pack = getCoinPackByProductId(tx.productIdentifier);
        if (!pack || !isTransactionValidForProduct(tx, pack.productId)) {
          continue;
        }
        const key = getTransactionUniqueKey(tx);
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        if (!tx.purchaseToken) continue;
        const verified = await verifyCloudPurchase(pack.productId, tx.purchaseToken);
        if (!verified.verified) continue;
        await this.consumeOrFinishCoinTx(tx);
        if (!verified.duplicate && verified.coinsGranted === pack.coins) granted.push({ productId: pack.productId, coins: verified.coinsGranted, balance: verified.balance, transactionKey: key });
      }

      return granted;
    } catch {
      return [];
    }
  }

  public async purchaseRemoveAds(): Promise<RemoveAdsPurchaseOutcome> {
    if (!this.isNative()) {
      return { status: 'not_native' };
    }

    try {
      await this.ensureConfigured();
      const { isBillingSupported } = await NativePurchases.isBillingSupported();
      if (!isBillingSupported) {
        return { status: 'unavailable' };
      }

      // Query offerToken when Play Billing exposes multiple one-time offers
      let offerToken: string | undefined;
      try {
        const { products } = await NativePurchases.getProducts({
          productIdentifiers: [REMOVE_ADS_PRODUCT_ID],
          productType: PURCHASE_TYPE.INAPP,
        });
        const match = products.find(
          (p) => p.identifier === REMOVE_ADS_PRODUCT_ID
        );
        offerToken = match?.offerToken;
      } catch {
        // Proceed with default backward-compatible offer
      }

      const appAccountToken = await getCloudPurchaseAccountToken();
      if (!await getCloudPurchaseAvailability()) return { status: 'paused' };
      const transaction = await NativePurchases.purchaseProduct({
        productIdentifier: REMOVE_ADS_PRODUCT_ID,
        productType: PURCHASE_TYPE.INAPP,
        offerToken,
        appAccountToken,
        isConsumable: false,
        autoAcknowledgePurchases: false,
      });

      if (
        Capacitor.getPlatform() === 'android' &&
        transaction.purchaseState === '0'
      ) {
        return { status: 'pending' };
      }

      if (isTransactionValidForRemoveAds(transaction)) {
        const token = transaction.purchaseToken;
        if (!token) return { status: 'error' };
        const verified = await verifyCloudPurchase(REMOVE_ADS_PRODUCT_ID, token);
        if (!verified.verified || verified.entitlement !== 'remove_ads') return { status: 'error' };
        await this.acknowledgeIfNeeded(transaction);
        return { status: 'purchased' };
      }

      return { status: 'error' };
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;

      if (code === 'USER_CANCELED') {
        return { status: 'canceled' };
      }
      if (code === 'PURCHASE_PENDING') {
        return { status: 'pending' };
      }
      if (code === 'ITEM_ALREADY_OWNED') {
        const verified = await this.syncRemoveAdsEntitlement();
        return verified ? { status: 'purchased' } : { status: 'error' };
      }
      if (
        code === 'BILLING_UNAVAILABLE' ||
        code === 'ITEM_UNAVAILABLE' ||
        code === 'PRODUCT_NOT_FOUND' ||
        code === 'SERVICE_UNAVAILABLE' ||
        code === 'SERVICE_TIMEOUT' ||
        code === 'SERVICE_DISCONNECTED' ||
        code === 'BILLING_SETUP_FAILED' ||
        code === 'BILLING_SETUP_TIMEOUT' ||
        code === 'FEATURE_NOT_SUPPORTED'
      ) {
        return { status: 'unavailable' };
      }
      return { status: 'error' };
    }
  }

  public async purchaseCoinPack(
    productId: string
  ): Promise<CoinPackPurchaseOutcome> {
    const pack = getCoinPackByProductId(productId);
    if (!pack) {
      return { status: 'error' };
    }

    if (!this.isNative()) {
      return { status: 'not_native' };
    }

    try {
      await this.ensureConfigured();
      const { isBillingSupported } = await NativePurchases.isBillingSupported();
      if (!isBillingSupported) {
        return { status: 'unavailable' };
      }

      let offerToken: string | undefined;
      try {
        const { products } = await NativePurchases.getProducts({
          productIdentifiers: [pack.productId],
          productType: PURCHASE_TYPE.INAPP,
        });
        const match = products.find((p) => p.identifier === pack.productId);
        offerToken = match?.offerToken;
      } catch {
        // Fallback to default offer if product lookup wasn't populated
      }

      const appAccountToken = await getCloudPurchaseAccountToken();
      if (!await getCloudPurchaseAvailability()) return { status: 'paused' };
      const transaction = await NativePurchases.purchaseProduct({
        productIdentifier: pack.productId,
        productType: PURCHASE_TYPE.INAPP,
        offerToken,
        appAccountToken,
        isConsumable: false,
        autoAcknowledgePurchases: false,
      });

      if (
        Capacitor.getPlatform() === 'android' &&
        transaction.purchaseState === '0'
      ) {
        return { status: 'pending' };
      }

      if (isTransactionValidForProduct(transaction, pack.productId)) {
        const token = transaction.purchaseToken;
        if (!token) return { status: 'error' };
        const verified = await verifyCloudPurchase(pack.productId, token);
        if (!verified.verified || verified.coinsGranted !== pack.coins) return { status: 'error' };
        await this.consumeOrFinishCoinTx(transaction);
        return {
          status: 'purchased',
          coins: verified.duplicate ? 0 : verified.coinsGranted,
          balance: verified.balance,
          revision: verified.revision,
          transactionKey: getTransactionUniqueKey(transaction),
        };
      }

      return { status: 'error' };
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;

      if (code === 'USER_CANCELED') {
        return { status: 'canceled' };
      }
      if (code === 'PURCHASE_PENDING') {
        return { status: 'pending' };
      }
      if (code === 'ITEM_ALREADY_OWNED') {
        const recovered = await this.syncPendingCoinPurchases();
        const match = recovered.find((r) => r.productId === pack.productId);
        if (match) {
          return {
            status: 'purchased',
            coins: match.coins,
            balance: match.balance,
            transactionKey: match.transactionKey,
          };
        }
        return { status: 'error' };
      }
      if (
        code === 'BILLING_UNAVAILABLE' ||
        code === 'ITEM_UNAVAILABLE' ||
        code === 'PRODUCT_NOT_FOUND' ||
        code === 'SERVICE_UNAVAILABLE' ||
        code === 'SERVICE_TIMEOUT' ||
        code === 'SERVICE_DISCONNECTED' ||
        code === 'BILLING_SETUP_FAILED' ||
        code === 'BILLING_SETUP_TIMEOUT' ||
        code === 'FEATURE_NOT_SUPPORTED'
      ) {
        return { status: 'unavailable' };
      }
      return { status: 'error' };
    }
  }

  public async restoreRemoveAdsPurchase(): Promise<RestorePurchaseOutcome> {
    if (!this.isNative()) {
      return { status: 'not_native' };
    }

    try {
      await this.ensureConfigured();
      await NativePurchases.restorePurchases();
      const owned = await this.syncRemoveAdsEntitlement();
      return { status: owned ? 'restored' : 'none' };
    } catch {
      return { status: 'error' };
    }
  }

  public async onTransactionUpdate(
    handler: (grantedRemoveAds: boolean) => void,
    onCoinPackGranted?: (granted: GrantedCoinPackTx) => void
  ): Promise<(() => void) | null> {
    if (!this.isNative()) return null;

    try {
      await this.ensureConfigured();
      const listener: PluginListenerHandle =
        await NativePurchases.addListener('transactionUpdated', (tx) => {
          if (isTransactionValidForRemoveAds(tx)) {
            if (!tx.purchaseToken) return;
            void verifyCloudPurchase(REMOVE_ADS_PRODUCT_ID, tx.purchaseToken).then((verified) => {
              if (!verified.verified || verified.entitlement !== 'remove_ads') return;
              return this.acknowledgeIfNeeded(tx).then(() => handler(true));
            }).catch(() => undefined);
            return;
          }

          const pack = getCoinPackByProductId(tx.productIdentifier);
          if (pack && isTransactionValidForProduct(tx, pack.productId)) {
            const key = getTransactionUniqueKey(tx);
            if (!tx.purchaseToken) return;
            void verifyCloudPurchase(pack.productId, tx.purchaseToken).then(async (verified) => {
              if (!verified.verified || verified.coinsGranted !== pack.coins) return;
              await this.consumeOrFinishCoinTx(tx);
              if (!verified.duplicate) onCoinPackGranted?.({ productId: pack.productId, coins: verified.coinsGranted, balance: verified.balance, transactionKey: key });
            }).catch(() => undefined);
          }
        });
      return () => {
        void listener.remove().catch(() => {});
      };
    } catch {
      return null;
    }
  }
}

export const purchases = new PurchasesService();
