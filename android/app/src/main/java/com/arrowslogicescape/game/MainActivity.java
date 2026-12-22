package com.arrowslogicescape.game;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SecureCredentialPlugin.class);
        registerPlugin(FrameRatePlugin.class);
        registerPlugin(NativeSharePlugin.class);
        registerPlugin(AppSupportPlugin.class);
        PlayGamesPilotPlugin.register(this);
        super.onCreate(savedInstanceState);
    }
}
