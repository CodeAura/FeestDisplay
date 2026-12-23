"""The name of the guest at an approved request in "Hierna". Run: python3 tools/test_requests.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "hub"))
from sp_party import Party


def req(i, name, state="ok", title="Lied", artist="Band"):
    return {"id": str(i), "voter": "v" + name, "name": name, "uri": "spotify:track:" + i, "title": title, "artist": artist, "state": state}


p = Party.__new__(Party)
song = lambda i, title="Lied", artist="Band": {"id": i, "title": title, "artist": artist, "art": ""}
by = lambda *q: [t.get("by") for t in p.name_requests(list(q))]

p.reqs = [req("a", "Lisa"), req("b", "Tim", "wait", "Ander"), req("c", "Noor", "played", "Derde")]
assert by(song("a"), song("b", "Ander"), song("c", "Derde")) == ["Lisa", None, None], "only approved requests get a name"
assert by(song("x")) == ["Lisa"], "the same song under another id (Spotify swapped the track)"
assert by(song("x", "Lied", "Coverband")) == [None], "another artist is another song"
assert by(song("a"), song("a")) == ["Lisa", None], "one request, one name"
p.reqs.append(req("a", "Sanne"))
assert by(song("a"), song("a")) == ["Lisa", "Sanne"], "asked for twice: both names, in order"
q = [song("a")]
assert "id" not in p.name_requests(q)[0] and "by" not in q[0], "the queue itself stays as it was"
print("ok: the names at Hierna")
