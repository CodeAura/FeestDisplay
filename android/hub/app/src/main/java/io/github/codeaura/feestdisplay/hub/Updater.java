package io.github.codeaura.feestdisplay.hub;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.util.Log;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.security.MessageDigest;

/**
 * The app's own updates: FeestDisplay's newest release on GitHub, when it has a newer FeestDisplay-Hub.apk. Android
 * asks you before it installs, and refuses an APK that is not signed with the same key as this one.
 */
final class Updater {
    /** How often the app looks by itself. */
    static final long EVERY_MS = 6 * 3600_000L;
    private static final String API = "https://api.github.com/repos/CodeAura/FeestDisplay/releases/latest";
    private static final String FROM = "https://github.com/CodeAura/FeestDisplay/releases/download/";
    private static final String FILE = "FeestDisplay-Hub.apk";

    /** A newer version: its number, where the APK is, and its SHA-256 ("" when GitHub doesn't give one). */
    static final class Update {
        final String version, url, sha;

        Update(String version, String url, String sha) {
            this.version = version;
            this.url = url;
            this.sha = sha;
        }
    }

    private Updater() {}

    /** The update there is, or null when this is the newest. Throws when GitHub can't be asked. */
    static Update check(Context c) throws Exception {
        Http.Reply r = Http.call(API, null, null, 2 * 1024 * 1024);
        if (r.code != 200) throw new IOException("GitHub: " + r.code);
        JSONObject rel = new JSONObject(r.text());
        String version = rel.getString("tag_name").replaceFirst("^v", "");
        if (!newer(version, version(c))) return null;
        JSONArray files = rel.getJSONArray("assets");
        for (int i = 0; i < files.length(); i++) {
            JSONObject f = files.getJSONObject(i);
            String url = f.getString("browser_download_url");
            if (FILE.equals(f.getString("name")) && url.startsWith(FROM))
                return new Update(version, url, f.optString("digest").replaceFirst("^sha256:", "").replace("null", ""));
        }
        return null;   // this release has no app (yet)
    }

    static String version(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "0";
        }
    }

    static boolean newer(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < 3; i++) {
            int p = part(x, i), q = part(y, i);
            if (p != q) return p > q;
        }
        return false;
    }

    private static int part(String[] v, int i) {
        try {
            return i < v.length ? Integer.parseInt(v[i].replaceAll("\\D.*", "")) : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /** Download the APK, check it, and hand it to Android's installer. */
    static void install(Context c, Update u) throws Exception {
        byte[] apk = Http.call(u.url, null, null, 60 * 1024 * 1024).body;
        if (!u.sha.isEmpty()) {
            StringBuilder hex = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-256").digest(apk)) hex.append(String.format("%02x", b));
            if (!hex.toString().equalsIgnoreCase(u.sha)) throw new IOException("The download is damaged");
        }
        PackageInstaller installer = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName());
        int id = installer.createSession(p);
        try (PackageInstaller.Session s = installer.openSession(id)) {
            try (OutputStream out = s.openWrite("app", 0, apk.length)) {
                out.write(apk);
                s.fsync(out);
            }
            // Mutable: Android adds what happened, and the question to show you.
            Intent back = new Intent(c, Result.class).setPackage(c.getPackageName());
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(c, id, back, flags).getIntentSender());
        }
    }

    /** Android's answer: first "ask the user", then whether it worked. */
    public static class Result extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (ask != null) c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else if (status != PackageInstaller.STATUS_SUCCESS && status != PackageInstaller.STATUS_FAILURE_ABORTED) {
                Log.w(MainActivity.TAG, "update failed: " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                Toast.makeText(c, "De update is niet geïnstalleerd. Probeer het later nog een keer.", Toast.LENGTH_LONG).show();
            }
        }
    }
}
