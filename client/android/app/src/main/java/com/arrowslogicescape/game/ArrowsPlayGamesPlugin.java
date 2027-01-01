package com.arrowslogicescape.game;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.GamesSignInClient;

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
                if (!signInTask.isSuccessful()) {
                    Exception failure = signInTask.getException();
                    if (failure instanceof ApiException) {
                        int statusCode = ((ApiException) failure).getStatusCode();
                        call.reject(
                                "Google Play Games sign-in failed (status " + statusCode
                                        + "). Check Play Games tester access and the app signing certificate.",
                                "PLAY_GAMES_SIGN_IN_FAILED",
                                failure);
                    } else {
                        call.reject(
                                "Google Play Games could not authenticate this account. Check that a Play Games profile is active and retry.",
                                "PLAY_GAMES_SIGN_IN_FAILED",
                                failure);
                    }
                    return;
                }
                if (!signInTask.getResult().isAuthenticated()) {
                    call.reject(
                            "Google Play Games sign-in was cancelled or this account is not set up for the game.",
                            "PLAY_GAMES_NOT_AUTHENTICATED");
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
            String code = task.getResult();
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
