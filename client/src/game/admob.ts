import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  AppOpenAdPluginEvents,
  BannerAdOptions,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
  RewardInterstitialAdPluginEvents,
} from '@capacitor-community/admob';

// Configured AdMob App & Ad Unit IDs
export const ADMOB_APP_ID =
  (import.meta.env.VITE_ADMOB_APP_ID as string | undefined)?.trim() ||
  'ca-app-pub-2937970188945235~4504499908';

// Google's official Android sample AdMob Ad Unit IDs (used only when VITE_ADMOB_TESTING="true")
const GOOGLE_TEST_BANNER_ID = 'ca-app-pub-3940256099942544/6300978111';
const GOOGLE_TEST_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
const GOOGLE_TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';
const GOOGLE_TEST_REWARDED_INTERSTITIAL_ID =
  'ca-app-pub-3940256099942544/5354046379';
const GOOGLE_TEST_APP_OPEN_ID = 'ca-app-pub-3940256099942544/9257395921';

const LIVE_BANNER_ID = 'ca-app-pub-2937970188945235/7504012426';
const LIVE_INTERSTITIAL_ID = 'ca-app-pub-2937970188945235/8140492589';
const LIVE_REWARDED_ID = 'ca-app-pub-2937970188945235/3293304672';
const LIVE_REWARDED_INTERSTITIAL_ID = 'ca-app-pub-2937970188945235/4937558837';
const LIVE_APP_OPEN_ID = 'ca-app-pub-2937970188945235/2888165908';

const IS_TESTING = import.meta.env.VITE_ADMOB_TESTING === 'true';

function resolveAdUnitId(
  envValue: unknown,
  liveFallback: string,
  testFallback: string
): string {
  if (IS_TESTING) {
    return testFallback;
  }
  if (typeof envValue === 'string' && envValue.trim().length > 0) {
    return envValue.trim();
  }
  return liveFallback;
}

const BANNER_AD_ID = resolveAdUnitId(
  import.meta.env.VITE_ADMOB_BANNER_ID,
  LIVE_BANNER_ID,
  GOOGLE_TEST_BANNER_ID
);
const INTERSTITIAL_AD_ID = resolveAdUnitId(
  import.meta.env.VITE_ADMOB_INTERSTITIAL_ID,
  LIVE_INTERSTITIAL_ID,
  GOOGLE_TEST_INTERSTITIAL_ID
);
const REWARDED_AD_ID = resolveAdUnitId(
  import.meta.env.VITE_ADMOB_REWARDED_ID,
  LIVE_REWARDED_ID,
  GOOGLE_TEST_REWARDED_ID
);
const REWARDED_INTERSTITIAL_AD_ID = resolveAdUnitId(
  import.meta.env.VITE_ADMOB_REWARDED_INTERSTITIAL_ID,
  LIVE_REWARDED_INTERSTITIAL_ID,
  GOOGLE_TEST_REWARDED_INTERSTITIAL_ID
);
const APP_OPEN_AD_ID = resolveAdUnitId(
  import.meta.env.VITE_ADMOB_APP_OPEN_ID,
  LIVE_APP_OPEN_ID,
  GOOGLE_TEST_APP_OPEN_ID
);

export type RewardedAdResult =
  | { rewarded: true }
  | {
      rewarded: false;
      reason:
        | 'not_native'
        | 'not_configured'
        | 'ads_removed'
        | 'not_ready'
        | 'dismissed'
        | 'error';
    };

class AdMobService {
  private initPromise: Promise<boolean> | null = null;
  private initialized = false;
  private adsDisabled = false;
  private entitlementRestorePending = false;
  private bannerVisible = false;
  private bannerHeightPx = 0;
  private interstitialReady = false;
  private rewardedReady = false;
  private rewardedInterstitialReady = false;
  private appOpenReady = false;
  private lastAppOpenShownAt = 0;
  private campaignAdvanceCount = 0;
  private privacyOptionsRequired = false;
  private bannerListeners = new Set<(heightPx: number) => void>();
  private privacyListeners = new Set<(required: boolean) => void>();

  public isNative(): boolean {
    return Capacitor.isNativePlatform();
  }

  public isPrivacyOptionsRequired(): boolean {
    return this.privacyOptionsRequired;
  }

  public onPrivacyOptionsChange(
    listener: (required: boolean) => void
  ): () => void {
    this.privacyListeners.add(listener);
    listener(this.privacyOptionsRequired);
    return () => {
      this.privacyListeners.delete(listener);
    };
  }

