// "Dit kun jij op het feest": right after the startup screen, the screen shows what guests can do, the new things too.
// The logo lands with a shockwave, the version rolls over, then every new thing gets the whole screen with a small live
// demo. The best ones are epic: first the words slam in over turning rays, then the demo, with sparks when it lands.
// The handy things in between are short, so all of it takes about a minute; a click or tap ends it. A screen shows each thing until it has played to
// the end once: something new in ITEMS plays by itself, without what that screen has shown before.
// With Christmas (24, 25 and 26 December) Father Christmas comes by before it, right after the startup screen, at every start (?kerst=1 to test).
// ?reveal=1 always plays it, ?reveal=0 never (and not in the Home Assistant card).
"use strict";
const Reveal = (() => {
  const VERSION = ["6.5", "6.6"];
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
    ["juice", "juicewrld.io", "De nieuwe muziekbron van FeestDisplay"],
    ["bronnen", "Elk scherm zijn eigen bron", "De host kiest per scherm welke muziek je ziet."],
    ["automodus", "Automodus", "De spellen komen vanzelf. Op je telefoon zie je welk spel er hierna komt."],
    ["gasten", "Meer controle over je gasten", "Aan de badge zie je wie helpt, wie jarig is en wie de DJ is."],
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
  const one = ITEMS.filter(([k]) => k === params.get("reveal"));   // ?reveal=bronnen: only that one, as often as you like
  const fresh = () => one.length ? one : unseen(ITEMS), all = () => one.length ? one : [...fresh(), ...unseen(holiday())];
  // The new look (glas.js): once, before everything else, on a screen that has shown an earlier version. A new screen never had the old one.
  const look = () => typeof Reveal.omslag === "function" && (params.get("reveal") === "1" || (!!store.get("reveal_seen") && !seen().includes("glas")));
  const ID = () => "games:glas," + [...ITEMS, ...holiday()].map(([k]) => k).join(",");   // what a screen remembers once it has shown them all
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
      // The same wheel as in the game: lamps in the rim, the pointer on the right that ticks over every name, the name comes out big.
      const names = ["Lisa", "Daan", "Sanne", "Tom", "Noor", "Mila", "Ruben", "Sem"], step = 360 / names.length, pick = 2;
      const segs = names.map((n, i) => { const mid = i * step + step / 2;
        return `<path class="${i === pick ? "hit" : ""}" d="${arc(20, 102, i * step, (i + 1) * step)}" fill="color-mix(in oklab, var(--m1) ${i % 2 ? 34 : 72}%, #0c0d10)"/><text class="${i === pick ? "hit" : ""}" transform="rotate(${mid}) translate(0 -64) rotate(-90)" text-anchor="middle" dominant-baseline="central">${n}</text>`; }).join("");
      const lamps = Array.from({ length: 24 }, (_, i) => { const a = i * 15 * Math.PI / 180; return `<circle class="lamp" cx="${107 * Math.sin(a)}" cy="${-107 * Math.cos(a)}" r="1.7"/>`; }).join("");
      const box = el("div", "demo wheel nieuwrad", `<svg viewBox="-114 -114 242 228"><circle r="111" fill="#0c0d10"/><g class="spin">${segs}</g>${lamps}<circle r="19" fill="#fff"/><circle r="5.5" fill="#0c0d10"/><path class="pin" d="M124 -10L124 10L105 0Z" fill="#fff"/></svg><div class="out"><b>Lisa</b><span>Drink 2</span></div>`);
      const spin = box.querySelector(".spin"), pin = box.querySelector(".pin"), naam = box.querySelector(".out b"), wat = box.querySelector(".out span"), L = [...box.querySelectorAll(".lamp")], turn = 3 * 360 + 90 - (pick * step + step / 2);
      let was = -1, tik = 0; const draai = { v: 0 };
      const tl = gs.timeline()
        .from(box.querySelector("svg"), { scale: .5, opacity: 0, duration: .7, ease: "back.out(1.4)" })
        .to(draai, { v: turn, duration: 2.9, ease: "power3.out", onUpdate() { gs.set(spin, { rotation: draai.v, svgOrigin: "0 0" }); const k = Math.floor((((90 - draai.v) % 360) + 360) % 360 / step) % names.length, nu = performance.now(); L.forEach((c, i) => c.classList.toggle("aan", (i + Math.floor(nu / 90)) % 4 === 0)); if (k !== was) { was = k; naam.textContent = names[k]; if (nu - tik > 60) { tik = nu; sound("tick"); gs.fromTo(pin, { rotation: -16, svgOrigin: "124 0" }, { rotation: 0, duration: .3, ease: "elastic.out(1.3,.4)" }); } } } }, .15)
        .set(wat, { opacity: 0 }, 0)
        .call(() => { box.classList.add("raak"); L.forEach(c => c.classList.add("aan")); sound("radstop"); }, null, 3.05)
        .fromTo(naam, { scale: 1 }, { scale: 1.45, duration: .5, ease: "back.out(2.4)", immediateRender: false }, 3.05)
        .fromTo(wat, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .4, ease: "power3.out", immediateRender: false }, 3.3);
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
      const box = el("div", "demo help", [["Sanne", "Host", "#a1cca5"], ["Tim", "Hulp", "#e0b15c"], ["Noor", "Hulp", "#8fb8de"]].map(([n, what, c]) =>
        `<div><i style="--c:${c}">${n[0]}</i><b>${n}</b><small>${Icon.rollen(what === "Host" ? 2 : 1)}</small></div>`).join(""));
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

  // The logo of juicewrld.io: its mark and its word.
  const JW_MARK = "data:image/jpeg;base64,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";
  const JW_WORD = `<path d="M33.8 191.4L33.8 191.4Q23.4 191.4 16.5 188Q9.6 184.6 4 178.4L4 178.4L20.6 161.8Q23 164.8 25.7 166.1Q28.4 167.4 32 167.4L32 167.4Q37 167.4 40.4 164.4Q43.8 161.4 43.8 155.6L43.8 155.6L43.8 52.0L70 52.0L70 155.2Q70 166.6 65.1 174.7Q60.2 182.8 52.1 187.1Q44 191.4 33.8 191.4ZM57.2 36.4L57.2 36.4Q50.8 36.4 46.6 32.1Q42.4 27.8 42.4 21.4L42.4 21.4Q42.4 15.2 46.6 10.8Q50.8 6.4 57.2 6.4L57.2 6.4Q63.8 6.4 67.9 10.8Q72 15.2 72 21.4L72 21.4Q72 27.8 67.9 32.1Q63.8 36.4 57.2 36.4ZM131.8 150.6L131.8 150.6Q119 150.6 109.1 145.2Q99.2 139.8 93.6 130.2Q88 120.6 88 108L88 108L88 52.0L114.4 52.0L114.4 107.4Q114.4 113.4 116.4 117.7Q118.4 122 122.4 124.2Q126.4 126.4 131.8 126.4L131.8 126.4Q140 126.4 144.6 121.4Q149.2 116.4 149.2 107.4L149.2 107.4L149.2 52.0L175.4 52.0L175.4 108Q175.4 120.8 169.9 130.4Q164.4 140 154.5 145.3Q144.6 150.6 131.8 150.6ZM220.2 148.6L193.8 148.6L193.8 52.0L220.2 52.0L220.2 148.6ZM207 36.4L207 36.4Q200.6 36.4 196.4 32.1Q192.2 27.8 192.2 21.4L192.2 21.4Q192.2 15.2 196.4 10.8Q200.6 6.4 207 6.4L207 6.4Q213.6 6.4 217.7 10.8Q221.8 15.2 221.8 21.4L221.8 21.4Q221.8 27.8 217.7 32.1Q213.6 36.4 207 36.4ZM286.6 150.6L286.6 150.6Q271.8 150.6 260 144Q248.2 137.4 241.4 126Q234.6 114.6 234.6 100.4L234.6 100.4Q234.6 86 241.4 74.6Q248.2 63.2 260.1 56.5Q272 49.8 286.6 49.8L286.6 49.8Q298 49.8 307.6 54.0Q317.2 58.2 324.2 66.0L324.2 66.0L307.4 83.0Q303.6 78.8 298.3 76.6Q293 74.4 286.6 74.4L286.6 74.4Q279.4 74.4 273.7 77.7Q268 81.0 264.7 86.7Q261.4 92.4 261.4 100.2L261.4 100.2Q261.4 107.8 264.7 113.7Q268 119.6 273.7 122.9Q279.4 126.2 286.6 126.2L286.6 126.2Q293.2 126.2 298.5 123.9Q303.8 121.6 307.6 117.2L307.6 117.2L324.6 134.2Q317.2 142.2 307.6 146.4Q298 150.6 286.6 150.6ZM381 150.6L381 150.6Q365.8 150.6 354 144.1Q342.2 137.6 335.3 126.2Q328.4 114.8 328.4 100.2L328.4 100.2Q328.4 85.8 335.1 74.5Q341.8 63.2 353.4 56.5Q365 49.8 379.2 49.8L379.2 49.8Q393.2 49.8 403.9 56.1Q414.6 62.4 420.7 73.3Q426.8 84.2 426.8 98L426.8 98Q426.8 100.6 426.5 103.3Q426.2 106 425.4 109.4L425.4 109.4L344.2 109.6L344.2 90L413.2 89.8L402.6 98Q402.2 89.4 399.5 83.6Q396.8 77.8 391.7 74.7Q386.6 71.6 379.2 71.6L379.2 71.6Q371.4 71.6 365.6 75.1Q359.8 78.6 356.7 84.9Q353.6 91.2 353.6 99.8L353.6 99.8Q353.6 108.6 356.9 115.1Q360.2 121.6 366.4 125.1Q372.6 128.6 380.8 128.6L380.8 128.6Q388.2 128.6 394.2 126.1Q400.2 123.6 404.6 118.6L404.6 118.6L420 134Q413 142.2 402.9 146.4Q392.8 150.6 381 150.6ZM484.0 148.6L465.2 148.6L429.0 52.0L455.4 52.0L479.0 122.2L471.0 122.4L495.2 52.0L514.2 52.0L538.4 122.4L530.4 122.2L554 52.0L580.4 52.0L544.4 148.6L525.4 148.6L501.0 81.8L508.4 81.8L484.0 148.6ZM617.0 148.6L590.8 148.6L590.8 52.0L617.0 52.0L617.0 148.6ZM617.0 95.2L617.0 95.2L606.8 88.4Q608.6 70.6 617.2 60.3Q625.8 50.0 642.0 50.0L642.0 50.0Q649.0 50.0 654.6 52.3Q660.2 54.6 664.8 59.8L664.8 59.8L648.4 78.6Q646.2 76.2 643.1 75.0Q640.0 73.8 636.0 73.8L636.0 73.8Q627.6 73.8 622.3 79.1Q617.0 84.4 617.0 95.2ZM697.8 148.6L671.6 148.6L671.6 4L697.8 4L697.8 148.6ZM759.4 150.6L759.4 150.6Q746.0 150.6 735.4 144Q724.8 137.4 718.7 126Q712.6 114.6 712.6 100.4L712.6 100.4Q712.6 86 718.7 74.6Q724.8 63.2 735.3 56.6Q745.8 50.0 759.4 50.0L759.4 50.0Q769.8 50.0 778.1 54.2Q786.4 58.4 791.5 65.9Q796.6 73.4 797.0 82.8L797.0 82.8L797.0 117.2Q796.6 126.6 791.6 134.2Q786.6 141.8 778.2 146.2Q769.8 150.6 759.4 150.6ZM763.8 126.4L763.8 126.4Q771.2 126.4 776.7 123.1Q782.2 119.8 785.3 113.9Q788.4 108 788.4 100.2L788.4 100.2Q788.4 92.6 785.3 86.7Q782.2 80.8 776.7 77.5Q771.2 74.2 764.0 74.2L764.0 74.2Q756.6 74.2 751.1 77.6Q745.6 81.0 742.5 86.8Q739.4 92.6 739.4 100.2L739.4 100.2Q739.4 108 742.5 113.9Q745.6 119.8 751.2 123.1Q756.8 126.4 763.8 126.4ZM813.0 4L813.0 148.6L787.0 148.6L787.0 122.6L791.2 99L786.8 75.8L786.8 4L813.0 4Z"/><path fill="#a78bff" d="M855.6 150.6L855.6 150.6Q849.2 150.6 845.1 146.3Q841.0 142 841.0 135.8L841.0 135.8Q841.0 129.4 845.1 125.2Q849.2 121 855.6 121L855.6 121Q862.0 121 866.1 125.2Q870.2 129.4 870.2 135.8L870.2 135.8Q870.2 142 866.1 146.3Q862.0 150.6 855.6 150.6ZM918.0 148.6L896.0 148.6L896.0 52.6L918.0 52.6L918.0 148.6ZM907.0 35.0L907.0 35.0Q901.4 35.0 897.7 31.2Q894.0 27.4 894.0 21.8L894.0 21.8Q894.0 16.2 897.7 12.4Q901.4 8.6 907.0 8.6L907.0 8.6Q912.8 8.6 916.4 12.4Q920.0 16.2 920.0 21.8L920.0 21.8Q920.0 27.4 916.4 31.2Q912.8 35.0 907.0 35.0ZM985.6 150.6L985.6 150.6Q971.6 150.6 960.2 143.9Q948.8 137.2 942.1 125.8Q935.4 114.4 935.4 100.4L935.4 100.4Q935.4 86.4 942.1 75.2Q948.8 64.0 960.2 57.3Q971.6 50.6 985.6 50.6L985.6 50.6Q999.8 50.6 1011.2 57.2Q1022.6 63.8 1029.3 75.1Q1036.0 86.4 1036.0 100.4L1036.0 100.4Q1036.0 114.4 1029.3 125.8Q1022.6 137.2 1011.2 143.9Q999.8 150.6 985.6 150.6ZM985.6 129.4L985.6 129.4Q993.8 129.4 1000.1 125.7Q1006.4 122 1009.9 115.4Q1013.4 108.8 1013.4 100.4L1013.4 100.4Q1013.4 92 1009.8 85.6Q1006.2 79.2 1000.0 75.5Q993.8 71.8 985.6 71.8L985.6 71.8Q977.6 71.8 971.3 75.5Q965.0 79.2 961.5 85.6Q958.0 92 958.0 100.4L958.0 100.4Q958.0 108.8 961.5 115.4Q965.0 122 971.3 125.7Q977.6 129.4 985.6 129.4Z"/>`;
  /** juicewrld.io, over the whole screen. Black first: a heartbeat, and the site's own logo crashes in. Then the night turns
   *  purple: the three nines, his name on top, and then the whole screen is the 999-stand. The nines are those of the look
   *  itself (index.html). Returns the timeline. */
  const JUICE = 21.6;
  function juice(gs, root, title, line) {
    const G = (part, i) => { if (typeof Sound !== "undefined") Sound.gothic(part, i); }, name = document.querySelector("#ninetag .w");
    const nines = [-128.1, -64.1, 0].map(x => `<g class="n"><use href="#nine-one" transform="translate(${x})"/></g>`).join("");
    const pulse = "M0 60H270l12-10 10 10h14l12-54 14 100 12-46H530l12-10 10 10h14l12-54 14 100 12-46H760l12-10 10 10h14l12-54 14 100 12-46H1000";
    const box = el("div", "juice", `<div class="night"></div><div class="rain"></div><div class="rays"></div>${`<div class="ring"></div>`.repeat(4)}<svg class="pulse" viewBox="0 0 1000 120" preserveAspectRatio="none"><path d="${pulse}"/></svg>` +
      `<div class="wait">Er is een nieuwe muziekbron…</div><div class="site"><img src="${JW_MARK}" alt=""><svg viewBox="0 0 1040 196" role="img" aria-label="${esc(title)}">${JW_WORD}</svg><p>${esc(line)}</p><span>Met hoes en live songtekst</span></div><svg class="logo" viewBox="54 88 191 124">${name ? `<g class="name">${name.outerHTML}</g>` : ""}${nines}</svg>` +
      `<div class="look"><svg class="bg" viewBox="54.5 125 190.5 87">${nines}</svg><svg class="ecg" viewBox="0 0 1000 120" preserveAspectRatio="none"><path d="${pulse}"/></svg>` +
      `<div class="song"><div class="cov"><svg viewBox="54.5 125 190.5 87">${nines}</svg></div><svg class="tag" viewBox="54 88 191 124">${name ? name.outerHTML : ""}${nines}</svg><b>De 999-stand</b><span>Juice WRLD</span><em><i></i></em></div>` +
      `<div class="ly"><p>De schermen krijgen</p><p class="on">zijn eigen look:<br>paars, regen en 999</p><p>Vanzelf aan bij juicewrld.io</p></div></div><div class="flash"></div>`);
    root.append(box);
    const q = x => box.querySelector(x), all = x => box.querySelectorAll(x), logo = q(".logo"), rings = all(".ring"), tl = gs.timeline({ onComplete: () => box.remove() });
    const flash = (at, v) => tl.fromTo(q(".flash"), { opacity: v }, { opacity: 0, duration: .7, ease: "power2.out", immediateRender: false }, at);
    const shake = (what, at, k) => tl.fromTo(what, { x: 0, y: 0 }, { keyframes: [{ x: 1.6 * k + "cqmin", y: -1.2 * k + "cqmin" }, { x: -1.4 * k + "cqmin", y: k + "cqmin" }, { x: .8 * k + "cqmin", y: .6 * k + "cqmin" }, { x: 0, y: 0 }], duration: .4, immediateRender: false }, at);
    const ring = (i, at) => tl.fromTo(rings[i], { scale: .05, opacity: 1 }, { scale: 1, opacity: 0, duration: 1.1, ease: "power2.out", immediateRender: false }, at);
    // A tear in the picture: two coloured ghosts jump aside, for a moment.
    const tear = (what, at) => tl.set(what, { filter: "drop-shadow(1.6cqmin 0 0 #ff2d6fcc) drop-shadow(-1.6cqmin 0 0 #22e4ffcc)", skewX: -9 }, at)
      .set(what, { skewX: 12, x: "2.4cqmin" }, at + .05).set(what, { skewX: -4, x: "-3cqmin", filter: "drop-shadow(-2.4cqmin 0 0 #ff2d6fcc) drop-shadow(2.4cqmin 0 0 #22e4ffcc)" }, at + .1)
      .set(what, { skewX: 0, x: 0, clearProps: "filter" }, at + .17);
    // In the dark: a line runs over the screen, three heartbeats.
    tl.call(() => { document.body.classList.add("blackout"); G("warm"); }, null, 0)
      .fromTo(box, { opacity: 0 }, { opacity: 1, duration: .6 }, 0)
      .fromTo(q(".pulse"), { clipPath: "inset(-50% 100% -50% 0)" }, { clipPath: "inset(-50% 0% -50% 0)", duration: 3, ease: "none" }, .6)
      .fromTo(q(".wait"), { opacity: 0 }, { opacity: 1, duration: .7 }, 1.1);
    [1.5, 2.3, 3].forEach(at => tl.call(() => G("beat"), null, at)
      .fromTo(q(".wait"), { scale: 1 }, { scale: 1.07, duration: .12, yoyo: true, repeat: 1 }, at));
    tl.call(() => G("rise"), null, 3.2).to([q(".wait"), q(".pulse")], { opacity: 0, duration: .3 }, 3.9);
    [1.92, 2.72].forEach(at => tear(q(".wait"), at));
    // The logo of the site, in black and white light.
    const site = 4.3;
    tear(q(".site"), site + .5); tear(q(".site"), 7.7);
    tl.fromTo(q(".site img"), { scale: 6, opacity: 0, rotation: -14 }, { scale: 1, opacity: 1, rotation: 0, duration: .34, ease: "power4.in" }, site - .34)
      .call(() => { G("site"); sparks(gs, box, 70); }, null, site)
      .fromTo(q(".site svg"), { clipPath: "inset(-10% 100% -10% 0)", x: -30 }, { clipPath: "inset(-10% 0% -10% 0)", x: 0, duration: .7, ease: "power3.out" }, site + .5)
      .fromTo(q(".site p"), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: "power3.out" }, site + 1)
      .fromTo(q(".site span"), { scale: 0 }, { scale: 1, duration: .5, ease: "back.out(2.4)" }, site + 1.5)
      .to(q(".site img"), { scale: 1.05, duration: 3, ease: "none" }, site + .5);
    flash(site, 1); shake(q(".site"), site, 1.2); ring(0, site); ring(1, site + .16);
    // Everything is sucked into the dark, and the purple bursts out of it: 9. 9. 9.
    const night = 9.2;
    tl.call(() => G("rise"), null, night - 1.1)
      .to(q(".site"), { scale: .1, opacity: 0, rotation: 8, duration: .55, ease: "power3.in" }, night - .7)
      .fromTo(q(".night"), { clipPath: "circle(0% at 50% 42%)" }, { clipPath: "circle(125% at 50% 42%)", duration: .7, ease: "power2.out" }, night);
    logo.querySelectorAll(".n").forEach((n, i) => {
      const at = night + i * .5;
      tl.fromTo(n, { scale: 5, opacity: 0, transformOrigin: "50% 50%" }, { scale: 1, opacity: 1, duration: .28, ease: "power4.in" }, at - .28)
        .call(() => { G("nine", i); sparks(gs, box, 30); }, null, at);
      flash(at, .35); shake(logo, at, .7); tear(logo, at + .2);
    });
    // His name lands on top: now everything opens up.
    const hit = night + 1.8;
    if (name) tl.fromTo(q(".name"), { y: -90, scale: 2.4, opacity: 0, transformOrigin: "50% 50%" }, { y: 0, scale: 1, opacity: 1, duration: .32, ease: "power4.in" }, hit - .32);
    tl.call(() => { G("name"); sparks(gs, box, 90); setTimeout(() => box.isConnected && sparks(gs, box, 60), 280); }, null, hit)
      .fromTo(q(".rays"), { opacity: 0, scale: .5, rotation: 0 }, { opacity: 1, scale: 1.1, duration: .7, ease: "power3.out" }, hit)
      .to(q(".rays"), { rotation: 50, duration: JUICE - hit, ease: "none" }, hit)
      .to(logo, { scale: 1.05, duration: 2.4, ease: "none" }, hit + .4);
    flash(hit, 1); shake(logo, hit, 1.2); ring(2, hit);
    // His own look, as the screens show it: the nines go to their place behind the lyrics, and the rest falls into place.
    const turn = 13.9, lines = all(".ly p");
    tl.call(() => G("rise"), null, turn - 1.1)
      .to(logo, { scale: 1.7, opacity: 0, duration: .5, ease: "power2.in" }, turn - .5)
      .to(q(".rays"), { opacity: 0, duration: .4 }, turn - .4)
      .set(q(".look"), { visibility: "visible" }, turn)
      .call(() => { G("look"); sparks(gs, box, 90); setTimeout(() => box.isConnected && sparks(gs, box, 50), 300); }, null, turn)
      .fromTo(q(".bg"), { scale: 1.8, opacity: 0 }, { scale: 1, opacity: 1, duration: .6, ease: "power4.out" }, turn)
      .to(q(".rain"), { opacity: 1, duration: .6 }, turn)
      .fromTo(q(".cov"), { x: "-60cqw", rotation: -14 }, { x: 0, rotation: 0, duration: .8, ease: "back.out(1.2)" }, turn + .2)
      .fromTo(all(".song > :not(.cov)"), { x: -60, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: "power3.out", stagger: .12 }, turn + .6)
      .fromTo(q(".song em i"), { scaleX: 0 }, { scaleX: .7, transformOrigin: "0 50%", duration: JUICE - turn - 1, ease: "none" }, turn + 1)
      .fromTo(q(".ecg"), { clipPath: "inset(-50% 100% -50% 0)" }, { clipPath: "inset(-50% 0% -50% 0)", duration: 2.6, ease: "none" }, turn + .8)
      .fromTo(lines, { y: 50, opacity: 0 }, { y: 0, opacity: i => [.4, 1, .65][i], duration: .6, ease: "power3.out", stagger: .35 }, turn + 1);
    [2.92, 5.2].forEach(b => tl.call(() => { if (b > 3) G("beat"); }, null, turn + b).fromTo(q(".bg"), { scale: 1 }, { scale: 1.035, duration: .14, yoyo: true, repeat: 1, immediateRender: false }, turn + b));
    flash(turn, .9); ring(3, turn); shake(q(".look"), turn, 1); [1.27, 2.37, 3.78, 5.49].forEach(b => tear(q(".bg"), turn + b));   // on the snare
    return tl.call(() => document.body.classList.remove("blackout"), null, JUICE - .45)
      .to(box, { clipPath: "circle(0% at 50% 50%)", duration: .45, ease: "power3.in" }, JUICE - .45);
  }
  const BRONNEN = 14.6;   // a source for every screen: glas.js
  const AUTOM = 14.5;   // the Automodus: glas.js
  const GASTEN = 14.6;   // the guests: glas.js
  const FULL = { teken: [paint, PAINT], juice: [juice, JUICE], bronnen: [(gs, root, title, line) => Reveal.bronnen(gs, root, title, line, sparks, BRONNEN), BRONNEN],
    automodus: [(gs, root, title, line) => Reveal.automodus(gs, root, title, line, sparks, AUTOM), AUTOM],
    gasten: [(gs, root, title, line) => Reveal.gasten(gs, root, title, line, sparks, GASTEN), GASTEN] };   // these take the whole screen instead of the stage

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
  /** A wish for the new year (glas.js), at every start: "alvast" on New Year's Eve until the big countdown is near, "nu" on New
   *  Year's Day once the countdown and its thank-you are over. */
  function year() {
    const n = new Date(), ask = params.get("jaarwens"), at = n.getHours() * 60 + n.getMinutes();
    if (ask) return ask === "2" ? "nu" : "alvast";
    if (n.getMonth() === 11 && n.getDate() === 31) return at < 23 * 60 + 55 ? "alvast" : "";
    return n.getMonth() === 0 && n.getDate() === 1 && at >= 3 ? "nu" : "";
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
      root.style.setProperty("z-index", 9601, "important");   // fades out over what comes next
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
  function play(gs, show, over) {
    show = show || { intro: `<div class="eyebrow">${fresh().length && fresh().length < ITEMS.length ? "Nieuw in FeestDisplay" : "Dit kun jij op het feest"}</div>` +
        `<div class="ver"><span class="old">${VERSION[0]}</span><span class="new">${VERSION[1]}</span></div>`,
      items: (all().length ? fresh() : ITEMS).map(([demo, title, line, epic]) => [DEMOS[demo] || null, title, line, epic, FULL[demo]]), show: SHOW, seen: one.length ? "" : ID(),
      big: one.length ? [] : all().length ? unseen(holiday()) : holiday(),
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
      if (over) over();
      if (show.seen) store.set("reveal_seen", show.seen);   // only once it was seen to the end: cut off, it plays again at the next start
      gs.to(root, { opacity: 0, duration: .7, ease: "power1.out", onComplete: () => { tl.kill(); if (big) big.kill(); root.remove(); } });
      document.body.classList.remove("blackout");
      if (big) big.pause();   // no more bangs after a click
      if (tl.progress() < 1 && typeof Sound !== "undefined") Sound.gothic("stop");
    };

    // GSAP only sees "centred" in the CSS when the size comes out in whole pixels; on other screens the logo sank half its height.
    gs.set(mark, { xPercent: -50, yPercent: -50, x: 0, y: 0 });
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
      .from($(".ver .new"), { yPercent: 110, duration: .6, ease: "back.out(1.6)" }, show.day ? 1.35 : 2.1);
    if ($(".ver .old")) tl.to($(".ver .old"), { yPercent: -110, duration: .45, ease: "power3.in" }, 1.8);
    if ($(".lead")) tl.from($(".lead"), { opacity: 0, y: 16, duration: .6, ease: "power3.out" }, show.day ? 1.8 : 2.4);
    if ($(".helpers")) tl.from($(".helpers"), { opacity: 0, y: 16, duration: .6, ease: "power3.out" }, 2.2)
      .from(root.querySelectorAll(".helpers i"), { scale: 0, duration: .5, ease: "back.out(2.2)", stagger: .12 }, 2.3);
    const go = $(".helpers") ? 6 : $(".lead") ? 5.4 : show.day ? 4.4 : 3;   // a name and a line of the host to read: the welcome stays longer
    tl
      // The logo goes to the corner, the intro leaves: the stage is free for the new things.
      .to($(".intro"), { y: "-6cqh", opacity: 0, duration: .5, ease: "power2.in" }, go)
      .to(mark, { left: "6cqw", top: document.getElementById("decor-lights") ? "15cqh" : "7cqh", width: "8cqmin", marginTop: 0, duration: .8, ease: "power3.inOut" }, go + .05)
      .to($(".spot"), { opacity: .45, marginTop: 0, duration: .8 }, go + .05)
      .to($(".prog"), { opacity: 1, duration: .5 }, go + .4);

    let at = go + .6;
    items.forEach(([demo, title, line, epic, full], i) => {
      const bar = root.querySelectorAll(".prog b")[i], from = at, lead = epic ? EPIC - .15 : 0;
      if (epic) {
        tl.add(() => { slot.replaceChildren(); num.textContent = h2.textContent = p.textContent = ""; slam(gs, root, epic); }, at)
          .to(mark, { opacity: 0, duration: .2 }, at).to(mark, { opacity: 1, duration: .4 }, at + lead)
          .call(() => { if (demo) { sound("yes"); sparks(gs, slot, 48); } }, null, at + lead + 2.7);   // where the demos of the epic ones land
        at += lead;
      }
      const SHOW_S = demo ? show.show + (epic ? 1.1 : 0) : full[1];
      tl.add(() => {
        if (!demo) { big = full[0](gs, root, title, line); return; }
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
    const ask = one.length ? "1" : params.get("reveal");
    if (ask === "0" || (ask !== "1" && ((!all().length && !wish() && !year() && !look()) || params.get("splash") === "0"))) return;
    if (typeof HA !== "undefined" && HA.embedded() && ask !== "1") return;   // a small card on a dashboard: not there
    if (!gs) return;   // reduced motion: the dashboard's "Wat is er nieuw" tells it too
    const klaar = () => document.body.classList.remove("straks");
    document.body.classList.add("straks");   // a show is coming: the empty screen stays away until it is over
    const show = () => { if (ask === "1" || all().length) play(gs, null, klaar); else klaar(); }, go = async () => {
      if (one.length) return show();
      if (look()) {
        try { await Reveal.omslag(); } catch (e) { console.error(e); }
        if (store.get("reveal_seen")) store.set("reveal_seen", store.get("reveal_seen") + ",glas");
      }
      if (year()) try { await Reveal.year(year()); } catch (e) { console.error(e); }
      if (wish()) santa(gs, show); else show();
    };
    // The host can switch it off in the dashboard (Scherm & songtekst). Wait a moment for the Hub's first answer;
    // a screen without a Hub plays it. Switched off, it stays unseen: switched on again, it plays at the next start.
    const hub = typeof Hub !== "undefined" && Hub.revealOn, until = Date.now() + 3000;
    (function check() {
      const on = ask === "1" ? true : hub ? Hub.revealOn() : true;
      if (on === null && Date.now() < until) return setTimeout(check, 200);
      if (on === false) return klaar();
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
