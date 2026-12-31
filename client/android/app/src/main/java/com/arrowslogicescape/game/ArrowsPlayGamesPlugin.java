package com.arrowslogicescape.game;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.gamessignin.AuthResponse;
import com.google.android.gms.games.signin.GamesSignInClient;

@CapacitorPlugin(name = "ArrowsPlayGames")
public class ArrowsPlayGamesPlugin extends Plugin {
    private boolean configured() {
        String projectId = getContext().getString(R.string.arrows_play_games_application_id);
        String webClientId = getContext().getString(R.string.arrows_play_games_web_client_id);
        return projectId != null && !projectId.isEmpty() && !"0".equals(projectId)
                && webClientId != null && !webClientId.isEmpty();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", configured());
        if (!configured()) {
            call.resolve(result);
            return;
        }
        PlayGames.getGamesSignInClient(getActivity()).isAuthenticated().addOnCompleteListener(task -> {
            result.put("authenticated", task.isSuccessful() && task.getResult().isAuthenticated());
            call.resolve(result);
        });
    }

    @PluginMethod
    public void authorization(PluginCall call) {
        if (!configured()) {
            call.reject("Play Games sign-in needs the Play Games project ID and server OAuth client ID.", "PLAY_GAMES_UNCONFIGURED");
            return;
        }
        boolean interactive = call.getBoolean("interactive", false);
        GamesSignInClient games = PlayGames.getGamesSignInClient(getActivity());
        games.isAuthenticated().addOnCompleteListener(authTask -> {
            if (authTask.isSuccessful() && authTask.getResult().isAuthenticated()) {
                requestServerCode(games, call);
                return;
            }
            if (!interactive) {
                call.reject("Sign in to Play Games on this device first.", "PLAY_GAMES_NOT_SIGNED_IN");
                return;
            }
            games.signIn().addOnCompleteListener(signInTask -> {
                if (!signInTask.isSuccessful() || !signInTask.getResult().isAuthenticated()) {
                    call.reject("Google Play Games sign-in was not completed.", "PLAY_GAMES_SIGN_IN_FAILED");
                    return;
                }
                requestServerCode(games, call);
            });
        });
    }

    private void requestServerCode(GamesSignInClient games, PluginCall call) {
        String webClientId = getContext().getString(R.string.arrows_play_games_web_client_id);
        games.requestServerSideAccess(webClientId, false).addOnCompleteListener(task -> {
            if (!task.isSuccessful()) {
                call.reject("Could not request a secure Play Games server code.", "PLAY_GAMES_AUTH_CODE_FAILED");
                return;
            }
            AuthResponse response = task.getResult();
            String code = response == null ? null : response.getAuthCode();
            if (code == null || code.isEmpty()) {
                call.reject("Google Play Games returned an empty server code.", "PLAY_GAMES_AUTH_CODE_FAILED");
                return;
            }
            JSObject result = new JSObject();
            result.put("code", code);
            call.resolve(result);
        });
    }
}
