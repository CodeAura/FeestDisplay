// "Nieuw in FeestDisplay": when there is a new game, right after the startup screen, the screen shows the new games. The logo
// lands with a shockwave, the version rolls over, then every game gets the whole screen with a small live demo: the
// wheel spins, the percentage counts up, the cards turn over. Under 20 seconds and nobody stands at the screen to skip
// it, so short. It plays until a screen has shown it to the end once; a new game in ITEMS plays it once more.
// ?reveal=1 always plays it, ?reveal=0 never (and not in the Home Assistant card).
"use strict";
const Reveal = (() => {
  const VERSION = ["5.5", "5.6"];
  // Only what is new: the demos of older games stay below, for when they are needed.
  const ITEMS = [
    ["tek", "Tekenen en raden", "Eén gast tekent op de telefoon, live op dit scherm. De rest raadt wat het is."],
  ];
  // Which games it shows: add a game to ITEMS and every screen plays it once more, by itself.
  const ID = "games:" + ITEMS.map(([k]) => k).join(",");
  const SHOW = 3.8;   // seconds per game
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
    tek(gs) {   // a house, drawn stroke by stroke, and then someone has it
      const lines = [["M60 118h80v62H60z", "#1b1f1c"], ["M48 122l52-46 52 46", "#d93a32"], ["M92 180v-34h18v34", "#8a5a34"], ["M176 44a15 15 0 1 1-.1 0", "#f08a24"]];
      const box = el("div", "demo tek", `<svg viewBox="0 0 220 200"><rect width="220" height="200" rx="10" fill="#f6f7f2"/>` +
        lines.map(([d, c]) => `<path d="${d}" stroke="${c}" pathLength="1"/>`).join("") + `</svg><div class="say"><b>Lisa</b> Een huis!<span>+84</span></div>`);
      const tl = gs.timeline()
        .from(box.querySelector("svg"), { scale: .8, opacity: 0, duration: .5, ease: "back.out(1.4)" })
        .fromTo(box.querySelectorAll("path"), { strokeDashoffset: 1.05 }, { strokeDashoffset: 0, duration: .5, ease: "power1.inOut", stagger: .42 }, .4)
        .from(box.querySelector(".say"), { y: 24, scale: .8, opacity: 0, duration: .45, ease: "back.out(2)" }, 2.3);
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
    ["next", "vote", "Stem op het volgende nummer"], ["skip", "skip-forward", "Skip-stemmen"], ["msg", "message-square-text", "Berichten op het scherm"],
    ["photos", "camera", "Foto's delen"]];

  /** The helpers by name, each with a round initial; "" without them. ask: tell guests they can go to them. */
  const helperRow = (l, ask) => {
    l = (l || []).filter(h => h.co);
    return l.length ? `<div class="helpers"><b${ask ? ' class="ask"' : ""}>${ask ? `Hulp nodig? Je kunt ook bij de ${l.length > 1 ? "helpers" : "helper"} terecht` : l.length > 1 ? "Helpers" : "Helper"}</b>${l.map(h =>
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
        (who && w.text ? `<div class="lead">${Icon.rich(w.text)}</div>` : "") + helperRow(w.hosts, true),
      items, show: 5, seen: "", day: true, outro: ["Veel plezier vanavond", d.guest ? "Scan de QR-code op het scherm en doe mee" : ""],
    });
  }

  // ---------- the whole show ----------
  function play(gs, show) {
    show = show || { intro: `<div class="eyebrow">Nieuw in FeestDisplay</div>` +
        `<div class="ver"><span class="old">${VERSION[0]}</span><span class="new">${VERSION[1]}</span></div>`,
      items: ITEMS.map(([demo, title, line]) => [DEMOS[demo], title, line]), show: SHOW, seen: ID,
      outro: ["Veel plezier vanavond", "Scan de QR-code op het scherm en doe mee"] };
    const items = show.items, SHOW_S = show.show;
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
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      if (show.seen) store.set("reveal_seen", show.seen);   // only once it was seen to the end: cut off, it plays again at the next start
      gs.to(root, { opacity: 0, duration: .7, ease: "power1.out", onComplete: () => { tl.kill(); root.remove(); } });
    };

    const tl = gs.timeline({ onComplete: end });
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
      .to($(".spot"), { opacity: .45, duration: .8 }, go + .05)
      .to($(".prog"), { opacity: 1, duration: .5 }, go + .4);

    let at = go + .6;
    items.forEach(([demo, title, line], i) => {
      const bar = root.querySelectorAll(".prog b")[i];
      tl.add(() => {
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
        .fromTo(bar, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: SHOW_S, ease: "none" }, at)
        .to([slot, $(".txt")], { opacity: 0, y: "-4cqh", duration: .45, ease: "power2.in" }, at + SHOW_S - .45)
        .set([slot, $(".txt")], { opacity: 1, y: 0 }, at + SHOW_S);
      at += SHOW_S;
    });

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
    if (ask === "0" || (ask !== "1" && (store.get("reveal_seen") === ID || params.get("splash") === "0"))) return;
    if (typeof HA !== "undefined" && HA.embedded() && ask !== "1") return;   // a small card on a dashboard: not there
    if (!gs) return;   // reduced motion: the dashboard's "Wat is er nieuw" tells it too
    // The host can switch it off in the dashboard (Scherm & songtekst). Wait a moment for the Hub's first answer;
    // a screen without a Hub plays it. Switched off, it stays unseen: switched on again, it plays at the next start.
    const hub = typeof Hub !== "undefined" && Hub.revealOn, until = Date.now() + 3000;
    (function check() {
      const on = ask === "1" ? true : hub ? Hub.revealOn() : true;
      if (on === null && Date.now() < until) return setTimeout(check, 200);
      if (on === false) return;
      // Not while the window is hidden or behind others (just after an update, say): then nobody sees it.
      if (document.visibilityState === "visible") return play(gs);
      document.addEventListener("visibilitychange", function shown() {
        if (document.visibilityState !== "visible") return;
        document.removeEventListener("visibilitychange", shown);
        play(gs);
      });
    })();
  }
  return { maybe, welcome, helperRow, ID };
})();
