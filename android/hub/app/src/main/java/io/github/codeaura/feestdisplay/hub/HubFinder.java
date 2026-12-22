package io.github.codeaura.feestdisplay.hub;

import org.json.JSONObject;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Finding the FeestDisplay Hub, as the Android TV app does: a UDP broadcast ("SPOTIPARTY_HUB?" to port 8771) that every
 * Hub answers with "SPOTIPARTY_HUB <port> <name>". Network calls: never on the main thread.
 */
final class HubFinder {
    private static final int DISCOVERY_PORT = 8771;

    private HubFinder() {}

    /** "192.168.1.20", "192.168.1.20:8770" or "http://..." to "http://host:port"; null when empty or odd. */
    static String normalize(String s) {
        if (s == null) return null;
        s = s.trim();
        if (s.isEmpty()) return null;
        if (!s.matches("(?i)https?://.*")) s = "http://" + s;
        try {
            URL u = new URL(s);
            if (u.getHost().isEmpty() || u.getUserInfo() != null) return null;
            int port = u.getPort() > 0 ? u.getPort() : u.getProtocol().equalsIgnoreCase("https") ? 443 : 8770;
            return u.getProtocol().toLowerCase() + "://" + u.getHost() + ":" + port;
        } catch (Exception e) {
            return null;
        }
    }

    /** The name of the Hub at this address, or null when none answers. */
    static String ping(String base) {
        try {
            Http.Reply r = Http.call(base + "/api/ping", null, null, 4096);
            return r.code == 200 ? new JSONObject(r.text()).getString("hub") : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** All Hubs that answer within a second and a half: address -> name. */
    static Map<String, String> discover() {
        Map<String, String> found = new LinkedHashMap<>();
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setBroadcast(true);
            byte[] ask = "SPOTIPARTY_HUB?".getBytes(StandardCharsets.US_ASCII);
            socket.send(new DatagramPacket(ask, ask.length, InetAddress.getByName("255.255.255.255"), DISCOVERY_PORT));
            long end = System.currentTimeMillis() + 1500;
            for (long left; (left = end - System.currentTimeMillis()) > 0; ) {
                socket.setSoTimeout((int) left);
                byte[] buf = new byte[256];
                DatagramPacket reply = new DatagramPacket(buf, buf.length);
                socket.receive(reply);
                String[] parts = new String(buf, 0, reply.getLength(), StandardCharsets.UTF_8).split(" ", 3);
                if (parts.length < 2 || !"SPOTIPARTY_HUB".equals(parts[0])) continue;
                String base = "http://" + reply.getAddress().getHostAddress() + ":" + Integer.parseInt(parts[1].trim());
                found.put(base, parts.length > 2 ? parts[2] : "FeestDisplay Hub");
            }
        } catch (Exception e) {
            // the time is up, or no network: what was found so far
        }
        return found;
    }
}
