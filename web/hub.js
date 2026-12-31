// FeestDisplay Hub on a browser screen: notices, the break countdown, the guest Wi-Fi QR and "which screen
// is this?". The screen asks the hub every 2 s (GET /api/screen); the hub never needs to reach the screen.
// Where the hub is: ?hub=http://ip:8770, the address in ⚙, or this computer (the desktop app and the Pi run one).
"use strict";
const Hub = (() => {
  const POLL_MS = 2000;
  const VERSION = "web-5";   // web-4: plays the welcome show; web-5: the guest wifi large
  let timer = 0, offset = 0, last = null, fails = 0, status = "", res = "";
  let hubVersion = "";   // the Hub's version at the first answer
  let reveal = null;   // the Hub's "show what is new" switch, once it has answered
  const done = new Set();   // command ids already run, so a repeated answer never pauses or skips twice

  function screenId() {
    let id = store.get("screen_id");
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) {
      id = "w-" + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, "0")).join("");
      store.set("screen_id", id);
    }
    return id;
  }
  function kind() {
    const k = params.get("kind");
    if (["web", "pi", "ha", "tv"].includes(k)) return k;
    return HA.embedded() ? "ha" : "web";
  }
  function defaultName() {
    if (kind() === "tv" && window.SpotiPartyTV) { try { return window.SpotiPartyTV.deviceName() || "Android TV"; } catch {} }
    return { pi: "Raspberry Pi", ha: "Home Assistant", web: "PC", tv: "Android TV" }[kind()];
  }
  function name() { return params.get("name") || store.get("screen_name") || defaultName(); }

  let hubAt = "";   // where the Hub really is, when the desktop app passes everything on
  let moved = "";   // the desktop app found the Hub at another address, or the host picked another one there
  function base() {
    let u = moved || params.get("hub") || store.get("hub_url");
    // Opened from a hub (http://<hub>:8770/scherm/): that hub.
    if (!u && /^https?:$/.test(location.protocol) && location.pathname.startsWith("/scherm/")) u = location.origin;
    if (!u && /^(127\.0\.0\.1|localhost)$/.test(location.hostname)) u = "http://127.0.0.1:8770";
    if (!u) return "";
    if (!/^https?:\/\//.test(u)) u = "http://" + u;
    try { const x = new URL(u); if (!x.port && x.protocol === "http:") x.port = "8770"; return x.origin; } catch { return ""; }
  }

  /** The red "Hub niet verbonden" pill, with why; null hides it. */
  function hubDown(why) {
    const el = $("hubdown");
    el.hidden = why === null;
    if (why !== null) $("newpill").hidden = true;
    if (why !== null) el.querySelector("small").textContent = why;
  }

  /** Text that may change every frame: the browser lays the page out again even when the same text is written. */
  const zeg = (el, t) => { if (el.textContent !== String(t)) el.textContent = t; };

  // The light mode: the same screen with cheaper effects (body.lite). The host's choice for this screen; without one a tv
  // always has it, and another screen when it turns out to draw fewer than 24 frames a second three times in a row (kept
  // for a week: a wall tablet opens its dashboard often). The Home Assistant card can say it too (lite: true or false).
  const cardLite = { 1: true, 0: false }[params.get("lite")];
  let wantLite = null, slow = Date.now() - (+store.get("slow_at") || 0) < 7 * 864e5 ? 3 : 0;
  const chosen = () => wantLite ?? cardLite ?? (kind() === "tv" || null);
  function setLite() {
    const was = document.body.classList.contains("lite"), is = chosen() ?? slow >= 3;
    if (is === was) return;
    document.body.classList.toggle("lite", is);
    if (last && typeof shownArt !== "undefined" && shownArt) showArt(shownArt);   // the cover behind, for the new mode
  }
  setLite();
  function measure() {
    if (chosen() !== null || slow >= 3 || document.hidden) return;
    let n = 0, t0 = 0;
    const f = (t) => {
      if (document.hidden) return;
      t0 = t0 || t;
      if (t - t0 < 3000) { n++; requestAnimationFrame(f); return; }
      slow = n / (t - t0) * 1000 < 24 ? slow + 1 : 0;
      if (slow >= 3) store.set("slow_at", String(Date.now()));
      setLite();
    };
    requestAnimationFrame(f);
  }
  setInterval(measure, 20000);

  let polls = 0;
  async function poll() {
    if (location.port === "8769" && params.get("hub") && (polls++ % 5 === 4 || polls === 1)) {   // the desktop app knows where the Hub is now
      try { const a = await (await fetch("/hub-address", { cache: "no-store" })).json(); moved = a.hub || moved; hubAt = a.at || ""; } catch {}
    }
    const b = base();
    if (!b) { apply(null); status = ""; hubDown("Geen Hub-adres ingesteld: druk op S (of het tandwiel) en vul het in bij Hub."); return; }
    if (location.protocol === "https:" && b.startsWith("http:")) {
      status = "Deze pagina draait via https://, de Hub via http://: de browser blokkeert dat. Open FeestDisplay via http:// op je eigen netwerk.";
      hubDown("Open deze pagina via http:// op je eigen netwerk.");
      return;
    }
    const q = new URLSearchParams({ id: screenId(), name: name(), kind: kind(), v: VERSION,
      song: now ? `${now.title} – ${now.artist}` : "", ctl: Media.can() ? "1" : "0",
      playing: now && now.playing ? "1" : "0", res, c: document.body.classList.contains("nine") ? "8b3dff" : window.SP_COLOR || "", ph: photoErr,
      lite: document.body.classList.contains("lite") ? "1" : "0" });
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000), sent = Date.now();
      const r = await fetch(`${b}/api/screen?${q}`, { cache: "no-store", signal: ctl.signal });
      clearTimeout(t);
      if (r.status === 502) throw 0;   // the desktop app could not reach the Hub
      const got = Date.now(), d = await r.json();
      offset = d.now - (sent + got) / 2;   // the Hub's clock read halfway the round trip, not when the answer came in
      fails = 0;
      status = `Verbonden met ${d.hub} als “${d.name}”.`;
      hubDown(null);
      // The Hub was updated while this page stayed open: a screen that comes from the Hub itself (the Android TV app,
      // a browser on /scherm/) loads the new code, so new things like the welcome show work. Not in the middle of a show.
      if (d.hv) {
        if (!hubVersion) hubVersion = d.hv;
        else if (d.hv !== hubVersion && location.pathname.startsWith("/scherm") && b.includes(location.host)
                 && !document.getElementById("reveal")) { location.reload(); return; }
      }
      apply(d);
      runCommands(d.cmds || []);
    } catch {
      if (++fails >= 3) {
        apply(null);
        const where = (b === location.origin && hubAt) || b.replace(/^https?:\/\//, "");
        status = `Geen Hub gevonden op ${where}.`;
        hubDown(`${where} antwoordt niet. We zoeken door. Staat de Hub aan?`);
      }
    }
  }

  /** Play, pause, skip or the volume, sent from the dashboard (or by the break). The result goes back on the next poll. */
  async function runCommands(cmds) {
    for (const c of cmds) {
      if (!c || done.has(c.id)) continue;
      done.add(c.id);
      const why = Media.can() ? await Media.run(c.cmd) : "dit scherm kan de muziek niet bedienen.";
      res = `${c.id}:${why ? "err:" + why : "ok"}`;
    }
    if (done.size > 200) done.clear();
  }

  const NOTICE = { info: ["megaphone", "Mededeling"], party: ["party-popper", "Feest"], alert: ["triangle-alert", "Belangrijk"] };

  /** The song of the account the music comes from, as the Hub reports it: it goes before this screen's own source. */
  function applyMusic(m) {
    if (!m || !m.title) return;
    hubMusicUntil = Date.now() + 8000;
    lyricDelay = +m.lyric_delay || 0;
    document.body.classList.toggle("nolyrics", m.lyrics === false);   // the dashboard switched lyrics off
    document.body.classList.toggle("karaoke", m.karaoke === true);     // the dashboard switched karaoke on
    setNow({
      key: m.artist + "\n" + m.title + (m.lrc ? "\n" + m.lrc : ""), title: m.title, artist: m.artist || "", album: m.album || "",
      durationMs: m.duration || 0, positionMs: m.progress || 0,
      sampledAt: (m.progress_at || Date.now() + offset) - offset,   // the hub's clock to this screen's
      playing: !!m.playing, art: (m.art || "").replace(/^https:\/\/juicewrld\.io\/art\//, base() + "/api/cover?n="), lrc: m.lrc || "", site: m.device === "juicewrld.io",
    });
    // The next songs in the account's queue, as many as the dashboard says (0, 1, 3 or 5).
    const list = Array.isArray(m.upnext) ? m.upnext : m.next ? [{ title: m.next }] : [];
    const key = JSON.stringify(list);
    if (key !== nextKey) { nextKey = key; renderNext(list); }
  }

  let nextKey = "";

  /** Skip votes and the quiz, as the Hub reports them. */
  let party = null, quizKey = "";
  let clockLeft = null, answered = 0;   // the games' clock and how many answered, for the ticks, the pops and time's up
  /** A clock on the screen: ticks in the last five seconds, time's up at 0 (once per question). */
  function clockSound(left) {
    if (left === clockLeft) return;
    const was = clockLeft;
    clockLeft = left;
    if (was === null) return;   // just came up: no tick for where it starts
    if (left === 0) sound("timeup");
    else if (left <= 5) sound(left === 1 ? "tockLast" : "tock");
  }
  /** More guests answered: a pop (at most one per look, so twenty answers at once are not a burst). */
  function answerSound(n) {
    if (n > answered) sound("pop");
    answered = n;
  }
  // Sounds only for what happens while the screen is on: not for a bingo or a notice already there when it opens.
  let bronWas = "";   // the music source of the last answer
  let heard = false, soundTest = null, decorWas = null;
  const sound = name => { if (heard && typeof Sound !== "undefined") Sound.play(name); };
  const soundDo = (fn, ...a) => { if (heard && typeof Sound !== "undefined") Sound[fn](...a); };   // count, ladder
  let rulesN = -1, leaderWas = null, queuedKey = "", endKind = "", brkKey = "", pillKind = "", skipN = 0, brkLeft = 0;
  /** A guest's message in the pill above the lyrics; the vote card under the song; bingo in a pill under Hierna. */
  /** With the New Year decoration: how long until the new year, top centre. The Hub's clock counts, not this screen's. */
  let yc = null, ycTimer = 0, ycMin = 0, ycPijl = false;
  // The fireplace behind the music (haard.js) burns and crackles only while a song plays; a few seconds of silence, between
  // two songs or while the host skips, don't put it out.
  /** The update show or the welcome show plays, or is about to: nothing else then draws on the screen. */
  const showing = () => document.body.classList.contains("straks") || !!document.querySelector("#reveal, #omslag");
  let fireSays = null, fireNine = false, firePlayed = -1e9, fireBurns = false;
  function hearth(news) {
    if (now && now.playing) firePlayed = performance.now();
    const burns = !!fireSays && !showing() && performance.now() - firePlayed < 4000;
    if (!news && burns === fireBurns) return;
    fireBurns = burns;
    if (typeof Haard !== "undefined") Haard.set(burns ? fireSays : null, fireNine);
    // Not through a quiz: there you listen to the song.
    if (typeof Sound !== "undefined") Sound.hearth(burns && !!fireSays.sound && !document.body.classList.contains("quiz"));
  }
  setInterval(hearth, 300);
  function yearclock(y) {
    if (!y) yc = null;
    else {
      const off = y.now - Date.now();   // the answer travelled a moment, so the highest one seen is the best; a big step is a clock set right
      yc = { at: y.at, year: y.year, off: yc && Math.abs(off - yc.off) < 2000 ? Math.max(off, yc.off) : off };
    }
    ycTick();
  }
  function ycTick() {
    clearTimeout(ycTimer);
    const el = $("yearclock"), ms = yc ? yc.at - Date.now() - yc.off : 0, left = Math.ceil(ms / 1000);
    el.hidden = left <= 0;
    if (left <= 0) return;
    ycTimer = setTimeout(ycTick, ms - (left - 1) * 1000 + 15);   // right on the next second
    // From the announcement at half past eleven a small clock sounds every minute, until at two minutes the big one starts to grow.
    if (left % 60 === 0 && left > 120 && left < 1800 && left !== ycMin && !yc.demo && !document.hidden && typeof Sound !== "undefined") {
      const n = left / 60; ycMin = left; if (!(ycPijl && n === 15)) Sound.maker("minute", n);   // at a quarter to, the big call has its own sound
      // Every five minutes the island says it for a moment (glas.js); at 15 and 5 it already does, with the call to put fireworks ready.
      if (n % 5 === 0 && !(ycPijl && (n === 15 || n === 5))) document.body.dataset.minuut = JSON.stringify({ n });
    }
    if (left % 60 === 49 || left <= 120) delete document.body.dataset.minuut;   // not shown by then: too late
    const days = Math.floor(left / 86400);   // days as long as there are any; the last 24 hours count down in hours, minutes and seconds
    const parts = days ? [[days, days === 1 ? "dag" : "dagen"]] : [[Math.floor(left / 3600), "uur"], [Math.floor(left / 60) % 60, "min"], [left % 60, "sec"]];
    while (parts.length > 1 && !parts[0][0]) parts.shift();   // no "0 uur" in the last hour
    el.classList.toggle("dagen", !!days);
    const t = el.querySelector(".t"), title = "Nieuwjaar over", small = el.querySelector("small");
    if (small.textContent !== title) small.textContent = title;
    if (t.children.length !== parts.length) t.innerHTML = parts.map(() => `<div class="u"><b></b><span></span></div>`).join("");   // the last one: the seconds, see index.html
    el.style.setProperty("--run", (60 - left % 60) % 60 / 60);   // the line underneath: how far this minute is
    const still = document.body.classList.contains("lite");
    parts.forEach(([n, unit], i) => {
      const b = t.children[i].firstChild, s = String(n);   // 2 dagen 11 uur 9 min 5 sec
      if (t.children[i].lastChild.textContent !== unit) t.children[i].lastChild.textContent = unit;   // before the return: from 1 sec to 1 dag the figure stays the same
      if (b.dataset.n === s) return;
      const was = b.dataset.n || "";
      b.dataset.n = s;
      if (was.length !== s.length) b.innerHTML = [...s].map(c => `<i><u>${c}</u></i>`).join("");
      else [...s].forEach((c, k) => {   // only the figures that change roll on: the old one up and out, the new one in from below
        if (c !== was[k]) b.children[k].innerHTML = still ? `<u>${c}</u>` : `<u class="out">${was[k]}</u><u class="in">${c}</u>`;
      });
    });
  }

  let shoutId = "";
  const rol = lv => Icon.rollen(lv);   // see sp_hosts.stars
  function applyGames(p) {
    const m = p && p.msg, sh = $("shout");
    if (!m) { sh.hidden = true; shoutId = ""; }
    else if (m.id !== shoutId) {
      shoutId = m.id;
      sound("swoosh");
      sh.querySelector("b").textContent = m.name + (m.text && !m.photo && !m.co ? ":" : "");   // with a photo the name stands above the words
      if (m.co) sh.querySelector("b").insertAdjacentHTML("beforeend", rol(m.co));
      sh.querySelector(".say > span").innerHTML = Icon.rich(m.text);
      // A photo with it: the pill grows into a card with the photo (from the Hub, like everything else here).
      const img = sh.querySelector("img");
      sh.classList.toggle("withphoto", !!m.photo);
      img.hidden = !m.photo;
      img.src = m.photo && /^[0-9a-f]{16}$/.test(m.photo) ? `${base()}/foto/${m.photo}.jpg` : "";
      // The photo card stands centred just above the QR code (the last card in the corner): its size for the CSS.
      const qr = [...document.querySelectorAll("#corner .qrcard:not([hidden])")].pop();
      $("stage").style.setProperty("--qrw", (qr ? qr.offsetWidth : 0) + "px");
      $("stage").style.setProperty("--qrh", (qr ? qr.offsetHeight : 0) + "px");
      sh.hidden = false;
      sh.style.animation = "none"; void sh.offsetWidth; sh.style.animation = "";
      // The host's name pops into the photo and keeps glowing softly while the message stands.
      const b = sh.querySelector("b");
      if (Motion) {
        Motion.killTweensOf(b); Motion.set(b, { clearProps: "all" });
        if (m.host) {
          Motion.timeline({ delay: .45 })
            .fromTo(b, { scale: 0, rotation: -8, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: .8, ease: "back.out(2.4)" });
          if (!document.body.classList.contains("lite")) Motion   // the glow is drawn again for every frame
            .fromTo(b, { boxShadow: "0 0 0px 0px rgba(0,0,0,0)" },   // GSAP tweens plain numbers: the cover colour as rgb, the size in px
              { boxShadow: `0 0 ${b.offsetHeight * .9}px ${b.offsetHeight * .08}px ${getComputedStyle(b).color}`,
                duration: 1.1, ease: "sine.inOut", delay: 1.25, repeat: 7, yoyo: true });
        }
      }
    }
    if (m) {
      const q = [...$("shout").querySelectorAll("em")].find(e => !e.closest(".say > span")), n = +m.queue || 0, was = q.hidden ? null : +q.dataset.n;
      q.hidden = !n;
      q.dataset.n = n;
      if (n) countTo(q, was, n, v => `nog ${v} in de wachtrij`);
    }
    const n = p && p.next, nv = $("nextvote");
    // While guests vote, the card takes Hierna's place; once the song is chosen, Hierna comes back (with the winner).
    // Only with the QR code on the screen: that is where you vote.
    const voting = !!n && !n.closed && (n.queued === null || n.queued === undefined) && !$("jam").hidden &&
      !document.body.classList.contains("clean");
    nv.hidden = !voting;
    if (n) {
      const total = n.options.reduce((a, o) => a + o.votes, 0), done = n.queued !== null && n.queued !== undefined;
      nv.classList.toggle("done", done);
      nv.querySelector("em").textContent = done ? "Dit komt hierna" : "Stem het volgende nummer";
      // The rows stay while the same songs are up, so a new vote slides and counts instead of jumping.
      const ol = nv.querySelector("ol"), key = n.id + n.options.map(o => o.title).join("|"), most = Math.max(...n.options.map(o => o.votes));
      if (ol.dataset.key !== key) {
        ol.dataset.key = key;
        ol.replaceChildren(...n.options.map((o, i) => {
          const li = document.createElement("li");
          li.innerHTML = `<span class="fill"></span><span class="l">${"ABC"[i] || i + 1}</span><span class="t"><b></b><i></i></span><span class="n">0</span>`;
          li.querySelector(".t b").textContent = o.title;
          li.querySelector(".t i").textContent = o.artist || "";
          if (/^(https:|data:image)/.test(o.art || "")) {
            const im = new Image();
            im.alt = "";
            im.onload = () => li.querySelector(".l").replaceChildren(im);   // no cover: the letter stays
            im.src = o.art;
          }
          return li;
        }));
      }
      [...ol.children].forEach((li, i) => {
        const o = n.options[i], c = li.querySelector(".n");
        li.className = (i === n.queued ? "win" : "") + (o.votes && o.votes === most ? " top" : "");
        li.style.setProperty("--v", most ? o.votes / most : 0);   // the one that is ahead stands out
        li.querySelector(".fill").style.width = `${total ? o.votes / total * 100 : 0}%`;
        if (c.textContent !== String(o.votes)) { c.textContent = o.votes; c.classList.remove("plus"); void c.offsetWidth; c.classList.add("plus"); }
      });
    }
    $("song").classList.toggle("voting", voting);
    const qk = n && n.queued !== null && n.queued !== undefined ? n.options.map(o => o.title).join("|") : "";
    if (qk && qk !== queuedKey && !document.body.classList.contains("clean")) sound("yes");   // the guests chose
    queuedKey = qk;
    const nr = p && p.rules ? p.rules.length : 0;
    if (rulesN >= 0 && nr > rulesN) sound("rule");
    rulesN = nr;
    const ld = p ? p.leader || "" : null;
    if (leaderWas && ld && ld !== leaderWas) sound("leader");   // not for the very first points of the evening
    if (ld !== null) leaderWas = ld;
    const b = p && p.bingo, bc = $("bingo");
    bc.hidden = !b;
    if (b) { bc.covers = b.covers || []; bc.dispatchEvent(new Event("covers")); }
    if (b) bc.querySelector(".stat").textContent =
      `${b.played} ${b.played === 1 ? "nummer" : "nummers"}\u00a0· ${b.players} ${b.players === 1 ? "speler" : "spelers"}` +
      (b.winners ? ` · ${b.winners}× bingo` : "");
    // Raad het jaar: while guests guess, a pill like bingo's (the song stays in view: the year is the question).
    const rl = p && p.rules, rc = $("rules");
    rc.hidden = !(rl && rl.length);
    if (!rc.hidden) {
      const t = rl.map(r => Icon.rich(r.text)).join(" · "), st = rc.querySelector(".stat");
      if (st.dataset.key !== t) { st.dataset.key = t; st.innerHTML = t; }
    }
    const y = p && p.year, yc = $("yeargame");
    yc.hidden = !(y && y.phase === "guess");
    if (!yc.hidden) yc.querySelector(".stat").textContent = y.n ? `${y.n} ${y.n === 1 ? "gast raadt" : "gasten raden"}` : "raad op je telefoon";
  }


  /** Tekenen en raden: the drawing, live. The Hub keeps a log of strokes; while someone draws the screen asks for what
   *  is new about three times a second. The guest page draws the same log (hub/guest.html: Draw): same pens there. */
  const Ink = (() => {
    const COLORS = ["#1b1f1c", "#d93a32", "#f08a24", "#f3c623", "#3f9b52", "#2f7fd0", "#7b4fb8", "#8a5a34", "#f6f7f2", "#5d6460", "#b4bab5", "#8c1d2f", "#f58b7c", "#f49ac1", "#e2388f", "#f3c9a5", "#d9b98a", "#fae68a", "#a4cf3a", "#1f5c37", "#27b0a6", "#8ccdf0", "#1f3a7d", "#bca0e4"], WIDTHS = [6, 14, 34];
    let id = "", n = 0, strokes = [], canvas = null, timer = 0;
    function line(s, from = 0) {
      const g = canvas.getContext("2d");
      g.globalCompositeOperation = s.c === 8 ? "destination-out" : "source-over";   // the eraser takes ink away, the paper stays
      g.strokeStyle = COLORS[s.c]; g.lineWidth = WIDTHS[s.w]; g.lineCap = g.lineJoin = "round";
      g.beginPath();
      g.moveTo(s.p[from], s.p[from + 1]);
      for (let i = from; i < s.p.length; i += 2) g.lineTo(s.p[i], s.p[i + 1]);
      g.stroke();
    }
    function all() { if (canvas) { canvas.getContext("2d").clearRect(0, 0, 1000, 750); strokes.forEach(s => line(s)); } }
    function take([k, ...v]) {
      const s = strokes[strokes.length - 1];
      if (k === "s") { strokes.push({ c: v[0], w: v[1], p: v.slice(2) }); if (canvas) line(strokes[strokes.length - 1]); }
      else if (k === "p" && s) { const from = s.p.length - 2; s.p.push(...v); if (canvas) line(s, from); }
      else if (k === "u") { strokes.pop(); all(); }
      else if (k === "c") { strokes = []; all(); }
    }
    async function look() {
      clearTimeout(timer);
      const mine = id, t = party && party.tek;
      if (!mine || !t || t.id !== mine) { id = ""; return; }
      try {
        const ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), 4000);
        const d = await (await fetch(`${base()}/api/ink?id=${mine}&from=${n}`, { cache: "no-store", signal: ctl.signal })).json();
        clearTimeout(stop);
        if (id !== mine) return;
        if (d.id === mine) { if (n && d.ink.length) window.__pen?.(d.ink.length); d.ink.forEach(take); n = d.n; }
      } catch { /* the Hub is away for a moment: the same part comes next time */ }
      const now = party && party.tek;
      // Until the Hub says it is over, and then until this screen has all of it.
      if (id === mine && now && (now.phase !== "done" || n < now.ink)) { clearTimeout(timer); timer = setTimeout(look, 350); }
    }
    return {
      paper(t) {   // the canvas for this turn, with what is drawn so far
        if (t.id !== id) { id = t.id; n = 0; strokes = []; }
        canvas = document.createElement("canvas");
        canvas.className = "paper"; canvas.width = 1000; canvas.height = 750;
        all();
        look();
        return canvas;
      },
    };
  })();

  const art = {};   // the sleigh and the rocket, for the reveal show too
  /** The Pakjesrace (only with Christmas, hub/sp_race.py): a lane with a sleigh for everyone. While it runs the screen asks the Hub about three times a second how far everyone is. */
  const Race = (() => {
    const COLORS = ["#e5484d", "#46a758", "#3b9eff", "#ffc53d", "#ab6bff", "#ff8b3e", "#ff6fb5", "#2ec4b6"];
    const DEER = art.deer = themaDeer;
    const SLEIGH = art.sleigh = c => `<svg viewBox="0 0 190 80"><g class="puff" fill="#fff"><circle cx="4" cy="66" r="6"/><circle cx="-8" cy="60" r="4"/><circle cx="-16" cy="68" r="3"/></g>
      <path d="M10 68h84c12 0 17-6 17-15" fill="none" stroke="#8a5a34" stroke-width="5" stroke-linecap="round"/><path d="M30 55v12M80 55v12" stroke="#8a5a34" stroke-width="5"/>
      <rect x="24" y="10" width="24" height="29" rx="3" fill="#fff" stroke="#9fb3c4" stroke-width="1.5"/><path d="M36 10v29M24 22h24" stroke="${c}" stroke-width="5"/>
      <rect x="49" y="18" width="22" height="21" rx="3" fill="#ffd75e"/><path d="M60 18v21" stroke="#c8323a" stroke-width="5"/><path d="M60 17c-9-11-13 0 0 0c13 0 9-11 0 0" fill="none" stroke="#c8323a" stroke-width="3"/>
      <path d="M9 23c-5 20 4 34 20 34h54c15 0 21-10 19-27c-11 3-11 10-21 10H35c-13 0-10-17-26-17z" fill="${c}"/><path d="M8 24c8 0 9 6 12 10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M26 48h56" stroke="#ffffff80" stroke-width="4" stroke-linecap="round"/>
      <path d="M102 38L138 42" stroke="#5b3a21" stroke-width="2.5"/>
      ${DEER("#ff3b30")}</svg>`;
    let d = null, box = null, asked = 0, timer = 0, places = new Set(), count = "", trot = 0;
    function draw() {
      const lanes = box.querySelector(".lanes"), key = d.runners.map(r => r[0]).join("\n");
      if (lanes.dataset.key !== key) {   // someone joined at the start line
        lanes.dataset.key = key;
        lanes.style.setProperty("--n", Math.max(4, d.runners.length));
        lanes.innerHTML = `<div class="wood"><b>Finish</b></div>` + d.runners.map((_, i) => `<div class="lane"><b></b><div class="track"><div class="run">${SLEIGH(COLORS[i % 8])}</div></div><em></em></div>`).join("");
        d.runners.forEach(([name], i) => { lanes.children[i + 1].firstChild.textContent = name; });
      }
      d.runners.forEach(([, n, place], i) => {
        const l = lanes.children[i + 1];   // the wood comes first
        l.querySelector(".run").style.transform = `translateX(${n / d.goal * 100}%)`;
        l.classList.toggle("moving", d.phase === "run" && n > 0 && !place);
        if (d.phase !== "run" || !place || places.has(i)) return;
        places.add(i);
        l.classList.add("in");
        l.lastChild.textContent = place;
        sound("racein");
      });
    }
    async function look() {
      clearTimeout(asked);
      const id = d && d.id;
      if (!id || !box.isConnected) return stop();
      try {
        const ctl = new AbortController(), late = setTimeout(() => ctl.abort(), 3000);
        const got = await (await fetch(`${base()}/api/race`, { cache: "no-store", signal: ctl.signal })).json();
        clearTimeout(late);
        if (!d || d.id !== id) return;
        if (got.id !== id || got.phase === "done") return;   // the result comes with the screen's own look
        d = got;
        draw();
      } catch { /* the Hub is away for a moment */ }
      if (d && d.id === id) { clearTimeout(asked); asked = setTimeout(look, 350); }
    }
    /** Ten times a second: the count at the start line, and the clock. The Hub's clock counts, so all screens go together. */
    function clock() {
      if (!d || !box.isConnected) return stop();
      const now = Date.now() + offset, go = Math.ceil((d.go - now) / 1000), left = Math.max(0, Math.ceil((d.until - now) / 1000));
      const big = go > 3 ? "" : go > 0 ? String(go) : now - d.go < 900 ? "Go!" : "";
      if (big !== count) {
        count = big;
        const c = box.querySelector(".count");
        c.textContent = big;
        c.style.animation = "none"; void c.offsetWidth; c.style.animation = "";
        if (big) sound(big === "Go!" ? "racego" : big === "1" ? "tockLast" : "tock");
      }
      zeg(box.querySelector(".left"), go > 0 ? "" : left);
      zeg(box.querySelector(".hint"), go > 0 ? `Meedoen? Scan de QR-code. Start over ${go}` : "Tik zo snel je kunt!");
      if (go > 0) return;
      clockSound(left);
      // Hooves and bells as long as someone runs, quicker towards the end.
      if (Date.now() >= trot && now - d.go > 900 && box.querySelector(".moving")) { trot = Date.now() + (left > 10 ? 640 : 520); sound("racetrot"); }
    }
    function stop() { clearTimeout(asked); clearInterval(timer); d = null; }
    return {
      /** The card with the lanes. */
      card(r) {
        stop();
        d = r; places = new Set(); count = "";
        box = document.createElement("div");
        box.className = "race";
        box.innerHTML = `<div class="racetop"><span class="hint"></span><span class="left"></span></div><div class="lanes"></div><div class="count"></div>`;
        setTimeout(() => { if (d) { draw(); clock(); look(); timer = setInterval(clock, 100); } }, 0);   // once it stands in the page
        return box;
      },
    };
  })();

  /** Vuurpijl op scherp (only with New Year, hub/sp_pijl.py): a rocket climbs with the points until it goes off. The Hub
   *  says when just before, so every screen has the bang at the same moment. */
  const Pijl = (() => {
    const ROCKET = art.rocket = `<svg viewBox="0 0 60 200"><path d="M30 90v106" stroke="#a9794a" stroke-width="5" stroke-linecap="round"/><path class="fire" d="M20 112c-3 18 6 24 10 44c4-20 13-26 10-44z" fill="#ffb02e"/><path class="fire" d="M25 112c-1 10 3 14 5 26c2-12 6-16 5-26z" fill="#fff6d0"/>
      <rect x="15" y="42" width="30" height="70" rx="4" fill="#c8323a"/><path d="M15 60l30-14v12L15 72zM15 88l30-14v12l-30 14z" fill="#ffd75e"/><path d="M30 4L50 44H10z" fill="#ffd75e"/><path d="M30 4l6 40H10z" fill="#ffe9a3"/></svg>`;
    const TOWN = `<svg viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 60V38h22V26l12-10 12 10v12h20V22h26v14h16V30l14-20 14 20v10h24V24h30v16h18V18h20v18h22V28l13-11 13 11v10h26V20h28v18h20V30h24v8H400V60z" fill="#0b1422"/>
      <path d="M28 30h4v5h-4zM72 28h5v5h-5zM82 28h5v5h-5zM120 34h5v5h-5zM166 30h5v5h-5zM178 30h5v5h-5zM212 24h5v5h-5zM250 32h5v5h-5zM300 26h5v5h-5zM312 34h5v5h-5zM350 36h5v5h-5z" fill="#ffd98a"/></svg>`;
    const COLORS = ["#ffd75e", "#ff6b5e", "#ffffff", "#8ad6ff", "#ff9be0"], PURPLE = ["#b47bff", "#7c4dff", "#ffffff", "#d9c2ff", "#e05cff"];
    const nine = () => document.body.classList.contains("nine");   // the 999-stand: purple sparks
    let d = null, box = null, asked = 0, frame = 0, bits = [], stars = [], shown = 0, beat = 0, count = "", up = false, gone = false, trail = 0;
    const points = t => Math.max(1, Math.min(100, Math.floor(100 * Math.pow(Math.max(0, t) / 20, 1.5))));   // the Hub's own sum
    function list() {
      const l = box.querySelector(".safe");
      const now = Date.now() + offset, left = d.n - d.won.length;
      box.querySelector(".in").textContent = now < d.go ? `${d.n} ${d.n === 1 ? "gast doet" : "gasten doen"} mee`
        : d.boom && now >= d.boom ? (left ? `${left} te laat` : "Iedereen op tijd") : `Nog ${left} in de lucht`;
      if (d.won.length === shown) return;
      if (d.won.length > shown) sound("pop");
      shown = d.won.length;
      l.replaceChildren(...d.won.slice(0, 7).map(([name, pts]) => {   // the most points first
        const li = document.createElement("li"), s = document.createElement("span"), b = document.createElement("b");
        s.textContent = name; b.textContent = `+${pts}`;
        li.append(s, b);
        return li;
      }));
    }
    async function look() {
      clearTimeout(asked);
      const id = d && d.id;
      if (!id || !box.isConnected) return stop();
      try {
        const ctl = new AbortController(), late = setTimeout(() => ctl.abort(), 3000);
        const got = await (await fetch(`${base()}/api/pijl`, { cache: "no-store", signal: ctl.signal })).json();
        clearTimeout(late);
        if (!d || d.id !== id) return;
        if (got.id === id && got.phase !== "done") { d = got; list(); }
      } catch { /* the Hub is away for a moment */ }
      if (d && d.id === id) { clearTimeout(asked); asked = setTimeout(look, 300); }
    }
    function burst(x, y, w) {
      const n = document.body.classList.contains("lite") ? 60 : 190;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, v = (i % 3 ? .75 + Math.random() * .25 : Math.random() * .6) * w * .34;
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: w * (.0022 + Math.random() * .0022), t: 0, len: 1.2 + Math.random() * .9, c: (nine() ? PURPLE : COLORS)[i % COLORS.length], g: w * .12 });
      }
    }
    let last = 0;
    function draw(at) {
      if (!d || !box.isConnected) return stop();
      frame = requestAnimationFrame(draw);
      if (document.body.classList.contains("lite") && at - last < (Date.now() + offset < d.go ? 90 : 30)) return;   // half the pictures, and few while it waits: nothing moves yet
      const dt = Math.min(.05, (at - last) / 1000 || 0), now = Date.now() + offset, t = (now - d.go) / 1000, cv = box.querySelector("canvas"), g = cv.getContext("2d");
      last = at;
      const W = cv.width, H = cv.height, sky = box.querySelector(".sky"), body = box.querySelector(".pijl-rocket"), big = box.querySelector(".pts"), lite = document.body.classList.contains("lite");
      const boom = d.boom && now >= d.boom, flying = t >= 0 && !boom, speed = flying ? Math.min(1, t / 6) : 0;
      // The start line's count, then the points.
      const go = Math.ceil(-t), say = t < 0 ? String(go) : boom ? "Boem!" : String(points(t));
      if (say !== count) {
        count = say; big.textContent = say;
        if (t < 0 && go <= 3) sound(go === 1 ? "tockLast" : "tock");
      }
      big.classList.toggle("wait", t < 0);
      big.classList.toggle("bang", !!boom);
      zeg(box.querySelector(".hint"), t < 0 ? "Meedoen? Scan de QR-code" : boom ? "" : "Druk op Stop voordat hij knalt!");
      if (flying && !up) { up = true; soundDo("rocket", 2.4, 1); beat = now + 700; }
      if (flying && now >= beat) { const k = Math.min(1, t / 20); beat = now + 620 - 380 * k; soundDo("climb", k); }
      // It climbs quickly to its place, and then the sky moves past.
      const y = .1 + .5 * (1 - Math.exp(-Math.max(0, t) / 3)), shake = flying ? Math.min(1, t / 16) : 0;
      const x = .5 + (flying ? Math.sin(t * 9) * .003 + (Math.random() - .5) * .008 * shake : 0);
      body.style.transform = `translate(${(x - .5) * W / (cv.width / sky.clientWidth)}px, ${-y * sky.clientHeight}px)`;
      body.classList.toggle("lit", flying);
      box.querySelector(".town").style.transform = `translateY(${Math.min(130, Math.max(0, t) * 22)}%)`;
      g.clearRect(0, 0, W, H);
      g.fillStyle = "#fff";
      for (const s of stars) {
        s.y = (s.y + speed * dt * s.z * .55) % 1;
        g.globalAlpha = .25 + s.z * .6;
        g.fillRect(s.x * W, s.y * H, s.z * 3, s.z * 3 * (1 + speed * (lite ? 0 : 5)));
      }
      const rx = x * W, tail = H - y * H - H * .02;
      if (flying && (!lite || ++trail % 3 === 0)) for (let i = 0; i < (lite ? 1 : 3); i++)
        bits.push({ x: rx + (Math.random() - .5) * W * .006, y: tail, vx: (Math.random() - .5) * W * .05, vy: H * (.35 + Math.random() * .3), r: W * .0022, t: 0, len: .5 + Math.random() * .4, c: nine() ? i % 2 ? "#d9c2ff" : "#a066ff" : i % 2 ? "#ffd75e" : "#ff8b3e", g: 0 });
      if (boom && !gone) {
        gone = true;
        body.style.opacity = 0;
        list();
        if (now - d.boom < 1500) { burst(rx, tail - H * .16, W); soundDo("shell", 1); setTimeout(() => soundDo("shell", .7), 180); sky.classList.add("boom"); }
      }
      bits = bits.filter(b => (b.t += dt) < b.len);
      for (const b of bits) {
        b.vx *= 1 - 1.6 * dt * (b.g ? 1 : 0); b.vy = b.vy * (1 - 1.6 * dt * (b.g ? 1 : 0)) + b.g * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        g.globalAlpha = 1 - b.t / b.len; g.fillStyle = b.c;
        g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.3); g.fill();
      }
      g.globalAlpha = 1;
    }
    function stop() { clearTimeout(asked); cancelAnimationFrame(frame); d = null; }
    return {
      card(p) {
        stop();
        d = p; bits = []; shown = 0; count = ""; up = gone = false; last = 0;
        if (Date.now() + offset >= d.go) up = true;   // the screen came in halfway: no launch
        stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7 }));
        box = document.createElement("div");
        box.className = "pijl";
        box.innerHTML = `<div class="sky"><canvas></canvas><div class="town">${TOWN}</div><div class="pijl-rocket">${ROCKET}</div><div class="pts"></div><div class="hint"></div><div class="in"></div><ul class="safe"></ul></div>`;
        setTimeout(() => {
          if (!d) return;
          const c = box.querySelector("canvas");
          c.width = Math.min(document.body.classList.contains("lite") ? 640 : 1280, c.clientWidth); c.height = Math.round(c.width * c.clientHeight / Math.max(1, c.clientWidth));
          list(); look(); frame = requestAnimationFrame(draw);
        }, 0);
        return box;
      },
    };
  })();

  /** What fills the screen: the quiz first, then a bingo, then the winner of the evening. */
  function overlay(p) {
    if (!p) return null;
    if (p.quiz) return p.quiz;
    if (p.year && p.year.phase === "reveal") return { ...p.year, phase: "year", top: p.year.best };   // 8 s, then the buzzer
    if (p.buzz) return { ...p.buzz, phase: "buzz-" + p.buzz.phase, id: p.buzz.id + p.buzz.name };
    if (p.rad) return { ...p.rad, phase: "rad-" + p.rad.phase };
    if (p.wod) return { ...p.wod, phase: "wod-" + p.wod.phase };
    if (p.tek) return { ...p.tek, phase: "tek-" + p.tek.phase };
    if (p.race) return { ...p.race, phase: p.race.phase === "done" ? "race-done" : "race-run" };
    if (p.pijl) return { ...p.pijl, phase: p.pijl.phase === "done" ? "pijl-done" : "pijl-fly" };
    if (p.nooit) return { ...p.nooit, phase: "nooit-" + p.nooit.phase };
    if (p.trivia) return { ...p.trivia, phase: "trivia-" + p.trivia.phase };
    if (p.bingo && p.bingo.show) return { phase: "bingo", id: "b" + p.bingo.show.name + p.bingo.show.rank, ...p.bingo.show };
    if (p.winner) return { phase: "winner", id: "w" + p.winner.until + (p.winner.kind || ""), ...p.winner };
    return null;
  }

  function applyParty(p) {
    applyGames(p);
    party = p || null;
    const call = party?.mile?.kind === "ready" && party.mile.n >= 15;   // half an hour and a quarter before midnight: across the whole screen (glas.js, oproep)
    document.body.dataset.oproep = call ? JSON.stringify(party.mile) : "";
    document.body.dataset.mile = party?.mile && !call ? JSON.stringify(party.mile) : "";   // ... and "50 nummers gedraaid"
    document.body.dataset.bar = party?.bar ? JSON.stringify(party.bar) : "";   // ... "Klaar voor Lars"
    document.body.dataset.ronde = party?.ronde ? JSON.stringify(party.ronde) : "";   // ... "Ronde 2 van 4" and "Laatste ronde" of the game the Automodus plays
    document.body.dataset.auto = party?.auto ? JSON.stringify(party.auto) : "";   // glas.js: "Automatische modus aan" (or "uit") in the island
    // A guest's request plays: "Aangevraagd door Lisa" under the artist, big with a sound when it starts.
    const rn = party && party.req_now, rb = $("reqby");
    rb.hidden = !rn;
    if (!rn) rb.dataset.id = "";
    else if (rb.dataset.id !== rn.id) {
      rb.dataset.id = rn.id;
      rb.querySelector("span").textContent = `Aangevraagd door ${rn.name}`;
      if (Date.now() + offset - rn.at < 20000) {   // it just started: not when the screen opens halfway through
        rb.classList.add("fresh");
        sound("request");
        setTimeout(() => rb.classList.remove("fresh"), 10000);
      }
    }
    const v = party && party.votes, vb = $("votes");
    vb.hidden = !v;
    if (v && v[0] > skipN && !document.body.classList.contains("clean")) soundDo("vote", v[0] / Math.max(1, v[1]));
    skipN = v ? v[0] : 0;   // back to 0 with every new song
    if (v) {
      const vs = vb.querySelector("span");
      countTo(vs, vs.dataset.n === undefined ? null : +vs.dataset.n, v[0], n => `${n}/${v[1]} willen overslaan`);
      vs.dataset.n = v[0];
      vb.querySelector(".meter > i").style.width = `${Math.min(100, v[0] / Math.max(1, v[1]) * 100)}%`;
    }
    const q = overlay(party), box = $("quiz");
    // The song stays hidden while guests guess it: the quiz, or the snelle ronde (also under the year's answer).
    document.body.classList.toggle("quiz", !!(q && q.phase === "guess" || party && party.buzz && party.buzz.phase !== "ok"));
    document.body.classList.toggle("reveal", !!(q && q.phase === "reveal"));
    box.hidden = !q;
    // A game on the screen: the guest page's code goes small, and loses its logo (plain scans better that small).
    if (document.body.classList.contains("gameon") !== !!q) {
      document.body.classList.toggle("gameon", !!q);
      const jc = document.querySelector("#jam canvas");
      if (jc && jc.dataset.qr) Qr.paint(jc, jc.dataset.qr, { logo: !q });
    }
    if (!q) { quizKey = ""; return; }
    const key = q.id + q.phase;
    if (key === quizKey) return;
    quizKey = key;
    if (q.phase === "bingo") sound("bingo");
    else if (q.phase === "winner") sound(q.kind === "stand" ? "roll" : "fanfare");
    else if (q.phase === "buzz-who") sound("buzz");
    else if (q.phase === "buzz-open") sound("go");
    else if (["guess", "buzz-wait", "nooit-ask", "trivia-ask", "wod-choose", "tek-choose", "pijl-fly"].includes(q.phase)) sound("question");
    else if (q.phase === "pijl-done") sound(q.won.length ? "yes" : "womp");
    else if (q.phase === "tek-draw") sound("go");
    else if (q.phase === "race-run") sound("raceline");
    else if (q.phase === "race-done") setTimeout(() => sound("racewin"), clockLeft === 0 ? 700 : 0);
    else if (q.phase === "tek-done") setTimeout(() => sound(q.n ? "yes" : "womp"), clockLeft === 0 ? 700 : 0);
    else if (["reveal", "year", "nooit-result", "trivia-result", "wod-truth", "wod-dare"].includes(q.phase))
      setTimeout(() => sound("reveal"), clockLeft === 0 ? 700 : 0);   // after time's up, not on top of it
    else if (q.phase === "wod-done") sound(q.ok ? "yes" : "womp");
    clockLeft = null; answered = q.n || 0;
    const card = box.querySelector(".card");
    card.replaceChildren();
    card.classList.toggle("tek", q.phase === "tek-draw" || q.phase === "tek-done");
    card.classList.toggle("racing", q.phase === "race-run" || q.phase === "pijl-fly");
    card.classList.toggle("over", q.phase === "tek-done");
    const add = (cls, text, icon) => {
      const e = document.createElement("div");
      e.className = cls;
      if (icon) e.innerHTML = Icon.svg(icon);
      e.append(text);
      card.append(e);
    };
    /** The same with the host's or a guest's own words: **bold** and *italic* work. */
    const addRich = (cls, text, icon) => {
      add(cls, "", icon);
      const s = document.createElement("span");
      s.innerHTML = Icon.rich(text);
      card.lastElementChild.append(s);
    };
    if (q.phase === "guess") {
      add("q", "Raad het nummer", "mic-vocal");
      add("clock", "");
      add("sub", "Scan de QR-code en raad op je telefoon", "scan-line");
      add("sub right", "");
    } else if (q.phase.startsWith("buzz-")) {
      // Snelle ronde: the title and cover stay hidden until someone says it right (or the time is up).
      add("q", "Snelle ronde", "rocket");
      if (q.phase === "buzz-wait") { add("clock", ""); add("sub", "Luister goed: zo mag je drukken", "timer"); }
      else if (q.phase === "buzz-open") { add("big", "Buzz!"); add("sub", "Weet je de titel? Druk op je telefoon", "scan-line"); }
      else if (q.phase === "buzz-who") { add("big", q.name); add("sub", q.type ? "was het snelst en typt nu de titel" : "was het snelst: zeg de titel hardop", "mic-vocal"); }
      else { add("big", q.name); add("sub", `had het goed: ${q.title} · +${q.pts} punten`, "circle-check"); }
    } else if (q.phase.startsWith("rad-")) {
      // Rad van fortuin: the names on the outer ring, the outcomes inside; both land under the pointer at the top.
      add("q", "Rad van fortuin", "party-popper");
      const spin = q.phase === "rad-spin", w = radWheel(q, spin);
      card.append(w);
      if (spin) {
        add("sub", "Wie is de klos?", "timer");
        const left = Math.max(300, q.land - (Date.now() + offset));
        if (heard && typeof Sound !== "undefined") Sound.spin(left);   // ticks that slow down with it, then the stop
        const out = q.outcomes && q.outcomes[q.oi];
        if (out === "Iedereen" || out === "Regel") setTimeout(() => sound("special"), left + 350);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          for (const g of w.querySelectorAll("[data-to]")) {
            g.style.transition = `transform ${left}ms cubic-bezier(.2, .6, .2, 1)`;
            g.style.transform = `rotate(${g.dataset.to}deg)`;
          }
        }));
      } else {
        add("big", q.name);
        addRich("sub", q.what, "sparkles");
        add("sub fris", "Alles mag ook met fris");
        if (Motion) Motion.from(card.querySelector(".big"), { scale: .4, opacity: 0, duration: .7, ease: "back.out(2)" });
      }
    } else if (q.phase.startsWith("nooit-")) {
      // Ik heb nog nooit…: the question with a clock, then how many did it (never who, unless they said so).
      add("q", "Ik heb nog nooit…", "hand");
      addRich("qtext", q.q);
      if (q.phase === "nooit-ask") {
        add("clock", "");
        add("sub", "Wel gedaan of nog nooit? Antwoord op je telefoon", "scan-line");
        add("sub right", "");
      } else if (q.pct === null || q.pct === undefined) {
        add("sub", q.n ? `Te weinig antwoorden (${q.n}) om te laten zien` : "Niemand heeft geantwoord", "users");
      } else {
        add("big", "");
        const big = card.lastElementChild;
        countTo(big, Motion ? 0 : null, q.pct, n => `${n}%`);
        add("sub", `heeft het wel gedaan · ${q.did} van de ${q.n}`, "users");
        const bar = document.createElement("div");
        bar.className = "pctbar";
        bar.innerHTML = "<i></i>";
        card.append(bar);
        requestAnimationFrame(() => { bar.firstChild.style.width = q.pct + "%"; });
        if (q.pct) setTimeout(() => soundDo("count", 1200, Math.max(4, Math.round(q.pct / 7))), 700);   // after the reveal's roll
        if (q.names && q.names.length) add("sub names", q.names.join(" · "), "hand");
      }
    } else if (q.phase.startsWith("trivia-")) {
      // PubQuiz: the question with its four options and a clock, then the right answer and who picked what.
      // A question of the host's own has no options: everyone's typed answers, the most-given first.
      const mc = !!(q.options && q.options.length), letter = k => mc ? "ABCD"[k] : "";
      add("q", "PubQuiz", "circle-help");
      addRich("qtext", q.q);
      if (q.phase === "trivia-ask") {
        if (mc) {
          const grid = document.createElement("div");
          grid.className = "opts";
          q.options.forEach((o, k) => {
            const d = document.createElement("div"), b = document.createElement("b"), s = document.createElement("span");
            b.textContent = letter(k);
            s.innerHTML = Icon.rich(o);
            d.append(b, s);
            grid.append(d);
          });
          card.append(grid);
          if (Motion) Motion.from(grid.children, { y: 20, opacity: 0, duration: .5, ease: "power3.out", stagger: .08, delay: .2 });
        }
        add("clock", "");
        add("sub", mc ? "Kies je antwoord op je telefoon" : "Typ je antwoord op je telefoon", "scan-line");
        add("sub right", "");
      } else {
        if (q.right) addRich("big", q.right);
        const good = (q.answers || []).filter(a => a.ok).reduce((n, a) => n + a.n, 0);
        if (!q.n) add("sub", "Niemand heeft geantwoord", "users");
        else if (q.right) add("sub", good ? `${good} van de ${q.n} goed` + (q.points ? `, +${q.points} punten` : "") : "Niemand had het goed", "circle-check");
        if (q.n) {
          const ol = document.createElement("ol");
          ol.className = mc ? "answers mc" : "answers";
          q.answers.forEach((a, k) => {
            const li = document.createElement("li"), s = document.createElement("span"), b = document.createElement("b");
            li.innerHTML = `<span class="n">${mc ? letter(k) : a.n}</span>`;
            li.className = a.ok ? "ok" : a.ok === false ? "wrong" : "";
            s.innerHTML = Icon.rich(a.text);
            b.textContent = !a.n ? "–" : (mc ? `${a.n} · ` : "") + a.names.join(", ") + (a.n > a.names.length ? " …" : "");
            li.append(s, b);
            if (a.ok) li.insertAdjacentHTML("beforeend", Icon.svg("circle-check", "okc"));
            ol.append(li);
          });
          card.append(ol);
          if (Motion) Motion.from(ol.children, { x: -40, opacity: 0, duration: .6, ease: "power3.out", stagger: .12, delay: .2 });
        }
      }
    } else if (q.phase.startsWith("wod-")) {
      // Waarheid of durven: who is up, then the question or the dare, then done or skipped.
      add("q", q.phase === "wod-truth" ? "Waarheid" : q.phase === "wod-dare" ? "Durven" : "Waarheid of durven", "flame");
      add("big", q.name);
      if (q.phase === "wod-choose") { add("sub", "Waarheid of durven? Kies op je telefoon", "smartphone"); add("clock", ""); }
      else if (q.phase === "wod-done") add("sub", q.ok ? "heeft het gedaan, +25 punten" : "slaat deze over", q.ok ? "circle-check" : "skip-forward");
      else addRich("qtext", q.text);
    } else if (q.phase === "tek-choose") {
      add("q", "Tekenen en raden", "pencil");
      add("big", q.name);
      add("sub", "mag tekenen en kiest een woord", "smartphone");
      add("clock", "");
    } else if (q.phase === "tek-draw") {
      // The drawing with the word as lines; the first letter comes in the last 30 seconds (tickQuiz).
      add("q", `${q.name} tekent · raad op je telefoon`, "pencil");
      card.append(Ink.paper(q));
      const row = document.createElement("div");
      row.className = "tekrow";
      row.innerHTML = `<span class="got"></span><span class="hint"></span><span class="clock"></span>`;
      card.append(row);
    } else if (q.phase === "tek-done") {
      add("q", "Het was", "pencil");
      add("big", q.word);
      card.append(Ink.paper(q));
      add("sub", !q.n ? "Niemand had het goed" : `${q.n} ${q.n === 1 ? "gast had" : "gasten hadden"} het goed · ${q.name} krijgt +${q.points}`, q.n ? "circle-check" : "users");
      if (q.right.length) {
        const ol = document.createElement("ol");
        q.right.slice(0, 3).forEach(([n, pts], k) => {
          const li = document.createElement("li"), s = document.createElement("span"), b = document.createElement("b");
          li.innerHTML = `<span class="n">${k + 1}</span>`;
          s.textContent = n;
          b.textContent = `+${pts}`;
          li.append(s, b);
          ol.append(li);
        });
        card.append(ol);
      }
    } else if (q.phase === "race-run") {
      add("q", "Pakjesrace", "sparkles");
      if (q.prize) addRich("sub prize", "De winnaar: " + q.prize, "trophy");
      card.append(Race.card(q));
    } else if (q.phase === "pijl-fly") {
      add("q", "Vuurpijl op scherp", "rocket");
      card.append(Pijl.card(q));
    } else if (q.phase === "pijl-done") {
      const best = q.won.slice(0, 3);
      add("q", `Geknald bij ${q.at}`, "rocket");
      add("big", best.length ? best[0][0] : "Iedereen te laat");
      add("sub", best.length ? "durfde het langst te wachten" : "Niemand drukte op tijd op Stop", best.length ? "crown" : "timer");
      if (best.length) {
        const ol = document.createElement("ol");
        best.forEach(([name, pts], k) => {
          const li = document.createElement("li"), s = document.createElement("span"), b = document.createElement("b");
          li.innerHTML = `<span class="n">${k + 1}</span>`;
          s.textContent = name;
          b.textContent = `+${pts}`;
          li.append(s, b);
          ol.append(li);
        });
        card.append(ol);
        if (q.lost.length) add("sub fris", `Te laat: ${q.lost.slice(0, 6).join(", ")}${q.lost.length > 6 ? ` en nog ${q.lost.length - 6}` : ""}`);
      }
    } else if (q.phase === "race-done") {
      const best = q.runners.filter(r => r[1]).slice(0, 3);
      add("q", "Pakjesrace", "trophy");
      add("big", best.length ? best[0][0] : "Niemand tikte");
      add("sub", best.length ? (best[0][1] >= q.goal ? "is als eerste bij de finish" : "kwam het verst") : "Volgende keer beter", best.length ? "crown" : "timer");
      if (best.length && q.prize) addRich("sub prize", q.prize, "trophy");
      if (best.length) {
        const ol = document.createElement("ol");
        best.forEach(([name], k) => {
          const li = document.createElement("li"), s = document.createElement("span"), b = document.createElement("b");
          li.innerHTML = `<span class="n">${k + 1}</span>`;
          s.textContent = name;
          b.textContent = `+${q.points[k]}`;
          li.append(s, b);
          ol.append(li);
        });
        card.append(ol);
      }
    } else if (q.phase === "bingo") {
      add("q", q.rank === 1 ? "Bingo!" : `Bingo nummer ${q.rank}`, "grid-3x3");
      add("big", q.name);
      add("sub", "heeft een volle rij", "trophy");
      const row = document.createElement("div");   // the four songs of the full row
      row.className = "rij";
      for (const t of q.row || []) {
        const el = document.createElement("div"), cap = document.createElement("span");
        if (/^(https:|data:image)/.test(t.art || "")) { const im = new Image(); im.alt = ""; im.src = t.art; el.append(im); }
        cap.textContent = t.title;
        el.append(cap);
        row.append(el);
      }
      if (row.children.length) card.append(row);
    } else {
      if (q.phase === "winner" && q.kind === "stand") {
        add("q", "Tussenstand", "trophy");
        add("big", q.top && q.top.length ? q.top[0][0] : "");
        add("sub", "staat nu bovenaan", "crown");
      } else if (q.phase === "winner") {
        add("q", "Winnaar van de avond", "crown");
        add("big", q.top && q.top.length ? q.top[0][0] : "");
        add("sub", "", "trophy");
        const pts = q.top && q.top.length ? q.top[0][1] : 0, el = card.lastElementChild, t = document.createElement("span");
        el.append(t);
        countTo(t, Motion ? 0 : null, pts, n => `${n} punten`);
      } else if (q.phase === "year") {
        add("q", "Het jaar was", "hourglass");
        add("big", String(q.year));
      } else {
        add("q", "Het was", "music");
        add("big", q.title);
        add("sub", q.artist);
      }
      if (q.top && q.top.length) {
        const ol = document.createElement("ol");
        q.top.forEach(([n, pts, co], i) => {
          const li = document.createElement("li"), s = document.createElement("span"), b = document.createElement("b");
          li.innerHTML = `<span class="n">${i ? i + 1 : Icon.svg("crown")}</span>`;
          s.textContent = n;
          if (co && q.phase !== "year") s.insertAdjacentHTML("beforeend", rol(co));
          li.append(s, b);
          ol.append(li);
          if (q.phase === "year") b.textContent = pts;   // the year they said, not points
          else if (Motion) Motion.delayedCall(.4 + i * .12, () => countTo(b, 0, pts)); else b.textContent = pts;
        });
        card.append(ol);
        if (Motion) Motion.from(ol.children, { x: -40, opacity: 0, duration: .6, ease: "power3.out", stagger: .12, delay: .2 });
        soundDo("ladder", q.top.length, q.phase === "winner" ? 1.1 : .9, .12);
        if (q.phase === "year" && +q.top[0][1] === +q.year) setTimeout(() => sound("yes"), 900 + q.top.length * 120 + 200);
      }
    }
    tickQuiz();
  }
  function tickQuiz() {
    const z = party && party.buzz;
    if (z && z.phase === "wait") {
      const c = $("quiz").querySelector(".clock");
      const left = Math.max(0, Math.ceil((z.open_at - (Date.now() + offset)) / 1000));
      if (c) c.textContent = String(left);
      if (left > 0) clockSound(left);   // at 0 the Buzz! comes, with its own sound
    }
    const t = party && (party.wod && party.wod.phase === "choose" ? party.wod : party.nooit && party.nooit.phase === "ask" ? party.nooit
      : party.trivia && party.trivia.phase === "ask" ? party.trivia : null);
    if (t && !(party.quiz || party.buzz)) {   // the clock of Ik heb nog nooit, PubQuiz or Waarheid of durven, on the screen
      const card = $("quiz").querySelector(".card"), c = card.querySelector(".clock"), r = card.querySelector(".right");
      const left = Math.max(0, Math.ceil((t.until - (Date.now() + offset)) / 1000));
      if (c) { c.textContent = String(left); clockSound(left); }
      if (t.n !== undefined) answerSound(t.n);
      if (r && t.n !== undefined) {
        const s = t.n ? `${t.n} ${t.n === 1 ? "gast heeft" : "gasten hebben"} geantwoord` : "";
        if (r.dataset.t !== s) { r.dataset.t = s; r.innerHTML = s ? Icon.svg("circle-check") : ""; r.append(s); }
      }
    }
    const k = party && party.tek;
    if (k && k.phase !== "done" && quizKey === k.id + "tek-" + k.phase) {
      const card = $("quiz").querySelector(".card"), c = card.querySelector(".clock"), h = card.querySelector(".hint"), got = card.querySelector(".got");
      const left = Math.max(0, Math.ceil((k.until - (Date.now() + offset)) / 1000));
      if (c) c.textContent = String(left);
      clockSound(left);
      if (h && h.textContent !== k.hint) { h.textContent = k.hint; h.classList.toggle("long", k.hint.length > 11); }
      if (got) {
        answerSound(k.n);
        if (got.dataset.n !== String(k.n)) { got.dataset.n = k.n; got.innerHTML = k.n ? Icon.svg("circle-check") : ""; got.append(k.n || ""); }
      }
    }
    const q = party && party.quiz;
    if (!q || q.phase !== "guess") return;
    const card = $("quiz").querySelector(".card"), clock = card.querySelector(".clock"), r = card.querySelector(".right");
    const left = Math.max(0, Math.ceil((q.until - (Date.now() + offset)) / 1000));
    if (clock) { clock.textContent = String(left); clockSound(left); }
    if (q.right !== undefined) answerSound(q.right || 0);
    if (r) {
      const t = q.right ? `${q.right} ${q.right === 1 ? "gast heeft" : "gasten hebben"} het al goed` : "";
      if (r.dataset.t !== t) { r.dataset.t = t; r.innerHTML = t ? Icon.svg("circle-check") : ""; r.append(t); }
    }
  }

  let welcomeAt = "";
  /** Emoji's from the guests' phones float up from the bottom, mostly along the sides and never over the QR code, or it can't be scanned. The Hub
   *  gives what was sent in the last seconds, numbered; what this screen hasn't had yet is spread out until the next look. */
  let emoSeen = null;
  function emojis(e) {
    if (!e) { emoSeen = null; return; }
    const fresh = emoSeen === null ? [] : e.items.filter(([n]) => n > emoSeen);
    emoSeen = e.n;
    if (document.hidden || document.body.classList.contains("clean")) return;
    fresh.forEach(([, i], k) => setTimeout(emoji, POLL_MS * (k + Math.random()) / fresh.length, e.set[i]));
  }
  function emoji(what) {
    const box = $("emo"), lite = document.body.classList.contains("lite"), W = innerWidth, H = innerHeight;
    if (!Icon.emoName(what) || box.children.length >= (lite ? 12 : 45)) return;
    const size = Math.min(W, H) * (.06 + Math.random() * .05), qr = $("corner").getBoundingClientRect(), low = qr.width && qr.bottom > H * .5;
    const u = Math.random(), side = Math.random() < .7 ? (u < .5 ? u * .5 : 1 - (1 - u) * .5) : u, x = size * .8 + side * (W - size * 2.6);
    // Above the QR code instead of over it: there they come out from behind the card.
    const from = low && x + size * 1.7 > qr.left && x - size * .7 < qr.right ? H - qr.top + size * .3 : 0;
    const s = document.createElement("span"), up = (H - from) * (.45 + Math.random() * .4), sway = size * (Math.random() < .5 ? -.7 : .7), tilt = Math.random() * 24 - 12;
    s.innerHTML = Icon.emo(what);
    s.style.cssText = `left:${x}px;top:${H - from}px;font-size:${size}px`;
    box.append(s);
    const at = (y, dx, scale, r) => `translate(${dx}px, ${-y}px) rotate(${r}deg) scale(${scale})`;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.animate(calm ? [{ transform: at(H * .2, 0, 1, 0), opacity: 0 }, { transform: at(H * .2, 0, 1, 0), opacity: 1 }, { transform: at(H * .2, 0, 1, 0), opacity: 0 }]
      : [{ transform: at(0, 0, .4, 0), opacity: 0 }, { transform: at(up * .18, sway * .5, 1.15, tilt), opacity: 1, offset: .14 }, { transform: at(up * .45, -sway, 1, -tilt), opacity: 1, offset: .42 },
         { transform: at(up * .75, sway, 1, tilt), opacity: .9, offset: .74 }, { transform: at(up, 0, 1.1, 0), opacity: 0 }],
      { duration: 3400 + Math.random() * 1600, easing: "linear" }).onfinish = () => s.remove();
  }

  const welcomeSeen = at => {
    if (at) { welcomeAt = at; try { sessionStorage.setItem("party.welcome_seen", at); } catch {} }   // also after a reload
    try { return welcomeAt || sessionStorage.getItem("party.welcome_seen"); } catch { return welcomeAt; }
  };

  let surAt = 0;
  /** It starts at the Hub's time s.at, a few seconds ahead: time to get the photo. Gone from the answer before its end: the
   *  host stopped it. A screen that comes in halfway leaves it alone. */
  function surprise(s) {
    if (!s) { if (surAt) { surAt = 0; Reveal.verrassing(null); } return; }
    let had = 0;
    try { had = +sessionStorage.getItem("party.surprise_seen") || 0; } catch {}
    if (s.at === surAt || s.at === had || Date.now() + offset > s.at + 3000) return;
    surAt = s.at;
    try { sessionStorage.setItem("party.surprise_seen", s.at); } catch {}
    Reveal.verrassing(typeof Motion !== "undefined" ? Motion : null, { ...s, photo: /^[0-9a-f]{16}$/.test(s.photo) ? `${base()}/foto/${s.photo}.jpg` : "" }, s.at - Date.now() - offset);
  }

  let newest = null;   // the Hub's last answer
  function apply(d) {
    newest = d;
    if (d) { wantLite = typeof d.lite === "boolean" ? d.lite : null; setLite(); }
    if (d) reveal = d.reveal !== false;   // an older Hub doesn't say: then it may
    // The welcome show, once per start by the host (or the first guests); not with "Alleen de muziek". Another show still
    // running ("Nieuw in FeestDisplay")? Then right after it. Remembered per window: two screens in one browser both play it.
    const wel = d && d.welcome;
    if (wel && wel.at && String(wel.at) !== welcomeSeen() && !d.clean && !d.newyear && !document.querySelector("#reveal, #decor-ny, #decor-groei, #oproep") && typeof Reveal !== "undefined" && Reveal.welcome) {
      welcomeSeen(String(wel.at));
      Reveal.welcome(typeof Motion !== "undefined" ? Motion : null, wel, d);
    }
    // A surprise the host set ready (hub/sp_surprise.py): over everything, on every screen at the same moment.
    if (typeof Reveal !== "undefined" && Reveal.verrassing) surprise(d && d.surprise);
    // The 999-stand, not before the startup screen has gone: that one always keeps FeestDisplay's own look
    const splash = document.getElementById("splash"), nine = !!(d && d.nine) && !(splash && !splash.classList.contains("gone"));
    if (d) document.body.classList.toggle("nine", nine);
    if (d && d.nine && !nine) (function wait() {
      if (splash.isConnected && !splash.classList.contains("gone")) return setTimeout(wait, 50);
      if (newest !== d) return;   // a newer answer has done it
      document.body.classList.add("nine");
      if (typeof Decor !== "undefined") Decor.set(d.decor || "", true);
    })();
    if (d) document.body.classList.toggle("clean", !!d.clean);   // "Alleen de muziek": no QR codes
    // Sound: when the Hub has it on and this is the screen that plays it ("Alleen de muziek" keeps it quiet too).
    if (d && typeof Sound !== "undefined")
      Sound.configure({ on: !!(d.sound && d.sound.on && d.sound.here && !d.clean), vol: d.sound ? d.sound.vol : 50, over: d.sound && d.sound.over });
    if (d && d.sound && d.sound.test && d.sound.test !== soundTest) {   // "Geluid testen" in the dashboard
      if (soundTest !== null) sound(String(d.sound.test).split(":")[1] || "ding");
      soundTest = d.sound.test;
    } else if (d && d.sound && !d.sound.test) soundTest = "";
    applyMusic(d && d.music);
    if (typeof Decor !== "undefined") {   // Christmas, New Year and more, and the countdown to midnight (decor.js)
      Decor.set(d && d.decor || "", nine);
      if (d && typeof Sound !== "undefined") {   // the moments sound like the holiday; a new decoration is heard at once
        Sound.setTheme(d.decor || "");
        if (decorWas !== null && decorWas !== (d.decor || "")) sound("decor");
        decorWas = d.decor || "";
      }
      Decor.newyear(d && d.newyear || null);
    ycPijl = !!d.rockets;
      Decor.rockets(d && !showing() && d.rockets || null);   // the guests' own, with their name
    }
    fireSays = d && d.fire || null; fireNine = nine; hearth(true);
    yearclock(d && d.yearclock || null);
    // DJ Mode: the music comes from VirtualDJ on the DJ's computer.
    const dj = d && d.dj || null, wasDj = document.body.classList.contains("dj");
    document.body.classList.toggle("dj", !!dj);
    $("djmode").hidden = !dj;
    $("djmode").querySelector("span").textContent = dj && dj.name || "";
    if (!!dj !== wasDj) showJam();
    if (d) {   // another music source than a moment ago: the screen says so in a big way (glas.js); not on the first answer
      const bron = dj ? "virtualdj" : d.site ? "juicewrld" : "spotify";
      if (bronWas && bronWas !== bron) dispatchEvent(new CustomEvent("fd-bron", { detail: { bron, dj: dj && dj.name || "" } }));
      bronWas = bron;
    }
    // What the empty screen says: Spotify is linked at the Hub only.
    if (source !== "ha") {
      $("idle").textContent = !d ? "Hub niet gevonden"
        : dj ? `DJ Mode: wacht op de eerste plaat${dj.name ? " van " + dj.name : ""}` : d.site ? "Zet muziek aan op " + d.site : d.spotify === false ? HUB_NEEDED : "Zet muziek aan in Spotify";
    }
    // The Jam link set in the dashboard counts on every screen.
    const jam = d && d.jam && isSpotifyLink(d.jam) ? d.jam : "";
    // With skip votes or the quiz on, the QR code leads to the hub's guest page (the Jam link is on it too).
    const guest = d && d.guest && /^http:\/\/[\d.]+:\d+\/gast$/.test(d.guest) ? d.guest : "";
    const has = d && d.guest_has ? d.guest_has : null;
    newOnGuestPage(has);
    if (jam !== hubJam || guest !== hubGuest || JSON.stringify(has) !== JSON.stringify(hubHas)) {
      hubJam = jam; hubGuest = guest; hubHas = has; showJam();
    }
    applyParty(d && d.party);
    emojis(d && d.party && d.party.emo || null);
    applyAlbum(d && d.album);
    applyEnd(d && d.end);
    last = d && d.pro ? d : null;
    const n = last && last.notice;
    const box = $("notice");
    if (!n) box.hidden = true;
    else if (box.dataset.id !== n.id || box.hidden) {
      if (box.dataset.id !== n.id) sound(n.style === "alert" ? "alert" : "ding");
      box.dataset.id = n.id;
      const style = NOTICE[n.style] ? n.style : "info";
      box.className = style + " coverbg";
      box.querySelector(".badge").innerHTML = Icon.svg(n.icon || NOTICE[style][0]);   // a house rule has its own icon and name
      box.querySelector(".kind").textContent = n.label || NOTICE[style][1];
      const text = box.querySelector(".text");
      text.innerHTML = Icon.rich(n.text);   // **bold** and *italic*; all else is escaped
      text.classList.toggle("long", Icon.plain(n.text).length > 70);
      box.hidden = false;
    }
    const w = last && last.wifi, wc = $("wifi");
    if (!w) wc.hidden = true;
    else if (wc.dataset.qr !== w.qr || wc.hidden) {
      wc.dataset.qr = w.qr;
      wc.querySelector(".ssid").textContent = w.ssid;
      wc.querySelector(".pass").textContent = w.password;
      wc.querySelector(".pass").hidden = !w.password;
      wc.hidden = false;
      Qr.paint(wc.querySelector("canvas"), w.qr);
    }
    $("corner").classList.toggle("both", !$("jam").hidden && !wc.hidden);
    // "Wifi groot in beeld" in the dashboard
    const wb = last && last.wifi_big, big = $("wifibig");
    if (wb && (big.hidden || big.dataset.qr !== wb.qr)) {
      big.dataset.qr = wb.qr;
      big.querySelector(".ssid").textContent = wb.ssid;
      big.querySelector(".pass").textContent = wb.password;
      big.querySelector(".pw").hidden = !wb.password;
      Qr.paint(big.querySelector("canvas"), wb.qr);
    }
    big.querySelector(".then").hidden = !guest;
    if (wb && big.hidden) sound("wifi");
    big.hidden = !wb;
    const id = $("ident");
    id.hidden = !(last && last.ident);
    if (!id.hidden) id.textContent = last.name;
    if (d) heard = true;
    tick();
  }

  /** Afsluiten and the big pause, from the Hub: a pill while the last song plays (or the guests vote for it), then
   *  the whole screen: "Bedankt voor een geweldige avond" or "Feest gepauzeerd", with the evening in numbers. */
  // "vannacht", "vandaag" or "vanavond", for the photos: a party can be in the daytime
  const dagdeel = () => { const u = new Date(Date.now() + offset).getHours(); return u < 6 ? "vannacht" : u < 18 ? "vandaag" : "vanavond"; };
  let endKey = "";
  function applyEnd(e) {
    const box = $("ending"), pill = $("lastpill");
    const PILL = { vote: ["Stem op het laatste nummer van de avond", "Scan de QR-code en kies op je telefoon"],
      chosen: ["Het laatste nummer komt hierna", "Gekozen door de gasten"],
      last: ["Dit is het laatste nummer van de avond", "Daarna gaan we langzaam afronden"],
      "p-set": [`Party Break ingesteld om ${e && e.at}`, e && e.title ? "Reden: " + e.title : "Nog even genieten"],
      "p-soon": [`Party Break rond ${e && e.at} · nog ongeveer ${e && e.mins} min`, e && e.title ? "Reden: " + e.title : "Nog even genieten"],
      "p-due": ["De Party Break komt eraan", e && e.title ? "Reden: " + e.title : "Nog even genieten"],
      "p-vote": ["Stem op het laatste nummer voor de Party Break", "Scan de QR-code en kies op je telefoon"],
      "p-chosen": ["Het laatste nummer voor de Party Break komt hierna", e && e.title ? "Reden: " + e.title : "Gekozen door de gasten"],
      "p-last": ["Dit is het laatste nummer voor de Party Break", e && e.title ? "Reden: " + e.title : "Daarna begint de Party Break"] };
    const pk = e && PILL[e.kind] ? e.kind : "";
    if (pk !== pillKind) {
      if (pk === "last" || pk === "p-last") sound("lastsong");
      else if (pk === "p-soon" || pk === "p-due") sound("soon");
      pillKind = pk;
    }
    const was = pill.hidden;
    pill.hidden = !(e && PILL[e.kind]);
    if (!pill.hidden && was && e.kind === "p-set" && Motion)   // slides in like "Nieuw op de gastenpagina"
      Motion.fromTo(pill, { y: "-8cqh", opacity: 0 }, { y: 0, opacity: 1, duration: .7, ease: "back.out(1.6)" });
    if (!pill.hidden) {
      pill.querySelector(".t").textContent = PILL[e.kind][0];
      pill.querySelector("small").innerHTML = Icon.rich(PILL[e.kind][1]);
    }
    const full = e && (e.kind === "thanks" || e.kind === "pause");
    const kind = full ? e.kind : "";
    if (kind !== endKind) {
      if (kind === "pause") sound("pause");
      else if (kind === "thanks" && !window.eindeKlinkt?.()) sound("outro");   // after the credits, where they play (glas.js)
      else if (endKind === "pause") sound("resume");
      endKind = kind;
    }
    if (!full) { box.hidden = true; endKey = ""; return; }
    const key = JSON.stringify(e);
    if (key === endKey && !box.hidden) return;
    endKey = key;
    const pause = e.kind === "pause", card = box.querySelector(".card");
    card.querySelector(".kind > :first-child").outerHTML = Icon.svg(pause ? "coffee" : "party-popper");
    card.querySelector(".kind span").textContent = pause ? "Party Break" : "Bedankt voor een geweldige avond";
    card.querySelector(".title").innerHTML = Icon.rich(pause ? e.title : "We gaan langzaam afronden.");
    card.querySelector(".text").innerHTML = Icon.rich(pause ? e.text || "" : e.host ? `Bedankt namens ${e.host}` : "");
    if (!pause && typeof Reveal !== "undefined" && Reveal.helperRow) card.querySelector(".text").insertAdjacentHTML("beforeend", Reveal.helperRow(e.hosts));
    card.querySelector(".resume").innerHTML = pause && /^\d{1,2}:\d{2}$/.test(e.resume || "") ? `<small>Feest gaat verder om</small><b>${e.resume}</b><em></em>` : "";
    const stats = [];
    const add = (icon, big, small, wide) => stats.push([icon, big, small, wide]);
    const rest = (e.top || []).slice(1).map(([n], i) => `${i + 2}. ${n}`).join(" · ");
    if (!pause && e.winner) add("crown", e.winner, "winnaar van de avond" + (rest ? " · " + rest : ""), true);
    add("music", e.songs, e.songs === 1 ? "nummer gespeeld" : "nummers gespeeld");
    if (e.artist) add("mic-vocal", e.artist, e.artist_n > 1 ? `meest gespeeld, ${e.artist_n} keer` : "meest gespeelde artiest");
    if (e.mins > 9) add("hourglass", e.mins < 60 ? `${e.mins} min` : `${Math.floor(e.mins / 60)}u ${String(e.mins % 60).padStart(2, "0")}m`, "feest gevierd");
    if (e.guests) add("users", e.guests, "gasten tegelijk");
    if (e.busy) add("flame", e.busy, "drukste moment");
    if (pause && e.top && e.top.length)
      add("trophy", e.top.map(([n, pts], i) => `${i + 1}. ${n} ${pts}`).join(" · "), "tussenstand van de spellen", true);
    if (e.artists > 1) add("headphones", e.artists, "verschillende artiesten");
    if (e.reqs) add("list-music", e.reqs, e.reqs === 1 ? "verzoeknummer gedraaid" : "verzoeknummers gedraaid");
    if (e.emos) add("sparkles", e.emos, e.emos === 1 ? "emoji verstuurd" : "emoji's verstuurd");
    if (e.msgs) add("message-square-text", e.msgs, e.msgs === 1 ? "bericht" : "berichten");
    if (!pause) {
      if (e.photos) add("camera", e.photos, e.photos === 1 ? "foto" : "foto's");
      if (e.pts) add("trophy", e.pts, "punten verdiend");
      if (e.bingo) add("grid-3x3", e.bingo, "beste bingospeler");
    }
    card.querySelector("ul").replaceChildren(...stats.map(([icon, big, small, wide]) => {
      const li = document.createElement("li"), d = document.createElement("div"), b = document.createElement("b");
      if (wide) li.className = "wide";
      li.innerHTML = Icon.svg(icon);
      b.textContent = big;
      d.append(b, small);
      li.append(d);
      return li;
    }));
    // QR codes: the photo album (download them all) and, at the end, the playlist.
    const codes = [[e.album, `Foto's van ${dagdeel()}`]];
    if (!pause) codes.push([e.playlist, "De afspeellijst"]);
    const qrs = card.querySelector(".qrs");
    qrs.replaceChildren(...codes.filter(([u]) => /^https?:\/\//.test(u || "")).map(([u, label]) => {
      const f = document.createElement("figure"), c = document.createElement("canvas");
      c.width = c.height = 340;
      Qr.paint(c, u, { logo: true });
      f.append(c, label);
      return f;
    }));
    qrs.hidden = !qrs.children.length;
    if (box.hidden) {
      box.hidden = false;
    }
  }

  /** The photo album as a slideshow, when the dashboard puts it on the screens: a new photo every 7 seconds, each
   *  flying in its own way. (Downloading them all is on the guest page.) */
  let album = null, albumDay = "", slideAt = 0, slideI = -1, slideTimer = 0;
  // Photos that would not load from the Hub: skipped. When none of them loads, no black slideshow: the normal screen
  // (with its pause sign) stays, a minute later it tries again, and the screen tells the dashboard why
  // (photoErr: "404", "net" for no connection, "img" for a photo the browser can't show, "" when they are fine).
  const badPhotos = new Set();
  let photoErr = "", retryAt = 0;
  const SLIDE_MS = 7000, FLY = ["in-a", "in-b", "in-c"];
  function applyAlbum(a) {
    const box = $("slides");
    const photos = a && Array.isArray(a.photos) ? a.photos.filter(p => /^[0-9a-f]{16}$/.test(p.id)) : [];
    if (!photos.length) {
      if (!box.hidden) { box.hidden = true; clearInterval(slideTimer); slideTimer = 0; album = null; }
      return;
    }
    if (photos.every(p => badPhotos.has(p.id))) {
      if (Date.now() < retryAt) return;
      badPhotos.clear();
    }
    const first = box.hidden;
    album = photos;
    albumDay = a.day && /^\d{4}-\d{2}-\d{2}$/.test(a.day)   // one day chosen in the dashboard: its date on the screen
      ? new Date(a.day + "T12:00").toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" }) : "";
    if (first) {
      box.hidden = false;
      slideI = -1;
      nextSlide();
      slideTimer = setInterval(nextSlide, SLIDE_MS);
    }
  }
  function nextSlide() {
    const box = $("slides");
    if (!album || !album.length) return;
    const good = album.filter(p => !badPhotos.has(p.id));
    if (!good.length) {   // not one photo loads: back to the normal screen, and try again in a minute
      box.hidden = true;
      clearInterval(slideTimer); slideTimer = 0; album = null;
      retryAt = Date.now() + 60000;
      return;
    }
    do slideI = (slideI + 1) % album.length; while (badPhotos.has(album[slideI].id));
    const p = album[slideI], src = `${base()}/foto/${p.id}.jpg`;
    if (!document.body.classList.contains("lite")) { showSlide(box, p, src); return; }
    const pre = new Image();   // the light mode: unpacked before it flies in, not halfway
    pre.src = src;
    pre.decode().catch(() => {}).then(() => { if (album && !box.hidden) showSlide(box, p, src, pre); });
  }
  function showSlide(box, p, src, pre) {
    box.querySelectorAll("figure").forEach(f => {
      if (f.dataset.out) { f.remove(); return; }
      f.dataset.out = "1";
      if (Motion) {
        Motion.to(f, { x: `${rnd(-1, 1) > 0 ? "" : "-"}40cqw`, y: rnd(-8, 8) + "cqh", rotation: rnd(-25, 25), scale: .8, opacity: 0,
          duration: 1, ease: "power2.in", overwrite: true, onComplete: () => f.remove() });
      } else { f.className = "glass out"; setTimeout(() => f.remove(), 1000); }
    });
    const f = document.createElement("figure");
    f.className = "glass " + (Motion ? "g" : FLY[slideI % FLY.length]);
    f.dataset.src = src;   // the light mode shows a canvas instead of the photo itself
    f.innerHTML = `<div class="ph"><img alt=""></div><figcaption><div><b></b><span></span></div><i></i></figcaption>`;
    // The light mode: one copy as big as it is shown. The photo itself is several times larger, and a tv makes it smaller
    // again for every step of the slow zoom.
    let small = null, soft = "";
    if (pre && pre.naturalWidth) {
      small = document.createElement("canvas");
      small.width = Math.round(Math.min(innerHeight * .86, innerWidth * .68) * Math.min(devicePixelRatio || 1, 1.5));
      small.height = Math.round(small.width * .75);
      const k = Math.max(small.width / pre.naturalWidth, small.height / pre.naturalHeight), w = pre.naturalWidth * k, h = pre.naturalHeight * k;
      small.getContext("2d").drawImage(pre, (small.width - w) / 2, (small.height - h) / 2, w, h);
      f.querySelector("img").replaceWith(small);
      soft = softCover(small);
    }
    const img = f.querySelector("img, canvas");
    img.onload = () => { if (photoErr) photoErr = ""; };
    img.onerror = () => photoFailed(p, src, f);
    if (!small) img.src = src;
    // When the photo came in: its date and time, at the right of the white edge (a long message is cut, never the date).
    const at = p.at ? new Date(p.at * 1000) : null;
    f.querySelector("i").textContent = at ? at.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" })
      + " · " + at.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }) : "";
    f.querySelector("b").textContent = p.name || "Gast";
    f.querySelector("span").innerHTML = p.text ? ": " + Icon.rich(p.text) : "";
    const bg = box.querySelector(".bg");
    bg.style.backgroundImage = `url("${soft || src}")`;
    bg.classList.toggle("soft", !!soft);
    const count = $("slidetop").querySelector(".count");
    count.textContent = `Fotoalbum${albumDay ? " · " + albumDay : ""} · ${slideI + 1} van ${album.length}`;
    box.insertBefore(f, box.querySelector(".prog"));
    const bar = box.querySelector(".prog i");   // the line along the bottom starts over
    bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = ""; bar.style.animationDuration = SLIDE_MS + "ms";
    if (Motion) slideIn(f, count);
  }
  /** A photo that won't load: ask the Hub why (for the dashboard), skip it, and go straight to the next one. */
  function photoFailed(p, src, f) {
    badPhotos.add(p.id);
    f.remove();
    fetch(src, { cache: "no-store" })
      .then(r => { photoErr = r.ok ? "img" : String(r.status); })
      .catch(() => { photoErr = "net"; });
    clearInterval(slideTimer);
    slideTimer = setInterval(nextSlide, SLIDE_MS);
    nextSlide();
  }
  /** One timeline per photo: it flies in from a random side with a tilt, settles slightly crooked like a photo on a
   *  table, and keeps zooming slowly until the next one pushes it away. The counter rolls to the new number. */
  const rnd = (a, b) => a + Math.random() * (b - a);
  function slideIn(f, count) {
    const side = Math.floor(Math.random() * 4), img = f.querySelector("img"), cap = f.querySelector("figcaption");
    const from = [{ x: "-60cqw" }, { x: "60cqw" }, { y: "70cqh" }, { y: "-70cqh" }][side];
    Motion.timeline()
      .fromTo(f, { ...from, rotation: rnd(-22, 22), scale: .6, opacity: 0 },
        { x: 0, y: 0, rotation: rnd(-3, 3), scale: 1, opacity: 1, duration: 1.3, ease: "back.out(1.1)" })
      .fromTo(img, { scale: 1 }, { scale: 1.09, duration: SLIDE_MS / 1000 + 1.5, ease: "none" }, 0)
      .fromTo(cap, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: .7, ease: "power3.out" }, .6)
      .fromTo(count, { yPercent: 70, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .5, ease: "power2.out" }, .2);
  }

  /** The host switched something on for the guests: a pill at the top says what, for 15 seconds. Not when the screen
   *  just started (then nothing is "new"), and never over "Hub niet verbonden". */
  const GUEST_NAMES = { jam: "de Spotify Jam", skip: "Overslaan", quiz: "Raad het nummer", msg: "Berichten sturen", emo: "Emoji's sturen",
    photos: "Foto's sturen", next: "Stem het volgende nummer", bingo: "Muziekbingo", req: "Verzoeknummers",
    year: "Raad het jaar", buzz: "Snelle ronde", nooit: "Ik heb nog nooit…", trivia: "PubQuiz", wod: "Waarheid of durven",
    rad: "Rad van fortuin", tek: "Tekenen en raden", race: "Pakjesrace", pijl: "Vuurpijl op scherp" };
  const GAME_KEYS = ["quiz", "year", "buzz", "nooit", "trivia", "wod", "rad", "tek", "race", "pijl", "bingo", "next"];   // these also get a sound
  let guestHasSeen = null, newTimer = 0;
  function newOnGuestPage(has) {
    if (!has) return;
    let fresh = guestHasSeen ? Object.keys(GUEST_NAMES).filter(k => has[k] && !guestHasSeen[k]) : [];
    if (fresh.includes("msg")) fresh = fresh.filter(k => k !== "photos");   // messages on: photos come with them
    // And what stopped: a game that made way for another, or the host switching something off.
    let gone = guestHasSeen ? Object.keys(GUEST_NAMES).filter(k => !has[k] && guestHasSeen[k]) : [];
    if (gone.includes("msg")) gone = gone.filter(k => k !== "photos");
    guestHasSeen = has;
    if ((!fresh.length && !gone.length) || !$("hubdown").hidden) return;
    const list = keys => { const n = keys.map(k => GUEST_NAMES[k]); return n.length > 1 ? n.slice(0, -1).join(", ") + " en " + n[n.length - 1] : n[0]; };
    if (fresh.some(k => GAME_KEYS.includes(k))) sound("newgame");
    const pill = $("newpill");
    pill.querySelector(".t").textContent = fresh.length
      ? "Nieuw op de gastenpagina: " + list(fresh) + (gone.length ? ". Gestopt: " + list(gone) : "")
      : "Niet meer op de gastenpagina: " + list(gone);
    pill.querySelector("small").hidden = !fresh.length;   // "Scan de QR-code" only for something to join
    pill.classList.toggle("gone", !fresh.length);
    const ic = pill.querySelector("svg, i");   // Icon.fill() turned the <i> into an <svg>
    if (ic) ic.outerHTML = Icon.svg(fresh.length ? "sparkles" : "x", (ic.getAttribute("class") || "").replace(/^ic\s*/, ""));
    pill.hidden = false;
    if (Motion) Motion.fromTo(pill, { y: "-8cqh", opacity: 0 }, { y: 0, opacity: 1, duration: .7, ease: "back.out(1.6)" });
    clearTimeout(newTimer);
    newTimer = setTimeout(() => {
      if (Motion) Motion.to(pill, { y: "-8cqh", opacity: 0, duration: .5, ease: "power2.in", onComplete: () => { pill.hidden = true; Motion.set(pill, { clearProps: "all" }); } });
      else pill.hidden = true;
    }, 15000);
  }

  function mmss(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
  }

  // Every half second: the countdown, from the hub's clock (so all screens agree).
  /** The vote's seconds left, from the hub's clock (so every screen counts down together). */
  function tickVote() {
    const n = party && party.next, el = $("nextvote").querySelector(".left");
    if (!n || !n.until) { el.textContent = ""; return; }
    const s = Math.max(0, Math.ceil((n.until - (Date.now() + offset)) / 1000));
    el.textContent = String(Math.min(15, s));   // the seconds before that are for the entrance
  }

  function tick() {
    tickQuiz();
    tickVote();
    // The notice's time running out, as a bar under the text (none for "until I remove it").
    const n = last && last.notice, ring = $("notice").querySelector(".ring");
    ring.hidden = !(n && n.until && n.secs);
    if (!ring.hidden) ring.firstElementChild.style.width =
      `${Math.max(0, Math.min(100, (n.until - (Date.now() + offset)) / (n.secs * 1000) * 100))}%`;
    const b = last && last.brk, el = $("pause");
    // The short break: a calm chord when it starts, a bright run when the party goes on (time's up or ended).
    const bk = b ? (b.until - (Date.now() + offset) > 0 ? "on:" + b.until : "done") : "";
    if (bk !== brkKey) {
      if (bk.startsWith("on:") && !brkKey.startsWith("on:")) sound("pause");
      else if (brkKey.startsWith("on:") && !bk.startsWith("on:")) sound("resume");
      brkKey = bk;
    }
    // The last five seconds of the break: a soft count, so everyone is back when it ends.
    const bl = b ? Math.ceil((b.until - (Date.now() + offset)) / 1000) : 0;
    if (bl !== brkLeft && bl > 0 && bl <= 5) sound("count");
    brkLeft = bl;
    // During a break the slideshow shows the countdown too (it covers the break's own card).
    const sb = $("slidetop").querySelector(".brk");
    sb.hidden = !b || $("slides").hidden;
    // The host paused the music (not a break, which says so itself): the slideshow says so at the top.
    const sh = $("slidetop").querySelector(".held"), paused = !$("slides").hidden && !b && !!now && !now.playing;
    if (sh.hidden === paused) {
      sh.hidden = !paused;
      sh.querySelector("span").textContent = `Ondertussen: de foto's van ${dagdeel()}`;
      $("slides").classList.toggle("paused", paused);
    }
    if (!sb.hidden) {
      const left = b.until - (Date.now() + offset);
      sb.querySelector("span").innerHTML = left > 0 ? `${Icon.rich(b.title)} · ${mmss(left)}` : "We gaan weer verder";
    }
    if (!b) { el.hidden = true; return; }
    const left = b.until - (Date.now() + offset), total = b.minutes * 60000;
    el.hidden = false;
    el.classList.toggle("done", left <= 0);
    const t = el.querySelector(".t"), state = left > 0 ? "run" : "done";
    if (t.dataset.state !== state) {
      t.dataset.state = state;
      t.innerHTML = Icon.svg(left > 0 ? "coffee" : "party-popper") + "<span></span>";
    }
    t.querySelector("span").innerHTML = left > 0 ? Icon.rich(b.title) : "We gaan weer verder";
    el.querySelector(".clock").textContent = left > 0 ? mmss(left) : "0:00";
    el.querySelector(".sub").textContent = left > 0 ? "De muziek gaat zo weer verder" : "";
    el.querySelector(".ring > div").style.width = `${Math.max(0, Math.min(100, left / total * 100))}%`;
  }

  function start() {
    clearInterval(timer);
    if (params.get("proef")) return;   // a try-out in the dashboard: not a screen of the party
    poll();
    timer = setInterval(poll, POLL_MS);
  }

  function fillSettings() {
    $("hub-url").value = hubAt || params.get("hub") || store.get("hub_url");
    $("screen-name").value = store.get("screen_name");
    $("screen-name").placeholder = defaultName();
    msg("hub-msg", status, /Geen|blokkeert/.test(status));
  }

  $("hub-save").onclick = () => {
    const u = $("hub-url").value.trim();
    if (u) store.set("hub_url", u); else store.del("hub_url");
    // The TV app loads the screen from the hub: it moves to the new one (or searches again when empty).
    if (window.SpotiPartyTV && u && base() !== location.origin) { try { window.SpotiPartyTV.useHub(u); } catch {} }
    const n = $("screen-name").value.trim();
    if (n) store.set("screen_name", n); else store.del("screen_name");
    fails = 2;
    msg("hub-msg", "Verbinden...");
    start();
    setTimeout(() => msg("hub-msg", status, /Geen|blokkeert/.test(status)), 1500);
  };

  setInterval(tick, 500);
  start();
  /** Whether the Hub lets the screens show "Nieuw in FeestDisplay": true or false, null before the Hub has answered. */
  const revealOn = () => reveal;
  return { fillSettings, revealOn, art };
})();
