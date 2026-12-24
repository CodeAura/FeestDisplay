"""Finding the FeestDisplay Hub on the home network, for a computer that is a screen of a Hub elsewhere.

In this order: the Hub from last time (its address still answers), a UDP broadcast that every Hub answers, and, when
broadcasts don't get through (a mesh wifi, a firewall, a Hub in Docker without host networking), a knock on port 8770 of
every address in this computer's own /24. A Hub with the same name as last time goes before any other.
"""
import concurrent.futures
import ipaddress
import json
import socket
import time
import urllib.request

UDP_PORT, HTTP_PORT = 8771, 8770
ASK = b"SPOTIPARTY_HUB?"


def ping(addr: str, timeout: float = 1.5) -> str:
    """The name of the Hub at "ip:port", or "" when none answers there."""
    try:
        with urllib.request.urlopen(f"http://{addr}/api/ping", timeout=timeout) as r:
            d = json.loads(r.read(4096))
            return str(d["hub"]) or addr if isinstance(d, dict) and "hub" in d and "port" in d else ""
    except (OSError, ValueError):
        return ""


def own_addresses() -> list:
    """This computer's private IPv4 addresses, the one that leads out first."""
    out = []
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))   # no packet is sent; it only picks the outgoing interface
            out.append(s.getsockname()[0])
    except OSError:
        pass
    try:
        out += [a[4][0] for a in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)]
    except OSError:
        pass
    return [a for a in dict.fromkeys(out) if ipaddress.ip_address(a).is_private and not a.startswith(("127.", "169.254."))]


def broadcast(timeout: float = 1.8, port: int = UDP_PORT, targets=None) -> dict:
    """{"ip:port": name} of the Hubs that answer. Asked three times: wifi drops a broadcast now and then."""
    found = {}
    if targets is None:
        targets = ["255.255.255.255"] + [a.rsplit(".", 1)[0] + ".255" for a in own_addresses()]
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
            start, sent = time.monotonic(), 0
            while (gone := time.monotonic() - start) < timeout:
                if sent < 3 and gone >= sent * timeout / 4:
                    sent += 1
                    for t in targets:
                        try:
                            s.sendto(ASK, (t, port))
                        except OSError:
                            pass   # this way out is not there (no network yet, a VPN)
                s.settimeout(min(0.1, max(0.01, timeout - gone)))
                try:
                    data, addr = s.recvfrom(256)
                except OSError:
                    continue
                parts = data.decode("utf-8", "replace").split(" ", 2)
                if len(parts) > 1 and parts[0] == "SPOTIPARTY_HUB" and parts[1].strip().isdigit():
                    found[f"{addr[0]}:{int(parts[1])}"] = parts[2] if len(parts) > 2 else addr[0]
    except OSError:
        pass
    return found


def scan(nets=None, port: int = HTTP_PORT) -> dict:
    """{"ip:port": name} of the Hubs on port 8770 in this computer's own networks. A second or two."""
    if nets is None:
        nets = [a.rsplit(".", 1)[0] for a in own_addresses()[:2]]

    def knock(ip):
        try:
            socket.create_connection((ip, port), 0.6).close()
        except OSError:
            return None
        name = ping(f"{ip}:{port}")
        return (f"{ip}:{port}", name) if name else None

    ips = [f"{n}.{i}" for n in dict.fromkeys(nets) for i in range(1, 255)]
    if not ips:
        return {}
    with concurrent.futures.ThreadPoolExecutor(64) as ex:
        return dict(r for r in ex.map(knock, ips) if r)


class Others:
    """The other Hubs on the network, one after another, for a computer that is a Hub itself: one of them (on a server) may
    want the music that plays here (sp_juice.Sender). keep: the same one again."""
    def __init__(self, port: int):
        self.port, self.at, self.known, self.todo, self.scanned, self.every = port, "", {}, [], None, 300

    def __call__(self, keep: bool) -> str:
        if keep:
            return self.at
        if not self.todo:
            mine = {f"{ip}:{self.port}" for ip in own_addresses()}
            self.known.update({a: n for a, n in broadcast().items() if a not in mine})
            if self.scanned is None or time.monotonic() - self.scanned > self.every:   # a broadcast doesn't reach a Hub in Docker; also drops the gone ones
                self.scanned = time.monotonic()
                self.known = {a: n for a, n in {**scan(), **broadcast()}.items() if a not in mine}
                self.every = 300 if self.known else min(3600, self.every * 2)   # no other Hub: knock on the whole network less and less
            self.todo = list(self.known)
        self.at = self.todo.pop() if self.todo else ""
        return self.at


def pick(hubs: dict, name: str, others: bool = True):
    """(address, name) of the Hub with this name, else (when others are welcome too) the first; None when there is none."""
    same = [(a, n) for a, n in hubs.items() if name and n == name]
    return same[0] if same else next(iter(hubs.items()), None) if others or not name else None


def find(saved: str = "", name: str = "", others: bool = True, deep: bool = True):
    """("ip:port", name) of the Hub to use, or None. others: a Hub with another name than last time will do too."""
    if saved and (n := ping(saved)):
        return saved, n
    return pick(broadcast(), name, others) or (pick(scan(), name, others) if deep else None)
