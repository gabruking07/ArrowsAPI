package com.arrowslogicescape.game;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.games.PlayGamesSdk;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        PlayGamesSdk.initialize(getApplicationContext());
        registerPlugin(SecureCredentialPlugin.class);
        registerPlugin(ArrowsPlayGamesPlugin.class);
        registerPlugin(FrameRatePlugin.class);
        registerPlugin(NativeSharePlugin.class);
        registerPlugin(AppSupportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
