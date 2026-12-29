"""Tests for the text formatting (Icon.rich and Icon.plain in web/icons.js, sp_rules.plain in the Hub): every mark works,
ordinary text stays as typed, nothing unsafe gets through, and both sides leave the same words. Needs node for the first part.

    python3 tools/test_markdown.py
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "hub"))
import sp_party  # noqa: E402
import sp_rules  # noqa: E402

# typed: what must be in the HTML, the bare words
MARKS = {
    "_hallo_": ("<em>hallo</em>", "hallo"), "*hallo*": ("<em>hallo</em>", "hallo"),
    "**dik** en _schuin_": ("<strong>dik</strong> en <em>schuin</em>", "dik en schuin"), "__dik__": ("<strong>dik</strong>", "dik"),
    "***beide***": ("<strong><em>beide</em></strong>", "beide"), "~~weg~~": ("<del>weg</del>", "weg"),
    "**dik met _schuin_ erin**": ("<strong>dik met <em>schuin</em> erin</strong>", "dik met schuin erin"),
    "**Let op!** *(nu)*, **a**, **b**.": ("<em>(nu)</em>", "Let op! (nu), a, b."), "<b>dik</b> <i>s</i>": ("<strong>dik</strong> <em>s</em>", "dik s"),
    "\\*niet\\*": ("*niet*", "*niet*"), "😀 _hoi_ 😀": ("<em>hoi</em>", "😀 hoi 😀"),
    "**https://a.nl/b_c_d** ok": ("<strong>https://a.nl/b_c_d</strong>", "https://a.nl/b_c_d ok"),
    "# Kop\ngewoon\nnog": ("<strong>Kop</strong><wbr></span>gewoon<br>nog", "Kop\ngewoon\nnog"), "> citaat": (">citaat<wbr></span>", "citaat"),
    "- een\n- **twee**": ("<strong>twee</strong>", "• een\n• twee"), "Mee:\n- een\nTot zo": ("Mee:<span", "Mee:\n• een\nTot zo"), "1. a\n2. b": (">2.</span><span style=\"min-width:0\">b", "1. a\n2. b"),
    "- [ ] nog\n- [x] klaar": ("☑", "☐ nog\n☑ klaar"), "a\n---\nb": ("height:", "a\nb"),
}
SAME = ["2*3*4 = 24", "snake_case_naam", "een * los * sterretje", "5 - 3 = 2", "** niet **", "_", "**", "***", "`", "~ ongeveer 5 ~", "Taart & koffie", "Tim's \"feest\"",
        "#1 van de avond", "¯\\_(ツ)_/¯"[:0] + "*_*", "3 > 2", "+ 3 erbij", "1. alleen", "10% korting!", "élève_é_à", "`a*b*c`", "typ `**dik**` voor dik", "[site](https://feestdisplay.nl/x_y_z) hier", "kijk https://a.nl/_b_c_. ok", "![x](https://e.nl/a.png)"]
EVIL = ["<script>alert(1)</script>", "[x](javascript:alert(1))", '[a"b](https://e.nl/"onmouseover=alert(1))', "<img src=x onerror=alert(1)>", "**<img src=x onerror=alert(1)>**",
        "`<svg onload=alert(1)>`", 'https://e.nl/"onclick=alert(1)', "https://e.nl/<b>x</b>", "![x](https://e.nl/a.png)", "\ue0000\ue001", "[`x`](https://e.nl/`y`)", "[https://a.nl](https://b.nl)"]
ALLOWED = re.compile(r'</?(?:strong|em|del|u|w?br|span)(?: (?:class|style)="[^"<>]*")*>')

for t, (_, words) in MARKS.items():
    assert sp_rules.plain(t) == words, (t, sp_rules.plain(t))
for t in SAME:
    assert sp_rules.plain(t) == t, (t, sp_rules.plain(t))
print("ok  kale tekst in de Hub")

assert sp_party.clean_lines("- een\r\n\n-  twee \x00\n3\n4\n5\n6", 80) == "- een\n- twee\n3\n4\n5" and len(sp_party.clean_lines("a" * 200, 80)) == 80
print("ok  regels blijven staan, hooguit vijf")

if shutil.which("node"):
    every = list(MARKS) + SAME + EVIL
    js = "const I=require(process.argv[1]);const t=JSON.parse(require('fs').readFileSync(0));console.log(JSON.stringify(t.map(x=>[I.rich(x),I.plain(x)])))"
    out = json.loads(subprocess.run(["node", "-e", js, str(ROOT / "web/icons.js")], input=json.dumps(every), capture_output=True, text=True, check=True).stdout)
    got = dict(zip(every, out))
    for t, (html, words) in MARKS.items():
        assert html in got[t][0] and got[t][1] == words, (t, got[t])
    for t in SAME:
        assert "<" not in got[t][0] and got[t][1] == t, (t, got[t])
    for t in every:
        left = ALLOWED.sub("", got[t][0])
        assert "<" not in left and "\ue000" not in left, (t, got[t][0])
        opened = re.findall(r"<(/?)(strong|em|del|u|span)\b", got[t][0])
        stack = []
        for close, tag in opened:
            assert not close or (stack and stack.pop() == tag), (t, got[t][0])
            if not close:
                stack.append(tag)
        assert not stack, (t, got[t][0])
        assert "href" not in re.sub(r">[^<]*<", "><", f">{got[t][0]}<") and "src" not in "".join(re.findall(r"<[^>]*>", got[t][0])), t
        assert sp_rules.plain(t) == got[t][1] or t in EVIL, (t, sp_rules.plain(t), got[t][1])
    print("ok  alle markdown, gewone tekst blijft gelijk, niets onveiligs")
