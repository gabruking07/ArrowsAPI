package com.arrowslogicescape.game;

import android.app.Activity;
import android.os.Build;
import android.view.Display;
import android.view.Window;
import android.view.WindowManager;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FrameRate")
public class FrameRatePlugin extends Plugin {
    @PluginMethod
    public void setLimit(PluginCall call) {
        Integer fps = call.getInt("fps");
        if (fps == null || (fps != 30 && fps != 60 && fps != 90 && fps != 120)) {
            call.reject("FPS must be 30, 60, 90, or 120.");
            return;
        }

        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            try {
                Window window = activity.getWindow();
                float preferredRate = fps.floatValue();

                // Before Android 14, request a rate supported by the display.
                if (Build.VERSION.SDK_INT < 34) {
                    Display display = activity.getWindowManager().getDefaultDisplay();
                    float closestRate = display.getRefreshRate();
                    float smallestDifference = Math.abs(closestRate - preferredRate);
                    for (Display.Mode mode : display.getSupportedModes()) {
                        float difference = Math.abs(mode.getRefreshRate() - preferredRate);
                        if (difference < smallestDifference) {
                            smallestDifference = difference;
                            closestRate = mode.getRefreshRate();
                        }
                    }
                    preferredRate = closestRate;
                }

                WindowManager.LayoutParams attributes = window.getAttributes();
                attributes.preferredRefreshRate = preferredRate;
                window.setAttributes(attributes);
                call.resolve();
            } catch (Exception error) {
                call.reject("Unable to request the selected display refresh rate.", error);
            }
        });
    }
}
