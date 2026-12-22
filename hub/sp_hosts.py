"""The hosts of the party: the host and up to four co-hosts, as everyone sees them.

A co-host is a name that stands beside the host's on the screens and the guest page. It gives no access: the dashboard
still asks for the PIN. The host appoints them in the dashboard; they don't need the guest page. Do they join there under
that name, then the star follows by itself ("auto"), once: a second guest who types the same name doesn't get it, and
with two of them at the start the host picks. That guest's phone (voter) stays in the Hub: no page gets to see it.
The host has a star too, a gold one, in the same way and also without co-hosts.
"""
import hashlib
import secrets

MAX = 4
COLORS = ("#a1cca5", "#e8b86d", "#8fb8de", "#e59a86", "#c3a6dc")   # the host first: FeestDisplay's sage


def _name(v):
    return " ".join(str(v or "").replace("<", "").replace(">", "").split())[:24]


def clean(v) -> list:
    """The co-hosts from hub.json or the dashboard, tidied: [{"id", "name", "voter", "auto"}]."""
    out, ids, names = [], set(), set()
    for c in v if isinstance(v, list) else []:
        c = c if isinstance(c, dict) else {"name": c}
        name, cid = _name(c.get("name")), str(c.get("id") or "")
        if not name or name.casefold() in names:
            continue
        if not (cid.isalnum() and len(cid) == 8) or cid in ids:
            cid = secrets.token_hex(4)
        ids.add(cid)
        names.add(name.casefold())
        out.append({"id": cid, "name": name, "voter": str(c.get("voter") or "")[:64], "auto": bool(c.get("auto", True))})
    return out[:MAX]


def stored(cfg) -> list:
    """The names in the dashboard, also while co-hosts are switched off."""
    return clean(cfg.get("cohosts"))


def of(cfg) -> list:
    """The co-hosts of this party: none while the host has the switch off (as it is until they turn it on)."""
    return stored(cfg) if cfg.get("cohosts_on") else []


def joined(cfg) -> str:
    """"Mike", "Mike & Sanne", "Mike, Sanne & Tim"; "" without a host's name and co-hosts."""
    names = [n for n in [str(cfg.get("host") or "").strip()] + [c["name"] for c in of(cfg)] if n]
    return " & ".join([", ".join(names[:-1])] * (len(names) > 1) + names[-1:])


def marks(cfg) -> list:
    """Everyone with their colour, for the round initials. Empty without co-hosts: then nothing changes on the pages."""
    cos, host = of(cfg), str(cfg.get("host") or "").strip()
    if not cos:
        return []
    return ([{"n": host, "c": COLORS[0], "co": False}] if host else []) + \
        [{"n": c["name"], "c": COLORS[i + 1], "co": True} for i, c in enumerate(cos)]


def _host(cfg):
    """The host as a guest: the same kind of entry as a co-host. Another name in the dashboard starts over."""
    name, d = _name(cfg.get("host")), cfg.get("host_star") or {}
    if not name:
        return None
    return {"id": "host", "name": name, "voter": str(d.get("voter") or "") if d.get("name") == name else "", "auto": bool(d.get("auto", True))}


def _all(cfg) -> list:
    h = _host(cfg)
    return ([h] if h else []) + of(cfg)


def stars(cfg) -> dict:
    """Whose name gets a star: {voter: 2 for the host (gold), 1 for a co-host}."""
    return {c["voter"]: 2 if c["id"] == "host" else 1 for c in reversed(_all(cfg)) if c["voter"]}


def _put(cfg, c, cos):
    if c["id"] == "host":
        cfg["host_star"] = {k: c[k] for k in ("name", "voter", "auto")}
    else:
        cfg["cohosts"] = clean(cos)


def _same(c, names, taken) -> list:
    return [v for v, n in names.items() if v not in taken and str(n).casefold() == c["name"].casefold()]


def link(cfg, voter, names):
    """A guest's phone asks for its page: is this the host or a co-host, not linked to a phone yet? Then it is now."""
    name, taken = str(names.get(voter) or "").casefold(), stars(cfg)
    if not name or voter in taken:
        return
    everyone = _all(cfg)
    c = next((c for c in everyone if c["auto"] and not c["voter"] and c["name"].casefold() == name), None)
    if c and len(_same(c, names, taken)) == 1:
        c["voter"] = voter
        _put(cfg, c, [x for x in everyone if x["id"] != "host"])


def key(voter) -> str:
    """What the dashboard calls a guest's phone, instead of the voter itself."""
    return hashlib.sha256(str(voter).encode()).hexdigest()[:12]


def admin(cfg, names, scores) -> list:
    """For the dashboard: each co-host, whether they have the star, whether a guest's phone is linked to it, and the
    guests with that name to choose from, when the Hub can't tell or the star was taken away."""
    taken = {c["voter"] for c in stored(cfg) + _all(cfg) if c["voter"]}
    return [_row(c, COLORS[i + 1], taken, names, scores) for i, c in enumerate(stored(cfg))]


def admin_host(cfg, names, scores):
    """The same for the host; None without a host's name."""
    h = _host(cfg)
    return _row(h, COLORS[0], {c["voter"] for c in stored(cfg) + [h] if c["voter"]}, names, scores) if h else None


def _row(c, color, taken, names, scores) -> dict:
    return {"id": c["id"], "name": c["name"], "color": color, "star": bool(c["voter"]) or c["auto"], "linked": bool(c["voter"]),
            "maybe": [] if c["voter"] else [{"key": key(v), "pts": scores.get(v, {}).get("pts", 0)} for v in _same(c, names, taken)][:4]}


def update(cfg, b, names) -> str:
    """The dashboard's changes: {"on": true or false}, {"add": name}, {"del": id}, {"star": id, "key": a guest, "auto" (whoever joins
    under that name) or "" (no star)}. Returns what is wrong, or ""."""
    cos = stored(cfg)
    if "on" in b:
        cfg["cohosts_on"] = bool(b["on"])
    elif "add" in b:
        name = _name(b["add"])
        if not name:
            return "Vul eerst een naam in."
        if len(cos) >= MAX:
            return f"Je kunt hooguit {MAX} co-hosts toevoegen."
        if name.casefold() in {c["name"].casefold() for c in cos} | {str(cfg.get("host") or "").strip().casefold()}:
            return f"{name} staat er al bij."
        cos.append({"id": "", "name": name, "voter": ""})
    elif "del" in b:
        cos = [c for c in cos if c["id"] != str(b["del"])]
    elif "star" in b:
        c = next((c for c in cos + [_host(cfg)] if c and c["id"] == str(b["star"])), None)
        if not c:
            return "Die co-host staat er niet meer bij."
        want = str(b.get("key") or "")
        voter = next((v for v in names if key(v) == want), "")
        if want not in ("", "auto") and not voter:
            return "Die gast is er niet meer."
        c["voter"], c["auto"] = voter, bool(want)
        _put(cfg, c, cos)
    cfg["cohosts"] = clean(cos)
    return ""
