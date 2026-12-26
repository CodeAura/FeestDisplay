"""Tests for the message from afar (hub/sp_notice.py): which copy sees which notice.

    python3 tools/test_notice.py
"""
import json
import pathlib
import sys
import tempfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "hub"))
import sp_notice  # noqa: E402

GH = "https://github.com/CodeAura/FeestDisplay/releases/latest"
DATA = {"notices": [
    {"id": "app-only", "below": "5.0.1", "for": ["app"], "text": "Installeer opnieuw.", "url": GH},
    {"id": "all", "text": "Voor iedereen.", "button": "Lees meer", "url": "https://feestdisplay.nl/nieuws"},
]}

pick = sp_notice.pick
assert pick(DATA, "5.0.0", "app")["id"] == "app-only"              # older than "below", and for the app
assert pick(DATA, "5.0.1", "app")["id"] == "all"                   # not older: the next notice, for everyone
assert pick(DATA, "5.0.0", "hub")["id"] == "all"                   # the first is only for the app
assert pick(DATA, "5.0.0", "app")["button"] == "Downloaden"        # the default button text
assert pick(DATA, "5.0.0", "hub")["button"] == "Lees meer"
assert pick(DATA, "", "app")["id"] == "all"                        # unknown version: only notices without "below"
assert pick({"notices": []}, "5.0.0", "app") is None
assert pick(None, "5.0.0", "app") is None and pick([], "5.0.0", "app") is None and pick({"notices": "x"}, "5.0.0", "hub") is None
# a link to anywhere else is dropped, the text stays
bad = pick({"notices": [{"text": "Klik hier", "url": "https://evil.example/download"}]}, "5.0.0", "hub")
assert bad["url"] == "" and bad["button"] == "" and bad["text"] == "Klik hier"
assert pick({"notices": [{"text": "x", "url": "https://github.com.evil.example/"}]}, "5.0.0", "hub")["url"] == ""
# a notice without text, or with a broken "below", shows nowhere
assert pick({"notices": [{"text": "  "}]}, "5.0.0", "hub") is None
assert pick({"notices": [{"text": "x", "below": "vijf"}]}, "5.0.0", "hub") is None
assert len(pick({"notices": [{"text": "a" * 900}]}, "5.0.0", "hub")["text"]) == 300
print("ok  kiezen")

# fetch: a file, then a broken file (keeps the last good copy), then nothing there
with tempfile.TemporaryDirectory() as d:
    f = pathlib.Path(d) / "notice.json"
    f.write_text(json.dumps(DATA))
    n = sp_notice.Notice(f.as_uri())
    n.fetch()
    assert n.get("5.0.0", "app")["id"] == "app-only"
    f.write_text("{broken")
    n.fetch()
    assert n.get("5.0.0", "app")["id"] == "app-only"
    f.unlink()
    n.fetch()
    assert n.get("5.0.0", "app")["id"] == "app-only"
# the file in the repository is valid and bothers nobody who is up to date
repo = json.loads((pathlib.Path(__file__).resolve().parent.parent / "notice.json").read_text())
for n in repo["notices"]:   # a live message: aimed at older copies only, whole, and its button works
    shown = pick({"notices": [n]}, "5.0.1", "hub")
    assert shown and shown["text"] == n["text"] and shown["url"] == n.get("url", ""), n
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "desktop"))
import sp_version  # noqa: E402
assert pick(repo, sp_version.VERSION, "app") is None and pick(repo, sp_version.VERSION, "hub") is None
print("ok  ophalen")
