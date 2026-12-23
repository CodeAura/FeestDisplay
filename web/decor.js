/* Seasonal decoration for the screen and the guest page: a garland along the top (lights or little flags), something
   in the air (snow, fireworks, confetti, bats, balloons) and a hat on the logo. Themes: kerst, oudnieuw, koningsdag,
   carnaval, halloween, verjaardag. The Hub decides which one (dashboard: Feest > Decoratie, or automatically on the
   holidays) and the pages call Decor.set(name); "" removes it again.
   ?kerst, ?halloween etc. in the address forces one, for a preview; ?aftellen previews the New Year countdown. */
const Decor = (() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NAMES = "kerst|oudnieuw|koningsdag|carnaval|halloween|verjaardag";
  const preview = /[?&]aftellen\b/.test(location.search);   // ?aftellen: the New Year countdown, starting in 12 s
  const forced = preview ? "oudnieuw" : (location.search.match(new RegExp(`[?&](${NAMES})\\b`)) || [])[1] || null;
  let now = "", raf = 0, rush = 0;   // rush: until when the fireworks go off one after the other (midnight)

  document.head.insertAdjacentHTML("beforeend", `<style>
    #decor-lights { position: fixed; inset: 0 0 auto 0; width: 100%; height: 9vmin; z-index: 9000; pointer-events: none; }
    #decor-lights .cut { display: none; }
    #decor-lights .b { animation: decor-twinkle 1.8s ease-in-out infinite alternate; }
    #decor-lights .b .glow { animation: decor-glow 1.8s ease-in-out infinite alternate; animation-delay: inherit; }
    #decor-lights g:nth-of-type(3n) > .b, #decor-lights g:nth-of-type(3n) > .b .glow { animation-delay: -.6s; }
    #decor-lights g:nth-of-type(3n+1) > .b, #decor-lights g:nth-of-type(3n+1) > .b .glow { animation-delay: -1.2s; }
    #decor-lights .f { transform-box: fill-box; transform-origin: 50% 0; animation: decor-sway 2.6s ease-in-out infinite alternate; }
    #decor-lights g:nth-of-type(2n) > .f { animation-delay: -1.3s; }
    /* A slow screen: every step of an animation in the garland draws all of it again. So the pennants hang still and the
       lights change in three groups, a little under once a second (twinkle). */
    body.lite #decor-lights :is(.b, .glow, .f) { animation: none; }
    body.lite #decor-lights[data-t="0"] g:nth-of-type(3n) > .b, body.lite #decor-lights[data-t="1"] g:nth-of-type(3n+1) > .b,
    body.lite #decor-lights[data-t="2"] g:nth-of-type(3n+2) > .b { opacity: .5; }
    @keyframes decor-twinkle { from { opacity: .6; } to { opacity: 1; } }
    @keyframes decor-glow { from { opacity: .25; } to { opacity: 1; } }
    @keyframes decor-sway { from { transform: rotate(-5deg); } to { transform: rotate(5deg); } }
    #decor-sky { position: fixed; inset: 0; z-index: 8999; pointer-events: none; }
    .decor-host { position: relative; display: inline-block; }
    .decor-hat { position: absolute; width: 46%; left: 52%; top: -26%; transform: rotate(18deg); pointer-events: none; }
    .decor-hat.party { width: 34%; left: 58%; top: -34%; }
    .decor-hat.crown { width: 44%; left: 44%; top: -24%; transform: rotate(14deg); }
    .decor-hat.witch { width: 56%; left: 44%; top: -40%; transform: rotate(16deg); }
    /* On the screen's small logo (#brandmark) the hat sits on the f, not on the whole name. */
    /* Mirrored (the tip falls to the left, away from the name) with the brim on the top of the f. */
    /* On a small logo with the name (the screen's top left, the guest page's header) every hat rests with its brim on
       the round top of the f: the middle of the brim (transform-origin) sits on the same spot, tilted up to the right
       like the curve, the tip falling to the left. Sizes are parts of the logo's height (--lh). */
    #brandmark { --lh: 3cqh; }
    .decor-logo { position: relative; z-index: 9001; display: block; width: fit-content; --lh: 28px; }   /* the garland runs edge to edge behind it */
    :is(#brandmark, .decor-logo) .decor-hat { width: calc(var(--lh) * .333); left: calc(var(--lh) * .27); top: calc(var(--lh) * -.1);
      transform-origin: 44% 78%; transform: rotate(-24deg) scaleX(-1); }
    :is(#brandmark, .decor-logo) .decor-hat.party { width: calc(var(--lh) * .25); left: calc(var(--lh) * .292); top: calc(var(--lh) * -.233);
      transform-origin: 50% 91%; transform: rotate(-24deg); }
    :is(#brandmark, .decor-logo) .decor-hat.crown { width: calc(var(--lh) * .283); left: calc(var(--lh) * .275); top: calc(var(--lh) * -.063);
      transform-origin: 50% 86%; transform: rotate(-24deg); }
    :is(#brandmark, .decor-logo) .decor-hat.witch { width: calc(var(--lh) * .35); left: calc(var(--lh) * .242); top: calc(var(--lh) * -.152);
      transform-origin: 50% 82%; transform: rotate(-24deg) scaleX(-1); }
    #decor-ny { position: fixed; inset: 0; z-index: 8998; display: grid; place-content: center; text-align: center;
      color: #fff; background: radial-gradient(ellipse at center, rgb(0 0 0 / .35), rgb(0 0 0 / .7));
      -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); animation: decor-fade .8s both; pointer-events: none;
      font-variant-numeric: tabular-nums; text-shadow: 0 .4vmin 3vmin #000a; }
    #decor-ny.out { animation: decor-fade .8s reverse both; }
    #decor-ny small { font-size: 4.2vmin; font-weight: 600; letter-spacing: .14em; text-transform: uppercase; color: #ffd166; }
    #decor-ny b { display: block; font-size: 42vmin; line-height: 1; font-weight: 800; }
    #decor-ny b.tick { animation: decor-tick .9s cubic-bezier(.2, .9, .25, 1) both; }
    #decor-ny b.last { color: #ffd166; }
    #decor-ny.happy b { font-size: 12vmin; line-height: 1.1; background: linear-gradient(90deg, #ffd166, #fff, #cdb4db, #ffd166);
      background-size: 300% 100%; -webkit-background-clip: text; background-clip: text; color: transparent;
      animation: decor-pop 1.1s cubic-bezier(.2, 1.4, .3, 1) both, decor-shine 4s linear infinite; text-shadow: none; }
    #decor-ny.happy span { display: block; font-size: 22vmin; font-weight: 800; line-height: 1; margin-top: 2vmin;
      animation: decor-pop 1.1s .25s cubic-bezier(.2, 1.4, .3, 1) both; }
    @keyframes decor-fade { from { opacity: 0; } }
    @keyframes decor-tick { from { opacity: .3; transform: scale(1.35); } }
    @keyframes decor-pop { from { opacity: 0; transform: scale(.4) rotate(-4deg); } }
    @keyframes decor-shine { to { background-position: 300% 0; } }
    @media (prefers-reduced-motion: reduce) { #decor-lights .b, #decor-lights .glow, #decor-lights .f, #decor-ny * { animation: none !important; } }
  </style>`);

  const partyHat = (cone, bands, ball) => `<svg class="decor-hat party" viewBox="0 0 60 90"><path d="M30 6 L54 82 H6 Z" fill="${cone}"/>`
    + `<path d="M18 44 L42 44 L46 58 L14 58 Z M10 70 L50 70 L54 82 L6 82 Z" fill="${bands}"/>`
    + `<circle cx="30" cy="6" r="6" fill="${ball}"/></svg>`;

  // garland: "bulbs" (lights) or "flags" (bunting); sky: what moves over the page; colors: of the confetti/balloons.
  const THEMES = {
    kerst: {
      garland: "bulbs", colors: ["#ff4d4d", "#ffd166", "#57cc99", "#f8f9fa"], sky: "snow",
      hat: `<svg class="decor-hat" viewBox="0 0 100 80"><path d="M8 62 C30 20 60 0 86 14 C74 22 70 40 74 60 Z" fill="#d62828"/>`
        + `<rect x="2" y="56" width="80" height="16" rx="8" fill="#fff"/><circle cx="88" cy="14" r="10" fill="#fff"/></svg>`,
    },
    oudnieuw: {
      garland: "bulbs", colors: ["#ffd166", "#f8f9fa", "#e9c46a", "#cdb4db"], sky: "fireworks",
      hat: partyHat("#ffd166", "#8338ec", "#ff006e"),
    },
    koningsdag: {
      garland: "flags", colors: ["#ff7b00", "#ae1c28", "#ffffff", "#21468b", "#ff9e2c"], sky: "confetti",
      confetti: ["#ff7b00", "#ff9e2c", "#ffb703", "#ffffff", "#ae1c28", "#21468b"],
      hat: `<svg class="decor-hat crown" viewBox="0 0 100 70"><path d="M8 62 L4 16 L28 38 L50 6 L72 38 L96 16 L92 62 Z" fill="#ff7b00"/>`
        + `<rect x="8" y="52" width="84" height="12" rx="3" fill="#ffb703"/><circle cx="4" cy="16" r="5" fill="#ffb703"/>`
        + `<circle cx="50" cy="6" r="6" fill="#ffb703"/><circle cx="96" cy="16" r="5" fill="#ffb703"/>`
        + `<circle cx="30" cy="58" r="3.5" fill="#ae1c28"/><circle cx="50" cy="58" r="3.5" fill="#fff"/><circle cx="70" cy="58" r="3.5" fill="#21468b"/></svg>`,
    },
    carnaval: {
      garland: "flags", colors: ["#e63946", "#ffd60a", "#2a9d8f"], sky: "confetti",
      confetti: ["#e63946", "#ffd60a", "#2a9d8f", "#ffffff", "#8338ec", "#ff006e"],
      hat: `<svg class="decor-hat" viewBox="0 0 100 80"><path d="M14 62 C10 40 0 26 4 10 C18 22 30 34 36 50 Z" fill="#e63946"/>`
        + `<path d="M30 56 C34 34 40 14 52 4 C60 20 62 38 62 56 Z" fill="#ffd60a"/>`
        + `<path d="M58 54 C68 38 82 24 98 22 C94 38 86 52 80 62 Z" fill="#2a9d8f"/>`
        + `<rect x="8" y="54" width="78" height="14" rx="7" fill="#fff"/>`
        + `<circle cx="4" cy="10" r="6" fill="#ffd60a"/><circle cx="52" cy="4" r="6" fill="#e63946"/><circle cx="98" cy="22" r="6" fill="#ffd60a"/></svg>`,
    },
    halloween: {
      garland: "bulbs", colors: ["#ff7b00", "#9d4edd", "#80ed99", "#ff9e2c"], sky: "bats",
      hat: `<svg class="decor-hat witch" viewBox="0 0 100 90"><path d="M2 74 Q50 58 98 74 Q50 90 2 74 Z" fill="#1b1b2f"/>`
        + `<path d="M26 70 C34 50 38 28 46 14 C54 2 70 0 78 8 C66 10 62 22 62 36 C62 50 66 60 72 70 Z" fill="#2d1e4f"/>`
        + `<path d="M28 62 Q50 56 70 62 L72 70 Q50 64 26 70 Z" fill="#ff7b00"/><rect x="44" y="59" width="10" height="9" rx="1.5" fill="none" stroke="#ffd166" stroke-width="2"/></svg>`,
    },
    verjaardag: {
      garland: "flags", colors: ["#ff006e", "#ffbe0b", "#3a86ff", "#8338ec", "#06d6a0"], sky: "balloons",
      confetti: ["#ff006e", "#ffbe0b", "#3a86ff", "#8338ec", "#06d6a0", "#fb5607"],
      hat: partyHat("#3a86ff", "#ffbe0b", "#ff006e"),
    },
  };

  // The garland along the top, drawn for its real width so bulbs and flags keep their shape on any screen. It sags
  // in arcs of about 260 units (the svg is 80 units high); lights hang along the wire, tilted a little with it.
  function garland(th) {
    return `<svg id="decor-lights" class="${th.garland === "flags" ? "flags" : "lights"}" aria-hidden="true"></svg>`;
  }
  function drawGarland(th) {
    const svg = document.getElementById("decor-lights");
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const H = 80, W = Math.max(200, Math.round(H * r.width / r.height));
    const flags = th.garland === "flags", segs = Math.max(1, Math.round(W / 260)), sw = W / segs;
    const per = flags ? 6 : 5, top = 12, sag = 24;
    const y = (x) => { const t = (x % sw) / sw; return top + sag * 4 * t * (1 - t); };
    const tilt = (x) => { const t = (x % sw) / sw; return Math.atan(sag * 4 * (1 - 2 * t) / sw) * 180 / Math.PI; };
    let wire = `M0 ${top}`;
    for (let i = 0; i < segs; i++) wire += ` Q${(i + .5) * sw} ${top + 2 * sag} ${(i + 1) * sw} ${top}`;
    // The screen's logo lies on the garland, on a card (index.html): what hangs there is marked, and hidden while the
    // logo shows, so no bulb or flag is cut in half. Measured from the logo's own CSS, as it may be hidden right now.
    const logo = document.getElementById("brandmark"), u = W / r.width, vh = innerHeight / 100, pad = flags ? 15 : 9;
    const from = (innerWidth * .035 - 1.7 * vh - r.left) * u - pad, to = (innerWidth * .035 + (3 * 4.46 + 2) * vh - r.left) * u + pad;
    const at = (x) => logo && x > from && x < to ? ' class="behind"' : "";
    let defs = "", items = "";
    th.colors.forEach((c, i) => {
      defs += `<radialGradient id="dg${i}"><stop offset="0" stop-color="${c}" stop-opacity=".6"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
    });
    for (let s = 0, n = 0; s < segs; s++) for (let k = 0; k < per; k++, n++) {
      const x = (s + (k + .5) / per) * sw, ci = n % th.colors.length, c = th.colors[ci];
      if (flags) {   // a pennant: the far half a shade darker, a pale fold along the string
        items += `<g${at(x)} data-x="${x.toFixed(1)}" transform="translate(${x.toFixed(1)} ${y(x).toFixed(1)}) rotate(${tilt(x).toFixed(1)})"><g class="f">`
          + `<path d="M-14 0 L14 0 L0 32 Z" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`
          + `<path d="M0 0 L14 0 L0 32 Z" fill="#000" opacity=".16"/>`
          + `<rect x="-15" y="-1.5" width="30" height="4" rx="2" fill="#fff" opacity=".28"/></g></g>`;
      } else {       // a bulb: a dark socket, coloured glass with a highlight, a soft glow behind
        items += `<g${at(x)} data-x="${x.toFixed(1)}" transform="translate(${x.toFixed(1)} ${(y(x) - 1).toFixed(1)}) rotate(${(tilt(x) * .6).toFixed(1)})"><g class="b">`
          + `<circle class="glow" cx="0" cy="19" r="15" fill="url(#dg${ci})"/>`
          + `<path d="M0 7 C6 9 7.6 16 6.2 22 C4.8 28 -4.8 28 -6.2 22 C-7.6 16 -6 9 0 7 Z" fill="${c}"/>`
          + `<ellipse cx="-2.3" cy="15" rx="1.5" ry="4" fill="#fff" opacity=".55"/>`
          + `<rect x="-3.8" y="0" width="7.6" height="8" rx="1.6" fill="#2a2f2b"/>`
          + `<path d="M-3.8 3 H3.8 M-3.8 5.5 H3.8" stroke="#454c47" stroke-width=".9"/></g></g>`;
      }
    }
    const wireColor = flags ? "#f1f1f1b0" : "#1d2b1f";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.innerHTML = `<defs>${defs}</defs>`
      + `<path d="${wire}" fill="none" stroke="${wireColor}" stroke-width="${flags ? 1.6 : 2.4}" stroke-linecap="round"/>`
      + (flags ? "" : `<path d="${wire}" fill="none" stroke="#2f4733" stroke-width="1" stroke-dasharray="5 4" transform="translate(0 .8)"/>`)
      + items;
    underVotes();
  }
  /** The skip votes' card (#votes) lies on the garland too, and comes and goes: the bulbs and flags it would cut in half
   *  hide while it is there, so the garland runs neatly around it. */
  function underVotes() {
    const svg = document.getElementById("decor-lights"), card = document.getElementById("votes");
    if (!svg || !card) return;
    const r = svg.getBoundingClientRect(), c = card.getBoundingClientRect(), u = svg.viewBox.baseVal.width / r.width;
    const pad = svg.classList.contains("flags") ? 15 : 9, from = (c.left - r.left) * u - pad, to = (c.right - r.left) * u + pad;
    for (const g of svg.querySelectorAll("[data-x]")) g.classList.toggle("cut", c.width > 0 && +g.dataset.x > from && +g.dataset.x < to);
  }
  let redraw = null, watch = null, votes = null, tw = 0;
  const lite = () => document.body.classList.contains("lite");   // the light mode for slow screens (hub.js)
  setInterval(() => {
    const svg = !calm && lite() && document.querySelector("#decor-lights.lights");
    if (svg) svg.dataset.t = tw = (tw + 1) % 3;
  }, 1200);

  // What moves over the page. Snow: soft flakes. Fireworks: now and then a burst of sparks. Confetti: little paper
  // strips tumbling down. Bats: flapping across now and then. Balloons: rising slowly.
  function sky(th) {
    const kind = th.sky, cv = document.createElement("canvas");
    cv.id = "decor-sky";
    document.body.append(cv);
    const g = cv.getContext("2d");
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    let W, H, U, items = [], sparks = [], next = 0, drawn = 0;
    const light = lite(), k = light ? 2 : 1;   // light: 30 frames a second, each step twice as big, half as many
    const make = (anywhere) => {
      const it = { x: Math.random() * W, y: anywhere ? Math.random() * H : -20 * U, d: Math.random() * 6.28 };
      if (kind === "snow") Object.assign(it, { r: 1 + Math.random() * 3, s: .3 + Math.random() * .9 });
      if (kind === "confetti") Object.assign(it, { w: (5 + Math.random() * 5) * U, h: (3 + Math.random() * 3) * U,
        s: (.6 + Math.random() * 1.1) * U, spin: .02 + Math.random() * .08, c: pick(th.confetti) });
      if (kind === "balloons") Object.assign(it, { y: anywhere ? Math.random() * H : H + 60 * U, r: (16 + Math.random() * 14) * U,
        s: (.35 + Math.random() * .4) * U, c: pick(th.confetti) });
      return it;
    };
    const size = () => {
      W = cv.width = innerWidth; H = cv.height = innerHeight; U = Math.min(W, H) / 700;
      const count = kind === "snow" ? Math.round(Math.min(140, W * H / 14000))
        : kind === "confetti" ? Math.round(Math.min(90, W * H / 22000))
        : kind === "balloons" ? Math.round(Math.min(10, 3 + W * H / 300000)) : 0;
      items = Array.from({ length: Math.ceil(count / k) }, () => make(true));
    };
    size();
    addEventListener("resize", size);
    const burst = () => {
      const x = W * (.15 + Math.random() * .7), y = H * (.12 + Math.random() * .35);
      const big = performance.now() < rush ? 1.7 : 1;   // midnight: bigger, fuller bursts
      const hue = [45, 330, 200, 280, 0][Math.floor(Math.random() * 5)], n = Math.round((50 + Math.random() * 30) * big / k);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28, v = (2 + Math.random() * 3) * U * big;
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, hue });
      }
    };
    const bat = (b, t) => {
      const s = b.r, f = Math.sin(t / 90 + b.d) * .6;   // wings up and down
      g.save(); g.translate(b.x, b.y); g.fillStyle = "#14101f";
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-s * .6, -s * (.2 + f), -s * 1.4, -s * f);
      g.quadraticCurveTo(-s * 1.0, s * .1, -s * .9, s * .3);
      g.quadraticCurveTo(-s * .5, s * .1, 0, s * .4);
      g.quadraticCurveTo(s * .5, s * .1, s * .9, s * .3);
      g.quadraticCurveTo(s * 1.0, s * .1, s * 1.4, -s * f);
      g.quadraticCurveTo(s * .6, -s * (.2 + f), 0, 0);
      g.fill();
      g.beginPath(); g.ellipse(0, s * .15, s * .22, s * .3, 0, 0, 6.28); g.fill();
      g.restore();
    };
    const draw = (t) => {
      if (light && t && t - drawn < 30) { if (!calm) raf = requestAnimationFrame(draw); return; }
      drawn = t;
      g.clearRect(0, 0, W, H);
      if (kind === "snow") {
        g.fillStyle = "rgba(255,255,255,.8)";
        g.beginPath();
        for (const f of items) {
          if (!calm) {
            f.y += f.s * k; f.d += .01 * k; f.x += Math.sin(f.d) * .4 * k;
            if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
          }
          g.moveTo(f.x + f.r, f.y);
          g.arc(f.x, f.y, f.r, 0, 6.28);
        }
        g.fill();
      } else if (kind === "confetti") {
        for (const c of items) {
          if (!calm) { c.y += c.s * k; c.d += c.spin * k; c.x += Math.sin(c.d * .7) * .6 * U * k; }
          if (c.y > H + 20 * U) Object.assign(c, make(false));
          g.save(); g.translate(c.x, c.y); g.rotate(c.d);
          g.scale(1, Math.cos(c.d * 1.3));   // the strip turns over as it falls
          g.fillStyle = c.c; g.globalAlpha = .9;
          g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
          g.restore();
        }
      } else if (kind === "balloons") {
        for (const b of items) {
          if (!calm) { b.y -= b.s * k; b.d += .01 * k; b.x += Math.sin(b.d) * .3 * U * k; }
          if (b.y < -b.r * 4) Object.assign(b, make(false));
          const r = b.r;
          g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = Math.max(1, U);
          g.beginPath(); g.moveTo(b.x, b.y + r * 1.15);
          g.quadraticCurveTo(b.x + Math.sin(b.d * 3) * r * .4, b.y + r * 2, b.x, b.y + r * 3); g.stroke();
          g.globalAlpha = .85; g.fillStyle = b.c;
          g.beginPath(); g.ellipse(b.x, b.y, r * .85, r, 0, 0, 6.28); g.fill();
          g.beginPath(); g.moveTo(b.x, b.y + r * .95); g.lineTo(b.x - r * .15, b.y + r * 1.15); g.lineTo(b.x + r * .15, b.y + r * 1.15); g.fill();
          g.globalAlpha = .35; g.fillStyle = "#fff";
          g.beginPath(); g.ellipse(b.x - r * .32, b.y - r * .4, r * .16, r * .28, -.5, 0, 6.28); g.fill();
          g.globalAlpha = 1;
        }
      } else if (kind === "bats") {
        if (!calm && t > next && items.length < 6) {
          const left = Math.random() < .5;
          items.push({ x: left ? -40 * U : W + 40 * U, y: H * (.1 + Math.random() * .5), r: (14 + Math.random() * 12) * U,
            vx: (left ? 1 : -1) * (1.6 + Math.random() * 1.6) * U, d: Math.random() * 6.28 });
          next = t + 1200 + Math.random() * 2600;
        }
        for (const b of items) {
          if (!calm) { b.x += b.vx * k; b.d += .02 * k; b.y += Math.sin(b.d) * .8 * U * k; }
          bat(b, t);
        }
        items = items.filter((b) => b.x > -80 * U && b.x < W + 80 * U);
      } else {
        if (!calm && t > next) {
          burst();
          if (t < rush && Math.random() < .5) burst();   // midnight: two at once now and then
          next = t + (t < rush ? 150 + Math.random() * 350 : 900 + Math.random() * 1600);
        }
        g.globalCompositeOperation = "lighter";
        for (const s of sparks) {
          for (let i = 0; i < k; i++) { s.x += s.vx; s.y += s.vy; s.vy += .03; s.vx *= .985; s.vy *= .985; s.life -= .009; }
          const r = (1.2 + 2 * s.life) * U;
          g.fillStyle = `hsla(${s.hue} 100% 70% / ${Math.max(0, s.life)})`;
          g.beginPath(); g.arc(s.x, s.y, r, 0, 6.28); g.fill();
        }
        g.globalCompositeOperation = "source-over";
        sparks = sparks.filter((s) => s.life > 0);
      }
      if (!calm) raf = requestAnimationFrame(draw);
    };
    if (calm && kind === "fireworks") { next = Infinity; burst(); burst(); for (let i = 0; i < 40; i++) draw(0); }
    else if (calm && kind === "bats") {   // still: three bats, standing
      for (let i = 0; i < 3; i++) items.push({ x: W * (.2 + .3 * i), y: H * (.2 + .1 * (i % 2)), r: 20 * U, vx: 0, d: i });
      draw(0);
    } else draw(0);
    return () => removeEventListener("resize", size);
  }

  let unsky = null, wasLite = false;
  function clear() {
    cancelAnimationFrame(raf);
    if (unsky) unsky();
    unsky = null;
    document.querySelectorAll("#decor-lights, #decor-sky, .decor-hat").forEach((e) => e.remove());
    if (redraw) removeEventListener("resize", redraw);
    if (watch) watch.disconnect();
    if (votes) votes.disconnect();
    redraw = watch = votes = null;
    for (const k in THEMES) document.body.classList.remove("decor-" + k);
  }

  function set(name) {
    name = forced || (THEMES[name] ? name : "");
    if (name === now && lite() === wasLite) return;
    now = name;
    wasLite = lite();
    clear();
    if (!name) return;
    const th = THEMES[name];
    document.body.classList.add("decor-" + name);
    document.body.insertAdjacentHTML("beforeend", garland(th));
    redraw = () => drawGarland(th);
    addEventListener("resize", redraw);
    // A hat on the logo of the splash (screen and guest page).
    for (const logo of document.querySelectorAll("#splash svg.logo, #splash svg.mark")) {
      let host = logo.parentElement;
      if (!host.classList.contains("decor-host")) {
        host = document.createElement("span");
        host.className = "decor-host";
        logo.replaceWith(host);
        host.append(logo);
      }
      host.insertAdjacentHTML("beforeend", th.hat);
    }
    const bm = document.getElementById("brandmark");   // the screen's small logo, top left
    if (bm) bm.insertAdjacentHTML("beforeend", th.hat);
    for (const logo of document.querySelectorAll("header svg.logo")) {   // the guest page's header logo
      let host = logo.parentElement;
      if (!host.classList.contains("decor-logo")) {
        host = document.createElement("span");
        host.className = "decor-logo";
        const lh = logo.getBoundingClientRect().height;   // 28px unless the page made it another size
        if (lh) host.style.setProperty("--lh", lh + "px");
        logo.replaceWith(host);
        host.append(logo);
      }
      host.insertAdjacentHTML("beforeend", th.hat);
    }
    redraw();
    // Its place changes too, not only the window: edge to edge while the logo is away. Drawn again, so nothing stretches.
    if (window.ResizeObserver) { watch = new ResizeObserver(redraw); watch.observe(document.getElementById("decor-lights"));
      const card = document.getElementById("votes");   // shown, hidden or wider: only what hangs behind it changes
      if (card) { votes = new ResizeObserver(underVotes); votes.observe(card); } }
    unsky = sky(th);
  }

  // The countdown to midnight on New Year's Eve: the last minute in big numbers on the screens, then "Gelukkig
  // nieuwjaar!" with the year and a minute of fireworks. The Hub sends the moment by its own clock (and its time now),
  // so every screen shows the same second whatever its own clock says.
  let ny = null, nyTimer = 0, nyEl = null, nyShown = "";
  function newyear(info) {
    if (preview && info !== true) return;   // the preview ignores the Hub
    if (info === true) info = { at: Date.now() + 12000, now: Date.now(), year: new Date().getFullYear() + 1 };
    if (!info) { ny = null; nyTick(); return; }
    ny = { at: info.at, off: info.now - Date.now(), year: info.year };
    if (!nyTimer) nyTimer = setInterval(nyTick, 200);
    nyTick();
  }
  function nyTick() {
    const left = ny ? ny.at - (Date.now() + ny.off) : -Infinity;
    if (left > 60000 || left < -60000) {   // not yet, or over
      if (nyEl && !nyEl.classList.contains("out")) {
        const el = nyEl; el.classList.add("out"); setTimeout(() => el.remove(), 800);
        nyEl = null; nyShown = "";
      }
      if (left < -60000) { clearInterval(nyTimer); nyTimer = 0; ny = null; }
      return;
    }
    if (!nyEl) {
      nyEl = document.createElement("div");
      nyEl.id = "decor-ny";
      document.body.append(nyEl);
    }
    const secs = Math.ceil(left / 1000), show = left > 0 ? String(secs) : "happy";
    if (show === nyShown) return;
    nyShown = show;
    const ring = name => { if (typeof Hub !== "undefined" && typeof Sound !== "undefined") Sound.play(name); };   // screens only
    if (left > 0) {
      if (secs <= 10) ring("count");
      nyEl.className = "";
      nyEl.innerHTML = `<small>Nog even tot ${ny.year}</small><b class="tick${secs <= 10 ? " last" : ""}">${secs}</b>`;
    } else {
      nyEl.className = "happy";
      nyEl.innerHTML = `<b>Gelukkig nieuwjaar!</b><span>${ny.year}</span>`;
      rush = performance.now() + 25000;   // fireworks, one after the other
      ring("fanfare");
    }
  }

  if (forced) set(forced);
  if (preview) newyear(true);
  return { set, newyear, THEMES };
})();
