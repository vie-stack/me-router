package dev.viestack.merouter;

import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.wearable.MessageClient;
import com.google.android.gms.wearable.MessageEvent;
import com.google.android.gms.wearable.Wearable;
import java.nio.charset.StandardCharsets;

/**
 * What only the watch gives the page (src/watch.ts): the screen's shape, the crown or bezel
 * ("rotary"), the phone's messages ("message": a destination or a position, as JSON or a
 * merouter:// link, from the Wear OS Data Layer or a link opened on the watch) and keeping the
 * screen on while guiding.
 */
@CapacitorPlugin(name = "Watch")
public class WatchPlugin extends Plugin {

    /** The Data Layer path the phone sends to. */
    public static final String PATH = "/me-router/message";

    private final MessageClient.OnMessageReceivedListener listener = this::onMessage;

    @Override
    public void load() {
        Wearable.getMessageClient(getContext()).addListener(listener);
    }

    @Override
    protected void handleOnDestroy() {
        Wearable.getMessageClient(getContext()).removeListener(listener);
    }

    private void onMessage(MessageEvent event) {
        if (!PATH.equals(event.getPath())) return;
        send(new String(event.getData(), StandardCharsets.UTF_8));
    }

    /** A message for the page; kept for a listener that is not there yet (the page still loading). */
    void send(String data) {
        JSObject message = new JSObject();
        message.put("data", data);
        notifyListeners("message", message, true);
    }

    /** A turn of the crown or bezel, in detents: positive is clockwise. */
    void rotary(float delta) {
        JSObject event = new JSObject();
        event.put("delta", delta);
        notifyListeners("rotary", event);
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject result = new JSObject();
        result.put("round", getContext().getResources().getConfiguration().isScreenRound());
        call.resolve(result);
    }

    @PluginMethod
    public void keepScreenOn(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
