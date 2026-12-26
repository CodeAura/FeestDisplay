package io.github.codeaura.feestdisplay.hub;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * FeestDisplay Hub on your phone: finds the Hub on your wifi and shows its dashboard. You log in there with the PIN; the
 * app reads it from the page (as the page itself remembers it) so {@link WatchService} can show what guests send.
 *
 * The page gets no way into the app: it has only links the app understands, "feestdisplay-app:..." (see command()).
 */
public class MainActivity extends Activity {
    static final String TAG = "FeestDisplayHub";
    private static final String START = "file:///android_asset/start.html";
    private static final int PICK_FILE = 1;
    /** The app is on screen: the dashboard shows what waits, so no notifications then. */
    static volatile boolean visible;

    private SharedPreferences prefs;
    private WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService net = Executors.newSingleThreadExecutor();
    private final ExecutorService updates = Executors.newSingleThreadExecutor();   // a download never holds up the search
    private String hub;            // the Hub shown now; null on the start page
    private boolean choosing;      // "Andere Hub kiezen": show what is found, don't open the only one by itself
    private boolean destroyed;
    private boolean offering;      // the question about an update is on screen
    private ValueCallback<Uri[]> picking;

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("hub", MODE_PRIVATE);
    }

    /** On the start page: search every few seconds. On the dashboard: did you log in, or out? */
    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            main.removeCallbacks(this);
            if (!visible) return;
            if (hub == null) search();
            else readPin();
            main.postDelayed(this, 3_000);
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = prefs(this);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.night));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);   // the dashboard's startup sounds
        s.setDomStorageEnabled(true);   // the dashboard keeps its PIN and choices in localStorage
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " FeestDisplayHubApp/" + Updater.version(this));
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if ("feestdisplay-app".equals(u.getScheme())) {
                    command(u);
                    return true;
                }
                if (hub != null && (u.getScheme() + "://" + u.getAuthority()).equals(hub)) return false;
                if ("http".equals(u.getScheme()) || "https".equals(u.getScheme())) outside(u);   // Spotify's login, GitHub
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                tellAlerts();
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame() && hub != null) start("De Hub op " + host(hub) + " antwoordt niet.");
            }
        });
        web.setWebChromeClient(new WebChromeClient() {   // also gives the page its confirm() windows
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb;
                try {
                    startActivityForResult(params.createIntent(), PICK_FILE);
                } catch (ActivityNotFoundException e) {
                    picking = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        String last = prefs.getString("hub", "");
        if (last.isEmpty()) start("");
        else open(last, prefs.getString("hub_name", ""));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    @Override
    protected void onStart() {
        super.onStart();
        visible = true;
        web.onResume();
        if (!prefs.getString("pin", "").isEmpty()) WatchService.start(this);
        main.post(tick);
    }

    @Override
    protected void onResume() {   // not onStart: a tap on a notification (onNewIntent) can arrive after that
        super.onResume();
        // Each time the app comes to the front, not only when it starts: Android keeps it in memory for days.
        boolean tapped = getIntent().getBooleanExtra("update", false);   // from the notification "Update voor de app"
        getIntent().removeExtra("update");
        checkUpdate(tapped);
    }

    @Override
    protected void onStop() {
        if (hub != null) readPin();
        visible = false;
        HubWidget.look(this);
        main.removeCallbacks(tick);
        web.onPause();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        destroyed = true;
        net.shutdownNow();
        updates.shutdown();
        web.destroy();
        super.onDestroy();
    }

    /** The dashboard of this Hub. Another Hub than before: its PIN is another one, so log in again. */
    private void open(String base, String name) {
        if (!base.equals(prefs.getString("hub", ""))) {
            WatchService.stop(this);
            prefs.edit().remove("pin").apply();
        }
        prefs.edit().putString("hub", base).putString("hub_name", name).apply();
        hub = base;
        choosing = false;
        web.loadUrl(base + "/");
    }

    /** The app's own page: searching, the Hubs it found, and a field for an address. */
    private void start(String why) {
        hub = null;
        web.loadUrl(START + "#" + Uri.encode(why));
        main.removeCallbacks(tick);
        main.postDelayed(tick, 600);
    }

    private void search() {
        String last = prefs.getString("hub", "");
        net.execute(() -> {
            Map<String, String> found = HubFinder.discover();
            if (!last.isEmpty() && !found.containsKey(last)) {   // no answer to a broadcast (a guest network), but still there
                String name = HubFinder.ping(last);
                if (name != null) found.put(last, name);
            }
            main.post(() -> {
                if (destroyed || hub != null || !visible) return;
                if (!choosing && found.containsKey(last)) {
                    open(last, found.get(last));
                } else if (!choosing && last.isEmpty() && found.size() == 1) {
                    Map.Entry<String, String> only = found.entrySet().iterator().next();
                    open(only.getKey(), only.getValue());
                } else {
                    JSONArray list = new JSONArray();
                    for (Map.Entry<String, String> e : found.entrySet()) list.put(new JSONArray().put(e.getKey()).put(e.getValue()));
                    js("hubs(" + list + ")");
                }
            });
        });
    }

    /** The PIN as the dashboard remembers it: there after logging in, gone after logging out. */
    private void readPin() {
        String from = hub;
        web.evaluateJavascript("[location.origin,localStorage.getItem('hub.pin')||'']", raw -> {
            if (destroyed || from == null || !from.equals(hub)) return;
            try {
                JSONArray a = new JSONArray(raw);
                if (!from.equals(a.getString(0))) return;   // still loading
                String pin = a.getString(1), was = prefs.getString("pin", "");
                if (pin.equals(was) || !(pin.isEmpty() || pin.matches("\\d{4,12}"))) return;
                prefs.edit().putString("pin", pin).apply();
                if (pin.isEmpty()) {
                    WatchService.stop(this);
                } else if (visible) {
                    if (!WatchService.OFF.equals(WatchService.alerts(this))) askNotifications();
                    WatchService.start(this);
                }
            } catch (Exception e) {
                // no page yet
            }
        });
    }

    private void askNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 0);
    }

    /** Allowed just now: start again, so the notification that says it is watching shows too. */
    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        if (!prefs.getString("pin", "").isEmpty()) WatchService.start(this);
    }

    /** Links in the pages for the app itself: connect (the start page), switch, alerts, hold, widget, notifications and update (the dashboard). */
    private void command(Uri u) {
        String[] parts = u.getSchemeSpecificPart().split("\\?", 2);
        switch (parts[0]) {
            case "connect":
                if (hub != null || parts.length < 2) return;   // only from the app's own page
                String base = HubFinder.normalize(parts[1]);
                if (base == null) {
                    js("fail('Dat adres klopt niet. Bijvoorbeeld: 192.168.1.20:8770')");
                    return;
                }
                net.execute(() -> {
                    String name = HubFinder.ping(base);
                    main.post(() -> {
                        if (destroyed || hub != null) return;
                        if (name != null) open(base, name);
                        else js("fail(" + JSONObject.quote("Op " + host(base) + " antwoordt geen Hub.") + ")");
                    });
                });
                break;
            case "switch":
                choosing = true;
                start("");
                break;
            case "alerts":
                if (hub == null || parts.length < 2) return;
                setAlerts(parts[1]);
                break;
            case "hold":
                if (hub == null || parts.length < 2) return;
                prefs.edit().putBoolean("hold", "1".equals(parts[1])).apply();
                break;
            case "widget":
                AppWidgetManager w = getSystemService(AppWidgetManager.class);
                if (w != null && w.isRequestPinAppWidgetSupported()) w.requestPinAppWidget(new ComponentName(this, HubWidget.class), null, null);
                else say("Houd je beginscherm ingedrukt en kies Widgets.");
                break;
            case "notifications":
                startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                break;
            case "update":
                checkUpdate(true);
                break;
            default:
        }
    }

    /** Notifications with sound, without, or none at all: then nothing asks the Hub anymore either. */
    private void setAlerts(String how) {
        if (!WatchService.SOUND.equals(how) && !WatchService.SILENT.equals(how) && !WatchService.OFF.equals(how)) return;
        prefs.edit().putString("alerts", how).apply();
        if (WatchService.OFF.equals(how)) {
            WatchService.stop(this);
        } else if (!prefs.getString("pin", "").isEmpty()) {
            askNotifications();
            WatchService.start(this);
        }
        tellAlerts();
    }

    /** The dashboard shows the choice; it only appears there when the app says it knows it. */
    private void tellAlerts() {
        web.evaluateJavascript("typeof appAlerts==='function'&&appAlerts('" + WatchService.alerts(this) + "'," + prefs.getBoolean("hold", true) + ",true)", null);
    }

    /** At the start at most every 6 hours, and then only a question when there is one; from the dashboard always an answer. */
    private void checkUpdate(boolean asked) {
        long now = System.currentTimeMillis();
        if (offering || !asked && now - prefs.getLong("update_at", 0) < Updater.EVERY_MS) return;
        updates.execute(() -> {
            Updater.Update u;
            try {
                u = Updater.check(this);
                prefs.edit().putLong("update_at", now).apply();
            } catch (Exception e) {
                if (asked) say("Updates zoeken lukte niet. Heeft je telefoon internet?");
                return;
            }
            main.post(() -> {
                if (destroyed || isFinishing() || offering) return;
                if (u != null) offer(u);
                else if (asked) say("Je hebt de nieuwste app (" + Updater.version(this) + ").");
            });
        });
    }

    private void offer(Updater.Update u) {
        offering = true;
        new AlertDialog.Builder(this).setTitle("FeestDisplay Hub " + u.version)
                .setMessage("Er is een nieuwe versie van de app. Android vraagt zo of je hem wilt installeren.")
                .setNegativeButton("Later", null)
                .setPositiveButton("Bijwerken", (d, w) -> {
                    if (!getPackageManager().canRequestPackageInstalls()) {
                        say("Zet 'Toestaan van deze bron' aan en probeer het daarna opnieuw.");
                        prefs.edit().remove("update_at").apply();
                        startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                        return;
                    }
                    say("De update wordt gedownload…");
                    updates.execute(() -> {
                        try {
                            Updater.install(this, u);
                        } catch (Exception e) {
                            say("De update downloaden lukte niet. Probeer het later nog een keer.");
                        }
                    });
                }).setOnDismissListener(d -> offering = false).show();
    }

    private void say(String text) {
        main.post(() -> Toast.makeText(getApplicationContext(), text, Toast.LENGTH_LONG).show());
    }

    private void js(String code) {
        web.evaluateJavascript("typeof hubs==='function'&&" + code, null);
    }

    private void outside(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException e) {
            say("Er is geen browser op deze telefoon.");
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK_FILE || picking == null) return;
        picking.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        picking = null;
    }

    @Override
    public void onBackPressed() {
        if (hub != null && web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    private static String host(String base) {
        return base.replaceFirst("^https?://", "");
    }
}
