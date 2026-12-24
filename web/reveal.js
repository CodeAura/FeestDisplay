// "Dit kun jij op het feest": right after the startup screen, the screen shows what guests can do, the new things too.
// The logo lands with a shockwave, the version rolls over, then every new thing gets the whole screen with a small live
// demo. The best ones are epic: first the words slam in over turning rays, then the demo, with sparks when it lands.
// The handy things in between are short, so all of it takes about a minute; a click or tap ends it. A screen shows each thing until it has played to
// the end once: something new in ITEMS plays by itself, without what that screen has shown before.
// With Christmas (24, 25 and 26 December) Father Christmas comes by before it, right after the startup screen, at every start (?kerst=1 to test).
// ?reveal=1 always plays it, ?reveal=0 never (and not in the Home Assistant card).
"use strict";
const Reveal = (() => {
  const VERSION = ["5.16", "5.17"];
  // What guests can do: a short handy thing, then an epic one, and the best last. [demo, title, line, the words of an
  // epic one: two short sentences].
  const ITEMS = [
    ["scan", "Zo op de wifi", "Staat de wifi groot in beeld? Scan de code en je bent verbonden."],
    ["wheel", "Rad van fortuin", "Zet jezelf op het rad en wacht af wie het wordt.", "Durf jij? Het rad beslist."],
    ["next", "Kies wat er hierna komt", "Stem op je telefoon. Het populairste nummer wint."],
    ["trivia", "PubQuiz", "Er komt een vraag op dit scherm. Kies je antwoord op je telefoon.", "Wie weet het? Goed is 25 punten."],
    ["skip", "Niks aan?", "Stem om over te slaan. Genoeg stemmen, volgende nummer."],
    ["wod", "Waarheid of durven", "Doe mee op je telefoon. Ben je aan de beurt, dan kies jij.", "Waarheid? Of durf je?"],
    ["msg", "Zet iets op het scherm", "Stuur een berichtje vanaf je telefoon."],
    ["nooit", "Ik heb nog nooit…", "Antwoord eerlijk. Het scherm laat zien hoeveel gasten het wel deden.", "Eerlijk zijn. Iedereen kijkt."],
    ["photos", "Deel je foto's", "Ze komen in het album van de avond."],
    ["help", "Hulp nodig?", "Op de gastenpagina zie je bij wie je terechtkunt."],
    ["req", "Vraag je nummer aan", "Zoek het op je telefoon. Is het goedgekeurd, dan staat je naam erbij onder Hierna.", "Jouw nummer. Jouw naam."],
    ["teken", "Tekenen en raden", "Eén gast tekent op de telefoon, live op dit scherm. De rest raadt wat het is.", "Jij tekent. Iedereen raadt."],
  ];
  // The holiday games: the big reveal at the end, on a screen that went completely dark. Only while they are there or
  // coming up (hub/sp_race.py, hub/sp_pijl.py): the race from 19 to 27 December, the rocket from 19 December to 2 January.
  // [key, title, line, when]
  const HOLIDAY = [
    ["race", "Pakjesrace", "Tik je slee als eerste over de finish.", "Tijdelijk, t/m 27 december"],
    ["pijl", "Vuurpijl op scherp", "Pak je punten voordat hij knalt.", "Tijdelijk, van 28 december t/m 2 januari"],
  ];
  function holiday() {
    if (params.get("reveal") === "1" && params.get("tijdelijk") === "1") return HOLIDAY;   // for testing, on any day
    const n = new Date(), m = n.getMonth() + 1, d = n.getDate();
    return HOLIDAY.filter(([k]) => m === 12 && d >= 19 ? k === "pijl" || d <= 27 : m === 1 && d <= 2 && k === "pijl");
  }
  const seen = () => (store.get("reveal_seen") || "").replace(/^games:/, "").split(",");
  const unseen = list => { const s = params.get("reveal") === "1" ? [] : seen();   // ?reveal=1: always all of it
    return list.filter(([k]) => !s.includes(k)); };
  const fresh = () => unseen(ITEMS), all = () => [...fresh(), ...unseen(holiday())];
  const ID = () => "games:" + [...ITEMS, ...holiday()].map(([k]) => k).join(",");   // what a screen remembers once it has shown them all
  const SHOW = 2.9, EPIC = 1.8;   // seconds per handy thing, and for the big words before an epic one (its demo gets longer)
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const arc = (r0, r1, a0, a1) => {   // a ring segment, angles in degrees from the top, clockwise
    const p = (r, a) => { const t = (a - 90) * Math.PI / 180; return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`; };
    const big = a1 - a0 > 180 ? 1 : 0;
    return `M${p(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 ${big} 0 ${p(r0, a0)}Z`;
  };
  const sound = name => { if (typeof Sound !== "undefined") Sound.play(name); };   // quiet when the Hub turned sound off
  const words = text => esc(text).split(" ").map(w => `<span class="w"><span>${w}</span></span>`).join(" ");

  // ---------- the live demos, each a small scene with its own timeline ----------
  const DEMOS = {
    wheel(gs) {
      const names = ["Lisa", "Daan", "Sanne", "Tom", "Noor", "Mila", "Ruben", "Sem"], step = 360 / names.length, pick = 2;
      const segs = names.map((n, i) => {
        const mid = i * step + step / 2;
        return `<path d="${arc(18, 100, i * step, (i + 1) * step)}" fill="color-mix(in srgb, var(--accent) ${i % 2 ? 22 : 48}%, #0f1810)"/>` +
          // Along the spoke, never upside down where the wheel stops: the right half reads outward, the left half inward.
          `<text transform="rotate(${mid}) translate(0 -64) rotate(${(mid - pick * step - step / 2 + 360) % 360 < 180 ? -90 : 90})" text-anchor="middle" dominant-baseline="middle">${n}</text>`;
      }).join("");
      const box = el("div", "demo wheel", `<svg viewBox="-104 -112 208 216"><g class="spin">${segs}</g>` +
        `<circle r="18" fill="var(--bg)"/><circle r="7" fill="var(--accent)"/><path class="pin" d="M-9 -112h18l-9 16z" fill="#fff"/></svg>` +
        `<div class="out"><b>Sanne</b><span>Drink 2</span></div>`);
      const turn = 3 * 360 + (360 - (pick * step + step / 2));
      const tl = gs.timeline()
        .from(box.querySelector("svg"), { scale: .6, rotation: -40, opacity: 0, duration: .8, ease: "back.out(1.4)" })
        .to(box.querySelector(".spin"), { rotation: turn, svgOrigin: "0 0", duration: 2.2, ease: "power4.out" }, .15)
        .from(box.querySelector(".out"), { y: 20, opacity: 0, duration: .4, ease: "back.out(2)" }, 2.2);
      return [box, tl];
    },
    nooit(gs) {
      const box = el("div", "demo nooit", `<div class="q">Ik heb nog nooit <b>karaoke gezongen</b></div>` +
        `<div class="pct"><span>0</span>%</div><div class="bar"><i></i></div><div class="sub">11 van de 15 gasten wel</div>`);
      const n = { v: 0 }, out = box.querySelector(".pct span");
      const tl = gs.timeline()
        .from(box.querySelector(".q"), { y: 24, opacity: 0, duration: .6, ease: "power3.out" })
        .from(box.querySelector(".pct"), { scale: .5, opacity: 0, duration: .5, ease: "back.out(1.8)" }, .2)
        .to(n, { v: 73, duration: 1.6, ease: "power2.out", onUpdate: () => { out.textContent = Math.round(n.v); } }, .35)
        .fromTo(box.querySelector(".bar i"), { scaleX: 0 }, { scaleX: .73, transformOrigin: "0 50%", duration: 1.6, ease: "power2.out" }, .35)
        .from(box.querySelector(".sub"), { opacity: 0, duration: .4 }, 1.8);
      return [box, tl];
    },
    trivia(gs) {
      const rows = [["Canberra", 7, "Lisa, Daan, Tom…"], ["Sydney", 4, "Noor, Sem…"], ["Melbourne", 2, "Mila, Ruben"]];
      const box = el("div", "demo trivia", `<div class="q">Wat is de hoofdstad van Australië?</div>` +
        `<ol>${rows.map(([a, n, who]) => `<li><span class="n">${n}</span><b>${a}</b><small>${who}</small></li>`).join("")}</ol>`);
      const tl = gs.timeline()
        .from(box.querySelector(".q"), { y: 24, opacity: 0, duration: .6, ease: "power3.out" })
        .from(box.querySelectorAll("li"), { x: -40, opacity: 0, duration: .6, ease: "power3.out", stagger: .25 }, .9)
        .add(() => box.querySelector("li").classList.add("on"), 1.9);
      return [box, tl];
    },
    scan(gs) {   // a phone moves over the code, and it is connected
      const box = el("div", "demo scan", `<div class="code">${ic("qr-code")}<i></i></div><div class="ok">${ic("wifi")}<b>Verbonden</b></div>`);
      const tl = gs.timeline()
        .from(box.querySelector(".code"), { scale: .6, opacity: 0, duration: .6, ease: "back.out(1.6)" })
        .fromTo(box.querySelector("i"), { top: "8%", opacity: 1 }, { top: "90%", duration: .6, ease: "power1.inOut", yoyo: true, repeat: 1 }, .5)
        .to(box.querySelector("i"), { opacity: 0, duration: .2 }, 1.7)
        .from(box.querySelector(".ok"), { y: 24, scale: .8, opacity: 0, duration: .45, ease: "back.out(2)" }, 1.8);
      return [box, tl];
    },
    next(gs) {   // three songs race for the most votes
      const box = el("div", "demo next", [["Zomeravond", 9], ["Neonlicht", 5], ["Laatste ronde", 3]].map(([t, n]) => `<div><i></i><b>${t}</b><span>${n}</span></div>`).join(""));
      const bars = box.querySelectorAll("i");
      const tl = gs.timeline()
        .from(box.children, { y: 24, opacity: 0, duration: .4, ease: "power3.out", stagger: .08 })
        .fromTo(bars, { scaleX: 0 }, { scaleX: i => [.95, .55, .33][i], duration: 1.2, ease: "power2.out" }, .3)
        .add(() => box.firstElementChild.classList.add("on"), 1.5)
        .to(box.firstElementChild, { scale: 1.05, duration: .3, ease: "back.out(3)" }, 1.5);
      return [box, tl];
    },
    skip(gs) {
      const box = el("div", "demo skip", `<div class="th">${ic("thumbs-down")}</div><div class="n"><b>1</b>/4</div><div class="ok">${ic("skip-forward")}<b>Volgende nummer</b></div>`);
      const n = box.querySelector(".n b"), th = box.querySelector(".th"), tl = gs.timeline().from(th, { scale: .4, opacity: 0, duration: .4, ease: "back.out(2)" });
      [2, 3, 4].forEach((v, i) => tl.add(() => { n.textContent = v; }, .55 + i * .35).fromTo(th, { rotation: 0, scale: 1 }, { rotation: -14, scale: 1.15, duration: .12, yoyo: true, repeat: 1 }, .55 + i * .35));
      return [box, tl.from(box.querySelector(".ok"), { y: 24, scale: .8, opacity: 0, duration: .4, ease: "back.out(2)" }, 1.6)];
    },
    msg(gs) {
      const box = el("div", "demo msg", `<div class="b"><b>Sanne</b>Gefeliciteerd Tim!</div><div class="b"><b>Noor</b>Dansen jullie mee?</div>`);
      return [box, gs.timeline().from(box.children, { y: 120, scale: .4, opacity: 0, duration: .6, ease: "back.out(1.6)", stagger: .55 }, .1)];
    },
    photos(gs) {
      const box = el("div", "demo photos", ["#6d8f71", "#b98c5a", "var(--accent)"].map(c => `<div><i style="background:linear-gradient(160deg,${c},#1b2a1d)">${ic("users")}</i></div>`).join(""));
      return [box, gs.timeline().fromTo(box.children, { y: "60cqh", rotation: 40, opacity: 0 },
        { y: 0, x: i => (i - 1) * 9 + "cqmin", rotation: i => [-13, 7, -3][i], opacity: 1, duration: .65, ease: "back.out(1.3)", stagger: .28 }, .05)];
    },
    help(gs) {
      const box = el("div", "demo help", [["Sanne", "Host", "#a1cca5"], ["Tim", "Helpt mee", "#e0b15c"], ["Noor", "Helpt mee", "#8fb8de"]].map(([n, what, c]) =>
        `<div><i style="--c:${c}">${n[0]}</i><b>${n}</b><small>${ic("star")}${what}</small></div>`).join(""));
      const tl = gs.timeline()
        .from(box.children, { x: -40, opacity: 0, duration: .6, ease: "power3.out", stagger: .18 })
        .from(box.querySelectorAll("i"), { scale: 0, duration: .5, ease: "back.out(2.4)", stagger: .18 }, .2);
      return [box, tl];
    },
    req(gs) {   // typed on a phone, thrown at the tv, and there it is with the name
      const row = (t, a, by) => `<div class="r${by ? " me" : ""}"><i></i><span>${by ? `<small>Aangevraagd door ${by}</small>` : ""}<b>${t}</b> · ${a}</span></div>`;
      const box = el("div", "demo req", `<div class="tvs"><h4>Hierna</h4>${row("Zomeravond", "De Voorbeelden", "Lisa")}${row("Neonlicht", "Stadslichten")}${row("Laatste ronde", "Het Vreugdeteam")}</div>` +
        `<div class="ph"><div class="in"><span></span></div><div class="hit"><i></i><b>Zomeravond</b></div><div class="bt">Aanvragen</div></div>`);
      const q = s => box.querySelector(s), typed = q(".in span"), n = { v: 0 }, me = q(".me");
      const tl = gs.timeline()
        .from(q(".tvs"), { scale: .85, opacity: 0, duration: .5, ease: "back.out(1.4)" })
        .from(q(".ph"), { y: 120, rotation: 10, opacity: 0, duration: .6, ease: "back.out(1.5)" }, .15)
        .to(n, { v: 5, duration: .6, ease: "none", onUpdate: () => { typed.textContent = "Zomer".slice(0, Math.round(n.v)); } }, .6)
        .from(q(".hit"), { y: 20, opacity: 0, duration: .35, ease: "back.out(2)" }, 1.2)
        .to(q(".bt"), { scale: .88, duration: .1, yoyo: true, repeat: 1 }, 1.7)
        .to(q(".hit"), { y: -160, scale: .4, opacity: 0, duration: .45, ease: "power3.in" }, 1.85)
        .fromTo(me, { height: 0, opacity: 0 }, { height: "auto", opacity: 1, duration: .4, ease: "power3.out" }, 2.2)
        .from(me.querySelector("small"), { scale: 2.6, opacity: 0, transformOrigin: "0 50%", duration: .4, ease: "power4.in" }, 2.35);
      return [box, tl];
    },
    wod(gs) {
      const box = el("div", "demo wod", `<div class="cards"><div class="c t"><small>Waarheid</small><b>Wie is je crush?</b></div>` +
        `<div class="c d"><small>Durven</small><b>Doe je beste dansje, 20 seconden</b></div></div><div class="who">Daan is aan de beurt</div>`);
      const [t, d] = box.querySelectorAll(".c");
      const tl = gs.timeline()
        .from(box.querySelector(".who"), { y: -16, opacity: 0, duration: .5, ease: "power3.out" })
        .from([t, d], { rotationY: 180, y: 40, opacity: 0, duration: .8, ease: "back.out(1.3)", stagger: .15 }, .15)
        .to(t, { scale: .86, opacity: .35, duration: .5, ease: "power2.inOut" }, 1.6)
        .to(d, { scale: 1.03, duration: .5, ease: "back.out(2)" }, 1.6)
        .add(() => d.classList.add("on"), 1.7);
      return [box, tl];
    },
  };

  // ---------- the welcome show: the host starts it, or the first three guests do ----------
  const qrCard = (text, logo) => {   // a QR code on a white card
    const c = document.createElement("canvas");
    c.width = c.height = 600;
    if (typeof Qr !== "undefined") Qr.paint(c, text, { logo });
    const card = el("div", "qrc");
    card.append(c);
    return card;
  };
  const ic = name => typeof Icon !== "undefined" ? Icon.svg(name) : "";
  const WELCOME = {
    join(url) {
      return gs => {
        const box = el("div", "demo join");
        box.append(qrCard(url, true));
        box.insertAdjacentHTML("beforeend", `<ol class="steps"><li><b>1</b>Scan</li><li><b>2</b>Naam invullen</li><li><b>3</b>Meedoen</li></ol>`);
        const tl = gs.timeline()
          .from(box.querySelector(".qrc"), { scale: .7, opacity: 0, rotation: -4, duration: .8, ease: "back.out(1.6)" })
          .from(box.querySelectorAll(".steps li"), { y: 20, opacity: 0, duration: .5, ease: "power3.out", stagger: .25 }, .5);
        return [box, tl];
      };
    },
    tonight(list) {
      return gs => {
        const box = el("div", "demo tonight", list.map(([icon, name]) => `<div class="chip">${ic(icon)}<span>${esc(name)}</span></div>`).join(""));
        const tl = gs.timeline().from(box.children, { y: 24, opacity: 0, scale: .9, duration: .5, ease: "back.out(1.7)", stagger: .12 });
        return [box, tl];
      };
    },
    wifi(w) {
      return gs => {
        const box = el("div", "demo wifi");
        box.append(qrCard(w.qr, false));
        box.insertAdjacentHTML("beforeend", `<div class="wl"><span>Netwerk</span><b>${esc(w.ssid)}</b>` +
          (w.password ? `<span>Wachtwoord</span><b>${esc(w.password)}</b>` : "") + `</div>`);
        const tl = gs.timeline()
          .from(box.querySelector(".qrc"), { scale: .7, opacity: 0, duration: .7, ease: "back.out(1.6)" })
          .from(box.querySelectorAll(".wl > *"), { x: -16, opacity: 0, duration: .45, ease: "power3.out", stagger: .1 }, .4);
        return [box, tl];
      };
    },
    rules(rules, icons = []) {
      return gs => {
        const box = el("div", "demo rules", rules.map((r, i) => `<div class="rule"><b>${icons[i] ? Icon.svg(icons[i]) : i + 1}</b><span>${Icon.rich(r)}</span></div>`).join(""));
        const tl = gs.timeline().from(box.children, { x: -30, opacity: 0, duration: .55, ease: "power3.out", stagger: .2 });
        return [box, tl];
      };
    },
  };
  // What is on tonight, in the order guests care about
  const TONIGHT = [["trivia", "trophy", "PubQuiz"], ["rad", "party-popper", "Rad van fortuin"], ["nooit", "hand", "Ik heb nog nooit…"],
    ["wod", "flame", "Waarheid of durven"], ["quiz", "music", "Raad het nummer"], ["year", "hourglass", "Raad het jaar"],
    ["buzz", "bell", "Snelle ronde"], ["tek", "pencil", "Tekenen en raden"], ["bingo", "grid-3x3", "Muziekbingo"], ["req", "list-music", "Verzoeknummers"],
    ["next", "vote", "Stem op het volgende nummer"], ["skip", "skip-forward", "Skip-stemmen"], ["msg", "message-square-text", "Berichten op het scherm"], ["emo", "sparkles", "Emoji's op het scherm"],
    ["photos", "camera", "Foto's delen"]];

  /** The helpers by name, each with a round initial; "" without them. */
  const helperRow = l => {
    l = (l || []).filter(h => h.co);
    return l.length ? `<div class="helpers"><b>Samen met</b>${l.map(h =>
      `<span><i style="--c:${/^#[0-9a-f]{6}$/.test(h.c) ? h.c : "#a1cca5"}">${esc([...h.n][0].toUpperCase())}</i>${esc(h.n)}</span>`).join("")}</div>` : "";
  };

  /** The welcome show: w from the Hub ({text, host, rules}), d the Hub's whole answer (guest page, what is on, wifi). */
  function welcome(gs, w, d) {
    // Unlike "Nieuw in FeestDisplay" it also plays with reduced motion: the host asked for it and guests need it
    gs = gs || window.gsap;
    // Not over the startup screen: wait until it has gone (at most 15 s)
    const sp = document.getElementById("splash");
    if (sp && !sp.classList.contains("gone") && (w.tries = (w.tries || 0) + 1) < 50) return setTimeout(() => welcome(gs, w, d), 300);
    if (!gs || document.getElementById("reveal")) return;
    const has = d.guest_has || {}, items = [];
    if (d.guest) items.push([WELCOME.join(d.guest), "Zo doe je mee", "Verbind met de wifi, scan de code met je camera, vul je naam in en speel mee op je telefoon."]);
    const on = TONIGHT.filter(([k]) => has[k]).slice(0, 8).map(([, icon, name]) => [icon, name]);
    if (on.length) items.push([WELCOME.tonight(on), "Vanavond", "Dit staat aan op de gastenpagina. Kijk er gerust vaker, er komt vanavond nog meer bij."]);
    if (d.wifi && d.wifi.ssid) items.push([WELCOME.wifi(d.wifi), "Geen wifi?", "Scan de code of typ het wachtwoord over, dan doe je ook zonder bereik mee."]);
    if ((w.rules || []).length) items.push([WELCOME.rules(w.rules, w.rule_icons), "Huisregels", w.host ? `Van ${w.host}, met liefde.` : "Even een paar afspraken voor vanavond."]);
    // Nothing to fill the slides with (no guest page, wifi or rules): then only the welcome itself and the end
    const who = w.host || "";   // the host's name from the dashboard; without it "Welkom op het feest"
    play(gs, {
      // "Welkom bij Sanne" with the host's own line under it; without a host name the line itself is the big one
      intro: `<div class="eyebrow">Welkom${who ? " bij" : ""}</div><div class="ver name"><span class="new">${who ? esc(who) : Icon.rich(w.text || "op het feest")}</span></div>` +
        (who && w.text ? `<div class="lead">${Icon.rich(w.text)}</div>` : "") + helperRow(w.hosts),
      items, show: 5, seen: "", day: true, outro: ["Veel plezier vanavond", d.guest ? "Scan de QR-code op het scherm en doe mee" : ""],
    });
  }

  /** Sparks from the middle of a box, in the accent colour and white. A slow screen (lite) gets fewer. */
  function sparks(gs, host, count) {
    const lite = document.body.classList.contains("lite"), box = el("div", "sparks"), scr = host.closest("#reveal"), unit = Math.min(scr.clientWidth, scr.clientHeight) / 100;   // over the screen: past the edges of the demo
    for (let i = 0; i < (lite ? count / 3 : count); i++) box.append(el("i"));
    host.append(box);
    gs.to(box.children, { scale: 0, duration: .7, delay: .8, ease: "power2.in" });
    gs.fromTo(box.children, { x: 0, y: 0 }, { duration: "random(1, 1.7)", ease: "power3.out", rotation: "random(-360, 360)",
      x: i => Math.cos(i * 2.4) * (25 + i * 47 % 60) * unit, y: i => (Math.sin(i * 2.4) * (20 + i * 31 % 45) + 8) * unit, onComplete: () => box.remove() });
  }
  /** The words of an epic one: each word slams onto the screen with a shockwave, over rays that turn behind it. */
  function slam(gs, root, text) {
    const parts = text.match(/[^.?]+[.?]?/g).map(s => s.trim());
    const box = el("div", "epic", `<div class="rays"></div>${parts.map(() => `<div class="ring"></div>`).join("")}<div class="say">${parts.map(s => `<b>${esc(s)}</b>`).join("")}</div>`);
    root.append(box);
    const say = box.querySelector(".say"), rings = box.querySelectorAll(".ring"), tl = gs.timeline({ onComplete: () => box.remove() });
    tl.fromTo(box.querySelector(".rays"), { opacity: 0, rotation: 0, scale: .6 }, { opacity: 1, rotation: 24, scale: 1.1, duration: EPIC, ease: "power2.out" }, 0);
    [...say.children].forEach((b, i) => {
      const at = .1 + i * .6;
      tl.fromTo(b, { scale: 3.4, opacity: 0 }, { scale: 1, opacity: 1, duration: .3, ease: "power4.in" }, at)
        .call(() => { sound(i ? "special" : "land"); sparks(gs, box, 36); }, null, at + .28)
        .fromTo(rings[i], { scale: .1, opacity: .9 }, { scale: 1, opacity: 0, duration: .9, ease: "power2.out" }, at + .28)
        .fromTo(say, { y: "1.6cqh" }, { y: 0, duration: .45, ease: "elastic.out(1.2, .3)" }, at + .3);
    });
    return tl.to(say, { scale: 1.5, opacity: 0, duration: .3, ease: "power3.in" }, EPIC - .3)
      .to(box.querySelector(".rays"), { opacity: 0, duration: .3 }, EPIC - .3);
  }

  /** Tekenen en raden, over the whole screen: it turns into a sheet of paper, a giant pencil draws, the guesses fly in,
   *  and then someone has it and the drawing comes alive. Returns the timeline. */
  const PAINT = 7.6;
  function paint(gs, root, title) {
    const S = typeof Sound !== "undefined" ? Sound : null;
    const lines = [["M60 118h80v62H60z", "#1b1f1c", .75], ["M46 122l54-48 54 48", "#d93a32", .5], ["M90 180v-36h20v36", "#8a5a34", .4], ["M118 130h14v14h-14z", "#2f7fd6", .35],
      ["M126 96v-22h12v32", "#1b1f1c", .3], ["M184 30a15 15 0 1 1-.1 0", "#f08a24", .4]];
    const box = el("div", "paint", `<svg viewBox="0 0 220 200"><g class="rays2" stroke="#f08a24">${[...Array(10)].map((_, i) => `<path d="M184 21v-9" transform="rotate(${i * 36} 184 45)"/>`).join("")}</g>` +
      `<g class="smoke"><circle cx="133" cy="66" r="5"/><circle cx="139" cy="54" r="7"/><circle cx="134" cy="38" r="9"/></g><rect class="lamp" x="118" y="130" width="14" height="14"/>` +
      lines.map(([d, c]) => `<path class="l" d="${d}" stroke="${c}" pathLength="1"/>`).join("") +
      `<g class="pen"><g transform="rotate(35)"><path d="M0 0l-6-15h12z" fill="#f3d3a2"/><path d="M0 0l-2.2-5.5h4.4z" fill="#1b1f1c"/><path d="M-6-15h12v-62h-12z" fill="#ffc83d"/><path d="M-2-15h4v-62h-4z" fill="#ffdf85"/><path d="M-6-77h12v-6h-12z" fill="#b9c0c7"/><path d="M-6-83h12v-7q0-4-6-4t-6 4z" fill="#ef7d8a"/></g></g></svg>` +
      `<div class="gs a"><b>Daan</b>Een tent?</div><div class="gs b"><b>Noor</b>Een kasteel?</div><div class="gs c"><b>Tim</b>Een vogelhuisje?</div>` +
      `<div class="hit"><small>Lisa heeft het</small><b>Een huis!</b><span>+84</span></div><div class="flash"></div><div class="name"><b>${esc(title)}</b><span>Nieuw</span></div>`);
    root.append(box);
    const q = x => box.querySelector(x), all = x => box.querySelectorAll(x), pen = q(".pen"), tl = gs.timeline({ onComplete: () => box.remove() });
    const at = (x, y) => pen.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    at(230, -40);
    tl.fromTo(box, { clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(75% at 50% 50%)", duration: .55, ease: "power3.in" }, 0)
      .call(() => sound("special"), null, .1);
    let t = .5, from = [230, -40];
    all(".l").forEach((path, i) => {   // the pencil goes to where the line starts, and draws it
      const len = path.getTotalLength(), a = path.getPointAtLength(0), b = path.getPointAtLength(len), f = from, go = { v: 0 }, d = { v: 0 }, long = lines[i][2];
      tl.to(go, { v: 1, duration: .16, ease: "power2.inOut", onUpdate: () => at(f[0] + (a.x - f[0]) * go.v, f[1] + (a.y - f[1]) * go.v) }, t)
        .fromTo(path, { strokeDashoffset: 1.05 }, { strokeDashoffset: 0, duration: long, ease: "none" }, t + .16)
        .to(d, { v: 1, duration: long, ease: "none", onUpdate: () => { const p = path.getPointAtLength(len * d.v); at(p.x, p.y); } }, t + .16);
      from = [b.x, b.y];
      t += .16 + long;
    });
    [[".a", 1.5], [".b", 2.4], [".c", 3.3]].forEach(([c, w]) => tl.call(() => sound("pop"), null, w)
      .fromTo(q(c), { scale: 0, rotation: -14 }, { scale: 1, rotation: 0, duration: .4, ease: "back.out(2.4)" }, w)
      .to(q(c), { x: "1.2cqmin", duration: .06, yoyo: true, repeat: 5 }, w + .5)   // no…
      .to(q(c), { opacity: .45, scale: .88, duration: .25 }, w + .8));
    const hit = t + .25;
    tl.to(pen, { opacity: 0, duration: .15 }, hit - .15)
      .call(() => { if (S) S.bang(); sound("yes"); sparks(gs, box, 80); setTimeout(() => box.isConnected && sparks(gs, box, 50), 300); }, null, hit)
      .fromTo(q(".flash"), { opacity: 1 }, { opacity: 0, duration: .6, immediateRender: false }, hit)
      .to(all(".gs"), { opacity: 0, scale: 0, duration: .2 }, hit - .1)
      .fromTo(q(".hit"), { scale: 5, opacity: 0, rotation: 8 }, { scale: 1, opacity: 1, rotation: -4, duration: .32, ease: "power4.in" }, hit - .28)
      .fromTo(q("svg"), { scale: 1 }, { scale: 1.06, duration: .5, ease: "elastic.out(1.4, .35)" }, hit)
      .to(q(".lamp"), { opacity: 1, duration: .2 }, hit + .1)   // the house comes alive
      .fromTo(q(".rays2"), { opacity: 0, rotation: 0, svgOrigin: "184 45" }, { opacity: 1, rotation: 60, svgOrigin: "184 45", duration: 2.4, ease: "none" }, hit)
      .fromTo(all(".smoke circle"), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .6, stagger: .3 }, hit + .1)
      .fromTo(q(".hit span"), { scale: 0 }, { scale: 1, duration: .45, ease: "back.out(3)" }, hit + .5)
      .fromTo(q(".name"), { y: "14cqh", opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: "back.out(1.5)" }, .9)
      .to(box, { clipPath: "circle(0% at 50% 50%)", duration: .4, ease: "power3.in" }, PAINT - .4);
    return tl;
  }

  /** The big reveal: everything goes black and quiet, a heartbeat, and then each holiday game crashes in.
   *  Returns [timeline, seconds]. */
  function bigReveal(gs, root, games) {
    const lite = document.body.classList.contains("lite"), S = typeof Sound !== "undefined" ? Sound : null;
    const art = typeof Hub !== "undefined" && Hub.art ? Hub.art : { sleigh: () => "", rocket: "" };
    const box = el("div", "big", `<div class="wait">${games.length > 1 ? "Wacht. Er is nog iets…" : "Wacht. Er is nog één ding…"}</div><div class="scene"></div><div class="flash"></div>`);
    root.append(box);
    const scene = box.querySelector(".scene"), wait = box.querySelector(".wait"), flash = box.querySelector(".flash"), tl = gs.timeline();
    const beat = at => tl.call(() => { if (S) S.climb(0); }, null, at).call(() => { if (S) S.climb(.1); }, null, at + .22)
      .fromTo(wait, { scale: 1 }, { scale: 1.05, duration: .12, yoyo: true, repeat: 1, ease: "power1.out" }, at);
    tl.call(() => document.body.classList.add("blackout"), null, 0)   // the garland and the snow go out too
      .fromTo(box, { opacity: 0 }, { opacity: 1, duration: .7, ease: "power1.in" }, 0)
      .fromTo(wait, { opacity: 0 }, { opacity: 1, duration: .8 }, 1.5);
    beat(1.9); beat(2.8); beat(3.5);
    tl.to(wait, { opacity: 0, duration: .3 }, 4.1).call(() => { if (S) S.whoosh(1); }, null, 3.7);
    let at = 4.6;
    games.forEach(([key, title, line, when], i) => {
      const race = key === "race", hit = at + (race ? 1.5 : 1.3), out = hit + 4.2, s = el("div", "g " + key,
        `<div class="rays"></div><div class="ring"></div><div class="ring"></div>` +
        (race ? `<div class="run">${["#2f8f4e", "#3b82d6", "#e0a92e"].map(c => `<div>${art.sleigh(c)}</div>`).join("")}</div>` : `<div class="stars">${"<i></i>".repeat(lite ? 20 : 50)}</div>`) +
        `<div class="art">${race ? art.sleigh("#c8323a") : art.rocket}</div>` +
        `<div class="say"><b>${esc(title)}</b><p>${esc(line)}</p><span>${esc(when)}</span></div>`);
      const q = x => s.querySelector(x), pic = q(".art");
      s.style.visibility = "hidden";
      scene.append(s);
      tl.set(s, { visibility: "visible" }, at);
      if (race) {   // three sleighs shoot past in the dark, and then the big one comes in
        tl.call(() => { sound("racego"); if (S) S.whoosh(1.2); }, null, at)
          .fromTo(s.querySelectorAll(".run > div"), { x: "-60cqw" }, { x: "150cqw", duration: 1.15, ease: "power1.in", stagger: .16 }, at)
          .fromTo(pic, { x: "-120cqw", rotation: -8 }, { x: 0, rotation: 0, duration: .5, ease: "power3.in" }, hit - .5)
          .to(pic, { y: "-1.4cqmin", rotation: -1.5, duration: .22, yoyo: true, repeat: 15, ease: "sine.inOut" }, hit + .3);
      } else {      // the rocket climbs out of the dark and goes off
        s.querySelectorAll(".stars i").forEach(e => { e.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;opacity:${.2 + Math.random() * .6}`; });
        tl.call(() => { if (S) S.rocket(1.3, 1); }, null, at)
          .fromTo(pic, { y: "95cqh" }, { y: 0, duration: 1.3, ease: "power2.out" }, at)
          .fromTo(pic, { rotation: -2 }, { rotation: 2, duration: .08, yoyo: true, repeat: 15 }, at)
          .fromTo(q(".stars"), { y: "-20cqh" }, { y: "6cqh", duration: 5.5, ease: "power1.out" }, at);
      }
      tl.call(() => { if (S) { if (race) S.bang(); else { S.shell(1); setTimeout(() => S.shell(.8), 190); } } sparks(gs, s, 90); setTimeout(() => s.isConnected && sparks(gs, s, 60), 260); }, null, hit)
        .fromTo(flash, { opacity: 1 }, { opacity: 0, duration: .8, ease: "power2.out", immediateRender: false }, hit)
        .fromTo(q(".rays"), { opacity: 0, scale: .5, rotation: 0 }, { opacity: 1, scale: 1.1, duration: .7, ease: "power3.out" }, hit)
        .to(q(".rays"), { rotation: 40, duration: 4.2, ease: "none" }, hit)
        .fromTo(s.querySelectorAll(".ring"), { scale: .05, opacity: 1 }, { scale: 1, opacity: 0, duration: 1.1, ease: "power2.out", stagger: .16, immediateRender: false }, hit)
        .fromTo(q("b"), { scale: 5, opacity: 0 }, { scale: 1, opacity: 1, duration: .32, ease: "power4.in" }, hit - .28)
        .fromTo(scene, { x: 0, y: 0 }, { keyframes: [{ x: "1.6cqmin", y: "-1.2cqmin" }, { x: "-1.4cqmin", y: "1cqmin" }, { x: ".8cqmin", y: ".6cqmin" }, { x: 0, y: 0 }], duration: .4 }, hit)
        .fromTo(q("p"), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: "power3.out" }, hit + .6)
        .fromTo(q("span"), { scale: 0 }, { scale: 1, duration: .5, ease: "back.out(2.4)" }, hit + 1.1)
        .call(() => { if (S) S.sparkle(); }, null, hit + 1.1)
        .to(s, { opacity: 0, duration: .45, ease: "power2.in" }, out - .45);
      if (!race) {   // it is gone: only fireworks, left and right of the words
        tl.to(pic, { scale: 1.6, opacity: 0, duration: .12 }, hit);
        [[1.3, "22%", "24%"], [2, "79%", "28%"], [2.7, "30%", "80%"], [3.1, "72%", "78%"]].forEach(([t, left, top]) => tl.call(() => {
          const spot = el("div", "pop");
          spot.style.cssText = `left:${left};top:${top}`;
          s.append(spot);
          if (S) S.shell(.6);
          sparks(gs, spot, 36);
        }, null, hit + t));
      }
      if (i < games.length - 1) beat(out + .25);   // dark again, one heartbeat
      at = out + (i < games.length - 1 ? 1 : 0);
    });
    tl.call(() => document.body.classList.remove("blackout"), null, at).to(box, { opacity: 0, duration: .6, onComplete: () => box.remove() }, at);
    return [tl, at + .2];
  }

  // ---------- Father Christmas, before the show ----------
  /** Christmas: at every start on these three days, also on a screen that has seen the show already. */
  function wish() {
    const n = new Date();
    return params.get("kerst") === "1" || (n.getMonth() === 11 && n.getDate() >= 24 && n.getDate() <= 26);
  }
  const MARK = `<path fill="#fff" d="M144 25A17 17 0 0 1 144 59A27 27 0 0 0 117 86V103H142A17 17 0 0 1 142 137H117V170A61 61 0 0 1 56 231A17 17 0 0 1 56 197A27 27 0 0 0 83 170V137H62A17 17 0 0 1 62 103H83V86A61 61 0 0 1 144 25Z"/><circle cx="202" cy="44" r="21" fill="#ffd166"/>`;
  /** Presents on a rope, the sleigh with Father Christmas, and three reindeer with Rudolph in front. */
  function team(deer) {
    const gift = (x, y, c, dark) => `<g class="gift" data-o="${x} ${y}"><path d="M${x} ${y}v26" stroke="#e8d9b0" stroke-width="2.5"/><g transform="translate(${x} ${y + 26})">
      <path d="M0 8C-20-14-26 6 0 8C26 6 20-14 0 8" fill="none" stroke="#ffd166" stroke-width="5" stroke-linejoin="round"/>
      <rect x="-31" y="19" width="62" height="52" rx="4" fill="${c}"/><rect x="-35" y="8" width="70" height="15" rx="4" fill="${dark}"/><path d="M-6 8h12v15h-12z" fill="#ffd166"/>
      <g transform="translate(-23 24) scale(.172)">${MARK}</g></g></g>`;
    return `<svg viewBox="0 0 800 236"><path d="M272 128C214 156 120 112 34 132" fill="none" stroke="#e8d9b0" stroke-width="3" stroke-linecap="round"/>
      ${gift(222, 139, "#c8323a", "#a3232b")}${gift(134, 129, "#2f7d4f", "#215c39")}${gift(46, 130, "#2f62b5", "#224a8c")}
      <g class="rein" fill="none" stroke="#5b3a21" stroke-width="3"><path d="M437 128Q480 142 525 120T632 108T738 96"/><path d="M455 152Q490 150 512 140M560 132L616 126M668 120L722 114"/></g>
      ${[[327, 72, "#3a2417"], [434, 60, "#3a2417"], [541, 48, "#ff3b30"]].map(([x, y, nose]) => `<g transform="translate(${x} ${y}) scale(1.36)">${deer(nose)}</g>`).join("")}
      <g transform="translate(250 62) scale(1.9)">
        <path d="M10 68h84c12 0 17-6 17-15" fill="none" stroke="#e0a92e" stroke-width="4" stroke-linecap="round"/><path d="M30 55v12M80 55v12" stroke="#e0a92e" stroke-width="4"/>
        <path d="M20 40c-6-15 1-25 7-29l-3-7h18l-3 7c7 4 13 15 8 29z" fill="#8a5a34"/><path d="M26 11h14" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/>
        <path d="M52 46c0-17 6-25 18-25s18 8 18 25z" fill="#d62828"/><path d="M70 22v24" stroke="#fff" stroke-width="5"/>
        <path d="M80 28l15 7" stroke="#b81f1f" stroke-width="8" stroke-linecap="round"/><circle cx="97" cy="36" r="4.5" fill="#1b1f1c"/>
        <g class="arm" data-o="59 29"><path d="M59 29L47 13" stroke="#b81f1f" stroke-width="8" stroke-linecap="round"/><path d="M48.500 15L45 10.500" stroke="#fff" stroke-width="9"/><circle cx="43" cy="7" r="5" fill="#1b1f1c"/></g>
        <circle cx="72" cy="10" r="10" fill="#f3c6a0"/><path d="M62 11c-1 13 4 20 11 20s12-8 10-19c-3 4-7 3-10 3s-8 0-11-4z" fill="#fff"/>
        <path d="M71 15q4 3 8 0" fill="none" stroke="#c8323a" stroke-width="1.6" stroke-linecap="round"/><circle cx="76" cy="11.500" r="2.300" fill="#e58a72"/><circle cx="72" cy="7.500" r="1.200" fill="#1b1f1c"/><circle cx="79" cy="7.500" r="1.200" fill="#1b1f1c"/>
        <path d="M61 4C60-10 70-16 78-10C83-6 84-1 83 4z" fill="#d62828"/><path d="M72-12C62-19 52-15 48-7C56-9 60-6 63-1z" fill="#b81f1f"/><circle cx="47" cy="-5" r="4.500" fill="#fff"/><rect x="59" y="0" width="26" height="6.500" rx="3.200" fill="#fff"/>
        <path d="M9 23c-5 20 4 34 20 34h54c15 0 21-10 19-27c-11 3-11 10-21 10H35c-13 0-10-17-26-17z" fill="#1f7a4a"/><path d="M8 24c8 0 9 6 12 10" fill="none" stroke="#ffd166" stroke-width="4.500" stroke-linecap="round"/><path d="M27 49h56" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/>
      </g></svg>`;
  }
  /** Far away he passes the moon, then he comes in big with the presents behind him. He waves while the wish stands there, and flies off. */
  function santa(gs, then) {
    const deer = typeof Hub !== "undefined" && Hub.art && Hub.art.deer;
    if (!deer || document.getElementById("xmas")) return then();
    const lite = document.body.classList.contains("lite"), S = typeof Sound !== "undefined" ? Sound : null, svg = team(deer);
    const pine = (x, h) => `<path d="M${x} ${100 - h}l${h * .17} ${h * .36}h-${h * .06}l${h * .14} ${h * .64}h-${h * .5}l${h * .14}-${h * .64}h-${h * .06}z"/><path fill="#dfeaf5" d="M${x} ${100 - h}l${h * .08} ${h * .17}q-${h * .04} ${h * .05}-${h * .08} 0t-${h * .08} 0z"/>`;
    const root = el("div");
    root.id = "reveal";
    root.innerHTML = `<div id="xmas"><div class="stars">${"<i></i>".repeat(lite ? 24 : 70)}</div><div class="moon"></div><div class="far">${svg}</div>
      <svg class="hills" viewBox="0 0 400 100" preserveAspectRatio="none"><path d="M0 62Q90 30 190 58T400 44V100H0z" fill="#1b3650"/><g fill="#12283c">${[[14, 70], [32, 52], [50, 62], [72, 44], [328, 46], [348, 64], [368, 54], [388, 74]].map(([x, h]) => pine(x, h)).join("")}</g><path d="M0 84Q110 64 220 82T400 76V100H0z" fill="#2b4f70"/></svg>
      <div class="snow">${"<i></i>".repeat(lite ? 16 : 60)}</div><div class="fly"><div>${svg}</div><div class="ho">Ho ho ho!</div></div>
      <div class="wish"><b>${["Merry", "Christmas"].map(w => `<span>${[...w].map(c => `<i>${c}</i>`).join("")}</span>`).join(" ")}</b>
        <small>Een bericht van de Maker</small><p>FeestDisplay wenst jou een fijne kerst</p><em><strong>Mike den Hertog</strong><br>ontwikkelaar FeestDisplay</em></div></div>`;
    document.body.append(root);
    const box = root.firstChild, q = x => box.querySelector(x), all = x => box.querySelectorAll(x), R = Math.random;
    all(".stars i").forEach(e => { e.style.cssText = `left:${R() * 100}%;top:${R() * 70}%;opacity:${.25 + R() * .7}`; });
    all(".snow i").forEach(e => { const z = .4 + R(); e.style.cssText = `left:${R() * 104 - 2}%;width:${z}cqmin;height:${z}cqmin;opacity:${.35 + R() * .5};animation-duration:${9 / z + 3}s;animation-delay:-${R() * 20}s`; });
    const fly = q(".fly"), arm = q(".fly .arm"), last = 17.4;
    let ended = false, dusty = 0;
    const loops = [];
    const end = e => {
      if (ended) return;
      ended = true;
      document.body.classList.remove("blackout");
      tl.pause();
      if (e && S) S.santa("stop");
      root.style.zIndex = 8991;   // fades out over what comes next
      then();
      gs.to(root, { opacity: 0, duration: .8, onComplete: () => { tl.kill(); loops.forEach(l => l.kill()); root.remove(); } });
    };
    // Gold dust falls from the last present while they fly.
    const dust = () => {
      const now = performance.now();
      if (now - dusty < (lite ? 130 : 28)) return;
      dusty = now;
      const g = fly.querySelectorAll(".gift")[2].getBoundingClientRect(), i = el("i", "dust"), u = Math.min(innerWidth, innerHeight) / 100;
      i.style.cssText = `left:${g.x + g.width * R()}px;top:${g.y + g.height * R()}px`;
      box.append(i);
      gs.fromTo(i, { scale: .5 + R() }, { x: -R() * 14 * u, y: (4 + R() * 16) * u, scale: 0, duration: 1 + R(), ease: "power1.out", onComplete: () => i.remove() });
    };
    if (window.speechSynthesis) speechSynthesis.getVoices();   // the list of voices comes in late: ask for it now
    const ring = part => () => { if (S) S.santa(part); };
    const tl = gs.timeline({ onComplete: () => end() });
    root.onclick = end;
    if (!lite) {
      loops.push(gs.to(fly.firstChild, { y: "1.6cqmin", rotation: -1.4, duration: 1.1, yoyo: true, repeat: -1, ease: "sine.inOut" }));
      all(".fly .gift").forEach((g, i) => loops.push(gs.fromTo(g, { rotation: -9, svgOrigin: g.dataset.o }, { rotation: 9, svgOrigin: g.dataset.o, duration: .85 + i * .13, yoyo: true, repeat: -1, ease: "sine.inOut" })));
    }
    tl.call(() => document.body.classList.add("blackout"), null, 0)   // the scene has its own snow
      .fromTo(root, { opacity: 0 }, { opacity: 1, duration: .8 }, 0)
      .fromTo(q(".moon"), { y: "14cqh", opacity: 0 }, { y: 0, opacity: 1, duration: 1.8, ease: "power2.out" }, .2)
      .call(ring("far"), null, .7)
      .fromTo(q(".far"), { x: "-62cqw", y: "9cqh", rotation: -7 }, { x: "62cqw", y: "-9cqh", rotation: -4, duration: 3, ease: "none" }, .8)
      .set(q(".far"), { visibility: "hidden" }, 3.8)
      .call(ring("in"), null, 3.7)
      .fromTo(fly, { x: "-125cqw" }, { x: 0, duration: 2.3, ease: "power2.out", onUpdate: dust }, 3.9)
      .fromTo(fly, { y: "34cqh", rotation: -14, scale: .55 }, { y: 0, rotation: 0, scale: 1, duration: 2.3, ease: "back.out(1.3)" }, 3.9)
      .call(() => { ring("say")(); sparks(gs, box, 60); }, null, 6)
      .fromTo(all(".wish b i"), { y: "-9cqmin", scale: 2.2, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .5, ease: "back.out(1.8)", stagger: .07 }, 6)
      .call(ring("merry"), null, 7.4)   // the tune waits until he has said it
      .fromTo(q(".ho"), { scale: 0, rotation: -12 }, { scale: 1, rotation: -4, duration: .4, ease: "back.out(2.4)" }, 4.7)
      .call(ring("ho"), null, 4.7)   // while he flies in, and again on his way out
      .to(q(".ho"), { scale: 1.09, duration: .16, yoyo: true, repeat: 5, ease: "sine.inOut" }, 5.1)
      .to(q(".ho"), { scale: 0, duration: .3, ease: "back.in(2)" }, 9.5)
      .to(q(".ho"), { scale: 1, duration: .3, ease: "back.out(2.4)" }, last - .5).call(ring("ho"), null, last - .5)
      .fromTo(arm, { rotation: -14, svgOrigin: arm.dataset.o }, { rotation: 24, svgOrigin: arm.dataset.o, duration: .32, yoyo: true, repeat: 27, ease: "sine.inOut" }, 6.2)
      .fromTo(q(".wish small"), { y: "2cqh", opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: "power3.out" }, 8.4)
      .fromTo(q(".wish p"), { y: "3cqh", opacity: 0 }, { y: 0, opacity: 1, duration: .7, ease: "power3.out" }, 8.9)
      .fromTo(q(".wish em"), { opacity: 0 }, { opacity: 1, duration: .7 }, 9.9)
      .to(q(".wish"), { y: "5cqh", opacity: 0, duration: .5, ease: "power2.in" }, last)
      .call(ring("bye"), null, last - .2)
      .to(fly, { x: "-7cqw", rotation: 3, duration: .5, ease: "power2.inOut" }, last - .4)
      .to(fly, { x: "130cqw", y: "-46cqh", rotation: -16, duration: 1.5, ease: "power2.in", onUpdate: dust }, last + .1)
      .to({}, { duration: .5 }, last + 1.6);
    if (+params.get("kerst_at")) tl.seek(+params.get("kerst_at"));
  }

  // ---------- the whole show ----------
  function play(gs, show) {
    show = show || { intro: `<div class="eyebrow">Dit kun jij op het feest</div>` +
        `<div class="ver"><span class="old">${VERSION[0]}</span><span class="new">${VERSION[1]}</span></div>`,
      items: (all().length ? fresh() : ITEMS).map(([demo, title, line, epic]) => [DEMOS[demo] || null, title, line, epic]), show: SHOW, seen: ID(),
      big: all().length ? unseen(holiday()) : holiday(),
      outro: ["Veel plezier vanavond", "Scan de QR-code en kijk wat er nu aanstaat"] };
    const items = show.items;
    const root = el("div", "", "");
    root.id = "reveal";
    const logo = document.querySelector("#idlemark svg, #splash .logo");
    root.innerHTML = `<div class="spot"></div><div class="wave"></div><div class="wave"></div>` +
      `<div class="mark"></div><div class="intro">${show.intro}</div>` +
      `<div class="stage"><div class="slot"></div><div class="txt"><div class="num"></div><h2></h2><p></p></div></div>` +
      `<div class="outro"><b>${esc(show.outro[0])}</b><span>${esc(show.outro[1])}</span></div>` +
      `<div class="prog">${items.map(() => "<i><b></b></i>").join("")}</div>`;
    if (logo) {   // the logo without its tile: the white f and the green dot, straight on the dark screen
      const copy = logo.cloneNode(true);
      copy.removeAttribute("class");
      copy.querySelectorAll("defs, rect").forEach(e => e.remove());
      root.querySelector(".mark").append(copy);
    }
    document.body.append(root);
    const $ = s => root.querySelector(s), mark = $(".mark"), svg = mark.querySelector("svg");
    const slot = $(".slot"), num = $(".num"), h2 = $("h2"), p = $(".txt p");
    let ended = false, big = null;
    const end = () => {
      if (ended) return;
      ended = true;
      if (show.seen) store.set("reveal_seen", show.seen);   // only once it was seen to the end: cut off, it plays again at the next start
      gs.to(root, { opacity: 0, duration: .7, ease: "power1.out", onComplete: () => { tl.kill(); if (big) big.kill(); root.remove(); } });
      document.body.classList.remove("blackout");
      if (big) big.pause();   // no more bangs after a click
    };

    const tl = gs.timeline({ onComplete: end });
    if (!show.day) root.onclick = end;
    // The logo lands: it drops in big, the dot snaps on, two shockwaves run over the screen.
    tl.from($(".spot"), { opacity: 0, scale: .4, duration: 1.2, ease: "power2.out" }, 0)
      .from(mark, { scale: 3.2, opacity: 0, rotation: -18, duration: .7, ease: "power4.in" }, .1)
      .from(root.querySelectorAll(".wave"), { scale: .2, opacity: 1, duration: 1.2, ease: "power2.out", stagger: .15 }, .8)
      .to(root.querySelectorAll(".wave"), { opacity: 0, duration: .9, ease: "power1.in", stagger: .15 }, 1)
      .fromTo(mark, { y: 0 }, { y: "1.4cqh", duration: .1, yoyo: true, repeat: 1, ease: "power1.out" }, .8)
      .call(() => sound(show.day ? "welcome" : "land"), null, .78);   // day: the welcome show sounds like the decoration
    if (svg && svg.querySelector(".px")) tl.from(svg.querySelector(".px"), { scale: 0, transformOrigin: "50% 50%", duration: .7, ease: "elastic.out(1, .35)" }, .9);
    // The version rolls over: the old one slides up and away, the new one comes up from below.
    tl.from($(".eyebrow"), { y: "3cqh", opacity: 0, duration: .5, ease: "power3.out" }, 1.2)
      .from($(".ver"), { y: "4cqh", opacity: 0, duration: .5, ease: "power3.out" }, 1.25)
      .from($(".ver .new"), { yPercent: 110, duration: .6, ease: "back.out(1.6)" }, 2.1);
    if ($(".ver .old")) tl.to($(".ver .old"), { yPercent: -110, duration: .45, ease: "power3.in" }, 1.8);
    if ($(".lead")) tl.from($(".lead"), { opacity: 0, y: 16, duration: .6, ease: "power3.out" }, 2.4);
    if ($(".helpers")) tl.from($(".helpers"), { opacity: 0, y: 16, duration: .6, ease: "power3.out" }, 2.2)
      .from(root.querySelectorAll(".helpers i"), { scale: 0, duration: .5, ease: "back.out(2.2)", stagger: .12 }, 2.3);
    const go = $(".helpers") ? 5 : 3;   // names to read: the welcome stays two seconds longer
    tl
      // The logo goes to the corner, the intro leaves: the stage is free for the new things.
      .to($(".intro"), { y: "-6cqh", opacity: 0, duration: .5, ease: "power2.in" }, go)
      .to(mark, { left: "6cqw", top: document.getElementById("decor-lights") ? "15cqh" : "7cqh", width: "8cqmin", marginTop: 0, duration: .8, ease: "power3.inOut" }, go + .05)
      .to($(".spot"), { opacity: .45, marginTop: 0, duration: .8 }, go + .05)
      .to($(".prog"), { opacity: 1, duration: .5 }, go + .4);

    let at = go + .6;
    items.forEach(([demo, title, line, epic], i) => {
      const bar = root.querySelectorAll(".prog b")[i], from = at, lead = epic ? EPIC - .15 : 0;
      if (epic) {
        tl.add(() => { slot.replaceChildren(); num.textContent = h2.textContent = p.textContent = ""; slam(gs, root, epic); }, at)
          .to(mark, { opacity: 0, duration: .2 }, at).to(mark, { opacity: 1, duration: .4 }, at + lead)
          .call(() => { if (demo) { sound("yes"); sparks(gs, slot, 48); } }, null, at + lead + 2.7);   // where the demos of the epic ones land
        at += lead;
      }
      const SHOW_S = demo ? show.show + (epic ? 1.1 : 0) : PAINT;
      tl.add(() => {
        if (!demo) { big = paint(gs, root, title); return; }   // the whole screen instead of the stage
        const [box, dtl] = demo(gs);
        if (show.day) sound("card");
        slot.replaceChildren(box);
        // Never wider or taller than its half of the screen: on a laptop, a 4:3 or a small screen it gets smaller
        // instead of running into the text or the bars. offset*: the layout, whatever the animation does meanwhile.
        const wide = Math.max(box.offsetWidth, ...[...box.querySelectorAll("*")].map(e => e.offsetWidth || 0));
        const fit = Math.min(1, slot.clientWidth / wide, slot.clientHeight / box.offsetHeight);
        if (fit < 1) gs.set(box, { scale: fit, transformOrigin: "50% 50%" });
        num.textContent = `${String(i + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
        h2.innerHTML = words(title);
        p.textContent = line;
        gs.timeline()
          .fromTo(num, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: .5, ease: "power3.out" })
          .fromTo(h2.querySelectorAll(".w > span"), { yPercent: 110, rotation: 4 }, { yPercent: 0, rotation: 0, duration: .8, ease: "power4.out", stagger: .07 }, .05)
          .fromTo(p, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .7, ease: "power3.out" }, .35)
          .add(dtl, .1);
      }, at)
        .fromTo(bar, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: SHOW_S + lead, ease: "none" }, from)
        .to([slot, $(".txt")], { opacity: 0, y: "-4cqh", duration: .45, ease: "power2.in" }, at + SHOW_S - .45)
        .set([slot, $(".txt")], { opacity: 1, y: 0 }, at + SHOW_S);
      at += SHOW_S;
    });

    if (show.big && show.big.length) {
      const probe = bigReveal(gs, el("div"), show.big);   // only for how long it takes
      probe[0].kill();
      tl.add(() => { slot.replaceChildren(); num.textContent = h2.textContent = p.textContent = ""; big = bigReveal(gs, root, show.big)[0]; }, at);
      at += probe[1];
    }

    // The end: the logo comes back to the middle, one line, and the party screen appears.
    tl.add(() => { slot.replaceChildren(); if (show.day) sound("bye"); }, at)
      .to([$(".prog"), $(".stage")], { opacity: 0, duration: .4 }, at)
      .to(mark, { left: "50%", top: "40%", width: "22cqmin", duration: .8, ease: "power3.inOut" }, at)
      .to($(".spot"), { opacity: 1, duration: .8 }, at)
      .from($(".outro b"), { y: "4cqh", opacity: 0, duration: .6, ease: "power3.out" }, at + .5)
      .from($(".outro span"), { opacity: 0, duration: .5 }, at + .8)
      .to({}, { duration: 1.6 }, at + 1);

    if (+params.get("reveal_at")) tl.seek(+params.get("reveal_at"));   // for testing: start somewhere in the middle
  }

  /** After the startup screen: plays it when this screen hasn't seen this version yet. */
  function maybe(gs) {
    const ask = params.get("reveal");
    if (ask === "0" || (ask !== "1" && ((!all().length && !wish()) || params.get("splash") === "0"))) return;
    if (typeof HA !== "undefined" && HA.embedded() && ask !== "1") return;   // a small card on a dashboard: not there
    if (!gs) return;   // reduced motion: the dashboard's "Wat is er nieuw" tells it too
    const show = () => { if (ask === "1" || all().length) play(gs); }, go = () => wish() ? santa(gs, show) : show();
    // The host can switch it off in the dashboard (Scherm & songtekst). Wait a moment for the Hub's first answer;
    // a screen without a Hub plays it. Switched off, it stays unseen: switched on again, it plays at the next start.
    const hub = typeof Hub !== "undefined" && Hub.revealOn, until = Date.now() + 3000;
    (function check() {
      const on = ask === "1" ? true : hub ? Hub.revealOn() : true;
      if (on === null && Date.now() < until) return setTimeout(check, 200);
      if (on === false) return;
      // Not while the window is hidden or behind others (just after an update, say): then nobody sees it.
      if (document.visibilityState === "visible") return go();
      document.addEventListener("visibilitychange", function shown() {
        if (document.visibilityState !== "visible") return;
        document.removeEventListener("visibilitychange", shown);
        go();
      });
    })();
  }
  return { maybe, welcome, helperRow, ID };
})();
