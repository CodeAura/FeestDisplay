"""Is this a name? Guests type their own, and it stands large on the screens: no "asdfgh", no "!!!!", no swearing.

Careful on purpose: an unusual real name must get through (Bryn, Ng, Goldschmidt, Coco, Xiadani), so only what surely is no
name is refused. What slips through, the host changes in the guest list. Names in another script are only checked for letters.
"""
import re
import unicodedata

MAX = 24
ROWS = ("qwertyuiop", "asdfghjkl", "zxcvbnm", "azerty", "abcdefghijklmnopqrstuvwxyz")
NOT_A_NAME = {"test", "testen", "tester", "naam", "mijnnaam", "jenaam", "name", "gast", "guest", "user", "gebruiker", "unknown", "onbekend",
              "anoniem", "anonymous", "niemand", "nobody", "iemand", "admin", "host", "hulp", "null", "undefined", "random", "nvt", "geen",
              "geennaam", "feestdisplay", "spotiparty", "bla", "blabla", "haha", "hahaha", "hihi", "lol", "idk", "xxx", "abc", "asd", "qwe"}
# Whole words only: inside a real name these letters can stand by chance (Kutlu, Pike, Hoernig).
RUDE = {"kut", "lul", "pik", "piemel", "tiet", "tieten", "hoer", "hoeren", "slet", "sletje", "sex", "seks", "poep", "schijt", "kak", "drol", "pis",
        "anus", "reet", "eikel", "sukkel", "nazi", "cunt", "shit", "ass", "tits", "porn", "porno", "homo", "flikker", "mof", "neger", "tering",
        "tyfus", "kech", "debiel", "idioot", "sperma", "dildo", "milf", "rape", "retard", "slut"}
RUDE_IN = ("kanker", "klootzak", "neuk", "kutwijf", "kuthoer", "mongool", "hitler", "fuck", "bitch", "whore", "nigger", "nigga", "penis", "vagina",
           "pussy", "godver", "hoerenz", "pedofiel", "motherf", "asshole", "blowjob", "pornhub")
SMALL = {"van", "de", "der", "den", "het", "te", "ten", "ter", "von", "da", "di", "del", "la", "le", "el", "al", "en"}
LEET = str.maketrans({"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "€": "e", "!": "i"})


def flat(name) -> str:
    """Small letters without accents; the rest stays."""
    return "".join(c for c in unicodedata.normalize("NFKD", str(name or "")).casefold() if not unicodedata.combining(c))


def tidy(name) -> str:
    """One line, single spaces, and capitals when someone typed all small or all large: "jan van dijk" is Jan van Dijk."""
    s = " ".join("".join(c for c in str(name or "") if c.isprintable() and c not in "<>").split())[:MAX].strip()
    letters = [c for c in s if c.isalpha()]
    if len(letters) > 2 and (s == s.lower() or s == s.upper()):
        words = s.lower().split(" ")
        s = " ".join(w if i and w in SMALL else re.sub(r"(^|[-'’.])(\w)", lambda m: m[1] + m[2].upper(), w) for i, w in enumerate(words))
    return s


def _run(word) -> bool:
    """Fingers sliding over the keyboard, there or back."""
    for row in ROWS:
        n = 4 if row in ("asdfghjkl", "zxcvbnm") else 5
        for r in (row, row[::-1]):
            if any(r[i:i + n] in word for i in range(len(r) - n + 1)):
                return True
    return False


def _rattle(word) -> bool:
    """Letters nobody can say: no vowel at all, or five consonants in a row (sch, ch, th and the like count as one)."""
    if len(word) >= 4 and not re.search(r"[aeiouy]", word):
        return True
    return bool(re.search(r"[bcdfghjklmnpqrstvwxz]{5}", re.sub(r"sch|tsj|ch|sh|th|ph|gh|ng|ck|dt|tz", "c", word)))


def problem(name) -> str:
    """Why this can't be somebody's name, for the guest; "" when it can."""
    f = flat(name)
    letters = [c for c in f if c.isalpha()]
    if len(letters) < 2:
        return "Een naam heeft minstens twee letters."
    if len(re.findall(r"\d", f)) > 2 or len([c for c in f if not c.isalnum() and c not in " -'’." and ord(c) < 0x2000]) > 1:
        return "Typ je naam zonder al die cijfers en tekens."
    leet = f.translate(LEET)
    words = [w for w in re.split(r"[^a-z]+", f) + re.split(r"[^a-z]+", leet) if w]
    whole = {re.sub(r"[^a-z]", "", f), re.sub(r"[^a-z]", "", leet)}
    if any(w in RUDE for w in [*words, *whole]) or any(r in w for r in RUDE_IN for w in whole):
        return "Deze naam kan niet op het scherm. Kies een andere."
    if whole & NOT_A_NAME:
        return "Vul je eigen naam in."
    if not all("a" <= c <= "z" for c in letters):   # another script, or a letter like ø or ß
        return "" if len(set(letters)) > 1 or len(letters) < 4 else "Vul je eigen naam in."
    for w in {*re.split(r"[^a-z]+", f), re.sub(r"[^a-z]", "", f) if len(letters) < 4 else ""} - {""}:
        if re.search(r"(.)\1\1", w) or len(w) > 2 and len(set(w)) == 1 or re.fullmatch(r"(.{2,3})\1{2,}.?", w) or _run(w) or _rattle(w):
            return "Dit lijkt geen naam. Vul je eigen naam in."
    return ""
