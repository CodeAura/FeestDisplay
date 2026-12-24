package io.github.codeaura.feestdisplay.hub;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Asks the Hub every few seconds what waits for the host (GET /api/admin/wait: song requests, messages and photos) and
 * shows each as a notification, with the same two buttons as the dashboard. Answered there? Then it goes away here too.
 *
 * It runs from logging in until you stop it, log out, or the Hub has been gone for half an hour (the party is over).
 */
public class WatchService extends Service {
    static final String START = "start", STOP = "stop", ANSWER = "answer";
    // One channel per kind, each with the dashboard's own sound for it (tools/make_sounds.py). A channel's sound can never
    // change after it is made: another sound needs another id.
    private static final String REQUESTS = "requests", MESSAGES = "messages", SCREENS = "screens", DJ = "dj", DJ_URGENT = "dj_urgent", LINK = "link", UPDATES = "updates";
    private static final String QUIET = "quiet";   // everything, when the host chose "Zonder geluid"
    /** The host's choice on the dashboard's page about the app: sound (the default), silent or off. */
    static final String SOUND = "sound", SILENT = "silent", OFF = "off";
    private static final String OLD_GUESTS = "guests";   // up to 5.11.1: one channel for requests and messages
    private static final int LINK_ID = 1, ITEM_ID = 2, UPDATE_ID = 3;
    private static final int BUNDLE_AT = 3;   // this many of one kind: one notification that folds open
    private static final long HOLD_MS = 3 * 60_000, BUNDLE_QUIET_MS = 30_000;
    private static final long EVERY_MS = 5_000, SLOW_MS = 30_000, GIVE_UP_MS = 30 * 60_000;

    private NotificationManager notes;
    private PowerManager.WakeLock awake;
    private volatile boolean running;
    private Thread loop;
    private final ExecutorService answers = Executors.newSingleThreadExecutor();
    private final Set<String> shown = ConcurrentHashMap.newKeySet();   // the items that have a notification now
    private final Map<String, Long> held = new HashMap<>();      // waits for the end of a game, since when
    private final Map<String, Integer> bundles = new HashMap<>();   // the kinds that are bundled now, with how many
    private final Map<String, Long> bundleRang = new HashMap<>();
    private String linkText = "";
    private Set<String> online = null;   // the screens that were on at the last look; null: nothing is gone yet

    /** Start watching, if there is a Hub and a PIN. Only while the app is open: Android allows it then. */
    static void start(Context c) {
        if (OFF.equals(alerts(c))) return;
        try {
            c.startForegroundService(new Intent(c, WatchService.class).setAction(START));
        } catch (RuntimeException e) {
            Log.w(MainActivity.TAG, "could not start watching", e);
        }
    }

    static String alerts(Context c) {
        return MainActivity.prefs(c).getString("alerts", SOUND);
    }

    static void stop(Context c) {
        c.stopService(new Intent(c, WatchService.class));
    }

