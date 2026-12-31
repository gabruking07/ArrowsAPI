package com.arrowslogicescape.game;

import android.content.Intent;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeShare")
public class NativeSharePlugin extends Plugin {
    @PluginMethod
    public void share(PluginCall call) {
        String title = call.getString("title", "Arrows Logic Escape");
        String text = call.getString("text", "");
        String url = call.getString("url", "");
        String chooserTitle = call.getString("chooserTitle", "Sharing link");

        if (url.isEmpty()) {
            call.reject("A link is required to share the app.");
            return;
        }

        getActivity().runOnUiThread(() -> {
            try {
                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                sendIntent.setType("text/plain");
                sendIntent.putExtra(Intent.EXTRA_TITLE, title);
                sendIntent.putExtra(Intent.EXTRA_TEXT, text.isEmpty() ? url : text + "\n" + url);
                getActivity().startActivity(Intent.createChooser(sendIntent, chooserTitle));
                call.resolve();
            } catch (Exception error) {
                call.reject("Unable to open Android sharing.", error);
            }
        });
    }
}
