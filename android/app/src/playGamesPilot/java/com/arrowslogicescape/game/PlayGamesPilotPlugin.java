package com.arrowslogicescape.game;

import androidx.annotation.NonNull;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.AuthenticationResult;
import com.google.android.gms.games.GamesSignInClient;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;
import com.google.android.gms.tasks.Task;
import com.google.firebase.appcheck.FirebaseAppCheck;
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory;
import java.util.Collections;

@CapacitorPlugin(name = "ArrowsPlayGames")
public class PlayGamesPilotPlugin extends Plugin {
    private boolean available;

    static void register(BridgeActivity activity) {
        activity.registerPlugin(PlayGamesPilotPlugin.class);
    }

    @Override
    public void load() {
        if (!BuildConfig.ARROWS_PLAY_GAMES_PILOT) return;
        PlayGamesSdk.initialize(getContext());
        FirebaseAppCheck.getInstance().installAppCheckProviderFactory(
            PlayIntegrityAppCheckProviderFactory.getInstance()
        );
        available = true;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", available);
        call.resolve(result);
    }

    @PluginMethod
    public void authorization(PluginCall call) {
        if (!available) {
            call.reject("Play Games is unavailable.", "PLAY_GAMES_DISABLED");
            return;
        }
        getActivity().runOnUiThread(() -> {
            var games = PlayGames.getGamesSignInClient(getActivity());
            games.isAuthenticated().addOnCompleteListener(authentication -> {
                if (isSignedIn(authentication)) requestProof(call, games);
                else if (Boolean.TRUE.equals(call.getBoolean("interactive"))) {
                    games.signIn().addOnCompleteListener(result -> {
                        if (isSignedIn(result)) requestProof(call, games);
                        else call.reject("Sign in to a Play Games profile and try again.", "PLAY_GAMES_PROFILE_UNAVAILABLE");
                    });
                } else call.reject("A Play Games profile is unavailable.", "PLAY_GAMES_PROFILE_UNAVAILABLE");
            });
        });
    }

    private boolean isSignedIn(Task<AuthenticationResult> authentication) {
        return authentication.isSuccessful() && authentication.getResult().isAuthenticated();
    }

    private void requestProof(PluginCall call, GamesSignInClient games) {
        games.requestServerSideAccess(BuildConfig.ARROWS_PLAY_GAMES_SERVER_CLIENT_ID,
            false, Collections.emptyList()).addOnCompleteListener(response -> {
            String code = response.isSuccessful() ? response.getResult().getAuthCode() : null;
            if (code == null || code.isEmpty()) {
                call.reject("Play Games authorization is unavailable.", "PLAY_GAMES_AUTHORIZATION_UNAVAILABLE");
                return;
            }
            resolveProof(call, code);
        });
    }

    private void resolveProof(@NonNull PluginCall call, String code) {
        FirebaseAppCheck.getInstance().getAppCheckToken(false).addOnCompleteListener(task -> {
            if (!task.isSuccessful()) {
                call.reject("App Check could not verify this installation.", "APP_CHECK_UNAVAILABLE");
                return;
            }
            JSObject result = new JSObject();
            result.put("code", code);
            result.put("appCheckToken", task.getResult().getToken());
            call.resolve(result);
        });
    }

}
