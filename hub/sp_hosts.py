"""The host of the party and up to four helpers, as everyone sees them.

The party is the host's; the helpers stand under that name on the screens and the guest page. In the settings and the
Hub's answers they are still called "cohosts", their first name (5.10). Being one gives no access: the dashboard
still asks for the PIN. The host appoints them in the dashboard; they don't need the guest page.
Those names are kept free: a guest who types one is only a claim (sp_guests.py) until the host says in the dashboard that
this phone really is Tim. From then on it is linked: that phone (voter) carries the name and a star, no other can. The voter
stays in the Hub: no page gets to see it. The host has a star too, a gold one, in the same way and also without helpers.
"""
import hashlib
import secrets
import unicodedata

MAX = 4
MAX_EXTRA = 8            # people with a birthday, DJs, and who is at the bar or in the kitchen
COLORS = ("#a1cca5", "#e8b86d", "#8fb8de", "#e59a86", "#c3a6dc")   # the host first: FeestDisplay's sage
EXTRA = {"jarig": 4, "dj": 8, "bar": 16, "keuken": 32}   # added to the badge number: someone can be the host and have a birthday
EXTRA_COLORS = ("#d9b8c4", "#a9bfd6", "#c9c39a", "#a8cbc4", "#cdb49c", "#b7b4d8", "#d3a9a0", "#b5c99a")


def _name(v):
    return " ".join(str(v or "").replace("<", "").replace(">", "").split())[:24]


def clean(v) -> list:
    """The helpers from hub.json or the dashboard, tidied: [{"id", "name", "voter", "co"}]. co: a mede-host, which only changes the badge."""
    out, ids, names = [], set(), set()
    for c in v if isinstance(v, list) else []:
        c = c if isinstance(c, dict) else {"name": c}
        name, cid = _name(c.get("name")), str(c.get("id") or "")
        if not name or name.casefold() in names:
            continue
        if not (cid.isalnum() and len(cid) == 8) or cid in ids:
            cid = hashlib.sha256(name.casefold().encode()).hexdigest()[:8]   # without an id: the same one every time it is read
            if cid in ids:
                cid = secrets.token_hex(4)
        ids.add(cid)
        names.add(name.casefold())
        out.append({"id": cid, "name": name, "voter": str(c.get("voter") or "")[:64], "co": c.get("co") is True})
    return out[:MAX]


def stored(cfg) -> list:
    """The names in the dashboard, also while helpers are switched off."""
    return clean(cfg.get("cohosts"))


def of(cfg) -> list:
    """The helpers of this party: none while the host has the switch off (as it is until they turn it on)."""
    return stored(cfg) if cfg.get("cohosts_on") else []


def host(cfg) -> str:
    """Whose party it is; "" without a name."""
    return str(cfg.get("host") or "").strip()


def marks(cfg) -> list:
    """Everyone with their colour, for the round initials. Empty without helpers: then nothing changes on the pages."""
    cos, h = of(cfg), host(cfg)
    if not cos:
        return []
    return ([{"n": h, "c": COLORS[0], "co": 0}] if h else []) + \
        [{"n": c["name"], "c": COLORS[i + 1], "co": 3 if c["co"] else 1} for i, c in enumerate(cos)]


def _host(cfg):
    """The host as a guest: the same kind of entry as a helper. Another name in the dashboard starts over."""
    name, d = _name(cfg.get("host")), cfg.get("host_star") or {}
    if not name:
        return None
    return {"id": "host", "name": name, "voter": str(d.get("voter") or "") if d.get("name") == name else "", "co": False}


def _extras(cfg) -> list:
    """Who has a birthday, is the DJ or is at the bar or in the kitchen: [{"id", "name", "voter", "co", and each of EXTRA}], also without helpers. A name that is
    the host's or a helper's too stands here for its extra badge only."""
    out, seen = [], set()
    for e in cfg.get("roles") if isinstance(cfg.get("roles"), list) else []:
        name = _name(e.get("name")) if isinstance(e, dict) else ""
        if name and _plain(name) not in seen and any(e.get(r) is True for r in EXTRA):
            seen.add(_plain(name))
            out.append({"id": "x" + hashlib.sha256(_plain(name).encode()).hexdigest()[:8], "name": name, "voter": str(e.get("voter") or "")[:64],
                        "co": False, **{r: e.get(r) is True for r in EXTRA}})
    return out[:MAX_EXTRA]


