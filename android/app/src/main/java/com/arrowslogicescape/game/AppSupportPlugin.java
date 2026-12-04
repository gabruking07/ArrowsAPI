package com.arrowslogicescape.game;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AppSupport")
public class AppSupportPlugin extends Plugin {
    @PluginMethod
    public void getDeviceInfo(PluginCall call) {
        JSObject info = new JSObject();
        info.put("androidVersion", Build.VERSION.RELEASE);
        info.put("deviceModel", Build.MANUFACTURER + " " + Build.MODEL);
        call.resolve(info);
    }

    @PluginMethod
    public void openWebsite(PluginCall call) {
        String url = call.getString("url", "");
        Uri uri = Uri.parse(url);
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null) {
            call.reject("A secure website URL is required.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                intent.addCategory(Intent.CATEGORY_BROWSABLE);
                getActivity().startActivity(intent);
                call.resolve();
            } catch (ActivityNotFoundException error) {
                call.reject("No browser is available. Copy the website address and open it on another device.", "NO_BROWSER", error);
            } catch (Exception error) {
                call.reject("Unable to open this website.", error);
            }
        });
    }

    @PluginMethod
    public void composeEmail(PluginCall call) {
        // The recipient is fixed. Only the user-reviewed subject and body come from the game.
        String subject = call.getString("subject", "Arrows Logic Escape support");
        String body = call.getString("body", "");
        if (subject.length() > 300 || body.length() > 12000) {
            call.reject("The email draft is too long.");
            return;
        }
        Uri uri = Uri.parse("mailto:support@kenoratech.com?subject=" + Uri.encode(subject) + "&body=" + Uri.encode(body));
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_SENDTO, uri);
                // Check the SENDTO handler before creating a chooser, which itself may always resolve.
                if (intent.resolveActivity(getContext().getPackageManager()) == null) {
                    call.reject("No email app is available. Copy the draft and send it to support@kenoratech.com.", "NO_EMAIL_APP");
                    return;
                }
                getActivity().startActivity(Intent.createChooser(intent, "Contact & Support"));
                call.resolve();
            } catch (ActivityNotFoundException error) {
                call.reject("No email app is available. Copy the draft and send it to support@kenoratech.com.", "NO_EMAIL_APP", error);
            } catch (Exception error) {
                call.reject("Unable to open email. Copy the draft and send it to support@kenoratech.com.", error);
            }
        });
    }

    @PluginMethod
    public void copyText(PluginCall call) {
        String text = call.getString("text", "");
        getActivity().runOnUiThread(() -> {
            ClipboardManager clipboard = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            if (clipboard == null) {
                call.reject("Clipboard is unavailable.");
                return;
            }
            clipboard.setPrimaryClip(ClipData.newPlainText("Arrows Logic Escape support", text));
            call.resolve();
        });
    }

    @PluginMethod
    public void shareLegalSource(PluginCall call) {
        File archive = new File(getContext().getCacheDir(), "native-purchases-source.tar");
        try (InputStream input = getContext().getAssets().open("public/legal/native-purchases-source.tar");
             FileOutputStream output = new FileOutputStream(archive)) {
            byte[] buffer = new byte[16384];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
        } catch (Exception error) {
            call.reject("Unable to prepare the bundled source archive.", error);
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", archive);
                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType("application/x-tar");
                intent.putExtra(Intent.EXTRA_STREAM, uri);
                intent.setClipData(ClipData.newRawUri("Native Purchases source", uri));
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().startActivity(Intent.createChooser(intent, "Save or share source archive"));
                call.resolve();
            } catch (Exception error) {
                call.reject("Unable to open an app to save the archive. Contact support@kenoratech.com for the source.", error);
            }
        });
    }
}
