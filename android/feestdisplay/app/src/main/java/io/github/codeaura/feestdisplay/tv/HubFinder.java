package io.github.codeaura.feestdisplay.tv;

import android.content.SharedPreferences;
import android.os.SystemClock;

import org.json.JSONObject;

import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Finding the FeestDisplay Hub: the address typed in, or a UDP broadcast ("SPOTIPARTY_HUB?" to port 8771) that the
 * Hub answers with "SPOTIPARTY_HUB <port> <name>". Network calls: never on the main thread.
 */
final class HubFinder {
    private static final int DISCOVERY_PORT = 8771, HTTP_PORT = 8770;
    /** The Hub from last time is gone this long: one with another name will do too. */
    private static final long LOST_MS = 5 * 60_000, SCAN_EVERY_MS = 60_000;
    private static long lost, scanned = -SCAN_EVERY_MS;

    private HubFinder() {}

    /** "http://host:port" of a Hub that answers, or null. The address typed in or the Hub from last time go first; then the
     *  Hub with the same name at a new address. Another Hub only when there was none yet, or that one stays away. */
    static String find(SharedPreferences prefs) {
        String name = null, at = null;
        for (String key : new String[] { "hub", "hub_url" }) {
            at = normalize(prefs.getString(key, ""));
            name = at == null ? null : name(at);
            if (name != null) break;
        }
        long now = SystemClock.elapsedRealtime();
        if (name == null) {
            String was = prefs.getString("hub_name", "");
            if (lost == 0) lost = now;
            boolean others = was.isEmpty() || now - lost > LOST_MS;
            at = pick(broadcast(), was, others);
            if (at == null && now - scanned > SCAN_EVERY_MS) {
                scanned = now;
                at = pick(scan(), was, others);
            }
            if (at == null) return null;
            name = name(at);
        }
        lost = 0;
        if (name != null) prefs.edit().putString("hub_name", name).apply();
        return at;
    }

    private static String pick(Map<String, String> hubs, String name, boolean others) {
        for (Map.Entry<String, String> h : hubs.entrySet()) if (h.getValue().equals(name)) return h.getKey();
        return others && !hubs.isEmpty() ? hubs.keySet().iterator().next() : null;
    }

    /** "192.168.1.20", "192.168.1.20:8770" or "http://..." to "http://host:port"; null when empty or odd. */
    static String normalize(String s) {
        if (s == null) return null;
        s = s.trim().replaceAll("/+$", "");
        if (s.isEmpty()) return null;
        if (!s.matches("(?i)https?://.*")) s = "http://" + s;
        try {
            URL u = new URL(s);
            if (u.getHost().isEmpty()) return null;
            int port = u.getPort() > 0 ? u.getPort() : 8770;
            return u.getProtocol().toLowerCase() + "://" + u.getHost() + ":" + port;
        } catch (Exception e) {
            return null;
        }
    }

    /** True when a Hub answers at this address. */
    static boolean ping(String base) {
        return name(base) != null;
    }

    /** The name of the Hub at this address, or null when none answers. */
    private static String name(String base) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(base + "/api/ping").openConnection();
            c.setConnectTimeout(2500);
            c.setReadTimeout(2500);
            if (c.getResponseCode() != 200) return null;
            byte[] buf = new byte[2048];
            int n = 0;
            try (InputStream in = c.getInputStream()) {
                for (int k; n < buf.length && (k = in.read(buf, n, buf.length - n)) > 0; ) n += k;
            }
            return new JSONObject(new String(buf, 0, n, StandardCharsets.UTF_8)).getString("hub");
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Hubs that answer a broadcast: "http://ip:port" to name. Asked three times, on every network this device is in: wifi
     *  drops a broadcast now and then. */
    static Map<String, String> broadcast() {
        Map<String, String> found = new LinkedHashMap<>();
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setBroadcast(true);
            byte[] ask = "SPOTIPARTY_HUB?".getBytes(StandardCharsets.US_ASCII);
            Set<InetAddress> to = new LinkedHashSet<>();
            to.add(InetAddress.getByName("255.255.255.255"));
            for (InterfaceAddress a : networks()) if (a.getBroadcast() != null) to.add(a.getBroadcast());
            long start = System.currentTimeMillis();
            int sent = 0;
            for (long gone; (gone = System.currentTimeMillis() - start) < 1800; ) {
                if (sent < 3 && gone >= sent * 450L) {
                    sent++;
                    for (InetAddress t : to) {
                        try {
                            socket.send(new DatagramPacket(ask, ask.length, t, DISCOVERY_PORT));
                        } catch (Exception e) {
                            // this way out is not there right now
                        }
                    }
                }
                byte[] buf = new byte[256];
                DatagramPacket reply = new DatagramPacket(buf, buf.length);
                socket.setSoTimeout(100);
                try {
                    socket.receive(reply);
                } catch (Exception e) {
                    continue;   // nothing yet
                }
                String[] parts = new String(buf, 0, reply.getLength(), StandardCharsets.UTF_8).split(" ", 3);
                if (parts.length < 2 || !"SPOTIPARTY_HUB".equals(parts[0]) || !parts[1].matches("\\d{1,5}")) continue;
                found.put("http://" + reply.getAddress().getHostAddress() + ":" + parts[1], parts.length > 2 ? parts[2] : "FeestDisplay Hub");
            }
        } catch (Exception e) {
            // no network: what was found so far
        }
        return found;
    }

    /** When broadcasts don't get through (a mesh wifi, a firewall, Docker): a knock on port 8770 of every address in this
     *  device's own network. A few seconds. */
    static Map<String, String> scan() {
        Map<String, String> found = Collections.synchronizedMap(new LinkedHashMap<>());
        ExecutorService pool = Executors.newFixedThreadPool(32);
        for (InterfaceAddress a : networks()) {
            String own = a.getAddress().getHostAddress(), net = own.substring(0, own.lastIndexOf('.') + 1);
            for (int i = 1; i < 255; i++) {
                String ip = net + i;
                if (ip.equals(own)) continue;
                pool.execute(() -> {
                    try (Socket s = new Socket()) {
                        s.connect(new InetSocketAddress(ip, HTTP_PORT), 600);
                    } catch (Exception e) {
                        return;
                    }
                    String name = name("http://" + ip + ":" + HTTP_PORT);
                    if (name != null) found.put("http://" + ip + ":" + HTTP_PORT, name);
                });
            }
        }
        pool.shutdown();
        try {
            pool.awaitTermination(12, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        pool.shutdownNow();
        return new LinkedHashMap<>(found);
    }

    /** This device's own IPv4 home networks (not the internet, a VPN's point-to-point link or itself). */
    private static List<InterfaceAddress> networks() {
        List<InterfaceAddress> out = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback() || n.isPointToPoint()) continue;
                for (InterfaceAddress a : n.getInterfaceAddresses())
                    if (a.getAddress() instanceof Inet4Address && a.getAddress().isSiteLocalAddress()) out.add(a);
            }
        } catch (Exception e) {
            // none
        }
        return out;
    }
}
