"""The Android app's notification sounds, made from the dashboard's own (web/sound.js), so they never drift apart.

    python3 tools/make_sounds.py        (needs Google Chrome; run it again after changing one of SOUNDS)
"""
import base64
import http.server
import json
import pathlib
import subprocess
import tempfile
import threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "android/hub/app/src/main/res/raw"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SOUNDS = {"hostreq": "verzoek", "hostmsg": "bericht", "hostgone": "scherm_weg", "hostdj": "dj", "alert": "dj_dringend"}

# Every sound is rendered offline, a second in (the limiter needs a moment), cut where it has died out and made as loud
# as a notification should be. 16 bit, mono.
PAGE = """<body><script>%s</script><script>
(async () => {
  const RATE = 44100, src = document.scripts[0].textContent, out = {};
  for (const name of %s) {
    let oc;
    const AC = function () {
      oc = new OfflineAudioContext(1, RATE * 4, RATE);
      Object.defineProperty(oc, "state", { get: () => "running" });
      Object.defineProperty(oc, "currentTime", { get: () => 1 });
      return oc;
    };
    const S = new Function("window", "addEventListener", "navigator", src + ";return Sound")({ AudioContext: AC }, () => {}, {});
    S.configure({ on: true, near: true });
    S.play(name);
    const all = (await oc.startRendering()).getChannelData(0).subarray(RATE);
    let peak = 0, end = 0;
    for (const x of all) peak = Math.max(peak, Math.abs(x));
    all.forEach((x, i) => { if (Math.abs(x) > peak * 0.004) end = i; });
    const pcm = new Int16Array(end);
    for (let i = 0; i < end; i++) pcm[i] = Math.round(all[i] / peak * 0.85 * 32767);
    const head = new DataView(new ArrayBuffer(44)), txt = (at, s) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
    txt(0, "RIFF"); head.setUint32(4, 36 + end * 2, true); txt(8, "WAVEfmt "); head.setUint32(16, 16, true);
    head.setUint16(20, 1, true); head.setUint16(22, 1, true); head.setUint32(24, RATE, true); head.setUint32(28, RATE * 2, true);
    head.setUint16(32, 2, true); head.setUint16(34, 16, true); txt(36, "data"); head.setUint32(40, end * 2, true);
    let bin = "";
    for (const b of [...new Uint8Array(head.buffer), ...new Uint8Array(pcm.buffer)]) bin += String.fromCharCode(b);
    out[name] = btoa(bin);
  }
  await fetch("/", { method: "POST", body: JSON.stringify(out) });
})();
</script></body>"""

got = {}
done = threading.Event()


class Page(http.server.BaseHTTPRequestHandler):
    """Gives Chrome the page and takes the sounds back: rendering takes real time, so Chrome can't just dump the page."""
    def do_GET(self):
        body = (PAGE % ((ROOT / "web/sound.js").read_text("utf-8"), json.dumps(list(SOUNDS)))).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        got.update(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self.send_response(204)
        self.end_headers()
        done.set()

    def log_message(self, *a):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Page)
threading.Thread(target=server.serve_forever, daemon=True).start()
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    chrome = subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={tmp}/chrome",
                               f"http://127.0.0.1:{server.server_port}/"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        if not done.wait(45):
            raise SystemExit("Chrome gave no sounds.")
    finally:
        chrome.terminate()
        chrome.wait(10)
OUT.mkdir(exist_ok=True)
for name, file in SOUNDS.items():
    raw = base64.b64decode(got[name])
    (OUT / f"{file}.wav").write_bytes(raw)
    print(f"{file}.wav  {(len(raw) - 44) / 88200:.2f} s  {len(raw) // 1024} KB")