def _all(cfg) -> list:
    """Every kept name once: when the host has the birthday, that is one person with two badges."""
    h = _host(cfg)
    out = ([h] if h else []) + of(cfg)
    for x in _extras(cfg):
        if not any(_plain(x["name"]) == _plain(c["name"]) for c in out):
            out.append(x)
    return out


def _is_extra(c) -> bool:
    return c["id"].startswith("x")


def _star(cfg, c) -> int:
    own = 2 if c["id"] == "host" else 0 if _is_extra(c) else 3 if c["co"] else 1
    x = next((x for x in _extras(cfg) if _plain(x["name"]) == _plain(c["name"])), {})
    return own + sum(n for role, n in EXTRA.items() if x.get(role) and (n < 16 or cfg.get("bar_on")))   # without a bar nobody has its badge


def host_star(cfg) -> int:
    """The badges behind the host's own messages."""
    h = _host(cfg)
    return _star(cfg, h) if h else 2


def helps(star) -> bool:
    """A helper, a mede-host or the host; not somebody with only a birthday or the DJ's badge."""
    return bool(star & 3)


def stars(cfg) -> dict:
    """Whose name gets a badge: {voter: 2 for the host (gold), 3 for a mede-host, 1 for a helper; plus what is in EXTRA}."""
    return {c["voter"]: _star(cfg, c) for c in reversed(_all(cfg)) if c["voter"]}


def _put(cfg, c, cos):
    if c["id"] == "host":
        cfg["host_star"] = {k: c[k] for k in ("name", "voter")}
    elif _is_extra(c):
        cfg["roles"] = [c if x["id"] == c["id"] else x for x in _extras(cfg)]
    else:
        cfg["cohosts"] = clean(cos)


def _plain(name) -> str:
    """What a name looks like at a glance: "TIM!", "T i m" and "Tím" are all tim."""
    s = "".join(c for c in unicodedata.normalize("NFKD", str(name or "")).casefold() if c.isalnum())
    return s or str(name or "").strip().casefold()


def owner(cfg, name):
    """The host or helper this name belongs to, or None. "Tim (Host)" is Tim too."""
    n = _plain(name)
    return next((c for c in _all(cfg) if n and n in (k := _plain(c["name"]), *(x for w in ("host", "hulp", "medehost", "cohost", *EXTRA) for x in (k + w, w + k)))), None)


def give(cfg, voter, cid) -> str:
    """The host says: this phone is the host or that helper. Returns the name, or "" when it is gone. voter "": no phone."""
    everyone = _all(cfg)
    c = next((c for c in everyone if c["id"] == cid), None)
    if not c:
        return ""
    helpers = [y for y in everyone if y["id"] != "host" and not _is_extra(y)]
    for x in everyone:   # one phone is one person
        if voter and x["voter"] == voter and x is not c:
            x["voter"] = ""
            _put(cfg, x, helpers)
    c["voter"] = voter
    _put(cfg, c, helpers)
    # An extra badge under the same name keeps the same phone, for when that is all that is left of the entry.
    cfg["roles"] = [{**x, "voter": voter if _plain(x["name"]) == _plain(c["name"]) else "" if voter and x["voter"] == voter else x["voter"]}
                    for x in _extras(cfg)]
    return c["name"]


def rename(cfg, voter, name):
    """The host gave this phone another name: the list of who helps, has a birthday or is the DJ follows. The host's own
    name is only changed in the settings."""
    cfg["cohosts"] = clean([{**c, "name": _name(name)} if c["voter"] == voter else c for c in stored(cfg)])
    cfg["roles"] = [{**x, "name": _name(name)} if x["voter"] == voter and voter != (cfg.get("host_star") or {}).get("voter") else x for x in _extras(cfg)]


def key(voter) -> str:
    """What the dashboard calls a guest's phone, instead of the voter itself."""
    return hashlib.sha256(str(voter).encode()).hexdigest()[:12]


def code(voter) -> int:
    """Two digits, the same on that phone and in the dashboard, so the host can check who it is."""
    return int(key(voter), 16) % 90 + 10


def admin(cfg, claims) -> list:
    """For the dashboard: each helper, whether their phone is linked, and the phones that say they are it."""
    return [_row(c, COLORS[i + 1], claims) for i, c in enumerate(stored(cfg))]


def admin_host(cfg, claims):
    """The same for the host; None without a host's name."""
    h = _host(cfg)
    return _row(h, COLORS[0], claims) if h else None


