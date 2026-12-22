package io.github.codeaura.feestdisplay.hub;

import org.json.JSONObject;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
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
 * Finding the FeestDisplay Hub, as the Android TV app does: a UDP broadcast ("SPOTIPARTY_HUB?" to port 8771) that every
 * Hub answers with "SPOTIPARTY_HUB <port> <name>". Network calls: never on the main thread.
 */
final class HubFinder {
    private static final int DISCOVERY_PORT = 8771, HTTP_PORT = 8770;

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

    /** All Hubs on this network: address -> name. */
    static Map<String, String> discover() {
        Map<String, String> found = broadcast();
        return found.isEmpty() ? scan() : found;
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
                    String name = ping("http://" + ip + ":" + HTTP_PORT);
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