    @Override
    public void onCreate() {
        notes = getSystemService(NotificationManager.class);
        NotificationChannel old = notes.getNotificationChannel(OLD_GUESTS);   // turned down by the host? Then the new ones too
        int loud = old == null ? NotificationManager.IMPORTANCE_HIGH : old.getImportance();
        channel(REQUESTS, R.string.channel_requests, loud, R.raw.verzoek);
        channel(MESSAGES, R.string.channel_messages, loud, R.raw.bericht);
        channel(DJ, R.string.channel_dj, NotificationManager.IMPORTANCE_HIGH, R.raw.dj);
        channel(DJ_URGENT, R.string.channel_dj_urgent, NotificationManager.IMPORTANCE_HIGH, R.raw.dj_dringend);
        channel(SCREENS, R.string.channel_screens, NotificationManager.IMPORTANCE_HIGH, R.raw.scherm_weg);
        if (old != null) notes.deleteNotificationChannel(OLD_GUESTS);
        NotificationChannel quiet = new NotificationChannel(QUIET, getString(R.string.channel_quiet), NotificationManager.IMPORTANCE_HIGH);
        quiet.setSound(null, null);
        quiet.enableVibration(true);
        notes.createNotificationChannel(quiet);
        NotificationChannel link = new NotificationChannel(LINK, getString(R.string.channel_link), NotificationManager.IMPORTANCE_LOW);
        link.setShowBadge(false);
        notes.createNotificationChannel(link);
        notes.createNotificationChannel(new NotificationChannel(UPDATES, getString(R.string.channel_updates), NotificationManager.IMPORTANCE_DEFAULT));
        awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "feestdisplay:watch");
        awake.setReferenceCounted(false);
    }

    /** The channel to use now. A kind the host turned off in Android's own settings stays off, without sound too. */
    private String pick(String id) {
        if (!SILENT.equals(alerts(this))) return id;
        NotificationChannel own = notes.getNotificationChannel(id);
        return own != null && own.getImportance() == NotificationManager.IMPORTANCE_NONE ? id : QUIET;
    }

    private void channel(String id, int name, int importance, int sound) {
        NotificationChannel c = new NotificationChannel(id, getString(name), importance);
        c.enableVibration(true);
        // By name, not by number: the number can be another sound in the next version, and the channel keeps this address.
        c.setSound(Uri.parse("android.resource://" + getPackageName() + "/raw/" + getResources().getResourceEntryName(sound)),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        notes.createNotificationChannel(c);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? START : intent.getAction();
        if (STOP.equals(action) || OFF.equals(alerts(this))) {
            stopSelf();
            return START_NOT_STICKY;
        }
        try {
            linkText = "Verbinden met de Hub…";
            Notification n = linkNote();
            if (Build.VERSION.SDK_INT >= 29) startForeground(LINK_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
            else startForeground(LINK_ID, n);
        } catch (RuntimeException e) {   // Android restarted us in the background and doesn't allow this now
            Log.w(MainActivity.TAG, "no foreground service now", e);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (ANSWER.equals(action)) {
            String kind = intent.getStringExtra("kind"), id = intent.getStringExtra("id");
            boolean ok = intent.getBooleanExtra("ok", false);
            Bundle typed = RemoteInput.getResultsFromIntent(intent);
            String text = typed == null ? "" : String.valueOf(typed.getCharSequence("text", ""));
            answers.execute(() -> answer(kind, id, ok, text));
        }
        if (loop == null) {
            running = true;
            awake.acquire(12 * 3600_000L);
            loop = new Thread(this::watch, "watch");
            loop.start();
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        if (loop != null) loop.interrupt();
        answers.shutdown();
        HubWidget.idle(this, "");
        for (String kind : bundles.keySet()) notes.cancel("bundle:" + kind, ITEM_ID);
        for (String key : shown) notes.cancel(key, ITEM_ID);   // nobody keeps them up to date anymore
        if (awake.isHeld()) awake.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void watch() {
        long lastOk = System.currentTimeMillis();
        while (running) {
            lookForUpdate();
            long wait = EVERY_MS;
            SharedPreferences prefs = MainActivity.prefs(this);
            String hub = prefs.getString("hub", ""), pin = prefs.getString("pin", "");
            if (hub.isEmpty() || pin.isEmpty()) break;
            try {
                Http.Reply r = Http.call(hub + "/api/admin/wait", pin, null, 512 * 1024);
                if (r.code == 401) {   // the PIN changed: don't keep trying a wrong one, the Hub would lock us out
                    prefs.edit().remove("pin").apply();
                    if (running) note("login", new Notification.Builder(this, pick(MESSAGES)).setContentTitle("Log opnieuw in op je Hub")
                            .setContentText("De PIN klopt niet meer. Tot die tijd krijg je geen meldingen."), open());
                    break;
                }
                if (r.code == 404) {
                    link("Deze Hub is te oud voor meldingen. Werk hem bij naar 5.5 of nieuwer.");
                    wait = SLOW_MS;
                } else if (r.code == 200) {
                    link("Meldingen van gasten staan aan · " + prefs.getString("hub_name", "FeestDisplay Hub"));
                    JSONObject all = new JSONObject(r.text());
                    HubWidget.live(this, all);
                    show(hub, all);
                }
                lastOk = System.currentTimeMillis();
            } catch (IOException | JSONException e) {
                long gone = System.currentTimeMillis() - lastOk;
                if (gone > GIVE_UP_MS) break;
                if (gone > SLOW_MS) {
                    link("De Hub antwoordt niet. Opnieuw proberen…");
                    HubWidget.idle(this, "De Hub antwoordt niet.");
                    wait = SLOW_MS;
                }
            }
            try {
                Thread.sleep(wait);
            } catch (InterruptedException e) {
                break;
            }
        }
        if (running) stopSelf();
    }

    /** With the app closed: a notification when there is a new version, once for each. */
    private void lookForUpdate() {
        SharedPreferences prefs = MainActivity.prefs(this);
        long now = System.currentTimeMillis();
        if (MainActivity.visible || now - prefs.getLong("update_look", 0) < Updater.EVERY_MS) return;
        prefs.edit().putLong("update_look", now).apply();
        try {
            Updater.Update u = Updater.check(this);
            if (u == null || u.version.equals(prefs.getString("update_told", "")) || !running) return;
            prefs.edit().putString("update_told", u.version).remove("update_at").apply();   // and the app asks when you open it
            Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra("update", true);
            notes.notify(UPDATE_ID, new Notification.Builder(this, UPDATES).setSmallIcon(R.drawable.ic_notify).setColor(getColor(R.color.sage))
                    .setContentTitle("Update voor de app: " + u.version).setContentText("Tik om bij te werken.").setAutoCancel(true)
                    .setContentIntent(PendingIntent.getActivity(this, 2, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)).build());
        } catch (Exception e) {
            Log.w(MainActivity.TAG, "could not look for an update", e);   // no internet: again in 6 hours, or when you open the app
        }
    }

    /** A notification for each new item and each screen that went away; gone for what no longer waits or came back. */
    private void show(String hub, JSONObject wait) throws JSONException {
        JSONArray items = wait.getJSONArray("items");
        Set<String> now = new HashSet<>();
        screens(wait.optJSONArray("screens"), now);
        // During a round of a game only what is urgent. Never longer than three minutes: some games go on all evening.
        boolean quiet = wait.optBoolean("busy") && MainActivity.prefs(this).getBoolean("hold", true);
        long time = SystemClock.elapsedRealtime();
        List<JSONObject> fresh = new ArrayList<>();
        Map<String, List<String>> lines = new HashMap<>();   // per kind what has a notification, or gets one now
        Set<String> rings = new HashSet<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.getJSONObject(i);
            String kind = it.getString("kind"), key = kind + ":" + it.getString("id");
            boolean urgent = it.optBoolean("urgent");
            now.add(key);
            if (!shown.contains(key)) {
                // With the app open the dashboard shows it, with its own bell. Still waiting when you leave: then here.
                if (MainActivity.visible || !running) continue;
                if (quiet && !urgent) {
                    Long since = held.putIfAbsent(key, time);
                    if (since == null || time - since < HOLD_MS) continue;
                }
                held.remove(key);
                fresh.add(it);
                if (!urgent) rings.add(kind);
            }
            if (!urgent) lines.computeIfAbsent(kind, k -> new ArrayList<>()).add(it.getString("kind").equals("request") ? it.getString("text")
                    : it.getString("title") + (it.getString("text").isEmpty() ? "" : ": " + it.getString("text")));
        }
        held.keySet().retainAll(now);
        for (JSONObject it : fresh) {
            String kind = it.getString("kind"), key = kind + ":" + it.getString("id");
            boolean urgent = it.optBoolean("urgent");
            Notification.Builder b = new Notification.Builder(this, pick(urgent ? DJ_URGENT : channelOf(kind)))
                    .setContentTitle(it.getString("title")).setContentText(it.getString("text"))
                    .setCategory(Notification.CATEGORY_MESSAGE).setAutoCancel(true)
                    .setStyle(new Notification.BigTextStyle().bigText(it.getString("text")));
            if (!urgent) {
                b.setGroup(kind);
                if (bundled(kind, lines)) b.setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY);   // the bundle rings, once
            }
            String photo = it.optString("photo");
            boolean canOk = true;
            if (!photo.isEmpty()) {   // never approve a photo unseen: no picture, then only "Weg" and opening the app
                Bitmap pic = photo(hub, photo);
                canOk = pic != null;
                if (canOk) b.setStyle(new Notification.BigPictureStyle().bigPicture(pic).setSummaryText(it.getString("text"))).setLargeIcon(pic);
            }
            if (it.optBoolean("reply")) b.addAction(reply(it));   // not from a Hub before 5.17
            if (canOk) b.addAction(action(it, true, it.getString("yes")));
            b.addAction(action(it, false, it.getString("no")));
            shown.add(key);
            if (running) note(key, b, open());
        }
        for (String key : new HashSet<>(shown)) {
            if (now.contains(key)) continue;
            notes.cancel(key, ITEM_ID);
            shown.remove(key);
        }
        for (String kind : new String[] {"request", "message", "dj"}) bundle(kind, lines, rings.contains(kind), time);
    }

    private boolean bundled(String kind, Map<String, List<String>> lines) {
        List<String> l = lines.get(kind);
        return bundles.containsKey(kind) || l != null && l.size() >= BUNDLE_AT;
    }

    /** Three or more of a kind: one notification that says how many, and folds open to each with its own buttons. It
     *  rings at most once in half a minute. */
    private void bundle(String kind, Map<String, List<String>> lines, boolean fresh, long time) {
        List<String> l = lines.getOrDefault(kind, new ArrayList<>());
        String key = "bundle:" + kind;
        if (!running || !bundled(kind, lines)) return;
        if (l.isEmpty() || !fresh && bundles.containsKey(kind) && !active(key)) {   // all done, or swiped away
            notes.cancel(key, ITEM_ID);
            bundles.remove(kind);
            return;
        }
        Integer was = bundles.put(kind, l.size());
        if (!fresh && was != null && was == l.size()) return;
        boolean ring = fresh && time - bundleRang.getOrDefault(kind, -BUNDLE_QUIET_MS) >= BUNDLE_QUIET_MS;
        if (ring) bundleRang.put(kind, time);
        String title = l.size() + ("request".equals(kind) ? l.size() == 1 ? " verzoeknummer wacht" : " verzoeknummers wachten"
                : "dj".equals(kind) ? l.size() == 1 ? " bericht van de DJ" : " berichten van de DJ" : l.size() == 1 ? " bericht wacht" : " berichten en foto's wachten");
        Notification.InboxStyle all = new Notification.InboxStyle().setBigContentTitle(title);
        for (String line : l) all.addLine(line);
        Notification.Builder b = new Notification.Builder(this, pick(channelOf(kind))).setContentTitle(title).setContentText(l.get(l.size() - 1))
                .setStyle(all).setNumber(l.size()).setGroup(kind).setGroupSummary(true).setAutoCancel(true)
                .setGroupAlertBehavior(ring ? Notification.GROUP_ALERT_SUMMARY : Notification.GROUP_ALERT_CHILDREN);   // children: silent
        note(key, b, open());
    }

    private boolean active(String key) {
        for (StatusBarNotification n : notes.getActiveNotifications()) if (key.equals(n.getTag())) return true;
        return false;
    }

    /** Like the dashboard: a screen that was on at the last look and isn't now. One the Hub forgot is not in the list. */
    private void screens(JSONArray all, Set<String> now) throws JSONException {
        if (all == null) return;   // a Hub from before 5.11.2
        Set<String> on = new HashSet<>();
        for (int i = 0; i < all.length(); i++) {
            JSONObject s = all.getJSONObject(i);
            String id = s.getString("id"), key = "screen:" + id;
            if (s.getBoolean("online")) {
                on.add(id);
                continue;
            }
            if (shown.contains(key)) now.add(key);   // still away: the notification stays
            else if (online != null && online.contains(id) && !MainActivity.visible && running) {
                now.add(key);
                shown.add(key);
                note(key, new Notification.Builder(this, pick(SCREENS)).setContentTitle(s.getString("name") + " is weggevallen")
                        .setContentText("Staat het scherm nog aan en op de wifi?").setCategory(Notification.CATEGORY_ERROR)
                        .setAutoCancel(true), open());
            }
        }
        online = on;
    }

    private Bitmap photo(String hub, String id) {
        if (!id.matches("[A-Za-z0-9_-]+")) return null;
        try {
            byte[] raw = Http.call(hub + "/foto/" + id + ".jpg", null, null, 6 * 1024 * 1024).body;
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(raw, 0, raw.length, o);
            o.inSampleSize = 1;
            while (Math.max(o.outWidth, o.outHeight) / o.inSampleSize > 1024) o.inSampleSize *= 2;
            o.inJustDecodeBounds = false;
            return BitmapFactory.decodeByteArray(raw, 0, raw.length, o);
        } catch (IOException e) {
            return null;
        }
    }

    /** The button under a notification: the same as in the dashboard. */
    private void answer(String kind, String id, boolean ok, String text) {
        String key = kind + ":" + id;
        SharedPreferences prefs = MainActivity.prefs(this);
        try {
            if (!"request".equals(kind) && !"message".equals(kind) && !"dj".equals(kind)) return;
            String body = new JSONObject().put("id", id).put("ok", ok).put("text", text).toString();
            Http.Reply r = Http.call(prefs.getString("hub", "") + "/api/admin/" + kind, prefs.getString("pin", ""), body, 512 * 1024);
            if (r.code == 200 || r.code == 404) {   // 404: someone was first
                notes.cancel(key, ITEM_ID);
                return;
            }
            failed(key, new JSONObject(r.text()).optString("error", "Probeer het nog een keer."));
        } catch (IOException | JSONException e) {
            failed(key, "De Hub antwoordt niet. Tik om de app te openen.");
        }
    }

    private void failed(String key, String why) {
        note(key, new Notification.Builder(this, pick(channelOf(key.substring(0, key.indexOf(':'))))).setContentTitle("Dat lukte niet").setContentText(why).setAutoCancel(true), open());
    }

    private static String channelOf(String kind) {
        return "request".equals(kind) ? REQUESTS : "dj".equals(kind) ? DJ : MESSAGES;
    }

    private Notification.Action action(JSONObject it, boolean ok, String label) throws JSONException {
        String kind = it.getString("kind"), id = it.getString("id");
        Intent i = new Intent(this, WatchService.class).setAction(ANSWER).putExtra("kind", kind).putExtra("id", id).putExtra("ok", ok);
        PendingIntent p = PendingIntent.getForegroundService(this, (kind + id + ok).hashCode(), i,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Action.Builder((Icon) null, label, p).build();
    }

    /** "Antwoord": a line to type under a message of the DJ, who sees it on their page. */
    private Notification.Action reply(JSONObject it) throws JSONException {
        String kind = it.getString("kind"), id = it.getString("id");
        Intent i = new Intent(this, WatchService.class).setAction(ANSWER).putExtra("kind", kind).putExtra("id", id).putExtra("ok", true);
        // Mutable: Android puts what you typed in it. Only this app's own service can receive it.
        PendingIntent p = PendingIntent.getForegroundService(this, (kind + id + "reply").hashCode(), i,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
        return new Notification.Action.Builder((Icon) null, "Antwoord", p)
                .addRemoteInput(new RemoteInput.Builder("text").setLabel("Bijv. Ik kom eraan").build()).build();
    }

    private void note(String key, Notification.Builder b, PendingIntent tap) {
        notes.notify(key, ITEM_ID, b.setSmallIcon(R.drawable.ic_notify).setColor(getColor(R.color.sage)).setContentIntent(tap).build());
    }

    private PendingIntent open() {
        return PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE);
    }

    private void link(String text) {
        if (text.equals(linkText) || !running) return;
        linkText = text;
        notes.notify(LINK_ID, linkNote());
    }

    private Notification linkNote() {
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, WatchService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, LINK).setSmallIcon(R.drawable.ic_notify).setColor(getColor(R.color.sage))
                .setContentTitle("FeestDisplay Hub").setContentText(linkText).setOngoing(true).setContentIntent(open())
                .addAction(new Notification.Action.Builder((Icon) null, "Stoppen", stop).build()).build();
    }
}
