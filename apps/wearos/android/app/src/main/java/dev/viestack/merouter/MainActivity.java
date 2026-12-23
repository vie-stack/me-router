package dev.viestack.merouter;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.MotionEvent;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.InputDeviceCompat;
import com.getcapacitor.BridgeActivity;

/**
 * The app in the watch's WebView, full screen. The crown or bezel turns go to the page as rotary
 * steps, a merouter:// or geo: link as a message, and Back to the page (it leaves the app from the
 * map: src/App.tsx keeps the screen shown in {@code <html data-at>}).
 */
public class MainActivity extends BridgeActivity {

    /** Back, as a key the page handles; true when there is nothing to go back from: the map. */
    private static final String BACK =
        "(() => { const at = document.documentElement.dataset.at; if (!at || at === 'home') return true;" +
        " dispatchEvent(new KeyboardEvent('keydown', { key: 'GoBack', cancelable: true })); return false; })()";

    private float rotaryLeft = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WatchPlugin.class);
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        if (getBridge() == null) {
                            finish();
                            return;
                        }
                        getBridge()
                            .getWebView()
                            .evaluateJavascript(BACK, (leave) -> {
                                if (!"false".equals(leave)) moveTaskToBack(true);
                            });
                    }
                }
            );
        link(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        link(intent);
    }

    /** A link opened on the watch: a destination for the page. */
    private void link(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        Uri uri = intent.getData();
        WatchPlugin watch = plugin();
        if (uri != null && watch != null) watch.send(uri.toString());
    }

    private WatchPlugin plugin() {
        if (getBridge() == null || getBridge().getPlugin("Watch") == null) return null;
        return (WatchPlugin) getBridge().getPlugin("Watch").getInstance();
    }

    /** The crown (a rotary encoder): its scroll in detents, to the page. */
    @Override
    public boolean onGenericMotionEvent(MotionEvent event) {
        if (event.getAction() == MotionEvent.ACTION_SCROLL && event.isFromSource(InputDeviceCompat.SOURCE_ROTARY_ENCODER)) {
            // clockwise is negative here and a step for the page; a smooth crown sends parts of one
            rotaryLeft += -event.getAxisValue(MotionEvent.AXIS_SCROLL);
            int steps = (int) rotaryLeft;
            if (steps != 0) {
                rotaryLeft -= steps;
                WatchPlugin watch = plugin();
                if (watch != null) watch.rotary(steps);
            }
            return true;
        }
        return super.onGenericMotionEvent(event);
    }
}
