"""The house rules of the host: a list with an icon, on or off, and a time at which a rule comes on the screens.

A rule is {"id", "text", "icon", "at", "on"}. icon "" means: picked from the words. at is "HH:MM" or "". Until 5.7 the
rules were plain lines of text; clean() reads those too (old settings, a back-up).
"""
import hashlib
import re
import secrets

MAX = 12        # kept in the list, for another party too
SHOW = 5        # on at the same time: more does not fit on a screen
WINDOW = 30     # minutes a rule with a time waits for a free screen; after that it is no longer of use
DEFAULT = "megaphone"
ICONS = ("footprints", "cigarette", "volume-1", "moon", "door-closed", "wine", "recycle", "paw-print", "car", "camera", "house",
         "users", DEFAULT)
WORDS = (("cigarette", r"rook|roken|sigaret|vape"), ("footprints", r"schoen|sokken|slof"),
         ("volume-1", r"zacht|muziek|geluid|volume|stil"), ("moon", r"buren|slaap|slapen|nacht"),
         ("paw-print", r"\bhond|\bkat\b|\bpoes|huisdier"), ("car", r"taxi|auto|parke|rijden|\bbob\b|fiets"),
         ("recycle", r"glasbak|afval|prullenbak|\brommel|opruim|ruim "), ("wine", r"glas|glazen|drank|drink|bier|wijn|onderzetter"),
         ("camera", r"foto|film"), ("door-closed", r"deur|boven|beneden|slaapkamer|kamer|\braam|ramen|trap"),
         ("users", r"kinder|gasten|iedereen"), ("house", r"\bhuis\b|\bwc\b|toilet"))


def icon(rule) -> str:
    """The rule's own icon, or one that fits its words."""
    if rule.get("icon") in ICONS:
        return rule["icon"]
    text = rule["text"].lower()
    return next((name for name, words in WORDS if re.search(words, text)), DEFAULT)


def clean(raw) -> list:
    """Whatever came in (a list of rules, or the old lines of text) as proper rules; at most SHOW of them on."""
    if isinstance(raw, str):
        raw = raw.splitlines()
    out, seen, on = [], set(), 0
    for r in raw if isinstance(raw, list) else []:
        r = r if isinstance(r, dict) else {"text": r}
        text = " ".join(str(r.get("text") or "").split())[:60]
        if not text or len(out) >= MAX:
            continue
        rid = str(r.get("id") or "")
        if not re.fullmatch(r"[a-z0-9]{4,16}", rid):
            rid = hashlib.sha1(text.encode()).hexdigest()[:8]   # an old line: the same id every time it is read
        if rid in seen:
            rid = secrets.token_hex(4)
        seen.add(rid)
        at = str(r.get("at") or "")
        show = bool(r.get("on", True)) and on < SHOW
        on += show
        out.append({"id": rid, "text": text, "icon": r["icon"] if r.get("icon") in ICONS else "",
                    "at": at if re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", at) else "", "on": show})
    return out


def lines(rules) -> dict:
    """For the screens and the guest page: the rules that are on, as text (older apps know only that) and their icons."""
    on = [r for r in rules if r["on"]]
    return {"rules": [r["text"] + (f" · {r['at']}" if r["at"] else "") for r in on], "rule_icons": [icon(r) for r in on]}


def late(at: str, now) -> int:
    """How many minutes ago it was this time of day (now: a time.struct_time)."""
    return (now.tm_hour * 60 + now.tm_min - int(at[:2]) * 60 - int(at[3:])) % 1440


def due(rules, shown: dict, now, stamp: float):
    """The first rule whose time has come and that was not shown yet this evening, or None. shown: id → [at, when]."""
    for r in rules:
        if r["on"] and r["at"] and late(r["at"], now) < WINDOW:
            was = shown.get(r["id"])
            if not (was and was[0] == r["at"] and stamp - was[1] < 12 * 3600):
                return r
    return None


def just_set(old, new, shown: dict, now, stamp: float):
    """A time that was already past when the host filled it in is meant for tomorrow: not on the screens right away."""
    had = {r["id"]: r["at"] for r in old}
    for r in new:
        if r["at"] and had.get(r["id"]) != r["at"] and 0 < late(r["at"], now) < WINDOW:
            shown[r["id"]] = [r["at"], stamp]
    for rid in set(shown) - {r["id"] for r in new}:
        del shown[rid]


_NOT = r"[^\W_]|[_*]"   # next to a mark: a letter, a digit, _ or * means it is no mark (2*3*4, snake_case)


def _mark(m: str) -> re.Pattern:
    return re.compile(rf"(?<!{_NOT.split('|')[0]})(?<![_*]){m}(?=[^\s*_])((?:(?!{m}).)*?[^\s]){m}(?!{_NOT.split('|')[0]})(?![_*])")


_MARKS = [_mark(m) for m in (r"\*\*\*", "___", r"\*\*", "__", "~~", r"\*", "_")]


def plain(text) -> str:
    """Typed text without its Markdown, for places that only show words: a phone's notification, Home Assistant. The
    same marks as Icon.rich in web/icons.js."""
    kept: list[str] = []

    def keep(m) -> str:   # what the marks must not touch
        kept.append(next(g for g in m.groups() if g is not None))
        return f"\ue000{len(kept) - 1}\ue001"

    s = re.sub("[\ue000\ue001]", "", str(text)).replace("\r\n", "\n").replace("\r", "\n")
    s = re.sub(r"((?P<t>`+)[^`\n]+(?P=t))", keep, s)
    s = re.sub(r"\\([\\`*_{}\[\]()#+\-.!~|>])", keep, s)
    s = re.sub("(https?://[^\\s()\ue000]*[^\\s()\ue000*_~.,!?])", keep, s, flags=re.I)   # an address stays as typed
    rows, many = [], "\n" in s.strip()
    for r in s.split("\n"):
        if many and re.fullmatch(r"\s*([-*_])(\s*\1){2,}\s*", r):
            continue
        r = re.sub(r"^\s*#{1,6}\s+(.+?)\s*#*$", r"\1", r)
        r = re.sub(r"^\s*[-*+]\s+(?=\S)" if many else r"^\s*[-*]\s+(?=\S)", "• ", r)
        r = re.sub(r"^• \[([ xX])\]\s+", lambda m: "☐ " if m[1] == " " else "☑ ", r)
        rows.append(re.sub(r"^\s*>\s+(?=\S)", "", r))
    s = re.sub(r"</?[bi]>", "", "\n".join(rows), flags=re.I)
    for mark in _MARKS:
        s = "\n".join(mark.sub(r"\1", r) for r in s.split("\n"))
    for _ in range(3):
        s = re.sub("\ue000(\\d+)\ue001", lambda m: kept[int(m[1])], s)
    return re.sub(r"\n{2,}", "\n", s).strip()
