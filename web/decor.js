/* Seasonal decoration for the screen and the guest page: a garland along the top (lights or little flags), something
   in the air (snow, fireworks, confetti, bats, balloons) and a hat on the logo. Themes: sint, kerst, oudnieuw, koningsdag,
   carnaval, halloween, verjaardag. The Hub decides which one (dashboard: Feest > Decoratie, or automatically on the
   holidays) and the pages call Decor.set(name); "" removes it again.
   ?kerst, ?halloween etc. in the address forces one, for a preview; ?aftellen previews the New Year countdown. */
const Decor = (() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NAMES = "sint|kerst|oudnieuw|koningsdag|carnaval|halloween|verjaardag";
  const preview = /[?&]aftellen\b/.test(location.search);   // ?aftellen: the New Year countdown, the whole minute; ?aftellen=20 the last 20 s, ?aftellen=-55 the thank-you, ?aftellen=-90 its end
  const forced = preview ? "oudnieuw" : (location.search.match(new RegExp(`[?&](${NAMES})\\b`)) || [])[1] || null;
  let now = "", raf = 0, rush = 0, hush = 0, salvo = 0, soft = 0, heat = 0, tails = [], pops = [], volley = 0;   // rush: until when the fireworks go off one after the other (midnight); hush: until when
  // there are none (the last ten seconds before it); salvo: how many at once at midnight;
  // heat: 0 to 1 over the last two minutes, how busy they are by then
  // soft: until when they go on calmly (beside the maker's words); tails: what flies with a tail of sparks; pops: bursts to set off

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
    #decor-ny > * { grid-area: 1 / 1; place-self: center; }
    /* The cover's colour (party.js; purple with the 999-stand), a little lighter so a dark one stays readable. Gold without a cover. */
    #decor-ny { --ny: var(--accent, #ffd166); --ny-glow: var(--ny); --ny-star: #fff; }
    @supports (color: color-mix(in srgb, red, blue)) {
      #decor-ny { --ny: color-mix(in srgb, var(--accent, #ffd166) 66%, #fff); --ny-glow: color-mix(in srgb, var(--accent, #ffd166) 53%, transparent); --ny-star: color-mix(in srgb, var(--accent, #ffd166) 20%, #fff); }
    }
    body:is(.noart, .idle):not(.nine) #decor-ny { --ny: #ffd166; --ny-glow: #ffd16688; --ny-star: #fff3cf; }
    #decor-ny small { display: block; font-size: 4.6vmin; font-weight: 600; color: var(--ny, #ffd166); }
    #decor-ny b { display: block; line-height: 1; font-weight: 800; }
    /* 60 to 21: a ring that runs empty around the seconds. */
    #decor-ny .ring { width: 74vmin; height: 74vmin; transform: rotate(-90deg); }
    #decor-ny .ring circle { fill: none; stroke: #ffffff1f; stroke-width: 3; }
    #decor-ny .ring .left { stroke: var(--ny, #ffd166); stroke-linecap: round; stroke-dasharray: 100; transition: stroke-dashoffset .12s linear; }
    #decor-ny .wait b { font-size: 30vmin; }
    /* The small clock at the top (hub.js) flies to the middle and becomes the 60 (clockIn); then the ring opens around it. */
    #decor-fly { position: fixed; inset: 0; z-index: 8999; display: grid; place-content: center; text-align: center; pointer-events: none;
      font-variant-numeric: tabular-nums; color: #fff; }
    #decor-dim { position: absolute; inset: 0; z-index: 6; background: #000; opacity: 0; transition: opacity .8s linear; pointer-events: none; }
    #decor-dim[hidden] { display: none; }
    #decor-fly small { display: block; font-size: 4.6vmin; font-weight: 600; visibility: hidden; }
    #decor-fly b { display: block; font-size: 30vmin; line-height: 1; font-weight: 800; }
    #decor-fly em { position: relative; display: inline-block; font-style: normal; color: transparent; }
    #decor-fly i { position: absolute; inset: 0; font-style: normal; }
    #decor-fly u { position: absolute; inset: 0; text-decoration: none; color: #fff; }
    #decor-fly u:first-child { background: linear-gradient(180deg, #fff 25%, var(--accent, #ffd166) 88%); -webkit-background-clip: text; background-clip: text; color: transparent; }
    #decor-ny.land .ring { animation: decor-open 1s cubic-bezier(.2, 1.2, .3, 1) both; }
    #decor-ny.land .wait small { animation: decor-rise .6s .35s ease-out both; }
    #decor-ny.land .wait .tick { animation: none; }
    @keyframes decor-open { from { transform: rotate(-330deg) scale(.2); opacity: 0; } }
    #decor-ny .tick { animation: decor-tick .9s cubic-bezier(.2, .9, .25, 1) both; }
    /* 20 to 1: everyone counts along. Every number lands with a shockwave, the last ten bigger, on turning rays. */
    #decor-ny .rays { width: 220vmax; height: 220vmax; opacity: .16; background: repeating-conic-gradient(var(--ny, #ffd166) 0 7deg, transparent 7deg 18deg);
      -webkit-mask-image: radial-gradient(circle, #000 5%, transparent 55%); mask-image: radial-gradient(circle, #000 5%, transparent 55%); animation: decor-turn 40s linear infinite; }
    #decor-ny .say { position: relative; }
    #decor-ny .say small { font-size: 7vmin; font-weight: 700; color: #fff; }
    #decor-ny .say b { font-size: 52vmin; color: var(--ny, #ffd166); animation: decor-slam .5s cubic-bezier(.2, .9, .25, 1) both; }
    #decor-ny.ten .say b { font-size: 70vmin; }
    #decor-ny.ten .rays { opacity: .3; animation-duration: 14s; }
    #decor-ny.three .say b { color: #fff; }
    #decor-ny .wave { width: 60vmin; height: 60vmin; border-radius: 50%; border: 1.2vmin solid var(--ny, #ffd166); opacity: 0; animation: decor-wave .9s ease-out both; }
    /* Midnight: a flash, the old year is knocked out by the new one. */
    #decor-ny .flash { width: 100vw; height: 100vh; background: #fff; opacity: 0; animation: decor-flash 1.3s ease-out both; }
    #decor-ny .wave.two { animation: decor-wave 1.6s .15s ease-out forwards; }
    #decor-ny .year { position: relative; font-size: min(40vmin, 34vw); font-weight: 800; line-height: 1; }
    #decor-ny .year i { position: absolute; inset: 0; font-style: normal; opacity: 0; animation: decor-old .7s ease-in both; }
    #decor-ny .year span { display: block; color: var(--ny, #ffd166); animation: decor-slam .7s .35s cubic-bezier(.2, 1.3, .3, 1) both; }
    #decor-ny .wish { font-size: min(11vmin, 9.4vw); font-weight: 800; line-height: 1.15; margin-top: 2vmin; animation: decor-pop 1.1s .9s cubic-bezier(.2, 1.4, .3, 1) both; }
    /* Its end (yearOut): the figures whirl together into a golden star, and the logo comes back from where that shoots off to. */
    #decor-ny .year em { display: inline-block; font-style: normal; }
    #decor-ny .star { width: 5vmin; height: 5vmin; border-radius: 50%; background: var(--ny-star, #fff3cf); box-shadow: 0 0 3vmin 1.4vmin var(--ny, #ffd166), 0 0 12vmin 4vmin var(--ny-glow, var(--ny, #ffd166)88); }
    /* A minute later: a quiet thank-you. */
    #decor-ny .note { width: min(88vw, 130vmin); }
    #decor-ny .note > :not(.mk) { animation: decor-rise .9s 4.3s cubic-bezier(.2, .9, .25, 1) both; }
    #decor-ny .note b { font-size: min(9.6vmin, 9.2vw); line-height: 1.08; margin: 1.6vmin 0 2.6vmin; text-wrap: balance; }
    #decor-ny .note p { margin: 0 auto; font-size: 4.4vmin; line-height: 1.4; text-wrap: balance; }
    #decor-ny .note p.more { margin-bottom: 4vmin; font-size: 5vmin; font-weight: 600; }
    /* The words: the thank-you lands word by word, each on a beat (flyIn plays it), gold first and then white, and a gleam
       runs over it now and then. The promise comes in as a wave, and the name last, with a line drawn under it. */
    #decor-ny .note > :is(b, p.more) { animation: none; }
    #decor-ny .w { display: inline-block; }
    #decor-ny .note b .w { animation: decor-word .45s calc(4.5s + var(--i) * .28s) cubic-bezier(.3, 0, .3, 1) both, decor-gleam 7s calc(10s + var(--i) * .14s) infinite; }
    #decor-ny .note .more .w { animation: decor-wavein .6s calc(6.3s + var(--i) * .07s) cubic-bezier(.2, 1.4, .4, 1) both; }
    #decor-ny .note > .sign { animation: decor-slam .7s 7.7s cubic-bezier(.2, .9, .25, 1) both; }
    #decor-ny .sign strong { display: inline-block; position: relative; font-size: 1.25em; padding-bottom: .12em; margin-bottom: .18em; }
    #decor-ny .sign strong::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: .08em; border-radius: 9px; background: var(--ny, #ffd166); animation: decor-line .9s 8.2s cubic-bezier(.6, 0, .2, 1) both; }
    #decor-ny .bye { font-size: min(6vmin, 5.4vw); font-weight: 600; transform: translateY(33vmin); }
    #decor-ny .bye .w { animation: decor-wavein .6s calc(var(--i) * .1s) cubic-bezier(.2, 1.4, .4, 1) both; }
    body.lite #decor-ny .note b .w { animation: decor-word .45s calc(4.5s + var(--i) * .28s) cubic-bezier(.3, 0, .3, 1) both; }
    @keyframes decor-word { from { opacity: 0; transform: translateY(-3vmin) scale(3.2) rotate(-8deg); color: var(--ny, #ffd166); } 55% { opacity: 1; transform: scale(.93); color: var(--ny, #ffd166); } }
    @keyframes decor-gleam { 6% { color: var(--ny, #ffd166); } 14% { color: #fff; } }
    @keyframes decor-wavein { from { opacity: 0; transform: translateY(5vmin) rotate(6deg); } }
    @keyframes decor-line { from { transform: scaleX(0); } }
    /* First the logo flies in (flyIn, below), and then it moves up (--dy: how far) to make room for the words. */
    #decor-ny .mk { position: relative; width: 19vmin; height: 19vmin; margin: 0 auto 2.4vmin; animation: decor-up .9s 3.6s cubic-bezier(.6, 0, .2, 1) both; }
    #decor-ny .mk svg { position: relative; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 .4vmin 2vmin #000a); }
    #decor-ny .mk .px { fill: var(--ny, #ffd166); }
    #decor-ny .mk .pow { transform-box: fill-box; transform-origin: center; stroke: var(--ny, #ffd166); stroke-width: 7; stroke-linecap: round; opacity: 0; }
    #decor-ny .mk .pow.go { animation: decor-pow .9s ease-out both; }
    #decor-ny .mk .wave { position: absolute; inset: 0; width: auto; height: auto; border-width: .8vmin; border-color: #fff; animation: decor-shock 1.1s ease-out both; }
    #decor-ny .mk .wave.late { animation: decor-shock 1.5s .18s ease-out forwards; }
    #decor-ny .mk .wave.gold { border-color: var(--ny, #ffd166); }
    @keyframes decor-up { from { transform: translateY(var(--dy, 0)) scale(2.4); } }
    @keyframes decor-pow { from { opacity: 1; transform: scale(.3) rotate(-20deg); } to { opacity: 0; transform: scale(2.4); } }
    @keyframes decor-shock { from { opacity: .9; transform: scale(.6); } to { opacity: 0; transform: scale(5); } }
    @keyframes decor-rise { from { opacity: 0; transform: translateY(4vmin); } }
    body.lite #decor-ny { -webkit-backdrop-filter: none; backdrop-filter: none; background: rgb(0 0 0 / .82); }
    body.lite #decor-ny .rays { display: none; }
    @keyframes decor-turn { to { transform: rotate(360deg); } }
    @keyframes decor-slam { from { opacity: 0; transform: scale(2.6); } 60% { opacity: 1; transform: scale(.94); } }
    @keyframes decor-wave { from { opacity: .9; transform: scale(.5); } to { opacity: 0; transform: scale(2.6); } }
    @keyframes decor-flash { from { opacity: 1; } }
    @keyframes decor-old { from { opacity: 1; } to { opacity: 0; transform: translateY(60vh) rotate(24deg); } }
    @keyframes decor-fade { from { opacity: 0; } }
    @keyframes decor-tick { from { opacity: .3; transform: scale(1.35); } }
    @keyframes decor-pop { from { opacity: 0; transform: scale(.4) rotate(-4deg); } }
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
    sint: {
      garland: "flags", colors: ["#c8323a", "#e0a92e", "#ffffff", "#8a4f22"], sky: "confetti",
      confetti: ["#8a4f22", "#b87436", "#6b3a16", "#e0a92e"],
      hat: `<svg class="decor-hat" viewBox="0 0 100 100"><path d="M50 4C70 22 82 46 78 88H22C18 46 30 22 50 4Z" fill="#c8323a"/><path d="M22 76h56v14H22z" fill="#e0a92e"/>`
        + `<path d="M50 20V70M36 42H64" stroke="#e0a92e" stroke-width="7" stroke-linecap="round" fill="none"/></svg>`,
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

  // With the 999-stand (juicewrld.io) every theme keeps its shapes and gets his colours: its lights or flags, what falls or
  // flies, the hat and the fireworks.
  const PURPLE = ["#b47bff", "#f1eaff", "#7c4dff", "#e05cff"];
  function purple(th) {
    const seen = [], keep = ["#1b1b2f", "#2d1e4f", "#ffffff"];
    const hat = th.hat.replace(/#[0-9a-f]{6}/g, (c) => {
      if (keep.includes(c)) return c;
      if (!seen.includes(c)) seen.push(c);
      return ["#7c4dff", "#d9c2ff", "#e05cff"][seen.indexOf(c) % 3];
    });
    return { ...th, colors: PURPLE, confetti: PURPLE, hat, nine: true };
  }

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
    const wireColor = flags ? "#f1f1f1b0" : th.nine ? "#1c1230" : "#1d2b1f";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.innerHTML = `<defs>${defs}</defs>`
      + `<path d="${wire}" fill="none" stroke="${wireColor}" stroke-width="${flags ? 1.6 : 2.4}" stroke-linecap="round"/>`
      + (flags ? "" : `<path d="${wire}" fill="none" stroke="${th.nine ? "#3f2a70" : "#2f4733"}" stroke-width="1" stroke-dasharray="5 4" transform="translate(0 .8)"/>`)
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

  // The guests' rockets (the screens only): who set one off, waiting for their turn, and the names for midnight.
  let queue = [], guests = [], rocketSeen = null, finaleSeen = null;
  const covered = () => document.body.classList.contains("quiz") || document.body.classList.contains("reveal")
    || !!document.querySelector(":is(#notice, #wifibig, #ending, #pause, #slides):not([hidden]), #reveal, #splash:not(.gone)");
  /** r: { n, items: [[n, name, wish]], names, finale: { n, items: [[n, names]] } }, or null (off). Called with every answer of the Hub. */
  function named(r) {
    if (!r) { rocketSeen = finaleSeen = null; queue = []; guests = []; return; }
    guests = r.names;
    if (rocketSeen !== null) queue.push(...r.items.filter(([n]) => n > rocketSeen).map(([, name, wish]) => ({ name, wish })));
    queue = queue.slice(-12);
    if (finaleSeen !== null) for (const [n, all] of r.finale.items) if (n > finaleSeen) queue.push({ all });
    rocketSeen = r.n; finaleSeen = r.finale.n;
  }

  // What moves over the page. Snow: soft flakes. Fireworks: now and then a burst of sparks. Confetti: little paper
  // strips tumbling down. Bats: flapping across now and then. Balloons: rising slowly.
  function sky(th) {
    const kind = th.sky, cv = document.createElement("canvas");
    cv.id = "decor-sky";
    document.body.append(cv);
    const g = cv.getContext("2d");
    const gold = th.nine ? 268 : 42, hues = th.nine ? [262, 275, 288, 312, 250] : [45, 330, 200, 280, 0];
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    let W, H, U, items = [], sparks = [], rockets = [], flashes = [], next = 0, drawn = 0;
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
      W = innerWidth; H = innerHeight; U = Math.min(W, H) / 700;
      const fine = light ? .6 : 1;   // a slow screen draws on a smaller canvas
      cv.width = Math.round(W * fine); cv.height = Math.round(H * fine); cv.style.width = W + "px"; cv.style.height = H + "px"; g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      const count = kind === "snow" ? Math.round(Math.min(140, W * H / 14000))
        : kind === "confetti" ? Math.round(Math.min(90, W * H / 22000))
        : kind === "balloons" ? Math.round(Math.min(10, 3 + W * H / 300000)) : 0;
      items = Array.from({ length: Math.ceil(count / k) }, () => make(true));
    };
    size();
    addEventListener("resize", size);
    /** One shell, as it looks from the ground: a ball of stars that shoot out fast, brake in the air and sink. Four kinds: two
     *  colours, a dense one with a heart, a golden willow that hangs down, and one that crackles out in white. */
    const burst = (x = W * (.12 + Math.random() * .76), y = H * (.12 + Math.random() * .32)) => {
      const t0 = performance.now(), big = t0 < rush ? 1.5 : t0 < soft ? 1.2 : 1 + .3 * heat;   // midnight: bigger, fuller bursts
      const type = Math.floor(Math.random() * 4), c = Math.floor(Math.random() * 5), hue = type === 2 ? gold : hues[c], hue2 = type === 3 ? gold : hues[(c + 2) % 5];
      const n = Math.round((type === 2 ? 70 : 105) * big / k);
      flashes.push({ x, y, hue, t: t0, r: 150 * U * big });
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, h = Math.random() * 2 - 1, q = Math.sqrt(1 - h * h), heart = type < 2 && i % 3 === 0;
        const v = (type === 2 ? 5.4 : 8.6) * (heart ? .5 : .92 + Math.random() * .14) * U * big;
        sparks.push({ x, y, vx: Math.cos(a) * q * v, vy: h * v, life: 1, hue: heart ? hue2 : hue, drag: type === 2 ? .968 : .95, fall: (type === 2 ? .03 : .022) * U,
          fade: (type === 2 ? .0056 : .0095) * (.8 + Math.random() * .5), tail: type === 2 ? 9 : 5, crack: type === 3 });
      }
    };
    // Midnight: a rocket climbs with a tail and goes off at the top, with its whistle and its bang. The bangs get softer
    // after the first 20 seconds, so the party can hear each other and the music again.
    // How loud: in the last two minutes far away at first, then nearer. Silent during the big countdown: that is for the drums and everybody counting.
    const near = (t) => t < rush - 40000 ? 1 : t < rush ? .5 : heat ? (nyEl ? 0 : .25 + .6 * heat) : .35;
    const launch = (t, loud = 1) => {
      const len = 650 + Math.random() * 350;
      let x = .1 + Math.random() * .8, y = .1 + Math.random() * .4;
      if (t >= rush) {   // beside the maker's words, or above and below them on an upright screen
        const side = heat ? .24 : .12;   // counting down there is more room around the figures
        if (W > H) x = Math.random() < .5 ? .04 + Math.random() * side : .96 - Math.random() * side;
        else y = Math.random() < .5 ? .07 + Math.random() * .1 : .84 + Math.random() * .06;
      }
      rockets.push({ loud, x: W * x, y: H * y, t, len, sway: (Math.random() - .5) * W * (t < rush ? .12 : .04) });
      if (loud && near(t)) noisy((S) => S.rocket(len / 1000, near(t)));
    };
    // A guest's own fireworks: a light climbs with a golden tail and opens in big balls and golden threads, and its sparks
    // write the name in the sky. Beside the figures around midnight, in the corners after it, otherwise under the clock.
    let big = [], balls = [], words = [], turn = 0, wait = 0, auto = 0;
    const write = (name, hue, room, tall = 1) => {   // where the sparks fly to: along the strokes of the letters, a little uneven
      const c = document.createElement("canvas"), q = c.getContext("2d", { willReadFrequently: true });
      const thin = (px) => `400 ${px}px Inter, system-ui, sans-serif`;
      let px = Math.min(H * .16, 135 * U) * tall;
      q.font = thin(px); q.letterSpacing = px * .06 + "px";
      px *= Math.min(1, room / q.measureText(name).width); q.font = thin(px); q.letterSpacing = px * .06 + "px";
      const w = c.width = Math.ceil(q.measureText(name).width + px), h = c.height = Math.ceil(px * 1.7);
      Object.assign(q, { font: thin(px), letterSpacing: px * .06 + "px", textAlign: "center", textBaseline: "middle", fillStyle: "#fff" });
      q.fillText(name, w / 2, h / 2);
      const data = q.getImageData(0, 0, w, h).data, gap = px * (light ? .05 : .034), cell = new Map(), pts = [];
      const near2 = (x, y) => { const a = Math.floor(x / gap), b = Math.floor(y / gap); for (let i = -1; i < 2; i++) for (let l = -1; l < 2; l++) { const o = cell.get((a + i) * 9999 + b + l); if (o && Math.hypot(o[0] - x, o[1] - y) < gap) return true; } return false; };
      for (let n = 0; n < 26000 && pts.length < (light ? 320 : 900) * (tall < 1 ? .75 : 1); n++) {
        const x = Math.random() * w, y = Math.random() * h;
        if (data[((y | 0) * w + (x | 0)) * 4 + 3] < 128 || near2(x, y)) continue;
        cell.set(Math.floor(x / gap) * 9999 + Math.floor(y / gap), [x, y]);
        pts.push([x - w / 2, y - h / 2, Math.random(), Math.random()]);
      }
      const dot = document.createElement("canvas"); dot.width = dot.height = 32;   // one glowing spark
      const o = dot.getContext("2d"), l = o.createRadialGradient(16, 16, 0, 16, 16, 16);
      l.addColorStop(0, "#fff"); l.addColorStop(.16, `hsl(${hue} 100% 90%)`); l.addColorStop(.34, `hsl(${hue} 100% 62% / .6)`); l.addColorStop(1, `hsl(${hue} 100% 50% / 0)`);
      o.fillStyle = l; o.fillRect(0, 0, 32, 32);
      return { pts, dot, px, w };
    };
    const first = (name) => [...String(name).trim().split(/\s+/)[0]].slice(0, 12).join("");
    /** Enough guests at once: the screen goes dark, all their shells climb together, every name stays up, and then one big
     *  bang with Samen! over them. Around midnight there is no room for it (the names came by one by one already). */
    let show = 0, showLen = 1;
    const finale = (all, t) => {
      const wide = W > H, n = all.length, cols = Math.min(wide ? (n === 4 ? 2 : n > 6 ? 4 : 3) : 2, n), rows = Math.ceil(n / cols), last = t + 500 + n * 170 + 1400;
      show = t; showLen = 1900 + n * 170 + 5600;
      all.forEach((name, i) => {
        const row = Math.floor(i / cols), here = row === rows - 1 ? n - row * cols : cols, hue = hues[i % 5];
        const x = .5 + (i % cols - (here - 1) / 2) * (wide ? .84 / cols : .46), y = (wide ? .5 : .42) + (row - (rows - 1) / 2) * (wide ? .23 : .11) + (wide ? .06 : .05);
        big.push({ name, hue, t: t + 500 + i * 170, x: W * x, y: H * y, sway: (x < .5 ? 1 : -1) * W * .06, len: 1400, gain: i % 2 ? .4 : .75, small: true, hold: (n - i) * .17 + 2.3, ...write(first(name), hue, W * (wide ? .7 / cols : .4), .85) });
      });
      const top = { hue: gold, x: W / 2, y: H * (wide ? .24 : .22), gain: .9 }, w = write("Samen!", gold, W * .7, 1.25);
      ends.push({ ...top, ...w, t: last + 500, hold: 1.7 });
      wait = t + showLen - 600;
    };
    let ends = [];   // finales whose last bang is still to come
    const shoot = ({ name, wish = "" }, t) => {
      const n = turn++, wide = W > H, hot = heat > 0;   // hot: counting down
      name = first(name);
      const hue = hues[n % 5], room = W * (wide ? .25 : .8);
      const [x, y] = nyEl && !hot ? (wide ? [[.15, .17], [.85, .17], [.15, .64], [.85, .64]] : [[.5, .1], [.5, .74], [.5, .16], [.5, .7]])[n % 4]   // the corners, clear of the year and the words
        : nyEl ? (wide ? [[.15, .28], [.85, .36], [.15, .54], [.85, .6]] : [[.5, .12], [.5, .74], [.5, .18], [.5, .7]])[n % 4]
        : (wide ? [[.47, .42], [.81, .5], [.5, .6], [.78, .36]] : [[.42, .42], [.58, .54], [.45, .66], [.55, .36]])[n % 4];   // clear of the cover
      const g1 = t < rush || t < soft || heat ? near(t) : .8;   // on its own, the rest of the evening: well heard
      const r = { name, hue, t, x: W * x, y: H * y, sway: (x < .5 ? 1 : -1) * W * (wide ? .1 : .16), len: 1500, gain: g1, ...write(name, hue, room) };
      if (wish) {   // under the name, together in the same place
        r.under = write(wish, hues[(n + 1) % 5], room, .62);
        r.lift = r.px * .42;
      }
      big.push(r);
    };
    /** The shell opens: a big ball in the guest's colour with a second colour in its heart, golden threads that hang down like
     *  a willow, and two smaller balls beside it a moment later. Every star has a tail; they brake, sink and burn up. */
    const open = (r, t) => {
      const z = nyEl || r.small ? .62 : 1, other = hues[(hues.indexOf(r.hue) + 2) % 5], side = Math.random() < .5 ? 1 : -1;
      const ball = (after, dx, dy, R, n, life, tail, hue, drop, g1 = 0) => {
        const stars = Array.from({ length: Math.round(n / k) }, () => {   // spread over a ball, seen from the side
          const a = Math.random() * 6.28, h = Math.random() * 2 - 1, q = Math.sqrt(1 - h * h), v = R * z * U * (.9 + Math.random() * .16);
          return [Math.cos(a) * q * v, h * v, .75 + Math.random() * .35];
        });
        balls.push({ x: r.x + dx * z * U, y: r.y + dy * z * U, t: t + after, stars, life, tail, hue, drop: drop * U, g1: g1 * r.gain });
      };
      ball(0, 0, 0, 250, 150, 1.9, .13, r.hue, 38, 1);
      ball(0, 0, 0, 130, 60, 1.4, .1, other, 30);
      ball(0, 0, 0, 285, 80, 3.3, .42, gold, 30);
      if (r.small) return;
      ball(330, side * 300, -70, 130, 70, 1.5, .11, other, 34, .55);
      ball(620, -side * 280, 40, 120, 70, 1.5, .11, hues[(hues.indexOf(r.hue) + 3) % 5], 34, .5);
    };
    const drawBalls = (t) => {
      g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      balls = balls.filter((b) => {
        const s = (t - b.t) / 1000;
        if (s < 0) return true;
        if (b.g1) { const v = b.g1; b.g1 = 0; noisy((S) => S.shell(v)); }
        const at = (o, q) => { const e = 1 - Math.exp(-3.4 * Math.max(0, q)); return [b.x + o[0] * e, b.y + o[1] * e + b.drop * q * q]; };
        if (s < .22) {   // the flash of the bang
          const f = 170 * U * (.5 + s * 3), l = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, f);
          l.addColorStop(0, `rgba(255,250,235,${.8 * (1 - s / .22)})`); l.addColorStop(1, "rgba(255,240,210,0)");
          g.globalAlpha = 1; g.fillStyle = l; g.fillRect(b.x - f, b.y - f, 2 * f, 2 * f);
        }
        const left = Math.max(0, 1 - s / b.life), glow = Math.pow(left, .8);
        for (const [w, light1, a, far] of [[2, 56, .28, 2.4], [3.4, 58, .5, 1], [1.5, 84, .95, .6]]) {   // the fading end of the tail, the coloured glow, and the hot thread in it
          g.strokeStyle = `hsl(${b.hue} 100% ${light1}%)`; g.lineWidth = w * U; g.globalAlpha = a * glow;
          g.beginPath();
          for (const o of b.stars) {
            if (s > b.life * o[2]) continue;
            if (left < .45 && Math.random() < .4) continue;   // burning up they flicker
            const [x, y] = at(o, s), [x0, y0] = at(o, s - b.tail * far);
            g.moveTo(x0, y0); g.lineTo(x, y);
          }
          g.stroke();
        }
        return s < b.life;
      });
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    };
    const guestRockets = (t) => {
      if (t > wait && t > hush && !covered()) {
        // The minute after midnight everybody who is here gets one, in turn, also without a tap.
        if (!queue.length && t < rush && guests.length && t > auto) { queue.push({ name: guests[turn % guests.length] }); auto = t + 2600; }
        if (queue.length) {
          const q = queue.shift();
          wait = t + 1100;
          if (!q.all) shoot(q, t); else if (!nyEl && !heat) finale(q.all, t);
        }
      }
      if (show && t - show < showLen) {   // the finale: everything behind it goes dark
        g.globalAlpha = .72 * Math.min(1, (t - show) / 600, (show + showLen - t) / 900); g.fillStyle = "#05030c"; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      }
      ends = ends.filter((r) => { if (t < r.t) return true; open(r, t); words.push({ ...r, t: t + 200 }); return false; });
      big = big.filter((r) => {   // on its way up: a ball of light with a long golden tail
        if (t < r.t) return true;
        if (!r.off) { r.off = true; if (r.gain) noisy((S) => S.rocket(r.len / 1000, r.gain)); }
        const p = Math.min(1, (t - r.t) / r.len), up = 1 - Math.pow(1 - p, 1.8);
        const x = r.x - r.sway * (1 - up) * (1 - up) + Math.sin(p * 26) * 3 * U * (1 - p), y = H + 30 * U + (r.y - H - 30 * U) * up;
        if (p < 1) {
          for (let i = 0; i < 12 / k; i++) sparks.push({ x: x + (Math.random() - .5) * 5 * U, y: y + Math.random() * 16 * U, vx: (Math.random() - .5) * 1.1 * U, vy: (.6 + Math.random() * 2.6) * U, life: .2 + Math.random() * .55 * (1 - .4 * p), hue: gold - 6 + Math.random() * 10 });
          const d = (64 + Math.random() * 16) * U;
          g.globalCompositeOperation = "lighter"; g.drawImage(r.dot, x - d / 2, y - d / 2, d, d); g.drawImage(r.dot, x - d / 5, y - d / 5, d * .4, d * .4); g.globalCompositeOperation = "source-over";
          return true;
        }
        open(r, t);
        words.push({ ...r, y: r.y - (r.lift || 0), from: r.lift || 0, t: t + 250 });   // the name comes out of the middle of it
        if (r.under) words.push({ ...r, ...r.under, y: r.y + r.px * .42 + r.under.px * .2, from: -r.px * .42, t: t + 600 });
        return false;
      });
      drawBalls(t);
      words = words.filter((r) => {
        const s = (t - r.t) / 1000, more = r.hold || 0, END = 4.6 + more, size = Math.max(5, r.px * .105);
        if (s < 0) return true;
        // One spark's way: shot out of the bang, braking at its place in a letter, hanging there while it slowly sinks, and
        // then, each in its own time, falling with a tail until it has burnt up.
        const at = ([px, py, z, y], q) => {
          const p = 1 - Math.pow(1 - Math.min(1, Math.max(0, q) / (.5 + .35 * z)), 3.2), f = Math.max(0, q - 2.7 - more - .7 * y);
          return [r.x + px * p + (z - .5) * 46 * U * f, r.y + py * p + (r.from || 0) * (1 - p) + 3 * U * Math.min(q, 4) * q + (50 + 150 * z) * U * f * f];
        };
        g.save();
        const dusk = Math.min(1, s * 3) * Math.max(0, Math.min(1, (3.6 + more - s) / .8));   // its smoke, so it stands out on a bright picture too
        g.translate(r.x, r.y); g.scale(1, Math.min(1, r.px * 1.7 / r.w));
        const sm = g.createRadialGradient(0, 0, 0, 0, 0, r.w * .62); sm.addColorStop(0, `rgba(8,6,14,${.5 * dusk})`); sm.addColorStop(.6, `rgba(8,6,14,${.3 * dusk})`); sm.addColorStop(1, "rgba(8,6,14,0)");
        g.fillStyle = sm; g.fillRect(-r.w, -r.w, 2 * r.w, 2 * r.w);
        g.restore();
        g.globalCompositeOperation = "lighter"; g.lineCap = "round";
        g.strokeStyle = `hsl(${r.hue} 100% 66%)`; g.lineWidth = r.px * .02;
        g.globalAlpha = .55 * Math.max(0, Math.min(1, (END - s) / .9));
        g.beginPath();   // the tails, while they fly and while they fall
        for (const o of r.pts) {
          if (s > .8 && s < 2.75 + more + .7 * o[3]) continue;
          const [x, y] = at(o, s), [x0, y0] = at(o, s - (s < .8 ? .07 : .16));
          g.moveTo(x0, y0); g.lineTo(x, y);
        }
        g.stroke();
        // A slow screen: hanging still, the whole name is one picture (three, in turn, for the twinkling); flying and falling, every other spark.
        if (light && s > .9 && s < 2.7 + more) {
          if (!r.still) r.still = [0, 1, 2].map((v) => {
            const c = document.createElement("canvas"), pad = size * 2, q = c.getContext("2d"), f = cv.width / W;
            c.width = Math.ceil((r.w + pad * 2) * f); c.height = Math.ceil((r.px * 1.7 + pad * 2) * f); q.scale(f, f); q.globalCompositeOperation = "lighter";
            for (const [px, py, z] of r.pts) { const d = size * (.75 + .6 * z) * (Math.random() < .04 ? 1.7 : 1); q.globalAlpha = .62 + .38 * Math.sin(v * 2.1 + z * 90); q.drawImage(r.dot, px + r.w / 2 + pad - d / 2, py + r.px * .85 + pad - d / 2, d, d); }
            return [c, pad];
          });
          const [c, pad] = r.still[(t / 130 | 0) % 3], w = r.w + pad * 2, h = r.px * 1.7 + pad * 2;
          g.globalAlpha = 1; g.drawImage(c, r.x - w / 2, r.y - h / 2 + 3 * U * Math.min(s, 4) * s, w, h);
        } else for (let i = 0; i < r.pts.length; i += k) {
          const o = r.pts[i], [x, y] = at(o, s), z = o[2], life = Math.min(1, Math.max(0, (3.6 + more + .9 * o[3] - s) / .9));
          if (!life) continue;
          const flash = Math.random() < .035, d = size * (.75 + .6 * z) * (flash ? 1.7 : 1) * (.5 + .5 * life);
          g.globalAlpha = life * (flash ? 1 : .62 + .38 * Math.sin(t / (45 + 70 * z) + z * 90));
          g.drawImage(r.dot, x - d / 2, y - d / 2, d, d);
          if (s > .7 && s < 3 + more && Math.random() < .006 / k) sparks.push({ x, y, vx: (Math.random() - .5) * U, vy: Math.random() * U, life: .3 + Math.random() * .25, hue: r.hue });   // embers drip off
        }
        g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
        return s < END;
      });
    };
    const bat = (b, t) => {
      const s = b.r, f = Math.sin(t / 90 + b.d) * .6;   // wings up and down
      g.save(); g.translate(b.x, b.y); g.fillStyle = th.nine ? "#6a3fd0" : "#14101f";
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
        g.fillStyle = th.nine ? "rgba(222,204,255,.85)" : "rgba(255,255,255,.8)";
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
        if (!calm && salvo) { while (salvo) { burst(); salvo--; } next = t + 400; }
        if (!calm && t > next && t > hush) {
          if (t < rush) { launch(t); if (Math.random() < .35) launch(t); }   // midnight: two at once now and then
          else launch(t, heat || t < soft ? 1 : 0);   // on an ordinary evening they go up without a sound
          next = t + (t < rush ? 300 + Math.random() * 500 : t < soft ? 600 + Math.random() * 700 : (1500 + Math.random() * 2300) * (1 - .75 * heat));
        }
        g.globalCompositeOperation = "lighter";
        while (pops.length) burst(...pops.pop());
        for (const e of tails) {
          const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, w = Math.min(b.width, 60 * U) / 2;
          for (let i = 0; i < 7 / k; i++) sparks.push({ x: x + (Math.random() - .5) * w, y: y + (Math.random() - .5) * w, vx: (Math.random() - .5) * 2 * U, vy: (Math.random() - .3) * 2 * U, life: .4 + Math.random() * .5, hue: gold });
        }
        rockets = rockets.filter((r) => {
          const p = Math.min(1, (t - r.t) / r.len), up = 1 - (1 - p) * (1 - p);
          const x = r.x + r.sway * (1 - up), y = H + (r.y - H) * up;
          for (let i = 0; i < 2; i++) sparks.push({ x, y, vx: (Math.random() - .5) * U, vy: (1 + Math.random()) * U, life: .45, hue: gold });
          if (p < 1 && t >= r.t) return true;
          burst(r.x, r.y);
          if (r.loud && near(t)) noisy((S) => S.shell(near(t)));
          return false;
        });
        while (volley && !calm) { launch(t + volley * 230, 0); volley--; }   // a new song or a message (glas.js)
        flashes = flashes.filter((f) => {   // the sky lights up for a moment
          const p = (t - f.t) / 420;
          if (p >= 1) return false;
          const l = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
          l.addColorStop(0, `hsl(${f.hue} 100% 88% / ${.62 * (1 - p)})`); l.addColorStop(.25, `hsl(${f.hue} 100% 65% / ${.24 * (1 - p)})`); l.addColorStop(1, `hsl(${f.hue} 100% 50% / 0)`);
          g.fillStyle = l; g.fillRect(f.x - f.r, f.y - f.r, 2 * f.r, 2 * f.r);
          return true;
        });
        g.lineCap = light ? "butt" : "round";
        const groups = new Map();   // a slow screen draws sparks of about the same colour and age in one go, and never more than it can take
        if (light && sparks.length > 650) sparks = sparks.filter((s, i) => i % Math.ceil(sparks.length / 650) === 0 || s.life > .9);
        for (const s of sparks) {
          for (let i = 0; i < k; i++) { s.x += s.vx; s.y += s.vy; s.vy += s.fall || .03 * U; s.vx *= s.drag || .985; s.vy *= s.drag || .985; s.life -= s.fade || .009; }
          if (s.life <= 0) continue;
          const hot = s.fade && s.life > .82, flick = s.crack && s.life < .42 ? (Math.random() < .35 ? 1 : .08) : 1, a = Math.min(1, s.life * 1.5) * flick;
          if (light) {
            const l = s.tail ? s.tail * Math.min(1, Math.hypot(s.vx, s.vy) / (2.2 * U)) : 1.2, age = hot ? 4 : Math.ceil(s.life * 3), key = Math.round(s.hue / 24) * 24 * 10 + age;
            let path = groups.get(key); if (!path) groups.set(key, path = new Path2D());
            path.moveTo(s.x, s.y); path.lineTo(s.x - s.vx * l, s.y - s.vy * l + 1);
            continue;
          }
          g.strokeStyle = `hsl(${s.hue} ${s.crack && s.life < .42 ? 20 : 100}% ${hot ? 92 : 58 + 16 * s.life}% / ${a})`;
          g.lineWidth = (1.1 + 1.7 * s.life) * U; const l = s.tail ? s.tail * Math.min(1, Math.hypot(s.vx, s.vy) / (2.2 * U)) : 1.2;
          g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * l, s.y - s.vy * l + .01); g.stroke();
        }
        for (const [key, path] of groups) {
          const age = key % 10, hue = (key - age) / 10;
          g.strokeStyle = `hsl(${hue} 100% ${age === 4 ? 92 : 56 + 5 * age}% / ${Math.min(1, age / 2.4)})`; g.lineWidth = (1.2 + .5 * age) * U; g.stroke(path);
        }
        g.globalCompositeOperation = "source-over";
        sparks = sparks.filter((s) => s.life > 0);
        if (!calm) guestRockets(t);
        document.body.classList.toggle("samen", !!show && t < show + showLen - 500);
        document.body.classList.toggle("gastvuur", big.length + words.length > 0);
        if (!light && document.getElementById("stage")) {   // the river (thema.js) mirrors the sky
          const w = H * .05; g.save(); g.globalAlpha = .5; g.beginPath(); g.rect(0, H - w, W, w); g.clip(); g.translate(0, H); g.scale(1, -1); g.drawImage(cv, 0, H * .1, W, H * .8, 0, 0, W, w); g.restore();
        }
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

  let unsky = null, wasLite = false, wasNine = false;
  function clear() {
    cancelAnimationFrame(raf);
    if (unsky) unsky();
    unsky = null;
    document.querySelectorAll("#decor-lights, #decor-sky, .decor-hat").forEach((e) => e.remove());
    if (redraw) removeEventListener("resize", redraw);
    if (watch) watch.disconnect();
    if (votes) votes.disconnect();
    redraw = watch = votes = null;
    document.body.classList.remove("samen", "gastvuur");
    for (const k in THEMES) document.body.classList.remove("decor-" + k);
  }

  function set(name, nine = false) {
    name = forced || (THEMES[name] ? name : "");
    if (name === now && nine === wasNine && lite() === wasLite) return;
    now = name; wasNine = nine;
    wasLite = lite();
    clear();
    if (!name) return;
    const th = nine ? purple(THEMES[name]) : THEMES[name];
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

  // The countdown to midnight on New Year's Eve: the last minute on the screens (a ring that runs empty, the last 20
  // seconds in huge numbers to count along with), then the new year, "Gelukkig nieuwjaar!" and a minute of fireworks. The Hub sends the moment by its own clock (and its time now),
  // so every screen shows the same second whatever its own clock says.
  const BYE = 108000, THANKS = 114800;   // ms after midnight: until BYE (8 seconds to come in, 40 to stand), then the logo flies off. It is the thank-you from FeestDisplay's maker
  let ny = null, nyTimer = 0, nyEl = null, nyShown = "";
  function newyear(info) {
    if (preview && info !== true) return;   // the preview ignores the Hub
    if (info === true) info = { at: Date.now() + 1000 * Math.min(60, +(location.search.match(/[?&]aftellen=(-?\d+)/) || [])[1] || 60), now: Date.now(), year: new Date().getFullYear() + 1 };
    if (!info) { ny = null; nyTick(); return; }
    ny = { at: info.at, off: info.now - Date.now(), year: info.year };
    if (!nyTimer) nyTimer = setInterval(nyTick, 100);
    nyTick();
  }
  /** The maker's logo flies in. The f comes from far away in a spiral with a tail of sparks, straight at you, and slams
   *  down in the middle of the screen. The yellow dot follows like a rocket, circles it and goes off in its place. */
  const words = (t) => t.split(" ").map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(" ");
  const later = (el) => (ms, fn) => setTimeout(() => { if (nyEl === el) fn(); }, ms);   // unless the countdown is gone by then
  const path = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  const pop = (e, n) => { const b = e.getBoundingClientRect(); for (let i = 0; i < n; i++) pops.push([b.x + b.width / 2, b.y + b.height / 2]); };
  /** The new year leaves: the wish drops away, 2027 whirls into one golden star in the middle, and that shoots off to the
   *  top left, where the logo comes flying in from (flyIn). */
  const YEAR_OUT = 2400;
  function yearOut(el) {
    const year = el.querySelector(".year span"), wish = el.querySelector(".wish");
    if (!year) return;
    if (calm) { year.parentElement.parentElement.animate({ opacity: 0 }, { duration: 800, delay: YEAR_OUT - 900, fill: "forwards" }); return; }
    const at = (ms, fn) => later(el)(ms, () => { if (year.isConnected) fn(); });   // not once the logo is there
    if (wish) wish.animate({ opacity: 0, transform: "translateY(10vmin) scale(.8)" }, { duration: 420, easing: "ease-in", fill: "forwards" });
    year.innerHTML = [...year.textContent].map((c) => `<em>${c}</em>`).join("");
    const figs = [...year.children];
    figs.map((e) => e.getBoundingClientRect()).forEach((b, i) => {
      const x = b.x + b.width / 2 - innerWidth / 2, y = b.y + b.height / 2 - innerHeight / 2, R = Math.hypot(x, y), a = Math.atan2(y, x);
      figs[i].animate(path(40, (p) => {   // out a little first, then round and round to the middle
        const q = Math.max(0, (p - .2) / .8), d = R * (1 + .25 * Math.sin(Math.min(1, p / .35) * Math.PI)) * (1 - q * q), t = a + q * q * 7;
        return { transform: `translate(${Math.cos(t) * d - x}px, ${Math.sin(t) * d - y}px) rotate(${q * q * 500}deg) scale(${1 - q * q * .93})` };
      }), { duration: 1200, delay: 150, fill: "forwards" });
    });
    noisy((S) => S.whoosh(1.35));
    at(450, () => { tails = figs; });
    at(1350, () => {
      tails = []; year.style.visibility = "hidden";
      hush = performance.now() + YEAR_OUT;   // from here on the stage is for the logo
      el.insertAdjacentHTML("beforeend", `<div class="wave"></div><div class="star"></div>`);
      const star = el.querySelector(".star");
      el.querySelector(".rays").animate({ opacity: 0 }, { duration: 900, fill: "forwards" });
      pop(star, 2);
      noisy((S) => { S.shell(1); S.sparkle(); });
      star.animate([{ transform: "scale(0)" }, { transform: "scale(2.6)", offset: .5 }, { transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
      at(420, () => {
        star.animate(path(20, (p) => ({ transform: `translate(${-.56 * p * p * innerWidth}px, ${(.1 * Math.sin(p * Math.PI) - .34 * p * p) * innerHeight}px) scale(${1 - .5 * p})` })), { duration: 580, fill: "forwards" });
        tails = [star];
        noisy((S) => S.rocket(.58));
      });
    });
  }
  /** The goodbye: the words fall away, the logo comes back to the middle with one last line, then it takes off in a loop
   *  and goes off as fireworks, high up on the right. */
  function flyOut(el) {
    const line = "Veel plezier met je nieuwjaarsfeest!", note = el.querySelector(".note"), mk = el.querySelector(".mk");
    if (!mk) return;
    if (calm) { note.querySelector("small").textContent = line; return; }
    const at = later(el), svg = mk.querySelector("svg"), unit = 1 / 2.4;
    hush = performance.now() + 5200;
    [...note.children].filter((e) => e !== mk).reverse().forEach((e, i) => e.animate({ opacity: 0, transform: "translateY(6vmin)" }, { duration: 450, delay: i * 70, easing: "ease-in", fill: "forwards" }));
    mk.animate([{ transform: "none" }, { transform: `translateY(${innerHeight / 2 - mk.offsetTop - mk.offsetHeight / 2}px) scale(2.4)` }],
      { duration: 900, delay: 350, easing: "cubic-bezier(.6, 0, .2, 1)", fill: "forwards" });
    at(1000, () => { el.insertAdjacentHTML("beforeend", `<div class="bye">${words(line)}</div>`); noisy((S) => S.sparkle()); });
    at(3300, () => {
      svg.animate(path(60, (p) => {   // first a small dip, then a loop up and away
        const q = Math.max(0, (p - .15) / .85), dip = Math.sin(Math.min(1, p / .15) * Math.PI) * .05, a = q * 6.28;
        const x = q * q * .34 + Math.sin(a) * .17 * (1 - q * .5), y = -q * q * .3 - (1 - Math.cos(a)) * .12 * (1 - q * .5) + dip;
        return { transform: `translate(${x * innerWidth * unit}px, ${y * innerHeight * unit}px) scale(${1 - q * .88}) rotate(${q * q * 540}deg)` };
      }), { duration: 1500, easing: "cubic-bezier(.4, 0, .8, .7)", fill: "forwards" });
      tails = [svg];
      noisy((S) => { S.whoosh(1.5); S.rocket(1.5); });
    });
    at(4800, () => {
      tails = [];
      pop(svg, 5); mk.style.visibility = "hidden";
      el.insertAdjacentHTML("beforeend", `<div class="flash"></div>`);
      noisy((S) => { S.bang(); S.shell(1); });
    });
  }
  const FLY = 1500, DOT = 1150;
  function flyIn(el, mk) {
    const f = mk.querySelector(".f"), dot = mk.querySelector(".px"), pow = mk.querySelector(".pow"), note = mk.parentElement;
    const at = later(el);
    const unit = 256 / (mk.offsetWidth * 2.4);   // screen pixels in the logo's own units (it stands 2.4 times as big here)
    const fan = (cls) => mk.insertAdjacentHTML("afterbegin", `<div class="wave ${cls}"></div>`);
    hush = performance.now() + FLY + DOT + 900;   // the stage is for the logo
    f.style.transformBox = dot.style.transformBox = "fill-box";
    f.style.transformOrigin = dot.style.transformOrigin = "center";
    f.animate(path(48, (p) => {
      const q = 1 - p, a = -2.6 + p * 7.6, d = Math.pow(q, 1.1) * .62;
      const size = p < .8 ? .06 + 1.9 * Math.pow(p / .8, 2.6) : 1 + .96 * Math.pow((1 - p) / .2, 2);
      return { opacity: Math.min(1, p * 8), transform: `translate(${Math.cos(a) * d * innerWidth * unit}px, ${Math.sin(a) * d * innerHeight * unit}px) scale(${size}) rotate(${-430 * q * q}deg)` };
    }), { duration: FLY, fill: "backwards" });
    tails = [f];
    dot.animate([{ opacity: 0 }, { opacity: 0 }], { duration: FLY + 150 });
    noisy((S) => S.whoosh(FLY / 1000));
    at(FLY, () => {   // the slam
      tails = [];
      fan(""); fan("late");
      el.insertAdjacentHTML("beforeend", `<div class="flash"></div>`);
      note.animate(path(10, (p) => ({ transform: `translate(${(Math.random() - .5) * 5 * (1 - p)}vmin, ${(Math.random() - .5) * 5 * (1 - p)}vmin)` })).concat({ transform: "none" }), { duration: 480 });
      pop(f, 3);
      noisy((S) => S.bang());
    });
    at(FLY + 150, () => {   // the dot: from below, one and a half times around the f
      const end = Math.atan2(44 - 128, 202 - 103), R = Math.hypot(44 - 128, 202 - 103);
      dot.animate(path(48, (p) => {
        const q = Math.pow(1 - p, 1.6), a = end - q * 9.4, d = R + q * q * 700;
        return { transform: `translate(${103 + Math.cos(a) * d - 202}px, ${128 + Math.sin(a) * d - 44}px) scale(${1 + .5 * q})` };
      }), { duration: DOT });
      tails = [dot];
      noisy((S) => S.rocket(DOT / 1000));
    });
    at(FLY + 150 + DOT, () => {
      tails = [];
      fan("gold"); pow.classList.add("go"); pop(dot, 2);
      noisy((S) => { S.shell(1); S.sparkle(); });
    });
    for (let i = 0; i < 5; i++) at(4750 + i * 280, () => noisy((S) => S.word(i)));   // the words landing (decor-word)
    at(6300, () => noisy((S) => S.sparkle()));
    at(7950, () => { pop(note.querySelector(".sign"), 1); noisy((S) => S.finale()); });
    at(9900, () => noisy((S) => S.play("outro")));
  }
  const noisy = (f) => { if (typeof Hub !== "undefined" && typeof Sound !== "undefined") f(Sound); };   // the screens only
  /** One second before the big countdown: the figures of the small clock leave their place, swing to the middle with a tail
   *  of sparks, grow, and turn into the 60 on the way. They land as the countdown starts, exactly where its own 60 stands. */
  let flight = 0;   // when the last one took off
  /** The last two minutes: the screen dims slowly around the small clock, which stays bright; a good deal faster in the
   *  last five seconds before the big countdown, whose own background then takes over. Not while something else has the
   *  whole screen: the clock is gone then too. */
  function dim(left) {
    const el = document.getElementById("yearclock");
    let d = document.getElementById("decor-dim");
    if (left > 120000 || left <= 60000) {
      if (d && !d.dataset.end) { d.dataset.end = 1; d.style.opacity = 0; setTimeout(() => d.remove(), 900); }
      return;
    }
    if (!el) return;
    if (!d || d.dataset.end) {
      if (d) d.remove();
      d = document.createElement("div");
      d.id = "decor-dim";
      el.before(d);   // over the song and the lyrics, just under the clock
      d.getBoundingClientRect();   // so it fades in from nothing
    }
    d.hidden = !el.getClientRects().length;
    d.style.opacity = (left > 65000 ? .42 * Math.pow((120000 - left) / 55000, 1.5) : .42 + .23 * (65000 - left) / 5000).toFixed(3);
  }
  function clockIn(ms) {
    const el = document.getElementById("yearclock"), src = el ? [...el.querySelectorAll(".u b i")].slice(-4) : [];
    if (calm || ms < 700 || performance.now() - flight < 5000 || src.length < 4 || !src[0].getClientRects().length) return;
    flight = performance.now();
    const fly = document.createElement("div"), to = [..."6600"];   // two figures on top of each other become one
    fly.id = "decor-fly";
    fly.style.setProperty("--accent", getComputedStyle(el).getPropertyValue("--accent"));
    fly.innerHTML = `<div><small>Nog even</small><b><em>6</em><em>0</em></b></div>`;
    document.body.append(fly);
    const ems = fly.querySelectorAll("em"), size = parseFloat(getComputedStyle(src[0]).fontSize) / parseFloat(getComputedStyle(ems[0]).fontSize);
    const figs = src.map((s, n) => {
      const a = s.getBoundingClientRect(), em = ems[n >> 1], z = em.getBoundingClientRect(), i = document.createElement("i");
      const x = a.x + a.width / 2 - z.x - z.width / 2, y = a.y + a.height / 2 - z.y - z.height / 2, side = n % 2 ? 1 : -1;
      i.innerHTML = `<u>${s.lastElementChild.textContent}</u><u>${to[n]}</u>`;
      em.append(i);
      i.animate(path(40, (p) => {
        const e = p * p * (3 - 2 * p), swing = Math.sin(p * Math.PI) * side * .13 * innerWidth;
        const scale = (size + (1 - size) * e) * (1 + .25 * Math.sin(Math.max(0, (p - .6) / .4) * Math.PI));
        return { transform: `translate(${x * (1 - e) + swing}px, ${y * (1 - e) + Math.sin(p * Math.PI) * side * .05 * innerHeight}px) rotate(${side * 360 * e}deg) scale(${scale})` };
      }), { duration: ms, fill: "both" });
      i.firstChild.animate([{ opacity: 1, offset: .5 }, { opacity: 0, offset: .8 }, { opacity: 0 }], { duration: ms, fill: "both" });
      i.lastChild.animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1, offset: .8 }, { opacity: 1 }], { duration: ms, fill: "both" });
      return i;
    });
    const gone = el.animate({ opacity: [0, 0] }, { duration: ms + 5000 });   // the clock itself: its figures are in the air
    tails = figs;
    noisy((S) => S.whoosh(ms / 1000));
    setTimeout(() => { if (tails === figs) tails = []; }, ms);
    setTimeout(() => { fly.remove(); }, ms + 850);   // by then the countdown's own 60 has faded in underneath
    setTimeout(() => gone.cancel(), ms + 1500);
  }
  function nyTick() {
    const left = ny ? ny.at - (Date.now() + ny.off) : -Infinity;
    noisy((S) => {   // 2027 is the loudest: as it lands and as it goes. The maker's part is a good deal softer.
      if (left > 60000 || left < -THANKS) S.loud(0);
      else if (left > 150) S.loud(2.4);
      else if (left > -60000) S.loud(left > -6000 || left < YEAR_OUT - 60000 ? 4.5 : 2.8);
      else S.loud(1.2, left < -72000 && left > -BYE);   // beside the words that stand there: never above the Hub's setting
    });
    dim(left);
    // The fireworks build up along with it, not while a game or a message has the whole screen.
    const small = document.getElementById("yearclock");
    heat = left > 120000 || left <= 0 || (left > 60000 && !(small && small.getClientRects().length)) ? 0 : Math.min(1, .02 + (120000 - left) / 110000);
    if (left > 60000 && left < 61300) clockIn(left - 60000);
    if (left > 60000 || left < -THANKS) {   // not yet, or over
      if (nyEl && !nyEl.classList.contains("out")) {
        const el = nyEl; el.classList.add("out"); setTimeout(() => el.remove(), 800);
        nyEl = null; nyShown = "";
      }
      if (left < -THANKS) { clearInterval(nyTimer); nyTimer = 0; ny = null; }
      return;
    }
    if (!nyEl && left < 15000 - BYE) return;   // a screen that comes on this late: not worth starting any more
    if (nyEl && left < YEAR_OUT - 60000 && left > YEAR_OUT - 60400 && !nyEl.dataset.end) { nyEl.dataset.end = 1; yearOut(nyEl); }
    if (nyEl && left < -BYE && !nyEl.dataset.bye) { nyEl.dataset.bye = 1; flyOut(nyEl); }
    if (!nyEl) {
      nyEl = document.createElement("div");
      nyEl.id = "decor-ny";
      document.body.append(nyEl);
    }
    const secs = Math.ceil(left / 1000), show = left > 0 ? String(secs) : left > -60000 ? "happy" : "thanks";
    const hand = nyEl.querySelector(".ring .left");
    if (hand && secs > 20) hand.style.strokeDashoffset = 100 - left / 600;   // the ring runs empty over the minute
    if (show === nyShown) return;
    nyShown = show;
    if (left > -2000) noisy((S) => S.countdown(Math.max(0, secs)));
    if (secs > 20) {
      if (!hand) nyEl.innerHTML = `<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47"/><circle class="left" cx="50" cy="50" r="47" pathLength="100" style="stroke-dashoffset:${100 - left / 600}"/></svg><div class="wait"><small>Nog even tot ${ny.year}</small><b></b></div>`;
      if (secs === 60 && performance.now() - flight < 2000) {   // the small clock just landed here
        const el = nyEl;
        el.className = "land"; el.insertAdjacentHTML("beforeend", `<div class="wave"></div><div class="wave two"></div>`);
        pop(el.querySelector(".ring"), 2);
        setTimeout(() => el.classList.remove("land"), 1000);
      }
      nyEl.querySelector("b").outerHTML = `<b class="tick">${secs}</b>`;
    } else if (left > 0) {
      if (secs <= 10) hush = performance.now() + left;   // no fireworks in the last ten seconds: they wait for midnight
      nyEl.className = secs <= 3 ? "ten three" : secs <= 10 ? "ten" : "";
      if (!nyEl.querySelector(".rays")) nyEl.innerHTML = `<div class="rays"></div><div class="hit"></div><div class="say"><small>Tel hardop mee!</small><b></b></div>`;
      nyEl.querySelector(".hit").outerHTML = `<div class="hit wave"></div>`;
      nyEl.querySelector("b").outerHTML = `<b>${secs}</b>`;
    } else if (show === "thanks") {
      nyEl.className = "thanks";
      const rays = Array.from({ length: 12 }, (_, n) => { const a = n * Math.PI / 6, x = Math.cos(a), y = Math.sin(a);
        return `<path d="M${202 + 34 * x} ${44 + 34 * y}L${202 + 62 * x} ${44 + 62 * y}"/>`; }).join("");
      nyEl.innerHTML = `<div class="note"><div class="mk"><svg viewBox="4 0 256 256">
        <path class="f" fill="#fff" d="M144 25A17 17 0 0 1 144 59A27 27 0 0 0 117 86V103H142A17 17 0 0 1 142 137H117V170A61 61 0 0 1 56 231A17 17 0 0 1 56 197A27 27 0 0 0 83 170V137H62A17 17 0 0 1 62 103H83V86A61 61 0 0 1 144 25Z"/>
        <g class="pow">${rays}</g><circle class="px" cx="202" cy="44" r="20"/></svg></div>
        <small>Een bericht van de Maker</small><b>${words("Bedankt dat je FeestDisplay gebruikt.")}</b>
        <p class="more">${words("Mijn goede voornemen: FeestDisplay dit jaar nog leuker en beter maken voor jullie.")}</p><p class="sign"><strong>Mike den Hertog</strong><br>ontwikkelaar FeestDisplay</p></div>`;
      const mk = nyEl.querySelector(".mk"), el = nyEl;
      mk.style.setProperty("--dy", innerHeight / 2 - mk.offsetTop - mk.offsetHeight / 2 + "px");   // from the middle of the screen
      soft = performance.now() + left + BYE - 500;   // calmer fireworks beside the words, until just before the end
      if (calm) noisy((S) => S.play("outro"));
      else flyIn(el, mk);
    } else {
      const fresh = left > -2000;   // a screen that comes on after midnight: no flash or bang any more
      nyEl.className = "happy";
      nyEl.innerHTML = `<div class="rays"></div>${fresh ? `<div class="wave"></div><div class="wave two"></div>` : ""}<div class="say"><div class="year">${fresh ? `<i>${ny.year - 1}</i>` : ""}<span>${ny.year}</span></div><div class="wish">Gelukkig nieuwjaar!</div></div>${fresh ? `<div class="flash"></div>` : ""}`;
      hush = 0;
      rush = performance.now() + 60000 + Math.max(left, -60000);   // fireworks, one after the other, for the whole minute
      if (fresh) { salvo = 7; }
    }
  }

  if (forced) set(forced);
  if (preview) newyear(true);
  return { set, newyear, rockets: named, fire: (n) => { volley = Math.max(volley, n); }, THEMES };
})();
