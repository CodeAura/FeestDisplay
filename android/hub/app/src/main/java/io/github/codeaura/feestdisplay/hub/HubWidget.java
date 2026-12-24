package io.github.codeaura.feestdisplay.hub;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * The widget on the home screen: what plays, how much waits for you, and a few buttons. While {@link WatchService} runs
 * it brings the news every few seconds; without it (notifications off, or the party is over) there is a button to refresh.
 */
public class HubWidget extends AppWidgetProvider {
    private static final String DO = "io.github.codeaura.feestdisplay.hub.DO";
    private static final long NOTE_MS = 8000;   // what went wrong stays this long
    /** The service runs and keeps the widget fresh. Not saved: Android may end the app without a word. */
    private static volatile boolean live;
    private static volatile long noteUntil;

    /** The service's last look. Draws only when something the widget shows has changed. */
    static void live(Context c, JSONObject wait) {
        if (none(c)) return;
        try {
            save(c, wait, true, System.currentTimeMillis() < noteUntil ? MainActivity.prefs(c).getString("widget_note", "") : "");
        } catch (JSONException e) {
            // not an answer the widget knows
        }
    }

    /** Nobody keeps it up to date now. */
    static void idle(Context c, String why) {
        SharedPreferences p = MainActivity.prefs(c);
        boolean was = live;
        live = false;
        if (none(c) || !was && why.equals(p.getString("widget_note", ""))) return;
        p.edit().putString("widget_note", why).apply();
        draw(c);
    }

    /** You leave the app: maybe logged out, or on another Hub. */
    static void look(Context c) {
        if (!none(c)) c.sendBroadcast(new Intent(c, HubWidget.class).setAction(DO).putExtra("do", "look"));
    }

    private static boolean none(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        return m == null || m.getAppWidgetIds(new ComponentName(c, HubWidget.class)).length == 0;
    }

    private static void save(Context c, JSONObject wait, boolean fresh, String note) throws JSONException {
        JSONObject now = wait.optJSONObject("now");
        JSONObject o = new JSONObject().put("n", wait.getJSONArray("items").length()).put("old", now == null)
                .put("title", now == null ? "" : now.optString("title")).put("artist", now == null ? "" : now.optString("artist"))
                .put("playing", now != null && now.optBoolean("playing")).put("dj", wait.optBoolean("dj"))
                .put("brk", wait.optBoolean("brk")).put("wifi", wait.optBoolean("wifi_big"));
        SharedPreferences p = MainActivity.prefs(c);
        String s = o.toString();
        boolean same = s.equals(p.getString("widget", "")) && fresh && live && note.equals(p.getString("widget_note", ""));
        if (same) return;
        live = fresh;
        p.edit().putString("widget", s).putString("widget_note", note)
                .putLong("widget_at", System.currentTimeMillis()).apply();
        draw(c);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        draw(c);
        work(c, null);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (DO.equals(i.getAction())) work(c, i.getStringExtra("do"));
        else super.onReceive(c, i);
    }

    /** A button (what is null for only a look): tells the Hub, and then asks how things are. */
    private void work(Context c, String what) {
        SharedPreferences p = MainActivity.prefs(c);
        String hub = p.getString("hub", ""), pin = p.getString("pin", "");
        if (hub.isEmpty() || pin.isEmpty()) {
            draw(c);
            return;
        }
        PendingResult busy = goAsync();
        new Thread(() -> {
            String note = "";
            try {
                if (what != null && !"look".equals(what)) {
                    String[] a = command(what);
                    Http.Reply r = Http.call(hub + "/api/admin/" + a[0], pin, a[1], 512 * 1024);
                    if (r.code != 200) note = new JSONObject(r.text()).optString("error", "Dat lukte niet.");
                    else if (what.equals("play") || what.equals("pause") || what.equals("next")) Thread.sleep(1200);   // Spotify needs a moment
                }
                if (!note.isEmpty()) noteUntil = System.currentTimeMillis() + NOTE_MS;
                Http.Reply r = Http.call(hub + "/api/admin/wait", pin, null, 512 * 1024);
                if (r.code == 200) save(c, new JSONObject(r.text()), live, note);
                else idle(c, "Log opnieuw in: open de app.");
            } catch (IOException | JSONException e) {
                idle(c, "De Hub antwoordt niet.");
            } catch (InterruptedException e) {
                // going away
            } finally {
                busy.finish();
            }
        }, "widget").start();
    }

