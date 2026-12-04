import { AppLanguage, DifficultyTier, TOTAL_LEVELS } from './types';

export interface Translations {
  languageNativeName: string;
  subtitle: string;
  loading: string;
  play: string;
  levels: string;
  daily: string;
  statistics: string;
  achievements: string;
  giveaways: string;
  giveawaySubtitle: string;
  giveawayEmpty: string;
  giveawayEntries: string;
  giveawayJoin: string;
  giveawayJoined: string;
  giveawayClaim: string;
  giveawayClaimed: string;
  giveawaySelected: string;
  giveawayEnded: string;
  giveawayNotSelected: string;
  giveawaySignIn: string;
  giveawayError: string;
  settings: string;
  profile: string;
  coinsLabel: string;
  dailyStreak: string;
  dayCycle: (day: number) => string;
  dayShort: (days: number) => string;
  claimed: string;
  claimPlus: (amount: number) => string;
  removeAds: string;
  removeAdsDesc: string;
  adFreeEdition: string;
  adFreeDesc: string;
  active: string;
  restorePurchase: string;
  wait: string;
  aboutLabel: string;
  aboutArrows: string;
  aboutBody: string;
  developedBy: string;
  openPortfolio: string;
  loadingPage: string;
  gotIt: string;
  current: string;
  pageProgress: (page: number) => string;
  prev: string;
  next: string;
  pageOf: (page: number, total: number) => string;
  dailyDesc: (day: number, diff: string) => string;
  dailyTip: string;
  dailyAutoNote: string;
  todayTag: string;
  prevMonth: string;
  nextMonth: string;
  dailyMonthProgress: (done: number, total: number) => string;
  localeCode: string;
  reward: string;
  coinsAmount: (amount: number) => string;
  playChallenge: string;
  replayChallenge: string;
  streakCount: (days: number) => string;
  totalStars: string;
  bestMoves: string;
  overallProgress: string;
  unlockBadges: string;
  achFirstTitle: string;
  achFirstDesc: string;
  achStarsTitle: string;
  achStarsDesc: string;
  achPerfectTitle: string;
  achPerfectDesc: string;
  achDailyTitle: string;
  achDailyDesc: string;
  achMasterTitle: string;
  achMasterDesc: string;
  achCenturyTitle: string;
  achCenturyDesc: string;
  achGrandTitle: string;
  achGrandDesc: string;
  achLegendTitle: string;
  achLegendDesc: string;
  levelBadge: (lvl: number) => string;
  starsLabel: string;
  dayStreakLabel: string;
  editProfile: string;
  save: string;
  cloudBackup: string;
  backupCopied: string;
  resetProgress: string;
  eraseConfirm: string;
  cancel: string;
  reset: string;
  music: string;
  soundEffects: string;
  vibration: string;
  notificationsTitle: string;
  notificationsHint: string;
  notificationEnable: string;
  notificationChallengeReminders: string;
  notificationDailyRewardReminders: string;
  notificationGameplayReminders: string;
  notificationSound: string;
  notificationVibration: string;
  notificationPermissionRationale: string;
  notificationPermissionDenied: string;
  notificationUnavailable: string;
  notificationEnableButton: string;
  notificationEnabledHint: string;
  fpsLimitTitle: string;
  fpsLimitHint: string;
  arrowClears: string;
  vibeLight: string;
  vibeStrong: string;
  vibeOff: string;
  theme: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  themeLightDesc: string;
  themeDarkDesc: string;
  themeSystemDesc: string;
  language: string;
  languageHint: string;
  aboutHowItWorks: string;
  aboutHighlights: string;
  cloudSync: string;
  privacyPolicy: string;
  analyticsConsentTitle: string;
  analyticsConsentHint: string;
  adPrivacyOptions: string;
  adPrivacyManage: string;
  privacyUpdated: string;
  privacySummary: string;
  privacySectionDataTitle: string;
  privacySectionDataBody: string;
  privacySectionAccountTitle: string;
  privacySectionAccountBody: string;
  privacySectionAdsTitle: string;
  privacySectionAdsBody: string;
  privacySectionBillingTitle: string;
  privacySectionBillingBody: string;
  privacyExternalLink: string;
  close: string;
  paused: string;
  resume: string;
  restart: string;
  howToPlay: string;
  home: string;
  levelLabel: (lvl: number) => string;
  dailyHeaderLabel: (day: number) => string;
  levelCompletedTitle: string;
  challengeCompletedTitle: string;
  levelSummary: string;
  starsEarnedLabel: string;
  movesTakenLabel: string;
  bestMovesLabel: string;
  newBestTag: string;
  matchedBestTag: string;
  deltaFromBest: (diff: number) => string;
  replayLevel: string;
  moves: string;
  best: string;
  plusCampaignCoins: (amount: number) => string;
  totalCoins: (amount: number) => string;
  bonusCoinsClaimed: string;
  bonusCoinsBtn: string;
  loadingAd: string;
  nextLevel: string;
  backToHome: string;
  gameOver: string;
  outOfHearts: string;
  levelShort: string;
  dailyShort: string;
  watchAdRevive: string;
  retry: string;
  hintShop: string;
  hintShopSubtitle: string;
  coins: string;
  hints: string;
  oneHint: string;
  hintsPack: (count: number) => string;
  saveTen: string;
  freeHint: string;
  watchShortAd: string;
  watch: string;
  loadingShort: string;
  earnCoinsTip: string;
  useHint: string;
  done: string;
  tutStep: (step: number, total: number) => string;
  skip: string;
  tutClearTitle: string;
  tutClearBody: string;
  tutClearPrompt: string;
  tutStuckTitle: string;
  tutStuckBodyBefore: string;
  tutStuckBodyHighlight: string;
  tutStuckBodyAfter: string;
  back: string;
  difficulty: Record<DifficultyTier, string>;
  challengesTitle: string;
  challengesSubtitle: string;
  challengeLimitedMoves: string;
  challengeLimitedMovesDesc: string;
  challengeNoHints: string;
  challengeNoHintsDesc: string;
  challengeTimer: string;
  challengeTimerDesc: string;
  challengeBonusLabel: (amount: number) => string;
  challengePickLevel: string;
  challengeRandomBoard: string;
  challengeStartBtn: string;
  movesLeftLabel: (count: number) => string;
  timeLeftLabel: string;
  hintsDisabledBadge: string;
  outOfMoves: string;
  outOfTime: string;
  customLevelLabel: string;
  cosmeticsTitle: string;
  cosmeticsSubtitle: string;
  cosmeticTabColors: string;
  cosmeticTabStyles: string;
  cosmeticTabThemes: string;
  cosmeticPreview: string;
  equipped: string;
  equip: string;
  unlockFor: (price: number) => string;
  freeLabel: string;
  notEnoughCoins: string;
  cosmeticNames: {
    classic_ink: string;
    indigo_neon: string;
    emerald_jade: string;
    crimson_ember: string;
    sunset_coral: string;
    royal_gold: string;
    classic_dots: string;
    blueprint_grid: string;
    studio_cross: string;
    clean_minimal: string;
    pure_white: string;
    warm_paper: string;
    mint_mist: string;
    lavender_dusk: string;
    midnight_slate: string;
  };
  editorTitle: string;
  editorSubtitle: string;
  editorGridSize: string;
  editorLevelName: string;
  editorLevelNamePlaceholder: string;
  editorDirection: string;
  editorDrawHint: string;
  editorFinishArrow: string;
  editorUndo: string;
  editorClearBoard: string;
  editorSolvable: string;
  editorUnsolvable: (count: number) => string;
  editorNeedArrows: string;
  editorTestPlay: string;
  editorSaveLevel: string;
  editorSavedLevels: string;
  editorNoSavedLevels: string;
  editorShareCode: string;
  editorShareUrl: string;
  editorCopied: string;
  editorImportTitle: string;
  editorImportPlaceholder: string;
  editorImportBtn: string;
  editorImportInvalid: string;
  editorImportSuccess: string;
  editorDelete: string;
  coinStoreTitle: string;
  coinStoreSubtitle: string;
  arrowCoinsSubtitle: string;
  coinPackCoinsLabel: (amount: number) => string;
  coinStoreFooterNote: string;
  popularBadge: string;
  bestValueBadge: string;
  getCoins: string;
  shareApp: string;
  shareMessage: string;
  notices: {
    adsRemovedSuccess: string;
    purchasePending: string;
    purchaseNotNative: string;
    billingUnavailable: string;
    purchaseError: string;
    restoreSuccess: string;
    restoreNone: string;
    restoreNotNative: string;
    restoreError: string;
    needCoinsForHearts: string;
    watchAdHeartsNotNative: string;
    adNotNative: string;
    adNotReady: string;
    consentNotRequired: string;
    consentNotNative: string;
    consentError: string;
    sharedLevelLoaded: string;
    coinPackSuccess: (amount: number) => string;
    coinPackPending: string;
    coinPackNotNative: string;
    shareCopied: string;
    shareUnavailable: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  English: {
    languageNativeName: 'English',
    subtitle: 'Arrow Puzzle Game',
    loading: 'Loading...',
    play: 'Play',
    levels: 'Levels',
    daily: 'Daily Challenge',
    statistics: 'Statistics',
    achievements: 'Achievements',
    giveaways: 'Giveaways',
    giveawaySubtitle: 'Enter free giveaways and claim prizes you win.',
    giveawayEmpty: 'There are no active giveaways right now.',
    giveawayEntries: 'entries',
    giveawayJoin: 'Enter giveaway',
    giveawayJoined: 'Entered',
    giveawayClaim: 'Claim prize',
    giveawayClaimed: 'Prize claimed',
    giveawaySelected: 'You won!',
    giveawayEnded: 'This giveaway has ended.',
    giveawayNotSelected: 'Not selected this time.',
    giveawaySignIn: 'Sign in to enter',
    giveawayError: 'That action could not be completed. Try again online.',
    settings: 'Settings',
    profile: 'Profile',
    coinsLabel: 'Coins',
    dailyStreak: 'Daily Streak',
    dayCycle: (day) => `Day ${day}/7`,
    dayShort: (days) => `${days}d`,
    claimed: 'Claimed',
    claimPlus: (amount) => `Claim +${amount}`,
    removeAds: 'Remove Ads',
    removeAdsDesc: 'No banners or pop-ups',
    adFreeEdition: 'Ad-Free Edition',
    adFreeDesc: 'All ads removed',
    active: 'Active',
    restorePurchase: 'Restore Purchase',
    wait: 'Wait...',
    aboutLabel: 'About',
    aboutArrows: 'About Arrows Logic Escape',
    aboutBody: `Tap unblocked arrows to clear the board within 3 hearts across ${TOTAL_LEVELS} levels (Odd: Easy · Even: Medium · ×5: Hard · ×10: Expert), plus 1 date-based Daily Challenge every day.`,
    developedBy: 'Developed by Raj Patel',
    openPortfolio: 'Open',
    loadingPage: 'Loading preview...',
    gotIt: 'Got it',
    current: 'Current',
    pageProgress: (page) => `Page ${page} Progress`,
    prev: 'Prev',
    next: 'Next',
    pageOf: (page, total) => `Page ${page} / ${total}`,
    dailyDesc: (day, diff) =>
      `Day ${day} · ${diff} — complete with as few moves as possible!`,
    dailyTip:
      'Difficulty follows the date: Odd = Easy, Even = Medium, ×5 = Hard, ×10 = Expert.',
    dailyAutoNote: 'New puzzle auto-generated for every day',
    todayTag: 'Today',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    dailyMonthProgress: (done, total) => `${done}/${total} cleared`,
    localeCode: 'en-IN',
    reward: 'Reward',
    coinsAmount: (amount) => `${amount} Coins`,
    playChallenge: 'Play Challenge',
    replayChallenge: 'Replay Challenge',
    streakCount: (days) => `Streak: ${days} ${days === 1 ? 'Day' : 'Days'}`,
    totalStars: 'Total Stars',
    bestMoves: 'Best Moves',
    overallProgress: 'Overall Progress',
    unlockBadges: 'Unlock & Collect Badges',
    achFirstTitle: 'First Steps',
    achFirstDesc: 'Complete your first level.',
    achStarsTitle: 'Star Collector',
    achStarsDesc: 'Earn 50 stars.',
    achPerfectTitle: 'Perfect Move',
    achPerfectDesc: 'Complete a level with zero mistakes.',
    achDailyTitle: 'Daily Player',
    achDailyDesc: 'Complete 7 daily challenges.',
    achMasterTitle: 'Grid Tactician',
    achMasterDesc: 'Complete 30 campaign levels.',
    achCenturyTitle: 'Century Solver',
    achCenturyDesc: 'Complete 100 campaign levels.',
    achGrandTitle: 'Grandmaster',
    achGrandDesc: 'Complete 500 campaign levels.',
    achLegendTitle: 'Arrow Legend',
    achLegendDesc: `Complete all ${TOTAL_LEVELS.toLocaleString()} campaign levels.`,
    levelBadge: (lvl) => `Level ${lvl}`,
    starsLabel: 'Stars',
    dayStreakLabel: 'Day Streak',
    editProfile: 'Edit Profile',
    save: 'Save',
    cloudBackup: 'Export Local Backup',
    backupCopied: 'Backup Copied!',
    resetProgress: 'Reset Saved Progress',
    eraseConfirm: 'Erase all stars & levels?',
    cancel: 'Cancel',
    reset: 'Reset',
    music: 'Music',
    soundEffects: 'Sound Effects',
    vibration: 'Vibration',
    notificationsTitle: 'Notifications',
    notificationsHint: 'Local reminders for daily puzzles, available rewards, and unfinished levels.',
    notificationEnable: 'Enable notifications',
    notificationChallengeReminders: 'Daily challenge reminders',
    notificationDailyRewardReminders: 'Daily reward reminders',
    notificationGameplayReminders: 'Gameplay reminders',
    notificationSound: 'Notification sound',
    notificationVibration: 'Notification vibration',
    notificationPermissionRationale: 'Arrows Logic Escape can remind you about daily puzzles, available rewards, and unfinished levels. Reminders are scheduled on this device, work offline, and stay quiet from 9 PM to 9 AM. You can change these options any time.',
    notificationPermissionDenied: 'Notification permission is off. You can enable it in Android settings.',
    notificationUnavailable: 'Notifications are available in the Android app.',
    notificationEnableButton: 'Enable',
    notificationEnabledHint: 'Reminders are enabled on this device.',
    fpsLimitTitle: 'FPS cap',
    fpsLimitHint: 'Actual FPS depends on your screen and device performance. Higher caps may use more battery.',
    arrowClears: 'Arrow clears',
    vibeLight: 'Light',
    vibeStrong: 'Strong',
    vibeOff: 'Off',
    theme: 'Theme',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSystem: 'System Prefer',
    themeLightDesc: 'Bright crisp interface',
    themeDarkDesc: 'Low-light dark interface',
    themeSystemDesc: 'Matches your device appearance',
    language: 'Language',
    languageHint: 'Select your preferred app language',
    aboutHowItWorks: 'How It Works',
    aboutHighlights: 'Highlights',
    cloudSync: 'Cloud Sync',
    privacyPolicy: 'Privacy Policy',
    analyticsConsentTitle: 'Optional gameplay analytics',
    analyticsConsentHint: 'Share basic completion counts. You can change this anytime.',
    adPrivacyOptions: 'Ad Consent Preferences',
    adPrivacyManage: 'Manage',
    privacyUpdated: 'Arrows Logic Escape · Privacy & Ad Consent',
    privacySummary:
      'Arrows Logic Escape keeps your puzzle progress on your device unless you choose cloud sync or sign in.',
    privacySectionDataTitle: '1. Game Progress & Settings',
    privacySectionDataBody:
      'Levels, stars, coins, hints, streaks, player name, and preferences are stored locally. If you sign in or enable cloud sync, Arrows stores your synced game progress and settings with your player account.',
    privacySectionAccountTitle: '2. Email sign-in',
    privacySectionAccountBody:
      'Email OTP codes are sent through Resend. Arrows stores your email address and account sign-in identifiers to sign you in and sync progress. Deleting your cloud player account deletes its linked identity data.',
    privacySectionAdsTitle: '3. Advertising & Consent (Google AdMob)',
    privacySectionAdsBody:
      'Free users may see banner, interstitial, app-open, or optional rewarded ads served by Google AdMob. AdMob may collect device advertising identifiers and diagnostics subject to Google privacy policies and your regional consent choice.',
    privacySectionBillingTitle: '4. In-App Purchases (Google Play)',
    privacySectionBillingBody:
      'Optional one-time purchases (Remove Ads and Arrow Coins packs) are processed securely by Google Play Billing. We do not collect or store your payment card or billing details.',
    privacyExternalLink: 'Open Full Policy Online',
    close: 'Close',
    paused: 'Paused',
    resume: 'Resume',
    restart: 'Restart',
    howToPlay: 'How to Play',
    home: 'Home',
    levelLabel: (lvl) => `Level ${lvl}`,
    dailyHeaderLabel: (day) => `Daily · Day ${day}`,
    levelCompletedTitle: 'Level\nCompleted!',
    challengeCompletedTitle: 'Challenge\nCompleted!',
    levelSummary: 'Level Summary',
    starsEarnedLabel: 'Stars Earned',
    movesTakenLabel: 'Moves Taken',
    bestMovesLabel: 'Best Moves',
    newBestTag: 'New Best!',
    matchedBestTag: 'Matched Best',
    deltaFromBest: (diff) => `+${diff} vs Best`,
    replayLevel: 'Replay',
    moves: 'Moves',
    best: 'Best',
    plusCampaignCoins: (amount) => `+${amount} Coins`,
    totalCoins: (amount) => `Total: ${amount.toLocaleString('en-IN')}`,
    bonusCoinsClaimed: '+25 Bonus Coins Claimed',
    bonusCoinsBtn: 'Bonus +25 Coins',
    loadingAd: 'Loading Ad...',
    nextLevel: 'Next Level',
    backToHome: 'Back to Home',
    gameOver: 'Game Over',
    outOfHearts: 'You ran out of hearts!',
    levelShort: 'Level',
    dailyShort: 'Daily',
    watchAdRevive: 'Watch Ad · Revive',
    retry: 'Retry',
    hintShop: 'Hint Shop',
    hintShopSubtitle: 'Spend coins to stock up on hints',
    coins: 'Coins',
    hints: 'Hints',
    oneHint: '1 Hint',
    hintsPack: (count) => `${count} Hints Pack`,
    saveTen: 'Save 10',
    freeHint: '+1 Free Hint',
    watchShortAd: 'Watch short video ad',
    watch: 'Watch',
    loadingShort: 'Loading',
    earnCoinsTip:
      'Clear levels (+15 coins) or Daily Challenges (+50 coins) to earn more coins.',
    useHint: 'Use Hint',
    done: 'Done',
    tutStep: (step, total) => `Step ${step} of ${total}`,
    skip: 'Skip',
    tutClearTitle: 'Tap an open arrow to slide it out',
    tutClearBody:
      'Arrows fly straight in the direction they point. Clear open outer arrows first to unlock the rest of the board.',
    tutClearPrompt: 'Try tapping the pulsing arrow above',
    tutStuckTitle: 'Blocked arrows turn red',
    tutStuckBodyBefore: 'Hitting a blocker costs ',
    tutStuckBodyHighlight: '1 heart',
    tutStuckBodyAfter:
      " and marks the arrow red. Re-tapping red won't cost hearts, and it turns back black once freed.",
    back: 'Back',
    difficulty: {
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
      expert: 'Expert',
    },
    challengesTitle: 'Challenge Modes',
    challengesSubtitle: 'Extra rules, bigger coin rewards',
    challengeLimitedMoves: 'Limited Moves',
    challengeLimitedMovesDesc: 'Clear every arrow within a strict move cap.',
    challengeNoHints: 'No Hints',
    challengeNoHintsDesc: 'Pure logic only — hint button locked.',
    challengeTimer: 'Timed Blitz',
    challengeTimerDesc: 'Beat the countdown clock before time expires.',
    challengeBonusLabel: (amount) => `+${amount} Bonus Coins`,
    challengePickLevel: 'Board Difficulty',
    challengeRandomBoard: 'Fresh Challenge Board',
    challengeStartBtn: 'Start Challenge',
    movesLeftLabel: (count) => `${count} left`,
    timeLeftLabel: 'Time',
    hintsDisabledBadge: 'No Hints',
    outOfMoves: 'You ran out of moves!',
    outOfTime: "Time's up!",
    customLevelLabel: 'Custom',
    cosmeticsTitle: 'Cosmetics Shop',
    cosmeticsSubtitle: 'Customize arrows, board patterns & surfaces',
    cosmeticTabColors: 'Arrows',
    cosmeticTabStyles: 'Patterns',
    cosmeticTabThemes: 'Surfaces',
    cosmeticPreview: 'Live Preview',
    equipped: 'Equipped',
    equip: 'Equip',
    unlockFor: (price) => price.toLocaleString('en-IN'),
    freeLabel: 'Starter',
    notEnoughCoins: 'Need more coins',
    cosmeticNames: {
      classic_ink: 'Classic Ink',
      indigo_neon: 'Indigo Neon',
      emerald_jade: 'Emerald Jade',
      crimson_ember: 'Crimson Ember',
      sunset_coral: 'Sunset Coral',
      royal_gold: 'Royal Gold',
      classic_dots: 'Pegboard Dots',
      blueprint_grid: 'Blueprint Grid',
      studio_cross: 'Studio Cross',
      clean_minimal: 'Clean Minimal',
      pure_white: 'Pure White',
      warm_paper: 'Warm Paper',
      mint_mist: 'Mint Mist',
      lavender_dusk: 'Lavender Dusk',
      midnight_slate: 'Midnight Slate',
    },
    editorTitle: 'Puzzle Editor',
    editorSubtitle: 'Build, verify & share custom arrow puzzles',
    editorGridSize: 'Grid',
    editorLevelName: 'Puzzle Name',
    editorLevelNamePlaceholder: 'My Arrow Escape',
    editorDirection: 'Exit',
    editorDrawHint: 'Tap/drag cells to draw an arrow, or tap a placed arrow to remove it.',
    editorFinishArrow: 'Place',
    editorUndo: 'Undo',
    editorClearBoard: 'Clear',
    editorSolvable: 'Solvable ✓ Ready to play & share',
    editorUnsolvable: (count) => `Deadlock! ${count} arrow(s) block each other`,
    editorNeedArrows: 'Place at least 2 arrows to validate',
    editorTestPlay: 'Test Play',
    editorSaveLevel: 'Save',
    editorSavedLevels: 'Saved & Shared Levels',
    editorNoSavedLevels: 'No custom levels saved yet.',
    editorShareCode: 'Copy Code',
    editorShareUrl: 'Copy Link',
    editorCopied: 'Copied!',
    editorImportTitle: 'Import Shared Level',
    editorImportPlaceholder: 'Paste ALE1:... code or share link',
    editorImportBtn: 'Import & Play',
    editorImportInvalid: 'Invalid or unsolvable puzzle code.',
    editorImportSuccess: 'Puzzle imported!',
    editorDelete: 'Delete',
    coinStoreTitle: 'Coin Store',
    coinStoreSubtitle: 'One-time coin purchases',
    arrowCoinsSubtitle: 'Arrow Coins',
    coinPackCoinsLabel: (amount) => `${amount.toLocaleString('en-IN')} Coins`,
    coinStoreFooterNote:
      'One-time purchases processed securely via Google Play Billing. Coins are added immediately to your wallet.',
    popularBadge: 'Popular',
    bestValueBadge: 'Best Value',
    getCoins: 'Buy Coins',
    shareApp: 'Share App',
    shareMessage:
      'Play Arrows Logic Escape — tap unblocked arrows across 2,000+ logic puzzles!',
    notices: {
      adsRemovedSuccess: 'All ads removed! Enjoy Arrows Logic Escape ad-free.',
      purchasePending:
        'Payment pending in Google Play. Ad-free unlocks once confirmed.',
      purchaseNotNative:
        'Remove Ads purchase runs via Google Play in the Android app.',
      billingUnavailable: 'Google Play Billing is unavailable on this device.',
      purchaseError: 'Purchase could not be completed. Try again.',
      restoreSuccess: 'Remove Ads purchase restored!',
      restoreNone: 'No previous Remove Ads purchase found.',
      restoreNotNative:
        'Restore Purchase runs via Google Play in the Android app.',
      restoreError: 'Could not verify purchases right now.',
      needCoinsForHearts: 'Need 20 coins to refill hearts.',
      watchAdHeartsNotNative:
        'Watch Ad refills hearts in the Android AdMob build.',
      adNotNative: 'AdMob rewarded ads play in the Android app build.',
      adNotReady: 'Ad is still loading. Try again in a moment.',
      consentNotRequired:
        'Ad consent form is not required for your current region.',
      consentNotNative: 'Ad consent options run in the Android app build.',
      consentError: 'Unable to open ad consent options right now.',
      sharedLevelLoaded: 'Shared custom level loaded!',
      coinPackSuccess: (amount) =>
        `+${amount.toLocaleString('en-IN')} Arrow Coins added to your wallet!`,
      coinPackPending:
        'Payment pending in Google Play. Coins will be added once confirmed.',
      coinPackNotNative:
        'Coin purchases run via Google Play Billing in the Android app.',
      shareCopied: 'Share link copied to clipboard!',
      shareUnavailable: 'Unable to share right now.',
    },
  },
  Hindi: {
    languageNativeName: 'हिन्दी',
    subtitle: 'एरो पज़ल गेम',
    loading: 'लोड हो रहा है...',
    play: 'खेलें',
    levels: 'लेवल्स',
    daily: 'दैनिक चुनौती',
    statistics: 'आंकड़े',
    achievements: 'उपलब्धियां',
    giveaways: 'उपहार प्रतियोगिताएँ',
    giveawaySubtitle: 'मुफ़्त प्रतियोगिताओं में भाग लें और जीते हुए पुरस्कार लें।',
    giveawayEmpty: 'अभी कोई प्रतियोगिता उपलब्ध नहीं है।',
    giveawayEntries: 'प्रविष्टियाँ',
    giveawayJoin: 'भाग लें',
    giveawayJoined: 'शामिल हुए',
    giveawayClaim: 'पुरस्कार लें',
    giveawayClaimed: 'पुरस्कार प्राप्त',
    giveawaySelected: 'आप जीत गए!',
    giveawayEnded: 'यह प्रतियोगिता समाप्त हो गई है।',
    giveawayNotSelected: 'इस बार चयन नहीं हुआ।',
    giveawaySignIn: 'भाग लेने के लिए साइन इन करें',
    giveawayError: 'यह पूरा नहीं हो सका। ऑनलाइन फिर प्रयास करें।',
    settings: 'सेटिंग्स',
    profile: 'प्रोफ़ाइल',
    coinsLabel: 'सिक्के',
    dailyStreak: 'दैनिक स्ट्रीक',
    dayCycle: (day) => `दिन ${day}/7`,
    dayShort: (days) => `${days} दिन`,
    claimed: 'प्राप्त',
    claimPlus: (amount) => `लें +${amount}`,
    removeAds: 'विज्ञापन हटाएं',
    removeAdsDesc: 'कोई बैनर या पॉप-अप नहीं',
    adFreeEdition: 'विज्ञापन-मुक्त संस्करण',
    adFreeDesc: 'सभी विज्ञापन हटा दिए गए',
    active: 'सक्रिय',
    restorePurchase: 'खरीदारी पुनर्स्थापित करें',
    wait: 'प्रतीक्षा...',
    aboutLabel: 'जानकारी',
    aboutArrows: 'Arrows Logic Escape के बारे में',
    aboutBody: `${TOTAL_LEVELS} लेवल्स (विषम: आसान · सम: मध्यम · ×5: कठिन · ×10: विशेषज्ञ) में 3 दिलों के भीतर खुले तीर हटाकर बोर्ड साफ करें, साथ ही हर दिन 1 दैनिक चुनौती।`,
    developedBy: 'Developed by Raj Patel',
    openPortfolio: 'खोलें',
    loadingPage: 'प्रीव्यू लोड हो रहा है...',
    gotIt: 'समझ गया',
    current: 'वर्तमान',
    pageProgress: (page) => `पेज ${page} प्रगति`,
    prev: 'पिछला',
    next: 'अगला',
    pageOf: (page, total) => `पेज ${page} / ${total}`,
    dailyDesc: (day, diff) =>
      `दिन ${day} · ${diff} — कम से कम चालों में पूरा करें!`,
    dailyTip:
      'कठिनाई तारीख के अनुसार बदलती है: विषम = आसान, सम = मध्यम, ×5 = कठिन, ×10 = विशेषज्ञ।',
    dailyAutoNote: 'हर दिन नई पहेली अपने आप जनरेट होती है',
    todayTag: 'आज',
    prevMonth: 'पिछला महीना',
    nextMonth: 'अगला महीना',
    dailyMonthProgress: (done, total) => `${done}/${total} पूर्ण`,
    localeCode: 'hi-IN',
    reward: 'इनाम',
    coinsAmount: (amount) => `${amount} सिक्के`,
    playChallenge: 'चुनौती खेलें',
    replayChallenge: 'फिर से खेलें',
    streakCount: (days) => `स्ट्रीक: ${days} दिन`,
    totalStars: 'कुल सितारे',
    bestMoves: 'सर्वश्रेष्ठ चालें',
    overallProgress: 'कुल प्रगति',
    unlockBadges: 'बैज अनलॉक और संग्रह करें',
    achFirstTitle: 'पहला कदम',
    achFirstDesc: 'अपना पहला लेवल पूरा करें।',
    achStarsTitle: 'सितारा संग्राहक',
    achStarsDesc: '50 सितारे अर्जित करें।',
    achPerfectTitle: 'सटीक चाल',
    achPerfectDesc: 'बिना किसी गलती के लेवल पूरा करें।',
    achDailyTitle: 'दैनिक खिलाड़ी',
    achDailyDesc: '7 दैनिक चुनौतियां पूरी करें।',
    achMasterTitle: 'ग्रिड रणनीतिकार',
    achMasterDesc: '30 अभियान लेवल्स पूरे करें।',
    achCenturyTitle: 'शतक विजेता',
    achCenturyDesc: '100 अभियान लेवल्स पूरे करें।',
    achGrandTitle: 'ग्रैंडमास्टर',
    achGrandDesc: '500 अभियान लेवल्स पूरे करें।',
    achLegendTitle: 'एरो लेजेंड',
    achLegendDesc: `सभी ${TOTAL_LEVELS.toLocaleString()} लेवल्स पूरे करें।`,
    levelBadge: (lvl) => `लेवल ${lvl}`,
    starsLabel: 'सितारे',
    dayStreakLabel: 'दैनिक स्ट्रीक',
    editProfile: 'प्रोफ़ाइल संपादित करें',
    save: 'सहेजें',
    cloudBackup: 'स्थानीय बैकअप निर्यात करें',
    backupCopied: 'बैकअप कॉपी हुआ!',
    resetProgress: 'सहेजी गई प्रगति रीसेट करें',
    eraseConfirm: 'सभी सितारे और लेवल्स मिटाएं?',
    cancel: 'रद्द करें',
    reset: 'रीसेट',
    music: 'संगीत',
    soundEffects: 'ध्वनि प्रभाव',
    vibration: 'कंपन (वाइब्रेशन)',
    notificationsTitle: 'सूचनाएँ',
    notificationsHint: 'दैनिक पहेलियों, उपलब्ध इनामों और अधूरे स्तरों के लिए स्थानीय रिमाइंडर।',
    notificationEnable: 'सूचनाएँ चालू करें',
    notificationChallengeReminders: 'दैनिक चुनौती रिमाइंडर',
    notificationDailyRewardReminders: 'दैनिक इनाम रिमाइंडर',
    notificationGameplayReminders: 'गेमप्ले रिमाइंडर',
    notificationSound: 'सूचना ध्वनि',
    notificationVibration: 'सूचना कंपन',
    notificationPermissionRationale: 'Arrows Logic Escape आपको दैनिक पहेलियों, उपलब्ध इनामों और अधूरे स्तरों की याद दिला सकता है। रिमाइंडर इस डिवाइस पर शेड्यूल होते हैं, ऑफलाइन काम करते हैं और रात 9 बजे से सुबह 9 बजे तक शांत रहते हैं। आप इन विकल्पों को कभी भी बदल सकते हैं।',
    notificationPermissionDenied: 'सूचनाओं की अनुमति बंद है। इसे Android सेटिंग्स में चालू करें।',
    notificationUnavailable: 'सूचनाएँ Android ऐप में उपलब्ध हैं।',
    notificationEnableButton: 'चालू करें',
    notificationEnabledHint: 'इस डिवाइस पर रिमाइंडर चालू हैं।',
    fpsLimitTitle: 'FPS सीमा',
    fpsLimitHint: 'वास्तविक FPS स्क्रीन और फ़ोन के प्रदर्शन पर निर्भर करता है। अधिक FPS से बैटरी जल्दी खर्च हो सकती है।',
    arrowClears: 'तीर हटने पर',
    vibeLight: 'हल्का',
    vibeStrong: 'तेज़',
    vibeOff: 'बंद',
    theme: 'थीम',
    themeLight: 'लाइट',
    themeDark: 'डार्क',
    themeSystem: 'सिस्टम पसंदीदा',
    themeLightDesc: 'उजला और साफ़ इंटरफ़ेस',
    themeDarkDesc: 'कम रोशनी के लिए डार्क इंटरफ़ेस',
    themeSystemDesc: 'डिवाइस की थीम के अनुसार',
    language: 'भाषा',
    languageHint: 'अपनी पसंदीदा ऐप भाषा चुनें',
    aboutHowItWorks: 'कैसे काम करता है',
    aboutHighlights: 'मुख्य विशेषताएं',
    cloudSync: 'क्लाउड सिंक',
    privacyPolicy: 'गोपनीयता नीति',
    analyticsConsentTitle: 'वैकल्पिक गेमप्ले विश्लेषण',
    analyticsConsentHint: 'बुनियादी पूर्णता आँकड़े साझा करें। इसे कभी भी बदल सकते हैं।',
    adPrivacyOptions: 'विज्ञापन सहमति विकल्प',
    adPrivacyManage: 'प्रबंधित करें',
    privacyUpdated: 'Arrows Logic Escape · गोपनीयता और सहमति',
    privacySummary:
      'Arrows Logic Escape आपकी गेम प्रगति को आपके डिवाइस पर रखता है, जब तक आप क्लाउड सिंक या साइन-इन नहीं चुनते।',
    privacySectionDataTitle: '1. गेम प्रगति और सेटिंग्स',
    privacySectionDataBody:
      'लेवल, सितारे, सिक्के, संकेत, स्ट्रीक, खिलाड़ी का नाम और सेटिंग्स डिवाइस पर सहेजे जाते हैं। साइन-इन या क्लाउड सिंक चुनने पर Arrows आपकी सिंक की गई गेम प्रगति और सेटिंग्स प्लेयर खाते में रखता है।',
    privacySectionAccountTitle: '2. ईमेल से साइन-इन',
    privacySectionAccountBody:
      'ईमेल OTP कोड Resend से भेजे जाते हैं। Arrows साइन-इन और प्रगति सिंक करने के लिए आपका ईमेल पता और खाते के साइन-इन पहचान विवरण संग्रहीत करता है। क्लाउड खाता हटाने पर उससे जुड़ा पहचान डेटा भी हट जाता है।',
    privacySectionAdsTitle: '3. विज्ञापन और सहमति (Google AdMob)',
    privacySectionAdsBody:
      'मुफ़्त उपयोगकर्ताओं को Google AdMob के बैनर, इंटरस्टिशियल, ऐप-ओपन या रिवॉर्ड विज्ञापन दिख सकते हैं। AdMob आपकी क्षेत्रीय सहमति और Google नीतियों के अनुसार डिवाइस विज्ञापन आईडी उपयोग कर सकता है।',
    privacySectionBillingTitle: '4. इन-ऐप खरीदारी (Google Play)',
    privacySectionBillingBody:
      'वैकल्पिक खरीदारी (विज्ञापन हटाना और Arrow Coins पैक) Google Play Billing द्वारा सुरक्षित रूप से संसाधित होती है। हम आपके कार्ड या भुगतान विवरण संग्रह नहीं करते।',
    privacyExternalLink: 'ऑनलाइन पूरी नीति खोलें',
    close: 'बंद करें',
    paused: 'रुका हुआ',
    resume: 'जारी रखें',
    restart: 'फिर से शुरू करें',
    howToPlay: 'कैसे खेलें',
    home: 'होम',
    levelLabel: (lvl) => `लेवल ${lvl}`,
    dailyHeaderLabel: (day) => `दैनिक · दिन ${day}`,
    levelCompletedTitle: 'लेवल\nपूरा हुआ!',
    challengeCompletedTitle: 'चुनौती\nपूरी हुई!',
    levelSummary: 'लेवल सारांश',
    starsEarnedLabel: 'अर्जित सितारे',
    movesTakenLabel: 'ली गई चालें',
    bestMovesLabel: 'सर्वश्रेष्ठ चालें',
    newBestTag: 'नया रिकॉर्ड!',
    matchedBestTag: 'सर्वश्रेष्ठ बराबर',
    deltaFromBest: (diff) => `+${diff} सर्वश्रेष्ठ से`,
    replayLevel: 'फिर खेलें',
    moves: 'चालें',
    best: 'सर्वश्रेष्ठ',
    plusCampaignCoins: (amount) => `+${amount} सिक्के`,
    totalCoins: (amount) => `कुल: ${amount.toLocaleString('en-IN')}`,
    bonusCoinsClaimed: '+25 बोनस सिक्के मिले',
    bonusCoinsBtn: 'बोनस +25 सिक्के',
    loadingAd: 'विज्ञापन लोड हो रहा है...',
    nextLevel: 'अगला लेवल',
    backToHome: 'होम पर वापस जाएं',
    gameOver: 'गेम ओवर',
    outOfHearts: 'आपके सभी दिल समाप्त हो गए!',
    levelShort: 'लेवल',
    dailyShort: 'दैनिक',
    watchAdRevive: 'विज्ञापन देखें · फिर खेलें',
    retry: 'पुनः प्रयास करें',
    hintShop: 'संकेत दुकान',
    hintShopSubtitle: 'संकेत लेने के लिए सिक्के खर्च करें',
    coins: 'सिक्के',
    hints: 'संकेत',
    oneHint: '1 संकेत',
    hintsPack: (count) => `${count} संकेत पैक`,
    saveTen: '10 बचाएं',
    freeHint: '+1 मुफ़्त संकेत',
    watchShortAd: 'छोटा वीडियो विज्ञापन देखें',
    watch: 'देखें',
    loadingShort: 'लोड...',
    earnCoinsTip:
      'अधिक सिक्कों के लिए लेवल्स (+15 सिक्के) या दैनिक चुनौतियां (+50 सिक्के) पूरी करें।',
    useHint: 'संकेत उपयोग करें',
    done: 'हो गया',
    tutStep: (step, total) => `चरण ${step} / ${total}`,
    skip: 'छोड़ें',
    tutClearTitle: 'बाहर निकालने के लिए खुले तीर पर टैप करें',
    tutClearBody:
      'तीर अपनी दिशा में सीधे उड़ते हैं। पूरा बोर्ड खोलने के लिए पहले बाहरी खुले तीरों को हटाएं।',
    tutClearPrompt: 'ऊपर चमकते तीर पर टैप करके देखें',
    tutStuckTitle: 'रुके हुए तीर लाल हो जाते हैं',
    tutStuckBodyBefore: 'किसी बाधा से टकराने पर ',
    tutStuckBodyHighlight: '1 दिल',
    tutStuckBodyAfter:
      ' कम होता है और तीर लाल हो जाता है। लाल तीर को दोबारा दबाने पर दिल नहीं जाता, और रास्ता खुलते ही वह फिर काला हो जाता है।',
    back: 'वापस',
    difficulty: {
      easy: 'आसान',
      medium: 'मध्यम',
      hard: 'कठिन',
      expert: 'विशेषज्ञ',
    },
    challengesTitle: 'चुनौती मोड',
    challengesSubtitle: 'विशेष नियम और अतिरिक्त सिक्के',
    challengeLimitedMoves: 'सीमित चालें',
    challengeLimitedMovesDesc: 'तय चाल सीमा के भीतर सभी तीर हटाएं।',
    challengeNoHints: 'बिना संकेत',
    challengeNoHintsDesc: 'शुद्ध तर्क — संकेत बटन बंद रहेगा।',
    challengeTimer: 'टाइमर चुनौती',
    challengeTimerDesc: 'समय समाप्त होने से पहले पहेली हल करें।',
    challengeBonusLabel: (amount) => `+${amount} बोनस सिक्के`,
    challengePickLevel: 'कठिनाई चुनें',
    challengeRandomBoard: 'नया चुनौती बोर्ड',
    challengeStartBtn: 'चुनौती शुरू करें',
    movesLeftLabel: (count) => `${count} शेष`,
    timeLeftLabel: 'समय',
    hintsDisabledBadge: 'संकेत बंद',
    outOfMoves: 'आपकी सभी चालें समाप्त हो गईं!',
    outOfTime: 'समय समाप्त हो गया!',
    customLevelLabel: 'कस्टम',
    cosmeticsTitle: 'कॉस्मेटिक्स दुकान',
    cosmeticsSubtitle: 'तीर के रंग, बोर्ड पैटर्न और थीम बदलें',
    cosmeticTabColors: 'तीर रंग',
    cosmeticTabStyles: 'पैटर्न',
    cosmeticTabThemes: 'बोर्ड थीम',
    cosmeticPreview: 'लाइव प्रीव्यू',
    equipped: 'लगा हुआ',
    equip: 'लगाएं',
    unlockFor: (price) => price.toLocaleString('en-IN'),
    freeLabel: 'शुरुआती',
    notEnoughCoins: 'पर्याप्त सिक्के नहीं',
    cosmeticNames: {
      classic_ink: 'क्लासिक स्याही',
      indigo_neon: 'इंडिगो नियॉन',
      emerald_jade: 'एमराल्ड हरा',
      crimson_ember: 'क्रिमसन लाल',
      sunset_coral: 'सनसेट कोरल',
      royal_gold: 'शाही सुनहरा',
      classic_dots: 'डॉट्स बोर्ड',
      blueprint_grid: 'ब्लूप्रिंट ग्रिड',
      studio_cross: 'स्टूडियो क्रॉस',
      clean_minimal: 'साफ़ मिनिमल',
      pure_white: 'शुद्ध सफेद',
      warm_paper: 'वॉर्म पेपर',
      mint_mist: 'मिंट मिस्ट',
      lavender_dusk: 'लैवेंडर डस्क',
      midnight_slate: 'मिडनाइट स्लेट',
    },
    editorTitle: 'पज़ल एडिटर',
    editorSubtitle: 'खुद के लेवल्स बनाएं, जांचें और साझा करें',
    editorGridSize: 'ग्रिड',
    editorLevelName: 'पहेली का नाम',
    editorLevelNamePlaceholder: 'मेरी एरो पहेली',
    editorDirection: 'दिशा',
    editorDrawHint: 'तीर बनाने के लिए सेल दबाएं/खींचें, या हटाने के लिए तीर पर टैप करें।',
    editorFinishArrow: 'रखें',
    editorUndo: 'पूर्ववत',
    editorClearBoard: 'साफ़ करें',
    editorSolvable: 'हल करने योग्य ✓ खेलने और साझा करने के लिए तैयार',
    editorUnsolvable: (count) => `अवरोध! ${count} तीर एक-दूसरे को रोक रहे हैं`,
    editorNeedArrows: 'जांच के लिए कम से कम 2 तीर रखें',
    editorTestPlay: 'टेस्ट खेलें',
    editorSaveLevel: 'सहेजें',
    editorSavedLevels: 'सहेजे गए लेवल्स',
    editorNoSavedLevels: 'अभी कोई कस्टम लेवल सहेजा नहीं गया।',
    editorShareCode: 'कोड कॉपी',
    editorShareUrl: 'लिंक कॉपी',
    editorCopied: 'कॉपी हुआ!',
    editorImportTitle: 'शेयर किया गया लेवल खोलें',
    editorImportPlaceholder: 'ALE1:... कोड या शेयर लिंक पेस्ट करें',
    editorImportBtn: 'आयात करें और खेलें',
    editorImportInvalid: 'अमान्य या न सुलझने वाला पज़ल कोड।',
    editorImportSuccess: 'पहेली सफलतापूर्वक लोड हुई!',
    editorDelete: 'हटाएं',
    coinStoreTitle: 'कॉइन स्टोर',
    coinStoreSubtitle: 'वन-टाइम कॉइन खरीदारी',
    arrowCoinsSubtitle: 'Arrow Coins',
    coinPackCoinsLabel: (amount) => `${amount.toLocaleString('en-IN')} सिक्के`,
    coinStoreFooterNote:
      'Google Play Billing द्वारा सुरक्षित वन-टाइम खरीदारी। पुष्टि होते ही सिक्के तुरंत जुड़ जाते हैं।',
    popularBadge: 'लोकप्रिय',
    bestValueBadge: 'सर्वोत्तम मूल्य',
    getCoins: 'सिक्के खरीदें',
    shareApp: 'ऐप शेयर करें',
    shareMessage:
      'Arrows Logic Escape खेलें — 2,000+ लॉजिक पहेलियों में खुले तीर हटाएं!',
    notices: {
      adsRemovedSuccess: 'सभी विज्ञापन हटा दिए गए! अब बिना विज्ञापन खेलें।',
      purchasePending:
        'Google Play में भुगतान लंबित है। पुष्टि होते ही विज्ञापन हट जाएंगे।',
      purchaseNotNative:
        'विज्ञापन हटाने की खरीदारी Android ऐप में Google Play से होती है।',
      billingUnavailable: 'इस डिवाइस पर Google Play Billing उपलब्ध नहीं है।',
      purchaseError: 'खरीदारी पूरी नहीं हो सकी। कृपया पुनः प्रयास करें।',
      restoreSuccess: 'विज्ञापन हटाने की खरीदारी पुनर्स्थापित हो गई!',
      restoreNone: 'कोई पिछली विज्ञापन-मुक्त खरीदारी नहीं मिली।',
      restoreNotNative:
        'खरीदारी पुनर्स्थापना Android ऐप में Google Play से होती है।',
      restoreError: 'अभी खरीदारी की जांच नहीं हो सकी।',
      needCoinsForHearts: 'दिल भरने के लिए 20 सिक्के चाहिए।',
      watchAdHeartsNotNative:
        'Android AdMob ऐप में विज्ञापन देखकर दिल भरे जाते हैं।',
      adNotNative: 'AdMob रिवॉर्ड विज्ञापन Android ऐप में चलते हैं।',
      adNotReady: 'विज्ञापन लोड हो रहा है। कृपया थोड़ी देर बाद प्रयास करें।',
      consentNotRequired: 'आपके क्षेत्र में विज्ञापन सहमति फ़ॉर्म आवश्यक नहीं है।',
      consentNotNative: 'विज्ञापन सहमति विकल्प Android ऐप में उपलब्ध हैं।',
      consentError: 'अभी विज्ञापन सहमति विकल्प नहीं खोले जा सके।',
      sharedLevelLoaded: 'साझा किया गया कस्टम लेवल लोड हो गया!',
      coinPackSuccess: (amount) =>
        `+${amount.toLocaleString('en-IN')} Arrow Coins आपके वॉलेट में जुड़ गए!`,
      coinPackPending:
        'Google Play में भुगतान लंबित है। पुष्टि होते ही सिक्के जुड़ जाएंगे।',
      coinPackNotNative:
        'सिक्कों की खरीदारी Android ऐप में Google Play Billing से होती है।',
      shareCopied: 'शेयर लिंक क्लिपबोर्ड पर कॉपी हो गया!',
      shareUnavailable: 'अभी शेयर नहीं किया जा सका।',
    },
  },
  Gujarati: {
    languageNativeName: 'ગુજરાતી',
    subtitle: 'એરો પઝલ ગેમ',
    loading: 'લોડ થઈ રહ્યું છે...',
    play: 'રમો',
    levels: 'લેવલ્સ',
    daily: 'દૈનિક પડકાર',
    statistics: 'આંકડા',
    achievements: 'સિદ્ધિઓ',
    giveaways: 'ભેટ સ્પર્ધાઓ',
    giveawaySubtitle: 'મફત સ્પર્ધામાં જોડાઓ અને જીતેલા ઇનામ મેળવો.',
    giveawayEmpty: 'હમણાં કોઈ સ્પર્ધા ઉપલબ્ધ નથી.',
    giveawayEntries: 'પ્રવેશો',
    giveawayJoin: 'સ્પર્ધામાં જોડાઓ',
    giveawayJoined: 'જોડાયા',
    giveawayClaim: 'ઇનામ મેળવો',
    giveawayClaimed: 'ઇનામ મળ્યું',
    giveawaySelected: 'તમે જીત્યા!',
    giveawayEnded: 'આ સ્પર્ધા પૂરી થઈ ગઈ છે.',
    giveawayNotSelected: 'આ વખતે પસંદગી થઈ નથી.',
    giveawaySignIn: 'જોડાવા સાઇન ઇન કરો',
    giveawayError: 'આ પૂર્ણ થઈ શક્યું નથી. ઑનલાઇન ફરી પ્રયાસ કરો.',
    settings: 'સેટિંગ્સ',
    profile: 'પ્રોફાઇલ',
    coinsLabel: 'સિક્કા',
    dailyStreak: 'દૈનિક સ્ટ્રીક',
    dayCycle: (day) => `દિવસ ${day}/7`,
    dayShort: (days) => `${days}દિ`,
    claimed: 'મેળવેલ',
    claimPlus: (amount) => `મેળવો +${amount}`,
    removeAds: 'જાહેરાતો દૂર કરો',
    removeAdsDesc: 'કોઈ બેનર કે પૉપ-અપ નહીં',
    adFreeEdition: 'જાહેરાત-મુક્ત આવૃત્તિ',
    adFreeDesc: 'બધી જાહેરાતો દૂર થઈ ગઈ',
    active: 'સક્રિય',
    restorePurchase: 'ખરીદી પુનઃસ્થાપિત કરો',
    wait: 'રાહ જુઓ...',
    aboutLabel: 'માહિતી',
    aboutArrows: 'Arrows Logic Escape વિશે',
    aboutBody: `${TOTAL_LEVELS} લેવલ્સ (એકી: સરળ · બેકી: મધ્યમ · ×5: મુશ્કેલ · ×10: નિષ્ણાત) માં 3 હૃદયની અંદર ખુલ્લા તીર હટાવીને બોર્ડ સાફ કરો, ઉપરાંત દરરોજ 1 દૈનિક પડકાર.`,
    developedBy: 'Developed by Raj Patel',
    openPortfolio: 'ખોલો',
    loadingPage: 'પૂર્વાવલોકન લોડ થાય છે...',
    gotIt: 'સમજાઈ ગયું',
    current: 'વર્તમાન',
    pageProgress: (page) => `પેજ ${page} પ્રગતિ`,
    prev: 'પાછળ',
    next: 'આગળ',
    pageOf: (page, total) => `પેજ ${page} / ${total}`,
    dailyDesc: (day, diff) =>
      `દિવસ ${day} · ${diff} — ઓછામાં ઓછી ચાલમાં પૂર્ણ કરો!`,
    dailyTip:
      'મુશ્કેલી તારીખ પ્રમાણે બદલાય છે: એકી = સરળ, બેકી = મધ્યમ, ×5 = મુશ્કેલ, ×10 = નિષ્ણાત.',
    dailyAutoNote: 'દરરોજ નવું પઝલ આપમેળે જનરેટ થાય છે',
    todayTag: 'આજ',
    prevMonth: 'પાછલો મહિનો',
    nextMonth: 'આગલો મહિનો',
    dailyMonthProgress: (done, total) => `${done}/${total} પૂર્ણ`,
    localeCode: 'gu-IN',
    reward: 'ઇનામ',
    coinsAmount: (amount) => `${amount} સિક્કા`,
    playChallenge: 'પડકાર રમો',
    replayChallenge: 'ફરીથી રમો',
    streakCount: (days) => `સ્ટ્રીક: ${days} દિવસ`,
    totalStars: 'કુલ સ્ટાર્સ',
    bestMoves: 'શ્રેષ્ઠ ચાલ',
    overallProgress: 'કુલ પ્રગતિ',
    unlockBadges: 'બેજ અનલૉક અને સંગ્રહ કરો',
    achFirstTitle: 'પ્રથમ પગલું',
    achFirstDesc: 'તમારું પ્રથમ લેવલ પૂર્ણ કરો.',
    achStarsTitle: 'સ્ટાર સંગ્રાહક',
    achStarsDesc: '50 સ્ટાર્સ મેળવો.',
    achPerfectTitle: 'સચોટ ચાલ',
    achPerfectDesc: 'કોઈ પણ ભૂલ વગર લેવલ પૂર્ણ કરો.',
    achDailyTitle: 'દૈનિક ખેલાડી',
    achDailyDesc: '7 દૈનિક પડકારો પૂર્ણ કરો.',
    achMasterTitle: 'ગ્રિડ નિષ્ણાત',
    achMasterDesc: '30 અભિયાન લેવલ્સ પૂર્ણ કરો.',
    achCenturyTitle: 'શતક વિજેતા',
    achCenturyDesc: '100 અભિયાન લેવલ્સ પૂર્ણ કરો.',
    achGrandTitle: 'ગ્રાન્ડમાસ્ટર',
    achGrandDesc: '500 અભિયાન લેવલ્સ પૂર્ણ કરો.',
    achLegendTitle: 'એરો લેજન્ડ',
    achLegendDesc: `બધા ${TOTAL_LEVELS.toLocaleString()} લેવલ્સ પૂર્ણ કરો.`,
    levelBadge: (lvl) => `લેવલ ${lvl}`,
    starsLabel: 'સ્ટાર્સ',
    dayStreakLabel: 'દૈનિક સ્ટ્રીક',
    editProfile: 'પ્રોફાઇલ સંપાદિત કરો',
    save: 'સાચવો',
    cloudBackup: 'સ્થાનિક બેકઅપ નિકાસ કરો',
    backupCopied: 'બેકઅપ કૉપિ થયું!',
    resetProgress: 'સાચવેલી પ્રગતિ રીસેટ કરો',
    eraseConfirm: 'બધા સ્ટાર્સ અને લેવલ્સ ભૂંસી નાખવા?',
    cancel: 'રદ કરો',
    reset: 'રીસેટ',
    music: 'સંગીત',
    soundEffects: 'અવાજની અસરો',
    vibration: 'વાઇબ્રેશન',
    notificationsTitle: 'સૂચનાઓ',
    notificationsHint: 'દૈનિક પઝલ, ઉપલબ્ધ ઇનામ અને અધૂરા લેવલ માટેના સ્થાનિક રિમાઇન્ડર.',
    notificationEnable: 'સૂચનાઓ ચાલુ કરો',
    notificationChallengeReminders: 'દૈનિક પડકાર રિમાઇન્ડર',
    notificationDailyRewardReminders: 'દૈનિક ઇનામ રિમાઇન્ડર',
    notificationGameplayReminders: 'ગેમપ્લે રિમાઇન્ડર',
    notificationSound: 'સૂચનાનો અવાજ',
    notificationVibration: 'સૂચનાનું વાઇબ્રેશન',
    notificationPermissionRationale: 'Arrows Logic Escape તમને દૈનિક પઝલ, ઉપલબ્ધ ઇનામ અને અધૂરા લેવલની યાદ અપાવી શકે છે. રિમાઇન્ડર આ ઉપકરણ પર શેડ્યૂલ થાય છે, ઑફલાઇન કામ કરે છે અને રાત્રે 9 વાગ્યાથી સવારે 9 વાગ્યા સુધી શાંત રહે છે. તમે આ વિકલ્પો ગમે ત્યારે બદલી શકો છો.',
    notificationPermissionDenied: 'સૂચનાઓની પરવાનગી બંધ છે. Android સેટિંગ્સમાં તેને ચાલુ કરો.',
    notificationUnavailable: 'સૂચનાઓ Android ઍપમાં ઉપલબ્ધ છે.',
    notificationEnableButton: 'ચાલુ કરો',
    notificationEnabledHint: 'આ ઉપકરણ પર રિમાઇન્ડર ચાલુ છે.',
    fpsLimitTitle: 'FPS મર્યાદા',
    fpsLimitHint: 'વાસ્તવિક FPS સ્ક્રીન અને ફોનના પ્રદર્શન પર આધારિત છે. વધુ FPSથી બૅટરી વધુ વપરાઈ શકે છે.',
    arrowClears: 'તીર હટાવતી વખતે',
    vibeLight: 'હળવું',
    vibeStrong: 'મજબૂત',
    vibeOff: 'બંધ',
    theme: 'થીમ',
    themeLight: 'લાઇટ',
    themeDark: 'ડાર્ક',
    themeSystem: 'સિસ્ટમ મુજબ',
    themeLightDesc: 'તેજસ્વી અને સ્વચ્છ ઇન્ટરફેસ',
    themeDarkDesc: 'ઓછા પ્રકાશ માટે ડાર્ક ઇન્ટરફેસ',
    themeSystemDesc: 'તમારા ઉપકરણની થીમ પ્રમાણે',
    language: 'ભાષા',
    languageHint: 'તમારી પસંદગીની એપ ભાષા પસંદ કરો',
    aboutHowItWorks: 'કેવી રીતે કાર્ય કરે છે',
    aboutHighlights: 'મુખ્ય વિશેષતાઓ',
    cloudSync: 'ક્લાઉડ સિંક',
    privacyPolicy: 'ગોપનીયતા નીતિ',
    analyticsConsentTitle: 'વૈકલ્પિક ગેમપ્લે વિશ્લેષણ',
    analyticsConsentHint: 'મૂળભૂત પૂર્ણતા આંકડા શેર કરો. તમે આ ક્યારેય બદલી શકો છો.',
    adPrivacyOptions: 'જાહેરાત સંમતિ વિકલ્પો',
    adPrivacyManage: 'મેનેજ કરો',
    privacyUpdated: 'Arrows Logic Escape · ગોપનીયતા અને સંમતિ',
    privacySummary:
      'Arrows Logic Escape તમારી ગેમ પ્રગતિ તમારા ઉપકરણ પર રાખે છે, જ્યાં સુધી તમે ક્લાઉડ સિંક અથવા સાઇન-ઇન પસંદ ન કરો.',
    privacySectionDataTitle: '1. ગેમ પ્રગતિ અને સેટિંગ્સ',
    privacySectionDataBody:
      'લેવલ, સ્ટાર્સ, સિક્કા, સંકેતો, સ્ટ્રીક, પ્લેયરનું નામ અને સેટિંગ્સ ઉપકરણ પર સાચવાય છે. સાઇન-ઇન અથવા ક્લાઉડ સિંક પસંદ કરો ત્યારે Arrows તમારી સિંક થયેલી ગેમ પ્રગતિ અને સેટિંગ્સ પ્લેયર એકાઉન્ટ સાથે રાખે છે.',
    privacySectionAccountTitle: '2. ઇમેઇલથી સાઇન ઇન',
    privacySectionAccountBody:
      'ઇમેઇલ OTP કોડ Resend દ્વારા મોકલાય છે. Arrows સાઇન ઇન અને પ્રગતિ સિંક કરવા માટે તમારું ઇમેઇલ સરનામું અને એકાઉન્ટના સાઇન-ઇન ઓળખ વિગતો સંગ્રહે છે. ક્લાઉડ એકાઉન્ટ કાઢી નાખતાં તેની સાથે જોડાયેલ ઓળખ માહિતી પણ કાઢી નાખવામાં આવે છે.',
    privacySectionAdsTitle: '3. જાહેરાતો અને સંમતિ (Google AdMob)',
    privacySectionAdsBody:
      'મફત વપરાશકર્તાઓને Google AdMob દ્વારા બેનર, ઇન્ટર્સ્ટિશિયલ, એપ-ઓપન અથવા રિવૉર્ડેડ જાહેરાતો દેખાઈ શકે છે. AdMob Google ની ગોપનીયતા નીતિ અને તમારી પ્રાદેશિક સંમતિ મુજબ ઉપકરણ જાહેરાત ID વાપરી શકે છે.',
    privacySectionBillingTitle: '4. ઇન-એપ ખરીદી (Google Play)',
    privacySectionBillingBody:
      'વૈકલ્પિક ખરીદી (જાહેરાતો દૂર કરવી અને Arrow Coins પેક) Google Play Billing દ્વારા સુરક્ષિત રીતે થાય છે. અમે તમારા કાર્ડ કે ચુકવણીની વિગતો સંગ્રહતા નથી.',
    privacyExternalLink: 'ઓનલાઇન સંપૂર્ણ નીતિ ખોલો',
    close: 'બંધ કરો',
    paused: 'થોભાવેલ',
    resume: 'ચાલુ રાખો',
    restart: 'ફરી શરૂ કરો',
    howToPlay: 'કેવી રીતે રમવું',
    home: 'હોમ',
    levelLabel: (lvl) => `લેવલ ${lvl}`,
    dailyHeaderLabel: (day) => `દૈનિક · દિવસ ${day}`,
    levelCompletedTitle: 'લેવલ\nપૂર્ણ થયું!',
    challengeCompletedTitle: 'પડકાર\nપૂર્ણ થયો!',
    levelSummary: 'લેવલ સારાંશ',
    starsEarnedLabel: 'મેળવેલા સ્ટાર્સ',
    movesTakenLabel: 'લીધેલી ચાલ',
    bestMovesLabel: 'શ્રેષ્ઠ ચાલ',
    newBestTag: 'નવો રેકોર્ડ!',
    matchedBestTag: 'શ્રેષ્ઠ સમાન',
    deltaFromBest: (diff) => `+${diff} શ્રેષ્ઠથી`,
    replayLevel: 'ફરી રમો',
    moves: 'ચાલ',
    best: 'શ્રેષ્ઠ',
    plusCampaignCoins: (amount) => `+${amount} સિક્કા`,
    totalCoins: (amount) => `કુલ: ${amount.toLocaleString('en-IN')}`,
    bonusCoinsClaimed: '+25 બોનસ સિક્કા મળ્યા',
    bonusCoinsBtn: 'બોનસ +25 સિક્કા',
    loadingAd: 'જાહેરાત લોડ થાય છે...',
    nextLevel: 'આગળનું લેવલ',
    backToHome: 'હોમ પર પાછા જાઓ',
    gameOver: 'ગેમ ઓવર',
    outOfHearts: 'તમારા બધા હૃદય પૂરા થઈ ગયા!',
    levelShort: 'લેવલ',
    dailyShort: 'દૈનિક',
    watchAdRevive: 'જાહેરાત જુઓ · ચાલુ રાખો',
    retry: 'ફરી પ્રયાસ કરો',
    hintShop: 'સંકેત દુકાન',
    hintShopSubtitle: 'સંકેતો મેળવવા સિક્કા વાપરો',
    coins: 'સિક્કા',
    hints: 'સંકેતો',
    oneHint: '1 સંકેત',
    hintsPack: (count) => `${count} સંકેત પેક`,
    saveTen: '10 બચાવો',
    freeHint: '+1 મફત સંકેત',
    watchShortAd: 'ટૂંકી વિડિયો જાહેરાત જુઓ',
    watch: 'જુઓ',
    loadingShort: 'લોડ...',
    earnCoinsTip:
      'વધુ સિક્કા માટે લેવલ્સ (+15 સિક્કા) અથવા દૈનિક પડકારો (+50 સિક્કા) પૂર્ણ કરો.',
    useHint: 'સંકેત વાપરો',
    done: 'થઈ ગયું',
    tutStep: (step, total) => `પગલું ${step} / ${total}`,
    skip: 'છોડો',
    tutClearTitle: 'બહાર કાઢવા માટે ખુલ્લા તીર પર ટૅપ કરો',
    tutClearBody:
      'તીર પોતાની દિશામાં સીધું ઊડે છે. આખું બોર્ડ ખોલવા પહેલા બહારના ખુલ્લા તીરો હટાવો.',
    tutClearPrompt: 'ઉપર ચમકતા તીર પર ટૅપ કરી જુઓ',
    tutStuckTitle: 'અટકેલા તીર લાલ થઈ જાય છે',
    tutStuckBodyBefore: 'અવરોધ સાથે અથડાવાથી ',
    tutStuckBodyHighlight: '1 હૃદય',
    tutStuckBodyAfter:
      ' ઘટે છે અને તીર લાલ થાય છે. લાલ તીર ફરી ટૅપ કરવાથી હૃદય જતું નથી, અને રસ્તો ખુલતાં જ તે ફરી કાળું થઈ જાય છે.',
    back: 'પાછળ',
    difficulty: {
      easy: 'સરળ',
      medium: 'મધ્યમ',
      hard: 'મુશ્કેલ',
      expert: 'નિષ્ણાત',
    },
    challengesTitle: 'પડકાર મોડ્સ',
    challengesSubtitle: 'ખાસ નિયમો અને વધુ બોનસ સિક્કા',
    challengeLimitedMoves: 'મર્યાદિત ચાલ',
    challengeLimitedMovesDesc: 'નક્કી ચાલ મર્યાદામાં બધા તીર દૂર કરો.',
    challengeNoHints: 'સંકેત વગર',
    challengeNoHintsDesc: 'શુદ્ધ તર્ક — સંકેત બટન બંધ રહેશે.',
    challengeTimer: 'ટાઇમર પડકાર',
    challengeTimerDesc: 'સમય પૂરો થાય તે પહેલાં પઝલ ઉકેલો.',
    challengeBonusLabel: (amount) => `+${amount} બોનસ સિક્કા`,
    challengePickLevel: 'મુશ્કેલી પસંદ કરો',
    challengeRandomBoard: 'નવું પડકાર બોર્ડ',
    challengeStartBtn: 'પડકાર શરૂ કરો',
    movesLeftLabel: (count) => `${count} બાકી`,
    timeLeftLabel: 'સમય',
    hintsDisabledBadge: 'સંકેત બંધ',
    outOfMoves: 'તમારી બધી ચાલ પૂરી થઈ ગઈ!',
    outOfTime: 'સમય સમાપ્ત થઈ ગયો!',
    customLevelLabel: 'કસ્ટમ',
    cosmeticsTitle: 'કૉસ્મેટિક્સ દુકાન',
    cosmeticsSubtitle: 'તીરના રંગો, બોર્ડ પેટર્ન અને થીમ બદલો',
    cosmeticTabColors: 'તીર રંગ',
    cosmeticTabStyles: 'પેટર્ન',
    cosmeticTabThemes: 'બોર્ડ થીમ',
    cosmeticPreview: 'લાઇવ પૂર્વાવલોકન',
    equipped: 'સક્રિય',
    equip: 'પસંદ કરો',
    unlockFor: (price) => price.toLocaleString('en-IN'),
    freeLabel: 'શરૂઆતી',
    notEnoughCoins: 'પૂરતા સિક્કા નથી',
    cosmeticNames: {
      classic_ink: 'ક્લાસિક શાહી',
      indigo_neon: 'ઇન્ડિગો નિયોન',
      emerald_jade: 'એમરાલ્ડ લીલો',
      crimson_ember: 'ક્રિમસન લાલ',
      sunset_coral: 'સનસેટ કોરલ',
      royal_gold: 'શાહી સોનેરી',
      classic_dots: 'ડોટ્સ બોર્ડ',
      blueprint_grid: 'બ્લૂપ્રિન્ટ ગ્રિડ',
      studio_cross: 'સ્ટુડિયો ક્રોસ',
      clean_minimal: 'સ્વચ્છ મિનિમલ',
      pure_white: 'શુદ્ધ સફેદ',
      warm_paper: 'વોર્મ પેપર',
      mint_mist: 'મિન્ટ મિસ્ટ',
      lavender_dusk: 'લવંડર ડસ્ક',
      midnight_slate: 'મિડનાઇટ સ્લેટ',
    },
    editorTitle: 'પઝલ એડિટર',
    editorSubtitle: 'તમારા પોતાના લેવલ બનાવો, ચકાસો અને શેર કરો',
    editorGridSize: 'ગ્રિડ',
    editorLevelName: 'પઝલનું નામ',
    editorLevelNamePlaceholder: 'મારું એરો પઝલ',
    editorDirection: 'દિશા',
    editorDrawHint: 'તીર દોરવા સેલ ટૅપ/ડ્રેગ કરો, અથવા દૂર કરવા તીર પર ટૅપ કરો.',
    editorFinishArrow: 'મૂકો',
    editorUndo: 'પાછું લો',
    editorClearBoard: 'સાફ કરો',
    editorSolvable: 'ઉકેલી શકાય તેવું ✓ રમવા અને શેર કરવા તૈયાર',
    editorUnsolvable: (count) => `અટકાવ! ${count} તીર એકબીજાને રોકે છે`,
    editorNeedArrows: 'ચકાસવા માટે ઓછામાં ઓછા 2 તીર મૂકો',
    editorTestPlay: 'ટેસ્ટ રમો',
    editorSaveLevel: 'સાચવો',
    editorSavedLevels: 'સાચવેલા લેવલ્સ',
    editorNoSavedLevels: 'હજી કોઈ કસ્ટમ લેવલ સાચવેલ નથી.',
    editorShareCode: 'કોડ કૉપિ',
    editorShareUrl: 'લિંક કૉપિ',
    editorCopied: 'કૉપિ થયું!',
    editorImportTitle: 'શેર કરેલ લેવલ ખોલો',
    editorImportPlaceholder: 'ALE1:... કોડ અથવા શેર લિંક પેસ્ટ કરો',
    editorImportBtn: 'આયાત કરો અને રમો',
    editorImportInvalid: 'અમાન્ય અથવા ન ઉકેલાય તેવો પઝલ કોડ.',
    editorImportSuccess: 'પઝલ સફળતાપૂર્વક લોડ થયું!',
    editorDelete: 'કાઢી નાખો',
    coinStoreTitle: 'કોઇન સ્ટોર',
    coinStoreSubtitle: 'વન-ટાઇમ કોઇન ખરીદી',
    arrowCoinsSubtitle: 'Arrow Coins',
    coinPackCoinsLabel: (amount) => `${amount.toLocaleString('en-IN')} સિક્કા`,
    coinStoreFooterNote:
      'Google Play Billing દ્વારા સુરક્ષિત વન-ટાઇમ ખરીદી. ચુકવણી પછી સિક્કા તરત જ ઉમેરાય છે.',
    popularBadge: 'લોકપ્રિય',
    bestValueBadge: 'શ્રેષ્ઠ મૂલ્ય',
    getCoins: 'સિક્કા ખરીદો',
    shareApp: 'એપ શેર કરો',
    shareMessage:
      'Arrows Logic Escape રમો — 2,000+ લોજિક પઝલમાં ખુલ્લા તીર હટાવો!',
    notices: {
      adsRemovedSuccess: 'બધી જાહેરાતો દૂર થઈ ગઈ! હવે જાહેરાત વગર રમો.',
      purchasePending:
        'Google Play માં ચુકવણી બાકી છે. પુષ્ટિ થતાં જ જાહેરાતો બંધ થશે.',
      purchaseNotNative:
        'જાહેરાતો દૂર કરવાની ખરીદી Android એપમાં Google Play દ્વારા થાય છે.',
      billingUnavailable: 'આ ઉપકરણ પર Google Play Billing ઉપલબ્ધ નથી.',
      purchaseError: 'ખરીદી પૂર્ણ થઈ શકી નહીં. ફરી પ્રયાસ કરો.',
      restoreSuccess: 'જાહેરાત-મુક્ત ખરીદી પુનઃસ્થાપિત થઈ ગઈ!',
      restoreNone: 'કોઈ અગાઉની જાહેરાત-મુક્ત ખરીદી મળી નથી.',
      restoreNotNative:
        'ખરીદી પુનઃસ્થાપન Android એપમાં Google Play દ્વારા થાય છે.',
      restoreError: 'હાલમાં ખરીદી ચકાસી શકાઈ નહીં.',
      needCoinsForHearts: 'હૃદય ભરવા માટે 20 સિક્કા જરૂરી છે.',
      watchAdHeartsNotNative:
        'Android AdMob એપમાં જાહેરાત જોઈને હૃદય ભરી શકાય છે.',
      adNotNative: 'AdMob રિવૉર્ડેડ જાહેરાતો Android એપમાં ચાલે છે.',
      adNotReady: 'જાહેરાત લોડ થઈ રહી છે. થોડી વાર પછી ફરી પ્રયાસ કરો.',
      consentNotRequired:
        'તમારા વર્તમાન પ્રદેશ માટે જાહેરાત સંમતિ ફોર્મ જરૂરી નથી.',
      consentNotNative: 'જાહેરાત સંમતિ વિકલ્પો Android એપમાં ઉપલબ્ધ છે.',
      consentError: 'હાલમાં જાહેરાત સંમતિ વિકલ્પો ખોલી શકાયા નહીં.',
      sharedLevelLoaded: 'શેર કરેલ કસ્ટમ લેવલ લોડ થઈ ગયું!',
      coinPackSuccess: (amount) =>
        `+${amount.toLocaleString('en-IN')} Arrow Coins તમારા વૉલેટમાં ઉમેરાયા!`,
      coinPackPending:
        'Google Play માં ચુકવણી બાકી છે. પુષ્ટિ થતાં જ સિક્કા ઉમેરાશે.',
      coinPackNotNative:
        'સિક્કાની ખરીદી Android એપમાં Google Play Billing દ્વારા થાય છે.',
      shareCopied: 'શેર લિંક ક્લિપબોર્ડ પર કૉપિ થઈ ગઈ!',
      shareUnavailable: 'હાલમાં શેર કરી શકાયું નહીં.',
    },
  },
};

export function getTranslations(language: AppLanguage): Translations {
  return TRANSLATIONS[language] ?? TRANSLATIONS.English;
}
