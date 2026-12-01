// For Android (android/app/src/main/AndroidManifest.xml), include:
// <uses-permission android:name="com.android.vending.BILLING" />
// <meta-data
//   android:name="com.google.android.gms.ads.APPLICATION_ID"
//   android:value="ca-app-pub-2937970188945235~4504499908" />

const config = {
  appId: 'com.arrows.puzzle',
  appName: 'Arrows Logic Escape',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SocialLogin: {
      providers: { google: true, facebook: false, apple: false, twitter: false },
    },
    NativePurchases: {
      autoFinishTransactions: false,
    },
  },
};

export default config;
