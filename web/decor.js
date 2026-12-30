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
  let now = "", raf = 0, rush = 0, hush = 0, salvo = 0, soft = 0, heat = 0, tails = [], pops = [], volley = 0, feasted = 0;   // rush: until when the fireworks go off one after the other (midnight); hush: until when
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
    /* Real gold, whatever the cover's colour: of the sparks. The 999-stand stays purple. */
    :is(#decor-ny, #decor-groei, #oproep) { --ny: #ffd166; --ny-soft: #ffe7a8; --ny-ink: linear-gradient(#fff8dd 8%, #ffd976 46%, #f3a832 94%); --ny-glow: #ffd16688; }
    body.nine :is(#decor-ny, #decor-groei, #oproep) { --ny: #b98aff; --ny-soft: #e6d4ff; --ny-ink: linear-gradient(#fff 12%, #b98aff 82%); --ny-glow: #b98aff88; }
    #decor-ny small { display: block; font-size: 4.6vmin; font-weight: 600; color: var(--ny, #ffd166); }
    #decor-ny b { display: block; line-height: 1; font-weight: 800; }
    /* 60 to 21: a ring that runs empty around the seconds. */
    #decor-ny .ring { width: 74vmin; height: 74vmin; transform: rotate(-90deg); }
    #decor-ny .ring circle { fill: none; stroke: #ffffff1f; stroke-width: 3; }
    #decor-ny .ring .left { stroke: var(--ny, #ffd166); stroke-linecap: round; stroke-dasharray: 100; }
    #decor-ny .ring.wide { transform: rotate(-90deg) scale(1.15); transition: transform .7s cubic-bezier(.2, 1.3, .3, 1); }
    :is(#decor-jets, #decor-swarm, .decor-swarm) { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 8997; pointer-events: none; }
    :is(#decor-swarm, .decor-swarm) { z-index: 8999; }
    #decor-ny .vonk { width: 100vmin; height: 100vmin; pointer-events: none; }
    #decor-ny .wait b { font-size: 30vmin; }
    #decor-groei { position: fixed; inset: 0; z-index: 8990; display: grid; place-content: center; text-align: center; pointer-events: none; color: #fff; font-variant-numeric: tabular-nums; will-change: transform; }
    #decor-groei > *, #decor-groei::before { grid-area: 1 / 1; place-self: center; margin-bottom: 11cqh; }
    #decor-groei::before { content: ""; width: 104vmin; height: 104vmin; border-radius: 50%; background: radial-gradient(#04060fe0 46%, #04060f00 70%); }
    /* Its heart beats: a gold ring runs out of it every second, stronger and stronger, and every ten seconds a big one. */
    :is(#decor-ny, #decor-groei) .slag { width: 74vmin; height: 74vmin; border-radius: 50%; border: calc(.5vmin + var(--p) * .9vmin) solid var(--ny); opacity: 0; animation: decor-slag 1.1s cubic-bezier(.15, .7, .3, 1) both; }
    :is(#decor-ny, #decor-groei) .slag.groot { border-width: 1.8vmin; animation: decor-knal 1.5s cubic-bezier(.12, .7, .3, 1) both; }
    @keyframes decor-slag { from { opacity: calc(.3 + var(--p) * .6); transform: scale(1); } to { opacity: 0; transform: scale(calc(1.18 + var(--p) * .4)); } }
    @keyframes decor-knal { from { opacity: 1; transform: scale(.96); } to { opacity: 0; transform: scale(2.5); } }
    :is(#decor-ny, #decor-groei) .gloed { width: 150vmin; height: 150vmin; border-radius: 50%; z-index: -1; opacity: 0; background: radial-gradient(closest-side, #ffb84d00 40%, #ffb84d 48%, #ffb84d00); }
    body.nine .gloed { background: radial-gradient(closest-side, #b98aff00 40%, #b98aff 48%, #b98aff00); }
    #decor-groei small { display: block; font-size: 4.6vmin; font-weight: 600; color: var(--ny); }
    #decor-groei b { display: block; font-size: 30vmin; line-height: 1; font-weight: 800; padding: 0 .06em; background: var(--ny-ink); -webkit-background-clip: text; background-clip: text; color: transparent; }
    #decor-groei .ring { width: 74vmin; height: 74vmin; transform: rotate(-90deg); } #decor-groei .ring circle { fill: none; stroke: #ffffff52; stroke-width: 2.4; stroke-dasharray: .9 4.022; }
    #decor-groei .ring .left { stroke: var(--ny); stroke-dasharray: 100; } #decor-groei .vonk { width: 100vmin; height: 100vmin; }
    #decor-ny[data-door]:not(.out) { animation: none; }
    #decor-dim { position: fixed; inset: 0; z-index: 5; background: #04060f; opacity: 0; transition: opacity .8s linear; pointer-events: none; }
    @keyframes decor-open { from { transform: rotate(-330deg) scale(.2); opacity: 0; } }
    :is(#decor-ny, #decor-groei) .tick { animation: decor-tick .9s cubic-bezier(.2, .9, .25, 1) both; }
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
    #decor-ny .note b .l { display: block; font-size: .8em; letter-spacing: -.02em; line-height: 1.12; width: fit-content; margin: 0 auto; opacity: 0; }
    #decor-ny .note b .l.on { opacity: 1; color: var(--ny-soft); }
    #decor-ny .note b .l.fd { font-size: min(15vmin, 13.2vw); letter-spacing: -.045em; line-height: 1; text-shadow: none; filter: none; padding: 0 .06em .06em; background: var(--ny-ink); -webkit-background-clip: text; background-clip: text; color: transparent !important; }
    #decor-ny .flash.soft { background: radial-gradient(circle at 50% 42%, #ffd97a66, #ffb84d00 58%); }
    #decor-ny .note .more .w { animation: decor-wavein .6s calc(7.5s + var(--i) * .07s) cubic-bezier(.2, 1.4, .4, 1) both; }
    #decor-ny .note > .sign { animation: decor-slam .7s 9.05s cubic-bezier(.2, .9, .25, 1) both; }
    #decor-ny .sign strong { display: inline-block; position: relative; font-size: 1.25em; padding-bottom: .12em; margin-bottom: .18em; }
    #decor-ny .sign strong::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: .08em; border-radius: 9px; background: var(--ny, #ffd166); animation: decor-line .9s 9.5s cubic-bezier(.6, 0, .2, 1) both; }
    #decor-ny .bye { font-size: min(6vmin, 5.4vw); font-weight: 600; transform: translateY(33vmin); }
    #decor-ny .bye .w { animation: decor-wavein .6s calc(var(--i) * .1s) cubic-bezier(.2, 1.4, .4, 1) both; }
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
  let queue = [], planned = [], waiting = [], guests = [], rocketSeen = null, finaleSeen = null;
  const covered = () => document.body.classList.contains("quiz") || document.body.classList.contains("reveal")
    || !!document.querySelector(":is(#notice, #wifibig, #ending, #pause, #slides):not([hidden]), #reveal, #splash:not(.gone)");
  /** The stars of one shell, as directions from the bang: [x, y, how long it burns]. Also for the example on the guest page. */
  const CRACK = { ball: [.85, 2.05, .85], heart: [1.2, 2.4, 1.2], ring: [1.2, 2.4, 1.2], palm: [1.4, 2.6, 1.4], star: [.15, 2.2, 1], mum: [.25, 1.95, 0], rain: [.55, 3.4, 0] };
  const shell = (shape, n) => Array.from({ length: n }, (_, i) => {
    const f = i / n, u = Math.random(), burn = .75 + Math.random() * .35;
    if (shape === "heart") {
      const a = f * 6.283, r = .97 + u * .06;
      return [16 * Math.sin(a) ** 3 / 16 * r, (2.5 - 13 * Math.cos(a) + 5 * Math.cos(2 * a) + 2 * Math.cos(3 * a) + Math.cos(4 * a)) / 16 * r, burn];
    }
    if (shape === "star") {   // along its ten edges
      const e = f * 10, k = Math.floor(e), at = (j) => { const a = j * .6283 - 1.5708, r = j % 2 ? .42 : 1.06; return [Math.cos(a) * r, Math.sin(a) * r]; };
      const [x, y] = at(k), [x2, y2] = at(k + 1), q = e - k, r = .97 + u * .06;
      return [(x + (x2 - x) * q) * r, (y + (y2 - y) * q) * r, burn];
    }
    if (shape === "ring") { const a = f * 6.283, x = Math.cos(a), y = Math.sin(a) * .42; return [x * .94 + y * .34, y * .94 - x * .34, burn]; }   // seen at a slant
    if (shape === "palm") {   // nine leaves, that bend down under their own weight
      const a = -3.4 + (i % 9) / 8 * 3.66 + (u - .5) * .07, r = .3 + .75 * Math.floor(i / 9) / Math.max(1, Math.floor(n / 9));
      return [Math.cos(a) * r, Math.sin(a) * r, burn];
    }
    const a = u * 6.283, h = Math.random() * 2 - 1, q = Math.sqrt(1 - h * h), v = .9 + Math.random() * .16;   // spread over a ball, seen from the side
    return [Math.cos(a) * q * v, h * v, burn];
  });
  /** r: { n, items: [[n, name, wish, hue, shape]], names, finale: { n, items: [[n, names]] } }, or null (off). Called with every answer of the Hub. */
  function named(r) {
    if (!r) { rocketSeen = finaleSeen = null; queue = []; waiting = []; guests = []; return; }
    if (r.ready) waiting = r.ready.map(([name, wish, own, shape]) => ({ name, wish, own, shape }));   // put ready for midnight (nyTick)
    guests = r.names;
    if (rocketSeen !== null) queue.push(...r.items.filter(([n]) => n > rocketSeen).map(([, name, wish, own, shape, crew]) => ({ name, wish, own, shape, crew })));
    queue = queue.slice(-12);
    if (finaleSeen !== null) for (const [n, all, , crew] of r.finale.items) if (n > finaleSeen) queue.push({ all, crew });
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
    // The guests' shapes too: one in four on an ordinary evening, half of them counting down and after midnight.
    const form = (t) => Math.random() < (heat || t < soft || feast() ? .5 : .25) ? pick(["mum", "rain", "palm", "ring", "heart", "star"]) : "";
    const swell = (t) => t < rush ? 1.5 : t < soft ? 1.2 : 1 + .3 * heat;   // midnight: bigger, fuller bursts
    /** Where a shape fits: whole on the screen, and beside the figures of the countdown. */
    const fit = (x, shape, t) => {
      if (!shape) return x;
      const R = Math.min(W * .3, 150 * U * swell(t)), free = nyEl && heat && W > H ? Math.max(R, W * .29 - R) : W - R;
      return x < W / 2 || free === W - R ? Math.max(R, Math.min(x, free)) : Math.min(W - R, Math.max(x, W - free));
    };
    const POP = { mum: [.25, 1.35], rain: [.55, 2.7], star: [.28, .8], crack: [1, 1.6] };   // seconds after the bang in which these shapes crackle: the same as in their sound (sound.js, SHELLS)
    // The guests' own all crackle, each while its sound does: from, until, and when the extra crackle starts (0: it is in the shape's sound).
    const cross = (path, x, y, big = 1) => { for (let i = 0; i < 4; i++) { const a = Math.random() * 6.283, r = (1.5 + Math.random() * 6) * U * big; path.moveTo(x, y); path.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } };
    const burst = (x = W * (.12 + Math.random() * .76), y = H * (.12 + Math.random() * .32), shape = "") => {
      const t0 = performance.now(), big = swell(t0);
      const type = Math.floor(Math.random() * 4), c = Math.floor(Math.random() * 5), hue = type === 2 ? gold : hues[c], hue2 = type === 3 ? gold : hues[(c + 2) % 5];
      const n = Math.round((type === 2 ? 70 : 105) * big / k);
      flashes.push({ x, y, hue, t: t0, r: 150 * U * big });
      if (shape) {
        const flat = shape === "heart" || shape === "star" || shape === "ring", rain = shape === "rain", mum = shape === "mum", own = shape === "heart" && !th.nine ? pick([0, 330]) : hues[c];
        for (const [size, m] of [[1, n], [.66, n / 2]]) for (const [dx, dy] of shell(shape === "ring" && size < 1 ? "ball" : shape, Math.round(m * (mum ? 1.3 : 1)))) {
          const v = (flat ? 7.2 : rain ? 5 : mum ? 7.6 : 5.8) * (size < 1 && shape === "ring" ? .4 : size) * U * big;
          sparks.push({ x, y, vx: dx * v, vy: dy * v, life: 1, hue: own + (size < 1 ? 14 : 0), drag: flat || mum ? .95 : .962, fall: (flat ? .006 : rain ? .034 : mum ? .016 : .026) * U,
            fade: (flat ? .0068 : .0062) * (.9 + Math.random() * .25), tail: flat ? 4 : 10, thick: flat ? 1.8 : 1.2, pop: POP[shape], age: 0 });
        }
        return shape;
      }
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, h = Math.random() * 2 - 1, q = Math.sqrt(1 - h * h), heart = type < 2 && i % 3 === 0;
        const v = (type === 2 ? 5.4 : 8.6) * (heart ? .5 : .92 + Math.random() * .14) * U * big;
        sparks.push({ x, y, vx: Math.cos(a) * q * v, vy: h * v, life: 1, hue: heart ? hue2 : hue, drag: type === 2 ? .968 : .95, fall: (type === 2 ? .03 : .022) * U,
          fade: (type === 2 ? .0056 : .0095) * (.8 + Math.random() * .5), tail: type === 2 ? 9 : 5, pop: type === 3 ? POP.crack : null, age: 0 });
      }
      return type === 3 ? "crack" : "";
    };
    // Midnight: a rocket climbs with a tail and goes off at the top, with its whistle and its bang. The bangs get softer
    // after the first 20 seconds, so the party can hear each other and the music again.
    // How loud: in the last two minutes far away at first, then nearer. Silent during the big countdown: that is for the drums and everybody counting.
    const feast = () => { const d = new Date(); return performance.now() < feasted || (!d.getMonth() && d.getDate() === 1 && d.getHours() < 6); };   // midnight has been: three times as many for the rest of the night, now and then two together
    const near = (t) => t < rush - 40000 ? 1 : t < rush ? .5 : heat ? (nyEl ? 0 : .25 + .6 * heat) : t < soft ? .35 : .22;   // .22: the rest of the night, far off, well under the music
    const launch = (t, loud = 1) => {
      const len = 650 + Math.random() * 350;
      let x = .1 + Math.random() * .8, y = .1 + Math.random() * .4;
      if (t >= rush) {   // beside the maker's words, or above and below them on an upright screen
        const side = heat ? .24 : .12;   // counting down there is more room around the figures
        if (W > H) x = Math.random() < .5 ? .04 + Math.random() * side : .96 - Math.random() * side;
        else y = Math.random() < .5 ? .07 + Math.random() * .1 : .84 + Math.random() * .06;
      }
      const shape = form(t);
      rockets.push({ loud, shape, x: fit(W * x, shape, t), y: H * y, t, len, sway: (Math.random() - .5) * W * (t < rush ? .12 : .04) });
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
    const finale = (all, t, crew = all.length) => {
      const wide = W > H, n = all.length, cols = Math.min(wide ? (n === 4 ? 2 : n > 6 ? 4 : 3) : 2, n), rows = Math.ceil(n / cols), last = t + 500 + n * 170 + 1400;
      show = t; const more = Math.min(12, Math.max(0, crew - 3)), late = more * 260;   // everyone over three: another shell in the last bang, and it lasts longer
      showLen = 1900 + n * 170 + 5600 + late;
      all.forEach((name, i) => {
        const row = Math.floor(i / cols), here = row === rows - 1 ? n - row * cols : cols, hue = hues[i % 5];
        const x = .5 + (i % cols - (here - 1) / 2) * (wide ? .84 / cols : .46), y = (wide ? .5 : .42) + (row - (rows - 1) / 2) * (wide ? .23 : .11) + (wide ? .06 : .05);
        big.push({ name, hue, t: t + 500 + i * 170, x: W * x, y: H * y, sway: (x < .5 ? 1 : -1) * W * .06, len: 1400, gain: i % 2 ? .6 : .9, small: true, hold: (n - i) * .17 + 2.3 + late / 1000, ...write(first(name), hue, W * (wide ? .7 / cols : .4), .85) });
      });
      const top = { hue: gold, x: W / 2, y: H * (wide ? .24 : .22), gain: 1 }, w = write("Samen!", gold, W * .7, 1.25);
      ends.push({ ...top, ...w, t: last + 500, hold: 1.7 + late / 1000, grow: 1 + .04 * more });
      const forms = ["mum", "palm", "star", "rain", "heart", "ring"];
      for (let i = 0; i < more; i++) {   // left and right in turn, from the middle outwards, bigger and bigger
        const out = .2 + .2 * ((i >> 1) % 2) + .04 * (i % 3), x = .5 + (i % 2 ? out : -out);
        ends.push({ bare: true, small: true, grow: 1 + .07 * i, hue: hues[i % 5], shape: forms[i % 6], x: W * x, y: H * (.24 + .13 * (i % 3)), gain: .7, t: last + 1000 + i * 260 });
      }
      if (more > 1) jetsAt = last + 500;   // from five on, fountains along the bottom too
      wait = t + showLen - 600;
    };
    let jetsAt = 0, ends = [];   // finales whose last bang is still to come
    const shoot = ({ name, wish = "", own, shape, crew = 1 }, t) => {
      const n = turn++, wide = W > H, hot = heat > 0;   // hot: counting down
      name = first(name);
      if (typeof own !== "number" || th.nine) own = null;   // the 999-stand stays purple
      const hue = own ?? hues[n % 5], room = W * (wide ? (nyEl && !hot ? .175 : .25) : .8);
      const [x, y] = nyEl && !hot ? (wide ? [[.1, .3], [.9, .34], [.1, .66], [.9, .7]] : [[.5, .1], [.5, .74], [.5, .16], [.5, .7]])[n % 4]   // the corners, clear of the year and the words
        : nyEl ? (wide ? [[.15, .28], [.85, .36], [.15, .54], [.85, .6]] : [[.5, .12], [.5, .74], [.5, .18], [.5, .7]])[n % 4]
        : (wide ? [[.47, .42], [.81, .5], [.5, .6], [.78, .36]] : [[.46, .65], [.54, .69], [.5, .63], [.52, .67]])[n % 4];   // clear of the cover and what comes next
      const g1 = nyEl && hot ? .7 : 1;   // always well heard, over the music (Sound.guests); while everybody counts a little less
      const grow = nyEl ? 1 : 1 + .13 * Math.min(4, crew - 1);   // every next one of a group is bigger; beside the year there is no room
      const r = { name, hue, own: own !== null, shape, grow, t, x: Math.min(W * x, W - (nyEl ? 150 : 300) * U * (wide && shape && shape !== "ball" ? 1 : 0)), y: H * y, sway: (x < .5 ? 1 : -1) * W * (wide ? .1 : .16), len: 1500, gain: g1, ...write(name, hue, room) };
      if (wish) {   // under the name, together in the same place
        r.under = write(wish, own ?? hues[(n + 1) % 5], room, .62);
        r.lift = r.px * .42;
      }
      big.push(r);
    };
    /** The shell opens: a big ball in the guest's colour with a second colour in its heart, golden threads that hang down like
     *  a willow, and two smaller balls beside it a moment later. Every star has a tail; they brake, sink and burn up.
     *  A guest who chose: all of it in shades of their colour, and in their shape. */
    const open = (r, t) => {
      const z = (nyEl || r.small ? .62 : 1) * (r.grow || 1), mate = (i, d) => r.own ? r.hue + d : hues[(hues.indexOf(r.hue) + i) % 5], other = mate(2, 16), side = Math.random() < .5 ? 1 : -1;
      const ball = (after, dx, dy, R, n, life, tail, hue, drop, g1 = 0, shape = r.shape) => {
        const v = R * z * U, stars = shell(shape, Math.round(n / k)).map(([x, y, burn]) => [x * v, y * v, burn, .65 + Math.random() * .7, (Math.random() - .5) * 2]);   // how heavy it is, and which way the wind takes it
        balls.push({ x: r.x + dx * z * U, y: r.y + dy * z * U, t: t + after, stars, life, tail, hue, drop: drop * U, g1: g1 * r.gain, kind: r.shape, thick: ["heart", "star", "ring"].includes(shape) ? 2 : 1 });
      };
      if (r.shape === "heart" || r.shape === "star") {   // little drop, so the shape stays
        ball(0, 0, 0, 250, 200, 3.6, .09, r.hue, 8, 1);
        ball(120, 0, 0, 185, 110, 3, .08, other, 8);
        ball(480, side * 330, -60, 95, 60, 1.9, .07, other, 10, .55);
        ball(760, -side * 320, 30, 85, 60, 1.9, .07, mate(3, -16), 10, .5);
        return;
      }
      if (r.shape === "ring") {   // with a heart in the middle
        ball(0, 0, 0, 290, 170, 3.2, .1, r.hue, 9, 1);
        ball(0, 0, 0, 120, 70, 2.4, .12, other, 14, 0, "ball");
        ball(480, side * 320, -60, 110, 60, 1.9, .08, other, 10, .55);
        return;
      }
      if (r.shape === "mum") {   // a chrysanthemum: a full ball that draws long lines
        ball(0, 0, 0, 285, 190, 3, .5, r.hue, 24, 1);
        ball(0, 0, 0, 170, 70, 2.4, .4, other, 22);
        ball(420, side * 310, -50, 130, 70, 2, .34, mate(3, -16), 24, .55);
        return;
      }
      if (r.shape === "palm" || r.shape === "rain") {
        const rain = r.shape === "rain";
        ball(0, 0, 0, rain ? 240 : 290, rain ? 150 : 126, rain ? 4 : 3.2, rain ? .7 : .34, r.hue, rain ? 58 : 46, 1);
        ball(0, 0, 0, 180, rain ? 60 : 54, rain ? 3.4 : 2.6, rain ? .6 : .28, other, rain ? 54 : 40);
        ball(420, side * 310, -50, 130, 63, 2.4, .3, mate(3, -16), 40, .55);
        return;
      }
      ball(0, 0, 0, 250, 150, 1.9, .13, r.hue, 38, 1);
      ball(0, 0, 0, 130, 60, 1.4, .1, other, 30);
      ball(0, 0, 0, 285, 80, 3.3, .42, r.own ? r.hue - 8 : gold, 30);
      if (r.small) return;
      ball(330, side * 300, -70, 130, 70, 1.5, .11, other, 34, .55);
      ball(620, -side * 280, 40, 120, 70, 1.5, .11, mate(3, -16), 34, .5);
    };
    const drawBalls = (t) => {
      g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      balls = balls.filter((b) => {
        const s = (t - b.t) / 1000;
        if (s < 0) return true;
        if (b.g1) { const v = b.g1; b.g1 = 0; const c = CRACK[b.kind] || CRACK.ball; noisy((S) => S.guests(() => { S.shell(v, b.kind); if (c[2]) S.crackle(v, c[2]); })); }
        const at = (o, q) => { const e = 1 - Math.exp(-3.4 * Math.max(0, q)); const f = Math.max(0, q); return [b.x + o[0] * e + o[4] * 15 * U * f * Math.sqrt(f), b.y + o[1] * e + b.drop * o[3] * 1.7 * f * f / (1 + .45 * f)]; };   // the air holds it: it sinks, it doesn't drop like a stone
        if (s < .22) {   // the flash of the bang
          const f = 170 * U * (.5 + s * 3), l = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, f);
          l.addColorStop(0, `rgba(255,250,235,${.8 * (1 - s / .22)})`); l.addColorStop(1, "rgba(255,240,210,0)");
          g.globalAlpha = 1; g.fillStyle = l; g.fillRect(b.x - f, b.y - f, 2 * f, 2 * f);
        }
        const left = Math.max(0, 1 - s / b.life), glow = Math.pow(left, .8);
        // The tail in short pieces that follow the way it flew, thinner and dimmer to the end, where only loose embers are left:
        // in one piece the ones that hang down were straight bars. Then the coloured glow and the hot thread in it.
        const long = Math.min(b.tail * 1.7, .2 + s * .5);
        for (const [w, light1, a, from, far, gaps] of [[1.1, 52, .22, long * .62, long, .6], [1.5, 54, .3, long * .34, long * .62, .35], [2.1, 56, .42, long * .14, long * .34, .12], [3.2, 58, .5, 0, long * .14, 0], [1.5, 84, .95, 0, long * .1, 0]]) {
          if (light && gaps > .5) continue;
          g.strokeStyle = `hsl(${b.hue} 100% ${light1}%)`; g.lineWidth = w * U * (b.thick || 1); g.globalAlpha = a * glow;
          g.beginPath();
          for (const o of b.stars) {
            if (s > b.life * o[2]) continue;
            if (left < .45 && Math.random() < .4) continue;   // burning up they flicker
            if (gaps && Math.random() < gaps) continue;
            const [x, y] = at(o, s - from), [x0, y0] = at(o, s - far);
            g.moveTo(x0, y0); g.lineTo(x, y);
          }
          g.stroke();
        }
        const pop = CRACK[b.kind] || CRACK.ball;
        if (s > pop[0] && s < pop[1]) {
          const snaps = new Path2D();
          for (const o of b.stars) if (s < b.life * o[2] + .5 && Math.random() < .08 * k) cross(snaps, ...at(o, s), 1.7);
          g.strokeStyle = `hsl(${b.hue} 100% 62%)`; g.lineWidth = 6 * U; g.globalAlpha = .3; g.stroke(snaps);
          g.strokeStyle = "#fffbe8"; g.lineWidth = 2 * U; g.globalAlpha = 1; g.stroke(snaps);
        }
        return s < b.life;
      });
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    };
    const guestRockets = (t) => {
      if (t > wait && t > hush && !covered()) {
        // The minute after midnight everybody who is here gets one, in turn, also without a tap.
        if (!queue.length && !planned.length && t < rush && guests.length && t > auto) { queue.push({ name: guests[turn % guests.length], shape: form(t) }); auto = t + 2600; }
        if (queue.length || planned.length) {
          const q = planned.shift() || queue.shift();
          wait = t + 1100;
          if (!q.all) shoot(q, t); else if (!nyEl && !heat) finale(q.all, t, q.crew);
        }
      }
      if (show && t - show < showLen) {   // the finale: everything behind it goes dark
        g.globalAlpha = .72 * Math.min(1, (t - show) / 600, (show + showLen - t) / 900); g.fillStyle = "#05030c"; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      }
      if (jetsAt && t >= jetsAt) { jetsAt = 0; fountain(.8, 4200); }
      ends = ends.filter((r) => { if (t < r.t) return true; open(r, t); if (!r.bare) words.push({ ...r, t: t + 200 }); return false; });
      big = big.filter((r) => {   // on its way up: a ball of light with a long golden tail
        if (t < r.t) return true;
        if (!r.off) { r.off = true; if (r.gain) noisy((S) => S.guests(() => S.rocket(r.len / 1000, r.gain))); }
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
          const way = (z * 7.13 + y * 3.7) % 1 - .5;   // each its own way: all straight down they were a row of bars
          return [r.x + px * p + (way * 150 * f + Math.sin(f * 5 + z * 40) * 9 * f) * U, r.y + py * p + (r.from || 0) * (1 - p) + 3 * U * Math.min(q, 4) * q + ((60 + 90 * z) * f * f / (1 + .8 * f) - 26 * (1 - z) * Math.min(f, .5)) * U];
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
          if (s > .8 && Math.random() < .5) continue;   // loose embers
          const [x, y] = at(o, s), [x0, y0] = at(o, s - .07);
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
          else launch(t, heat || t < soft || feast() ? 1 : 0);   // on an ordinary evening they go up without a sound
          next = t + (t < rush ? 300 + Math.random() * 500 : t < soft ? 600 + Math.random() * 700 : (1500 + Math.random() * 2300) * (!feast() ? 1 - .75 * heat : Math.random() < .25 ? .1 : .34));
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
          const kind = burst(r.x, r.y, r.shape);
          if (r.loud && near(t)) noisy((S) => S.shell(near(t), kind));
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
        const groups = new Map(), snaps = new Path2D();   // a slow screen draws sparks of about the same colour and age in one go, and never more than it can take
        if (light && sparks.length > 650) sparks = sparks.filter((s, i) => i % Math.ceil(sparks.length / 650) === 0 || s.life > .9);
        for (const s of sparks) {
          for (let i = 0; i < k; i++) { s.x += s.vx; s.y += s.vy; s.vy += s.fall || .03 * U; s.vx *= s.drag || .985; s.vy *= s.drag || .985; s.life -= s.fade || .009; }
          if (s.life <= 0) continue;
          if (s.pop) { s.age += k / 60; if (s.age > s.pop[0] && s.age < s.pop[1] && Math.random() < .07 * k) cross(snaps, s.x, s.y); }
          const hot = s.fade && s.life > .82, a = Math.min(1, s.life * 1.5);
          if (light) {
            const l = s.tail ? s.tail * Math.min(1, Math.hypot(s.vx, s.vy) / (2.2 * U)) : 1.2, age = hot ? 4 : Math.ceil(s.life * 3), key = Math.round(s.hue / 24) * 24 * 10 + age;
            let path = groups.get(key); if (!path) groups.set(key, path = new Path2D());
            path.moveTo(s.x, s.y); path.lineTo(s.x - s.vx * l, s.y - s.vy * l + 1);
            continue;
          }
          g.strokeStyle = `hsl(${s.hue} 100% ${hot ? 92 : 58 + 16 * s.life}% / ${a})`;
          g.lineWidth = (1.1 + 1.7 * s.life) * U * (s.thick ? (hot ? .7 : s.thick) : 1); const l = s.tail ? s.tail * Math.min(1, Math.hypot(s.vx, s.vy) / (2.2 * U)) : 1.2;
          g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * l, s.y - s.vy * l + .01); g.stroke();
        }
        for (const [key, path] of groups) {
          const age = key % 10, hue = (key - age) / 10;
          g.strokeStyle = `hsl(${hue} 100% ${age === 4 ? 92 : 56 + 5 * age}% / ${Math.min(1, age / 2.4)})`; g.lineWidth = (1.2 + .5 * age) * U; g.stroke(path);
        }
        g.strokeStyle = "#fffbe8"; g.lineWidth = 1.5 * U; g.stroke(snaps);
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
  /** Golden fountains from the city: ms long, power (0 to 1) says how high, pairs how many from the edges inwards (5: the
   *  whole skyline; 1 or 2 stay beside the words). */
  let jets = null;
  function fountain(power, ms, sound = true, pairs = innerWidth < innerHeight ? 1 : 2) {
    if (calm) return;
    if (sound) noisy((S) => S.fountain(ms / 1000, power));
    const now = performance.now();
    if (jets) { const on = now < jets.until; jets.power = on ? Math.max(jets.power, power) : power; jets.pairs = on ? Math.max(jets.pairs, pairs) : pairs; jets.until = Math.max(jets.until, now + ms); return; }
    const cv = document.createElement("canvas"), g = cv.getContext("2d"), few = lite(), bits = [], me = jets = { power, pairs, until: now + ms };
    cv.id = "decor-jets"; document.body.append(cv);
    const fine = few ? .6 : Math.min(1.5, devicePixelRatio || 1), nine = document.body.classList.contains("nine");
    const HOT = nine ? ["#fff", "#e6d4ff", "#b98aff"] : ["#fff6dc", "#ffd97a", "#ffae3b"];
    const W = innerWidth, H = innerHeight;
    cv.width = W * fine; cv.height = H * fine; g.scale(fine, fine); g.lineCap = "round";
    let was = now;
    const step = (t) => {
      if (few && t - was < 30) { requestAnimationFrame(step); return; }
      const s = Math.min(.05, Math.max(0, t - was) / 1000), G = 1.1 * H; was = t;
      if (t < me.until) for (let j = 0; j < me.pairs * 2; j++) for (let n = (few ? 90 : me.pairs > 2 ? 1100 : 720) / Math.max(4, me.pairs * 2) * s; n > Math.random(); n--) {
        const side = j % 2 ? -1 : 1, in_ = .06 + (j >> 1) * .095, x = side > 0 ? in_ : 1 - in_, lean = side * .05;
        const v = Math.sqrt(2 * G * .62 * H * me.power) * (.62 + .38 * Math.random());
        bits.push({ x: x * W, y: .93 * H, vx: (lean + (Math.random() - .5) * .16) * v, vy: -v, age: 0, len: .9 + Math.random() * .8, c: Math.random() * 3 | 0, w: (.0018 + Math.random() * .0022) * H });
      }
      g.clearRect(0, 0, W, H);
      for (let i = bits.length; i--;) {
        const b = bits[i]; b.age += s;
        if (b.age > b.len) { bits.splice(i, 1); continue; }
        b.vy += G * s; b.x += b.vx * s; b.y += b.vy * s;
        g.globalAlpha = Math.min(1, 2.2 * (1 - b.age / b.len)) * (.6 + .4 * Math.random());
        g.strokeStyle = HOT[b.c]; g.lineWidth = b.w;
        g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * .022, b.y - b.vy * .022); g.stroke();
      }
      if (t < me.until || bits.length) requestAnimationFrame(step);
      else { cv.remove(); jets = null; }
    };
    requestAnimationFrame(step);
  }
  /** A pair of shells beside the words. */
  const pair = (shape, y = .3) => { if (!calm) pops.push([innerWidth * .13, innerHeight * y, shape], [innerWidth * .87, innerHeight * y, shape]); };
  /** The ring is a fuse: a spark burns along it for the whole minute and is back at the top at midnight. */
  const RING = `<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47"/><circle class="left" cx="50" cy="50" r="47" pathLength="100"/></svg><canvas class="vonk"></canvas>`;
  function fuse(el) {
    const ring = el.querySelector(".ring"), hand = ring.querySelector(".left"), cv = el.querySelector(".vonk"), g = cv.getContext("2d"), bits = [];
    const nine = document.body.classList.contains("nine"), HOT = nine ? ["#fff", "#e6d4ff", "#b98aff"] : ["#fff", "#ffe9b0", "#ffb84d"];
    let was = 0, size = 0;
    const step = (t) => {
      if ((nyEl !== el && grow !== el) || !ring.isConnected || !ny) return;
      const left = Math.max(0, ny.at - Date.now() - ny.off), part = left > 60000 ? Math.max(0, (120000 - left) / 60000) : left / 60000, k = Math.min(3, (t - (was || t)) / 16.7), few = lite();
      if (few && was && t - was < 30) { requestAnimationFrame(step); return; }
      was = t;
      hand.style.strokeDashoffset = 100 - part * 100;
      const c = cv.getBoundingClientRect(), r = ring.getBoundingClientRect(), fine = few ? 1 : Math.min(2, devicePixelRatio || 1);
      const maat = cv.clientWidth, z = c.width / maat || 1;
      if (size !== maat) { size = maat; cv.width = cv.height = Math.round(size * fine); }
      g.setTransform(fine, 0, 0, fine, 0, 0); g.clearRect(0, 0, size, size);
      const a = part * 2 * Math.PI, u = size / 100, R = r.width / z * .47, x = (r.x + r.width / 2 - c.x) / z + Math.sin(a) * R, y = (r.y + r.height / 2 - c.y) / z - Math.cos(a) * R;
      const hot = left < 10000 ? 1.7 - left / 14300 : 1;   // the last ten seconds it burns fiercer
      for (let n = (few ? .5 : 1.6) * hot * k; n > Math.random(); n--) {   // sparks fly off, mostly back over what is burnt
        const d = a + (Math.random() - .5) * 2.6, v = (.12 + Math.random() * .5) * u * hot;
        bits.push({ x, y, vx: Math.cos(d) * v, vy: Math.sin(d) * v, life: 1, fade: .018 + Math.random() * .035, w: (.16 + Math.random() * .22) * u, c: HOT[Math.random() * 3 | 0] });
      }
      g.lineCap = "round";
      for (let i = bits.length; i--;) {
        const b = bits[i]; b.life -= b.fade * k;
        if (b.life <= 0) { bits.splice(i, 1); continue; }
        b.vy += .006 * u * k; b.x += b.vx * k; b.y += b.vy * k;
        g.globalAlpha = b.life; g.strokeStyle = b.c; g.lineWidth = b.w;
        g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 3, b.y - b.vy * 3); g.stroke();
      }
      const q = (3.4 + Math.random() * 1.1) * u * hot, f = g.createRadialGradient(x, y, 0, x, y, q);
      f.addColorStop(0, "#fff"); f.addColorStop(.22, "#fff"); f.addColorStop(.36, HOT[2] + "aa"); f.addColorStop(1, HOT[2] + "00");
      g.globalAlpha = 1; g.fillStyle = f; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill();
      requestAnimationFrame(step);
    };
    if (!calm) requestAnimationFrame(step);
  }
  function newyear(info) {
    if (preview && info !== true) return;   // the preview ignores the Hub
    if (info === true) info = { at: Date.now() + 1000 * Math.min(121, +(location.search.match(/[?&]aftellen=(-?\d+)/) || [])[1] || 60), now: Date.now(), year: new Date().getFullYear() + 1 };
    if (!info) {
      if (ny && nyEl) { rush = hush = soft = salvo = 0; pops = []; }   // the host stopped a preview
      ny = null; nyTick(); return;
    }
    ny = { at: info.at, off: info.now - Date.now(), year: info.year, demo: info.demo };
    if (!nyTimer) nyTimer = setInterval(nyTick, 100);
    nyTick();
  }
  /** The maker's logo flies in. The f comes from far away in a spiral with a tail of sparks, straight at you, and slams
   *  down in the middle of the screen. The yellow dot follows like a rocket, circles it and goes off in its place. */
  const words = (t) => t.split(" ").map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(" ");
  const later = (el) => (ms, fn) => setTimeout(() => { if (nyEl === el) fn(); }, ms);   // unless the countdown is gone by then
  const path = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  const pop = (e, n) => { const b = e.getBoundingClientRect(); for (let i = 0; i < n; i++) pops.push([b.x + b.width / 2, b.y + b.height / 2]); };
  /** Where the letters of these elements are: written once more, small and unseen, and their pixels read back. */
  function letters(texts) {
    const q = .5, ink = document.createElement("canvas"), k = ink.getContext("2d"), boxes = texts.map((e) => e.getBoundingClientRect()), dots = [];
    ink.width = innerWidth * q; ink.height = innerHeight * q; k.scale(q, q); k.textAlign = "center"; k.textBaseline = "alphabetic";
    texts.forEach((e, n) => {
      const c = getComputedStyle(e), b = boxes[n];
      k.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; if ("letterSpacing" in k && c.letterSpacing !== "normal") k.letterSpacing = c.letterSpacing;
      const m = k.measureText(e.textContent);
      k.fillText(e.textContent, b.x + b.width / 2, b.y + b.height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    });
    const px = k.getImageData(0, 0, ink.width, ink.height).data;
    for (let y = 0; y < ink.height; y += 2) for (let x = 0; x < ink.width; x += 2) if (px[(y * ink.width + x) * 4 + 3] > 128) dots.push([x / q, y / q]);
    return { boxes, dots };
  }
  /** A line of the maker's message, written by one hot spark that runs along it from left to right in ms, like the one on the fuse. */
  function write(line, ms, alive = () => nyEl) {
    line.classList.add("on");
    const { boxes: [b], dots } = letters([line]);
    if (calm || !dots.length) return;
    const W = innerWidth, H = innerHeight, few = lite(), fine = few ? .6 : Math.min(1.5, devicePixelRatio || 1), cv = document.createElement("canvas"), g = cv.getContext("2d"), nine = document.body.classList.contains("nine");
    const HOT = nine ? ["#fff", "#e6d4ff", "#b98aff"] : ["#fff6dc", "#ffd97a", "#ffae3b"], u = H / 100;
    cv.className = "decor-swarm"; cv.width = W * fine; cv.height = H * fine; g.scale(fine, fine); g.lineCap = "round"; document.body.append(cv);
    line.animate([{ clipPath: "inset(-30% 100% -30% -5%)" }, { clipPath: "inset(-30% -5% -30% -5%)" }], { duration: ms, fill: "backwards" });
    dots.sort((a, c) => a[0] - c[0]);
    const bits = [], t0 = performance.now(), from = b.x - b.width * .05, wide = b.width * 1.1;
    let was = t0, next = 0, hy = b.y + b.height / 2;
    const step = (now) => {
      if (few && now - was < 30) { requestAnimationFrame(step); return; }
      const t = now - t0, s = Math.min(.05, (now - was) / 1000), x = from + wide * Math.min(1, t / ms); was = now;
      g.clearRect(0, 0, W, H);
      if (!alive() || (t > ms && !bits.length)) { cv.remove(); return; }
      const first = next;
      while (next < dots.length && dots[next][0] <= x) next++;
      if (next > first) hy += (dots[first + Math.random() * (next - first) | 0][1] - hy) * .3;   // the spark follows the strokes of the letters
      if (t < ms) for (let n = (few ? 60 : 240) * s; n > Math.random() && next; n--) {   // what it writes glows, and drops a few sparks
        const [bx, by] = dots[Math.max(0, next - 1 - Math.random() * Math.max(1, next - first) | 0)], a = Math.random() * 6.283, v = (3 + Math.random() * 13) * u;
        bits.push({ x: bx, y: by, vx: Math.cos(a) * v - 5 * u, vy: Math.sin(a) * v - 4 * u, age: 0, len: .3 + Math.random() * .55, c: Math.random() * 3 | 0, w: (.14 + Math.random() * .2) * u });
      }
      for (let i = bits.length; i--;) {
        const q = bits[i]; q.age += s;
        if (q.age > q.len) { bits.splice(i, 1); continue; }
        q.vy += 46 * u * s; q.x += q.vx * s; q.y += q.vy * s;
        g.globalAlpha = 1 - q.age / q.len; g.strokeStyle = HOT[q.c]; g.lineWidth = q.w;
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * .03, q.y - q.vy * .03); g.stroke();
      }
      if (t < ms) {
        const r = (3 + Math.random()) * u, f = g.createRadialGradient(x, hy, 0, x, hy, r);
        f.addColorStop(0, "#fff"); f.addColorStop(.2, "#fff"); f.addColorStop(.36, HOT[2] + "aa"); f.addColorStop(1, HOT[2] + "00");
        g.globalAlpha = 1; g.fillStyle = f; g.beginPath(); g.arc(x, hy, r, 0, 7); g.fill();
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  /** The new year leaves: from left to right the figures and the wish burn up into sparks, those swirl around the middle, and
   *  together they become the maker's logo (swarm.land, from flyIn). */
  const YEAR_OUT = 2400;
  let swarm = null;
  function yearOut(el) {
    const year = el.querySelector(".year span"), wish = el.querySelector(".wish");
    if (!year) return;
    if (calm) { year.parentElement.parentElement.animate({ opacity: 0 }, { duration: 800, delay: YEAR_OUT - 900, fill: "forwards" }); return; }
    hush = performance.now() + YEAR_OUT;   // from here on the stage is for the logo
    const W = innerWidth, H = innerHeight, few = lite(), fine = few ? .6 : 1, BURN = 520;
    const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: false });
    cv.width = W * fine; cv.height = H * fine; cv.id = "decor-swarm"; g.scale(fine, fine);
    const texts = [year, wish].filter(Boolean), { boxes, dots } = letters(texts);
    if (!dots.length) return;
    const from = Math.min(...boxes.map((b) => b.x)), wide = Math.max(...boxes.map((b) => b.right)) - from;
    const nine = document.body.classList.contains("nine"), HOT = [nine ? "#c79bff" : "#ffcf5c", "#fff", nine ? "#d9c2ff" : "#ffd97a", nine ? "#b98aff" : "#ffb84d"];
    const N = few ? 420 : 1700, bits = Array.from({ length: N }, () => {
      const [x, y] = dots[Math.random() * dots.length | 0], a = Math.random() * 6.283, v = (.03 + Math.random() * .11) * H, R = (.16 + .26 * Math.sqrt(Math.random())) * Math.min(W, H);
      return { x, y, wait: (x - from) / wide * BURN, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .05 * H, a: Math.atan2(y - H / 2, x - W / 2) + (Math.random() - .5) * .8, R, turn: 1.5 + Math.random() * 1.3, late: Math.random() * .22, c: Math.random() * 4 | 0, w: (.0026 + Math.random() * .0034) * H };
    });
    texts.forEach((e, n) => {   // the letters go as the fire reaches them
      const b = boxes[n], a = (b.x - from) / wide * BURN;
      e.animate([{ clipPath: "inset(-30% 0 -30% 0)" }, { clipPath: "inset(-30% 0 -30% 100%)" }], { duration: b.width / wide * BURN, delay: a, fill: "both" });
    });
    el.querySelector(".rays")?.animate({ opacity: 0 }, { duration: 900, fill: "forwards" });
    document.body.append(cv);
    noisy((S) => S.maker("dust"));
    const t0 = performance.now(), smooth = (p) => p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p), me = swarm = { goal: null, at: 0, land(goal, at) { this.goal = goal; this.at = at; } };
    let was = 0;
    const step = (now) => {
      if (few && now - was < 30) { requestAnimationFrame(step); return; }
      was = now;
      const t = now - t0;
      if (t > YEAR_OUT + FLY + 400 || !ny || (me.goal && now > me.at)) { cv.remove(); if (swarm === me) swarm = null; return; }
      if (few) g.clearRect(0, 0, W, H);
      else { g.globalCompositeOperation = "destination-out"; g.globalAlpha = .26; g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
      const left = me.goal ? 1 - (me.at - now) / FLY : 0;
      bits.forEach((b, n) => {
        const s = (t - b.wait) / 1000;
        if (s < 0) return;
        const e = 1 - Math.exp(-3.2 * s), o = smooth((s - .35) / 1.1), a = b.a + b.turn * Math.max(0, s - .2) * (1 + .35 * s);
        let x = b.x + b.vx * e, y = b.y + b.vy * e + .03 * H * s * s;
        x += (W / 2 + Math.cos(a) * b.R * 1.25 - x) * o; y += (H / 2 + Math.sin(a) * b.R * .8 - y) * o;
        if (me.goal) { const z = me.goal[n % me.goal.length], p = Math.min(1, Math.max(0, (left - b.late) / (.97 - b.late))), i = p * p * p; x += (z[0] - x) * i; y += (z[1] - y) * i; }
        g.globalAlpha = Math.min(1, s * 8) * (left > .85 ? 1 : .55 + .45 * Math.random()); g.fillStyle = HOT[left > .8 ? 1 : b.c];
        g.fillRect(x - b.w / 2, y - b.w / 2, b.w, b.w);
      });
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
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
      fountain(1, 1600);
      noisy((S) => { S.maker("slam"); S.shell(1); });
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
    const mine = swarm;
    if (mine) {   // the sparks of the year become the f, and are there as it slams
      const box = mk.offsetWidth * 2.4 / 256, shape = new Path2D(f.getAttribute("d")), pen = document.createElement("canvas").getContext("2d"), goal = [];
      while (goal.length < 1200) { const x = 40 + Math.random() * 125, y = 20 + Math.random() * 216; if (pen.isPointInPath(shape, x, y)) goal.push([innerWidth / 2 + (x - 132) * box, innerHeight / 2 + (y - 128) * box]); }
      mine.land(goal, performance.now() + FLY);
      f.animate([{ opacity: 0 }, { opacity: 0 }], { duration: FLY });
      at(FLY, () => f.animate([{ transform: "scale(1.28)" }, { transform: "scale(1)" }], { duration: 420, easing: "cubic-bezier(.2, 1.4, .4, 1)" }));
    } else f.animate(path(48, (p) => {
      const q = 1 - p, a = -2.6 + p * 7.6, d = Math.pow(q, 1.1) * .62;
      const size = p < .8 ? .06 + 1.9 * Math.pow(p / .8, 2.6) : 1 + .96 * Math.pow((1 - p) / .2, 2);
      return { opacity: Math.min(1, p * 8), transform: `translate(${Math.cos(a) * d * innerWidth * unit}px, ${Math.sin(a) * d * innerHeight * unit}px) scale(${size}) rotate(${-430 * q * q}deg)` };
    }), { duration: FLY, fill: "backwards" });
    if (!mine) tails = [f];
    dot.animate([{ opacity: 0 }, { opacity: 0 }], { duration: FLY + 150 });
    noisy((S) => S.whoosh(FLY / 1000));
    at(FLY, () => {   // the slam
      tails = [];
      fan(""); fan("late");
      el.insertAdjacentHTML("beforeend", `<div class="flash"></div>`);
      note.animate(path(10, (p) => ({ transform: `translate(${(Math.random() - .5) * 5 * (1 - p)}vmin, ${(Math.random() - .5) * 5 * (1 - p)}vmin)` })).concat({ transform: "none" }), { duration: 480 });
      pop(f, 3); pair("palm"); fountain(1, 1900);
      noisy((S) => S.maker("slam"));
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
      fan("gold"); pow.classList.add("go"); pop(dot, 2); pair("mum", .4);
      noisy((S) => S.maker("dot"));
    });
    // The words, written by a spark, with the fountains burning on quietly beside them; the music goes along line by line (sound.js, maker).
    const [one, name, two] = note.querySelectorAll(".l"), sign = note.querySelector(".sign");
    at(4250, () => noisy((S) => S.maker("song")));
    at(4250, () => fountain(.42, 5000));
    at(4350, () => write(one, 900));
    at(5250, () => write(name, 1250));
    at(6500, () => { pair("mum", .3); name.animate([{ transform: "scale(1.07)" }, { transform: "none" }], { duration: 500, easing: "cubic-bezier(.2, 1.4, .4, 1)" }); el.insertAdjacentHTML("beforeend", `<div class="flash soft"></div>`); noisy((S) => S.maker("land")); });
    at(6700, () => write(two, 800));
    at(9300, () => { pop(sign, 1); pair("heart"); fountain(1, 6000); noisy((S) => S.maker("name")); });
    at(10100, () => pair("rain", .42));
    at(12800, () => noisy((S) => S.maker("rest")));
    [19000, 28000, 37000].forEach((ms, i) => at(ms, () => { fountain(.7, 1800); pair(["star", "ring", "heart"][i], .36); }));   // it stays a feast while the words stand
  }
  const noisy = (f) => { if (typeof Hub !== "undefined" && typeof Sound !== "undefined") f(Sound); };   // the screens only
  let grow = null;   // the clock on its way from the island to the middle
  /** The last two minutes: the whole screen goes dark slowly, only the clock in the island and the fireworks stay bright, until
   *  the big countdown takes over with a background just as dark. Not while something else has the whole screen. */
  const taken = () => !grow && /visible/.test(document.getElementById("wissel")?.style.visibility) ||   // a new song that came just before: it lands first
    document.body.matches(".clean, .idle, :has(#reveal, #omslag), :has(:is(#quiz, #notice, #wifibig, #ending, #pause, #held, #slides, #ident):not([hidden]))");
  function dim(left) {
    let d = document.getElementById("decor-dim");
    const on = left <= 120000 && left > 60000;
    document.body.classList.toggle("bijna", on && left < 100000 && !taken());   // the fireworks over the dark
    if (!on) {
      if (d && !d.dataset.end) { d.dataset.end = 1; setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 900); }, left > 0 ? 900 : 0); }   // the countdown's own is there first
      return;
    }
    if (!d || d.dataset.end) {
      if (d) d.remove();
      d = document.createElement("div");
      d.id = "decor-dim";
      document.body.append(d);
      d.getBoundingClientRect();   // so it fades in from nothing
    }
    d.style.opacity = taken() ? 0 : (.88 * Math.pow((120000 - left) / 60000, 1.15)).toFixed(3);
  }
  /** From two minutes before midnight the clock leaves the island, hangs under it, and grows to the middle, while a spark draws the
   *  ring around it. At 60 the ring is whole and the same element goes on as the countdown: then the spark burns it back. */
  function groei(left) {
    const off = calm || taken() || left > 119500 || left <= 60000;
    document.body.classList.toggle("groeit", !off);
    if (off) {
      if (grow && !(ny && left <= 60000)) { const el = grow; grow = null; el.style.transition = "opacity .5s"; el.style.opacity = 0; setTimeout(() => el.remove(), 500); }   // a game or a message has the screen
      return;
    }
    const secs = String(Math.ceil(left / 1000));
    if (!grow) {
      const el = grow = document.createElement("div"), from = document.querySelector("#yearclock .t")?.getBoundingClientRect(), born = performance.now();
      el.id = "decor-groei";
      el.innerHTML = `${RING}<div class="wait"><small>Nog even tot ${ny.year}</small><b></b></div><div class="gloed"></div>`;
      document.body.append(el);
      const q = el.querySelector(".ring").getBoundingClientRect(), W = innerWidth, H = innerHeight, cx = q.x + q.width / 2, cy = q.y + q.height / 2;
      const x0 = from && from.width ? from.x + from.width / 2 : W / 2, y0 = from && from.width ? from.y + from.height / 2 : .06 * H, KLEIN = .25, label = el.querySelector("small"), gloed = el.querySelector(".gloed");
      el.beat = [0, 0];
      el.style.transformOrigin = `${cx}px ${cy}px`;
      const step = () => {
        if (grow !== el || !ny) return;
        const p = Math.max(0, Math.min(1, (120000 - (ny.at - Date.now() - ny.off)) / 60000)), e = (1 - Math.cos(Math.PI * p)) / 2, big = KLEIN * Math.pow(1 / KLEIN, e);
        const a = Math.min(1, (performance.now() - born) / 1700), k = 1 + 2.2 * Math.pow(a - 1, 3) + 1.2 * Math.pow(a - 1, 2), hit = el.beat[1] * Math.exp((el.beat[0] - performance.now()) / 170), z = (.05 + (big - .05) * k) * (1 + hit);   // out of the island with a little swing, and a kick at every beat
        const top = .018 * H + q.height * KLEIN / 2, y = top + (cy - top) * e;
        el.style.transform = `translate(${(x0 + (cx - x0) * k - cx).toFixed(2)}px, ${(y0 + (y - y0) * k - cy).toFixed(2)}px) scale(${z.toFixed(4)})`;
        el.style.opacity = Math.min(1, a * 4).toFixed(2);
        gloed.style.opacity = (.03 + .1 * p + hit * 1.6).toFixed(3);
        label.style.opacity = Math.max(0, Math.min(1, (z - .42) / .2)).toFixed(2);   // readable by then
        requestAnimationFrame(step);
      };
      step(); fuse(el);
      for (let i = 0; i < 3; i++) pops.push([x0, y0 + .06 * H]);   // it breaks out with a bang
      slag(el, 0, true);
    }
    const b = grow.querySelector("b");
    if (b.textContent !== secs) {
      const n = +secs, p = (120 - n) / 60, big = n % 10 === 0;
      b.outerHTML = `<b class="tick">${secs}</b>`;
      if (n < 119) {
        slag(grow, p, big); grow.beat = [performance.now(), big ? .1 : .02 + .05 * p];
        if (big || n < 66) pair(big ? ["ring", "star", "heart"][n / 10 % 3] : "", .5 - .28 * p);   // higher and higher, and the last five on every count
      }
      noisy((S) => S.heart(n));
    }
  }
  function slag(el, p, big) {
    if (lite() && !big) return;
    const s = document.createElement("div");
    s.className = "slag" + (big ? " groot" : ""); s.style.setProperty("--p", p);
    s.onanimationend = () => s.remove();
    el.append(s);
  }
  /** The last minute beats on: every second a gold ring, a kick and a glow, stronger and stronger, and on every tenth second, with
   *  the church bell, a big one with fireworks on both sides. From 20 the figures have their own shockwave. */
  function beat(el, secs) {
    if (calm) return;
    const p = Math.min(1, (60 - secs) / 50), big = secs % 10 === 0;
    if (big || secs > 20) slag(el, p, big);
    if (big && secs < 60) {
      setTimeout(() => { if (nyEl === el) slag(el, p, true); }, 170);
      if (secs > 10) { pair(["star", "heart", "ring", "mum"][secs / 10 % 4], .36 - .16 * p); if (secs < 50) pair("", .62 - .1 * p); }
    }
    const kick = 1 + (big ? .1 : .025 + .035 * p);
    el.querySelectorAll(".ring, .wait").forEach((e) => e.animate([{ scale: kick }, { scale: 1 }], { duration: big ? 750 : 420, easing: "cubic-bezier(.2, .8, .3, 1)" }));
    let gl = el.querySelector(".gloed");
    if (!gl) { gl = document.createElement("div"); gl.className = "gloed"; el.append(gl); }
    const rust = .07 + .1 * p;
    gl.style.opacity = rust; gl.animate([{ opacity: rust + (big ? .3 : .1) }, { opacity: rust }], { duration: big ? 1400 : 800, easing: "ease-out" });
  }
  function nyTick() {
    const left = ny ? ny.at - (Date.now() + ny.off) : -Infinity;
    noisy((S) => {   // from the big countdown to the end of the maker's message over the music, whatever the slider says. 2027 is the loudest: as it lands and as it goes.
      if (left > 60000 && grow) S.loud(+(1.4 + 1.6 * (120000 - left) / 60000).toFixed(1));   // it climbs over the music along with the clock
      else if (left > 60000 || left < -THANKS) S.loud(0);
      else if (left > 150) S.loud(left > 10500 ? 3 : 3.8);
      else if (left > -60000) S.loud(left > -6000 || left < YEAR_OUT - 60000 ? 4.5 : 2.8);
      else S.loud(left < -72000 && left > -BYE ? 2.4 : 3);
    });
    dim(left);
    // The fireworks build up along with it, not while a game or a message has the whole screen.
    heat = left > 120000 || left <= 0 || (left > 60000 && taken()) ? 0 : Math.min(1, .02 + (120000 - left) / 110000);
    groei(left);
    if (left > 60000 || left < -THANKS) {   // not yet, or over
      if (nyEl && !nyEl.classList.contains("out")) {
        const el = nyEl; el.classList.add("out"); setTimeout(() => el.remove(), 800);
        nyEl = null; nyShown = "";
      }
      if (left < -THANKS) { if (ny) feasted = ny.demo ? Math.max(feasted, performance.now() + 40000) : Infinity; clearInterval(nyTimer); nyTimer = 0; ny = null; }
      return;
    }
    if (!nyEl && left < 15000 - BYE) return;   // a screen that comes on this late: not worth starting any more
    if (nyEl && left < YEAR_OUT - 60000 && left > YEAR_OUT - 60400 && !nyEl.dataset.end) { nyEl.dataset.end = 1; yearOut(nyEl); }
    if (nyEl && left < -BYE && !nyEl.dataset.bye) { nyEl.dataset.bye = 1; flyOut(nyEl); }
    const door = !nyEl && grow;
    if (door) {   // the grown clock is the countdown from here on
      nyEl = grow; grow = null;
      nyEl.id = "decor-ny"; nyEl.dataset.door = 1; nyEl.style.transform = nyEl.style.opacity = nyEl.querySelector("small").style.opacity = "";
      nyEl.insertAdjacentHTML("beforeend", `<div class="wave"></div><div class="wave two"></div>`); pop(nyEl.querySelector(".ring"), 2); pair("mum", .24);
      nyEl.querySelectorAll(".slag").forEach((e) => e.remove());

    } else if (!nyEl) {
      nyEl = document.createElement("div");
      nyEl.id = "decor-ny";
      document.body.append(nyEl);
    }
    const secs = Math.ceil(left / 1000), show = left > 0 ? String(secs) : left > -60000 ? "happy" : "thanks";
    const hand = nyEl.querySelector(".ring .left");
    if (hand && calm) hand.style.strokeDashoffset = 100 - left / 600;   // the ring runs empty over the minute
    if (show === nyShown) return;
    nyShown = show;
    if (left > -2000) noisy((S) => S.countdown(Math.max(0, secs)));
    if (secs > 20) {
      if (!hand) nyEl.innerHTML = `${RING}<div class="wait"><small>Nog even tot ${ny.year}</small><b></b></div>`;
      if (!hand) fuse(nyEl);
      nyEl.querySelector("b").outerHTML = `<b class="tick">${secs}</b>`;
      beat(nyEl, secs);
    } else if (left > 0) {
      if (secs <= 10) fountain(.12 + .055 * (10 - secs), 450, false, Math.ceil((11 - secs) / 2));   // every count higher, and more of them, from the edges to the middle
      if (secs <= 10) hush = performance.now() + left;   // no fireworks in the last ten seconds: they wait for midnight
      nyEl.className = secs <= 3 ? "ten three" : secs <= 10 ? "ten" : "";
      if (!hand) { nyEl.innerHTML = RING; fuse(nyEl); }
      if (!nyEl.querySelector(".say")) {   // the fuse burns on, wider, around the huge figures
        nyEl.querySelector(".wait")?.remove(); nyEl.querySelector(".ring").classList.add("wide");
        nyEl.insertAdjacentHTML("beforeend", `<div class="hit"></div><div class="say"><small>Tel hardop mee!</small><b></b></div>`);
      }
      nyEl.querySelector(".hit").outerHTML = `<div class="hit wave"></div>`;
      nyEl.querySelector("b").outerHTML = `<b>${secs}</b>`;
      beat(nyEl, secs);
    } else if (show === "thanks") {
      nyEl.className = "thanks";
      const rays = Array.from({ length: 12 }, (_, n) => { const a = n * Math.PI / 6, x = Math.cos(a), y = Math.sin(a);
        return `<path d="M${202 + 34 * x} ${44 + 34 * y}L${202 + 62 * x} ${44 + 62 * y}"/>`; }).join("");
      nyEl.innerHTML = `<div class="note"><div class="mk"><svg viewBox="4 0 256 256">
        <path class="f" fill="#fff" d="M144 25A17 17 0 0 1 144 59A27 27 0 0 0 117 86V103H142A17 17 0 0 1 142 137H117V170A61 61 0 0 1 56 231A17 17 0 0 1 56 197A27 27 0 0 0 83 170V137H62A17 17 0 0 1 62 103H83V86A61 61 0 0 1 144 25Z"/>
        <g class="pow">${rays}</g><circle class="px" cx="202" cy="44" r="20"/></svg></div>
        <small>Een bericht van de Maker</small><b><span class="l">Bedankt dat je</span> <span class="l fd">FeestDisplay</span> <span class="l">gebruikt.</span></b>
        <p class="more">${words("Mijn goede voornemen: FeestDisplay dit jaar nog leuker en beter maken voor jullie.")}</p><p class="sign"><strong>Mike den Hertog</strong><br>ontwikkelaar FeestDisplay</p></div>`;
      const mk = nyEl.querySelector(".mk"), el = nyEl;
      mk.style.setProperty("--dy", innerHeight / 2 - mk.offsetTop - mk.offsetHeight / 2 + "px");   // from the middle of the screen
      soft = performance.now() + left + BYE - 500;   // calmer fireworks beside the words, until just before the end
      if (calm) { nyEl.querySelectorAll(".l").forEach((l) => l.classList.add("on")); noisy((S) => S.play("outro")); }
      else flyIn(el, mk);
    } else {
      const fresh = left > -2000;   // a screen that comes on after midnight: no flash or bang any more
      const top = fresh && nyEl.querySelector(".ring")?.getBoundingClientRect();
      if (top) for (let i = 0; i < 3; i++) pops.push([top.x + top.width / 2, top.y + top.height * .03]);   // the fuse is through: the first bang is where the spark was
      nyEl.className = "happy";
      nyEl.innerHTML = `<div class="rays"></div>${fresh ? `<div class="wave"></div><div class="wave two"></div>` : ""}<div class="say"><div class="year">${fresh ? `<i>${ny.year - 1}</i>` : ""}<span>${ny.year}</span></div><div class="wish">Gelukkig nieuwjaar!</div></div>${fresh ? `<div class="flash"></div>` : ""}`;
      hush = 0;
      rush = performance.now() + 60000 + Math.max(left, -60000);   // fireworks, one after the other, for the whole minute
      if (fresh) { planned = waiting; waiting = []; salvo = 7; fountain(1, 8000, true, 5); }
    }
  }

  if (forced) set(forced);
  if (preview) newyear(true);
  return { set, newyear, write, fountain, bang: (x, y, shape) => pops.push([x, y, shape]), shell, CRACK, rockets: named, fire: (n) => { volley = Math.max(volley, n); }, THEMES };
})();