  private setPrivacyOptionsRequired(required: boolean): void {
    if (this.privacyOptionsRequired === required) return;
    this.privacyOptionsRequired = required;
    for (const listener of this.privacyListeners) {
      listener(required);
    }
  }

  public isAdsRemoved(): boolean {
    return this.adsDisabled;
  }

  public setAdsRemoved(removed: boolean): void {
    this.adsDisabled = removed;
    if (removed) {
      this.appOpenReady = false;
      this.interstitialReady = false;
      void this.hideBanner();
    }
  }

  public setEntitlementRestorePending(pending: boolean): void {
    this.entitlementRestorePending = pending;
  }

  public getBannerHeight(): number {
    return this.bannerHeightPx;
  }

  public onBannerHeightChange(listener: (heightPx: number) => void): () => void {
    this.bannerListeners.add(listener);
    listener(this.bannerHeightPx);
    return () => {
      this.bannerListeners.delete(listener);
    };
  }

  private emitBannerHeight(heightPx: number): void {
    const safeHeight = Math.max(0, Math.round(heightPx));
    if (this.bannerHeightPx === safeHeight) return;
    this.bannerHeightPx = safeHeight;
    for (const listener of this.bannerListeners) {
      listener(safeHeight);
    }
  }

  public async initialize(muted: boolean): Promise<boolean> {
    if (!this.isNative()) return false;
    if (this.initialized) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        try {
          let consentInfo = await AdMob.requestConsentInfo();
          if (
            consentInfo.isConsentFormAvailable &&
            consentInfo.status === AdmobConsentStatus.REQUIRED
          ) {
            consentInfo = await AdMob.showConsentForm();
          }
          this.setPrivacyOptionsRequired(
            String(consentInfo.privacyOptionsRequirementStatus) === 'REQUIRED'
          );
          if (consentInfo.canRequestAds === false) {
            this.initPromise = null;
            return false;
          }
        } catch {
          // UMP must resolve before an ad request can be made. Keep gameplay
          // available, but fail closed for ads until a later initialization retry.
          this.initPromise = null;
          return false;
        }

        await AdMob.initialize({
          initializeForTesting: IS_TESTING,
        });
        await AdMob.setApplicationMuted({ muted });

        await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (info) => {
          this.emitBannerHeight(info.height);
        });
        await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => {
          this.emitBannerHeight(0);
        });

        await AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
          this.interstitialReady = true;
        });
        await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
          this.interstitialReady = false;
          void this.prepareInterstitial();
        });
        await AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
          this.interstitialReady = false;
        });

        await AdMob.addListener(RewardAdPluginEvents.Loaded, () => {
          this.rewardedReady = true;
        });
        await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
          this.rewardedReady = false;
        });
        await AdMob.addListener(RewardAdPluginEvents.FailedToLoad, () => {
          this.rewardedReady = false;
        });

        await AdMob.addListener(RewardInterstitialAdPluginEvents.Loaded, () => {
          this.rewardedInterstitialReady = true;
        });
        await AdMob.addListener(RewardInterstitialAdPluginEvents.Dismissed, () => {
          this.rewardedInterstitialReady = false;
        });
        await AdMob.addListener(RewardInterstitialAdPluginEvents.FailedToLoad, () => {
          this.rewardedInterstitialReady = false;
        });

        await AdMob.addListener(AppOpenAdPluginEvents.Loaded, () => {
          this.appOpenReady = true;
        });
        await AdMob.addListener(AppOpenAdPluginEvents.Closed, () => {
          this.appOpenReady = false;
          void this.prepareAppOpen();
        });
        await AdMob.addListener(AppOpenAdPluginEvents.FailedToLoad, () => {
          this.appOpenReady = false;
        });

        this.initialized = true;
        void this.prepareAppOpen();
        void this.prepareInterstitial();
        return true;
      } catch {
        this.initPromise = null;
        return false;
      }
    })();

    return this.initPromise;
  }

  public async syncAudioMuted(muted: boolean): Promise<void> {
    if (!this.isNative() || !this.initialized) return;
    try {
      await AdMob.setApplicationMuted({ muted });
    } catch {
      // Ignore audio sync errors
    }
  }

  public async openAdPrivacyOptions(): Promise<
    'shown' | 'not_required' | 'not_native' | 'error'
  > {
    if (!this.isNative()) return 'not_native';
    try {
      const consentInfo = await AdMob.requestConsentInfo();
      const required =
        String(consentInfo.privacyOptionsRequirementStatus) === 'REQUIRED';
      this.setPrivacyOptionsRequired(required);
      if (!required) {
        return 'not_required';
      }
      await AdMob.showPrivacyOptionsForm();
      return 'shown';
    } catch {
      return 'error';
    }
  }

  public async prepareAppOpen(): Promise<void> {
    if (
      !this.isNative() ||
      this.adsDisabled ||
      this.entitlementRestorePending ||
      !this.initialized ||
      !APP_OPEN_AD_ID
    ) {
      return;
    }
    try {
      await AdMob.loadAppOpen({ adId: APP_OPEN_AD_ID });
      this.appOpenReady = true;
    } catch {
      this.appOpenReady = false;
    }
  }

  public async maybeShowAppOpen(): Promise<void> {
    if (!this.isNative() || this.adsDisabled || this.entitlementRestorePending || !APP_OPEN_AD_ID) return;
    const now = Date.now();
    // Respect at least a 60s cooldown between App Open impressions
    if (now - this.lastAppOpenShownAt < 60_000) return;

    const ready = await this.initialize(false);
    if (!ready || this.adsDisabled || this.entitlementRestorePending) return;

    try {
      const status = await AdMob.isAppOpenLoaded({ adId: APP_OPEN_AD_ID });
      if (!status.value && !this.appOpenReady) {
        void this.prepareAppOpen();
        return;
      }
      this.lastAppOpenShownAt = now;
      await AdMob.showAppOpen({ adId: APP_OPEN_AD_ID });
      this.appOpenReady = false;
    } catch {
      this.appOpenReady = false;
      void this.prepareAppOpen();
    }
  }

  public async showBottomBanner(): Promise<void> {
    if (this.adsDisabled || this.entitlementRestorePending) {
      await this.hideBanner();
      return;
    }
    if (!this.isNative() || !BANNER_AD_ID || this.bannerVisible) return;
    const ready = await this.initialize(false);
    if (!ready || this.adsDisabled || this.entitlementRestorePending) return;

    try {
      const options: BannerAdOptions = {
        adId: BANNER_AD_ID,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: 0,
        isTesting: IS_TESTING,
      };
      this.bannerVisible = true;
      await AdMob.showBanner(options);
    } catch {
      this.bannerVisible = false;
      this.emitBannerHeight(0);
    }
  }

  public async hideBanner(): Promise<void> {
    if (!this.isNative() || !this.bannerVisible) return;
    this.bannerVisible = false;
    this.emitBannerHeight(0);
    try {
      await AdMob.hideBanner();
    } catch {
      // Ignore hide errors
    }
  }

  public async prepareInterstitial(): Promise<void> {
    if (
      !this.isNative() ||
      this.adsDisabled ||
      !this.initialized ||
      !INTERSTITIAL_AD_ID
    ) {
      return;
    }
    try {
      await AdMob.prepareInterstitial({
        adId: INTERSTITIAL_AD_ID,
        isTesting: IS_TESTING,
      });
      this.interstitialReady = true;
    } catch {
      this.interstitialReady = false;
    }
  }

  public async maybeShowInterstitialOnLevelAdvance(): Promise<void> {
    if (this.adsDisabled || this.entitlementRestorePending) return;
    this.campaignAdvanceCount += 1;
    if (!this.isNative() || !INTERSTITIAL_AD_ID) return;
    // Show an interstitial every 3 campaign level advances to keep pacing comfortable
    if (this.campaignAdvanceCount % 3 !== 0) return;

    const ready = await this.initialize(false);
    if (!ready || this.adsDisabled || this.entitlementRestorePending) return;

    if (!this.interstitialReady) {
      void this.prepareInterstitial();
      return;
    }

    try {
      await AdMob.showInterstitial();
      this.interstitialReady = false;
    } catch {
      this.interstitialReady = false;
      void this.prepareInterstitial();
    }
  }

  public async prepareRewarded(ssv?: { userId: string; customData: string }): Promise<boolean> {
    if (
      !this.isNative() ||
      !this.initialized ||
      !REWARDED_AD_ID
    ) {
      return false;
    }
    try {
      await AdMob.prepareRewardVideoAd({
        adId: REWARDED_AD_ID,
        isTesting: IS_TESTING,
        ...(ssv ? { ssv } : {}),
      });
      this.rewardedReady = true;
      return true;
    } catch {
      this.rewardedReady = false;
      return false;
    }
  }

  public async showRewardedAd(ssv?: { userId: string; customData: string }): Promise<RewardedAdResult> {
    if (!this.isNative()) {
      return { rewarded: false, reason: 'not_native' };
    }
    if (!REWARDED_AD_ID) {
      return { rewarded: false, reason: 'not_configured' };
    }

    const initialized = await this.initialize(false);
    if (!initialized) {
      return { rewarded: false, reason: 'error' };
    }

    if (ssv || !this.rewardedReady) {
      this.rewardedReady = false;
      const prepared = await this.prepareRewarded(ssv);
      if (!prepared) {
        return { rewarded: false, reason: 'not_ready' };
      }
    }

    let earned = false;
    const handles: PluginListenerHandle[] = [];

    try {
      handles.push(
        await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
          earned = true;
        })
      );

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const finish = (err?: unknown) => {
          if (settled) return;
          settled = true;
          if (err) reject(err);
          else resolve();
        };

        void AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
          finish();
        }).then((h) => handles.push(h));

        void AdMob.addListener(RewardAdPluginEvents.FailedToShow, (err) => {
          finish(err);
        }).then((h) => handles.push(h));

        void AdMob.showRewardVideoAd()
          .then(() => {
            earned = true;
          })
          .catch((err) => {
            finish(err);
          });
      });

      this.rewardedReady = false;

      return earned
        ? { rewarded: true }
        : { rewarded: false, reason: 'dismissed' };
    } catch {
      this.rewardedReady = false;
      return { rewarded: false, reason: 'error' };
    } finally {
      await Promise.all(handles.map((h) => h.remove().catch(() => {})));
    }
  }

  public async prepareRewardedInterstitial(ssv?: { userId: string; customData: string }): Promise<boolean> {
    if (
      !this.isNative() ||
      !this.initialized ||
      !REWARDED_INTERSTITIAL_AD_ID
    ) {
      return false;
    }
    try {
      await AdMob.prepareRewardInterstitialAd({
        adId: REWARDED_INTERSTITIAL_AD_ID,
        isTesting: IS_TESTING,
        ...(ssv ? { ssv } : {}),
      });
      this.rewardedInterstitialReady = true;
      return true;
    } catch {
      this.rewardedInterstitialReady = false;
      return false;
    }
  }

  public async showRewardedInterstitialAd(ssv?: { userId: string; customData: string }): Promise<RewardedAdResult> {
    if (!this.isNative()) {
      return { rewarded: false, reason: 'not_native' };
    }
    if (!REWARDED_INTERSTITIAL_AD_ID) {
      return { rewarded: false, reason: 'not_configured' };
    }

    const initialized = await this.initialize(false);
    if (!initialized) {
      return { rewarded: false, reason: 'error' };
    }

    if (ssv || !this.rewardedInterstitialReady) {
      this.rewardedInterstitialReady = false;
      const prepared = await this.prepareRewardedInterstitial(ssv);
      if (!prepared) {
        return { rewarded: false, reason: 'not_ready' };
      }
    }

    let earned = false;
    const handles: PluginListenerHandle[] = [];

    try {
      handles.push(
        await AdMob.addListener(RewardInterstitialAdPluginEvents.Rewarded, () => {
          earned = true;
        })
      );

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const finish = (err?: unknown) => {
          if (settled) return;
          settled = true;
          if (err) reject(err);
          else resolve();
        };

        void AdMob.addListener(RewardInterstitialAdPluginEvents.Dismissed, () => {
          finish();
        }).then((h) => handles.push(h));

        void AdMob.addListener(
          RewardInterstitialAdPluginEvents.FailedToShow,
          (err) => {
            finish(err);
          }
        ).then((h) => handles.push(h));

        void AdMob.showRewardInterstitialAd()
          .then(() => {
            earned = true;
          })
          .catch((err) => {
            finish(err);
          });
      });

      this.rewardedInterstitialReady = false;

      return earned
        ? { rewarded: true }
        : { rewarded: false, reason: 'dismissed' };
    } catch {
      this.rewardedInterstitialReady = false;
      return { rewarded: false, reason: 'error' };
    } finally {
      await Promise.all(handles.map((h) => h.remove().catch(() => {})));
    }
  }
}

export const admob = new AdMobService();