def people(cfg, claims) -> list:
    """For the dashboard's list: everyone once, the host not, each with all roles. off: a helper while helpers are switched off."""
    extras, out = {_plain(x["name"]): x for x in _extras(cfg)}, []
    active = {_plain(c["name"]): c for c in _all(cfg)}
    for c, color in [*zip(stored(cfg), COLORS[1:]), *zip(extras.values(), EXTRA_COLORS)]:
        n = _plain(c["name"])
        if n == _plain(host(cfg)) or any(_plain(p["name"]) == n for p in out):
            continue
        roles = [] if _is_extra(c) else ["mede-host" if c["co"] else "hulp"]
        out.append({**_row(active.get(n, c), color, claims), "name": c["name"], "roles": roles + extra_roles(cfg, c["name"]),
                    "off": bool(roles) and not cfg.get("cohosts_on")})
    return out


def extra_roles(cfg, name) -> list:
    x = next((x for x in _extras(cfg) if _plain(x["name"]) == _plain(name)), {})
    return [role for role in EXTRA if x.get(role)]


def _row(c, color, claims) -> dict:
    return {"id": c["id"], "name": c["name"], "color": color, "co": c["co"], "linked": bool(c["voter"]),
            "maybe": [{"key": key(v), "code": code(v)} for v, cid in claims.items() if cid == c["id"]][:4]}


def set_roles(cfg, name, roles) -> str:
    """Somebody has exactly these roles from now on: "hulp" or "mede-host", and any of EXTRA. None: off the list. Their phone
    stays theirs. Returns what is wrong, or ""."""
    name, roles = _name(name), [r for r in roles if r in ("hulp", "mede-host", *EXTRA)] if isinstance(roles, list) else []
    who, helper = _plain(name), "hulp" in roles or "mede-host" in roles
    cos, extras = stored(cfg), _extras(cfg)
    if not name:
        return "Vul eerst een naam in."
    if helper and who == _plain(host(cfg)):
        return f"{name} is de host."
    mine = [c for c in [*_all(cfg), *cos, *extras] if _plain(c["name"]) == who]
    voter = next((c["voter"] for c in mine if c["voter"]), "")
    others = [c for c in cos if _plain(c["name"]) != who]
    if helper:
        if len(others) >= MAX:
            return f"Je kunt hooguit {MAX} mensen laten helpen."
        old = next((c for c in cos if _plain(c["name"]) == who), None)
        new = {"id": old["id"] if old else "", "name": mine[0]["name"] if mine else name, "voter": voter, "co": "mede-host" in roles}
        others = [new if c is old else c for c in cos] if old else [*others, new]
        if not old:
            cfg["cohosts_on"] = True
    rest = [x for x in extras if _plain(x["name"]) != who]
    if any(r in roles for r in EXTRA):
        if len(rest) >= MAX_EXTRA:
            return "Er staan al genoeg namen bij Jarig, DJ, Bar en Keuken."
        x = {"name": mine[0]["name"] if mine else name, "voter": voter, **{r: r in roles for r in EXTRA}}
        rest = [x if _plain(e["name"]) == who else e for e in extras] if len(rest) < len(extras) else [*rest, x]
    cfg["cohosts"], cfg["roles"] = clean(others), rest
    return ""


def update(cfg, b) -> str:
    """The dashboard's changes: {"on": true or false}, {"add": name}, {"del": id}, {"loose": id} (another phone may be
    it), {"person": name, "roles": [...]} (see set_roles; with "more": true these come on top). Returns what is wrong, or ""."""
    if "person" in b:
        name, roles = _name(b["person"]), b.get("roles")
        if b.get("more") and isinstance(roles, list):
            c = next((c for c in stored(cfg) if _plain(c["name"]) == _plain(name)), None)
            if c and not {"hulp", "mede-host"} & {str(r) for r in roles}:
                roles = [*roles, "mede-host" if c["co"] else "hulp"]
            roles = [*roles, *extra_roles(cfg, name)]
        return set_roles(cfg, name, roles)
    cos = stored(cfg)
    if "on" in b:
        cfg["cohosts_on"] = bool(b["on"])
    elif "add" in b:
        name = _name(b["add"])
        if not name:
            return "Vul eerst een naam in."
        if len(cos) >= MAX:
            return f"Je kunt hooguit {MAX} namen toevoegen."
        if name.casefold() in {c["name"].casefold() for c in cos} | {str(cfg.get("host") or "").strip().casefold()}:
            return f"{name} staat er al bij."
        cos.append({"id": "", "name": name, "voter": ""})
    elif "del" in b:
        cos = [c for c in cos if c["id"] != str(b["del"])]
    elif "loose" in b:
        return "" if give(cfg, "", str(b["loose"])) else "Die naam staat er niet meer bij."
    cfg["cohosts"] = clean(cos)
    return ""
