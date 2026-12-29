"""Verzoeknummers without the host: does a song suit the party's theme?

Artists from the host's own playlist always do. Otherwise Apple's public search (sp_dj.itunes, by artist and title) knows
the genre and the year. A theme it can't tell apart (Dutch songs, carnival: those are "Pop" there) isn't offered: "list",
only artists from the playlist, is for that. True, False, or None when nobody can say: then the host decides.
"""
import re

import sp_dj

# theme: (its name, words for a genre, words in a title, first and last year)
THEMES = {
    "": ("Alles mag", "", "", None),
    "list": ("Artiesten uit je afspeellijst", "", "", None),
    "kerst": ("Kerst", r"christmas|holiday|kerst", r"christmas|xmas|x-mas|kerst|santa|rudolph|jingle|sleigh|winter wonderland|let it snow|noel|feliz navidad|mistletoe|snowman|silent night|stille nacht|fairytale of new york|holly jolly|wonderful time of the year", None),
    "70": ("Jaren 70", "", "", (1970, 1979)), "80": ("Jaren 80", "", "", (1980, 1989)),
    "90": ("Jaren 90", "", "", (1990, 1999)), "00": ("Jaren 00", "", "", (2000, 2009)),
    "dance": ("Dance", r"dance|house|electronic|techno|trance|hardstyle|hardcore|garage|drum", "", None),
    "hiphop": ("Hiphop en R&B", r"hip-hop|rap|r&b|soul|urban", "", None),
    "rock": ("Rock", r"rock|metal|punk|alternative|grunge", "", None),
    "latin": ("Latin", r"latin|spanish|reggaeton|salsa|bachata|brazil|urbano", "", None)}


def _look(term):
    return sp_dj.itunes(term, lang="en_us")   # the genres in English


def _people(artist: str) -> list:
    return [n for a in re.split(r",|&| feat\.? | ft\.? | x ", artist, flags=re.I) if (n := sp_dj._norm(a))]


def _same(track, r) -> bool:
    want, name = sp_dj._norm(sp_dj.simple(track["title"])), sp_dj._norm(sp_dj.simple(r.get("trackName", "")))
    by = sp_dj._norm(r.get("artistName", ""))
    return bool(want and name and (name.startswith(want) or want.startswith(name)) and any(p in by or by in p for p in _people(track["artist"]) if by))


def fits(theme: str, track: dict, pool=(), look=None):
    """track: {title, artist}; pool: the playlist's tracks; look: the search (the tests bring their own)."""
    if theme not in THEMES or not theme:
        return True
    known = {p for t in pool for p in _people(t.get("artist", ""))}
    if known & set(_people(track["artist"])):
        return True
    if theme == "list":
        return False if known else None
    _, genre, words, years = THEMES[theme]
    if words and re.search(r"\b(?:" + words + ")", track["title"], re.I):
        return True
    try:
        found = [r for r in (look or _look)(f"{track['artist']} {sp_dj.simple(track['title'])}".strip()) if _same(track, r)]
    except (OSError, ValueError):
        return None
    if not found:
        return None
    if years:   # the oldest one: a remaster or a collection is newer than the song
        ys = [int(y) for r in found if (y := (r.get("releaseDate") or "")[:4]).isdigit()]
        return years[0] <= min(ys) <= years[1] if ys else None
    hits = sum(1 for r in found if re.search(genre, r.get("primaryGenreName", ""), re.I))
    return hits > 0 if theme == "kerst" else hits * 2 >= len(found)   # one odd label among many doesn't count