    /** The same requests as the dashboard's buttons. */
    private static String[] command(String what) {
        switch (what) {
            case "break": return new String[] {"break", "{\"minutes\":10,\"title\":\"Pauze\",\"music\":true,\"targets\":[]}"};
            case "break-clear": return new String[] {"break-clear", "{}"};
            case "wifi": return new String[] {"wifi-big", "{\"on\":true}"};
            case "wifi-off": return new String[] {"wifi-big", "{\"on\":false}"};
            default: return new String[] {"media", "{\"cmd\":\"" + ("next".equals(what) ? "next" : "play".equals(what) ? "play" : "pause") + "\"}"};
        }
    }

    private static PendingIntent press(Context c, String what) {
        return PendingIntent.getBroadcast(c, what.hashCode(), new Intent(c, HubWidget.class).setAction(DO).putExtra("do", what),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static void draw(Context c) {
        SharedPreferences p = MainActivity.prefs(c);
        boolean in = !p.getString("pin", "").isEmpty();
        JSONObject o;
        try {
            o = new JSONObject(p.getString("widget", "{}"));
        } catch (JSONException e) {
            o = new JSONObject();
        }
        boolean known = in && o.has("n"), old = o.optBoolean("old"), dj = o.optBoolean("dj"), brk = o.optBoolean("brk"), wifi = o.optBoolean("wifi"), playing = o.optBoolean("playing");
        int n = o.optInt("n");
        String note = p.getString("widget_note", ""), title = o.optString("title"), artist = o.optString("artist");
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        v.setTextViewText(R.id.title, !in ? "Log in op je Hub" : !known ? "FeestDisplay Hub" : old ? "Werk je Hub bij voor deze widget" : brk ? "Pauze" : title.isEmpty() ? "Er speelt niets" : title);
        v.setTextViewText(R.id.artist, !in ? "Tik om de app te openen" : brk ? title : artist);
        String count = n == 0 ? "Niets wacht op je" : n == 1 ? "1 wacht op je" : n + " wachten op je";
        if (!live && known) count += " · " + new SimpleDateFormat("HH:mm", Locale.GERMANY).format(new Date(p.getLong("widget_at", 0)));
        v.setTextViewText(R.id.wait, !note.isEmpty() ? note : known ? count : "");
        v.setTextColor(R.id.wait, c.getColor(n > 0 && note.isEmpty() ? R.color.sage : R.color.soft));
        v.setViewVisibility(R.id.look, in && !live ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.music, known && !old && !dj && !brk ? View.VISIBLE : View.GONE);   // in DJ Mode the DJ has the music
        v.setViewVisibility(R.id.buttons, known && !old ? View.VISIBLE : View.GONE);
        v.setImageViewResource(R.id.play, playing ? R.drawable.w_pause : R.drawable.w_play);
        v.setContentDescription(R.id.play, playing ? "Muziek pauzeren" : "Muziek afspelen");
        v.setTextViewText(R.id.brk, brk ? "Pauze stoppen" : "10 min pauze");
        v.setTextViewText(R.id.wifi, wifi ? "Wifi weghalen" : "Wifi groot");
        v.setOnClickPendingIntent(R.id.play, press(c, playing ? "pause" : "play"));
        v.setOnClickPendingIntent(R.id.next, press(c, "next"));
        v.setOnClickPendingIntent(R.id.brk, press(c, brk ? "break-clear" : "break"));
        v.setOnClickPendingIntent(R.id.wifi, press(c, wifi ? "wifi-off" : "wifi"));
        v.setOnClickPendingIntent(R.id.look, press(c, "look"));
        v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, 3, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE));
        AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c, HubWidget.class), v);
    }
}
