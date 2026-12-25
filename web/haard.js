// The fireplace behind the music (Christmas, on with a switch in the dashboard): a brick hearth with logs, drawn once, and the
// flames over it, drawn small and scaled up, so a tv keeps up. All in code (WebGL). Without WebGL: a still, warm glow (index.html).
"use strict";
const Haard = (() => {
  const NOISE = `precision highp float;
    uniform vec2 size, spot, beam; uniform float t, nine, gust, boom;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < OCT; i++) { s += a * noise(p); p = p * 2.03 + 17.3; a *= .5; } return s; }
    vec3 tint(vec3 c) { return mix(c, vec3(c.r * .5 + c.g * .35, c.r * .08 + c.g * .5, c.r * .95 + c.g * .3), nine); }   // the 999-stand burns purple
    // x from the middle of the fire, y from the bottom, in screen heights; spot: where that middle is, and how big the fire
    vec2 place() { return vec2(gl_FragCoord.x - size.x * spot.x, gl_FragCoord.y) / size.y / spot.y; }
  `;
  // The hearth: bricks in the light of the fire, and the logs
  const ROOM = NOISE + `
    vec4 stick(vec2 p, vec2 a, vec2 b, float r, float id) {   // colour and how much of it
      vec2 d = b - a, n = normalize(d); float len = length(d), u = dot(p - a, n), v = dot(p - a, vec2(-n.y, n.x));
      float rr = r * (1. + .13 * (noise(vec2(u * 14., id * 9.)) - .5) + .05 * (noise(vec2(u * 60., v * 20. + id)) - .5));
      float in_ = smoothstep(.004, -.002, abs(v) - rr) * smoothstep(-.003, .003, u) * smoothstep(-.003, .003, len - u);
      float h = clamp(v / rr, -1., 1.), up = sqrt(1. - h * h);
      float bark = fbm(vec2(u * 9. + id * 5., v * 95. + 3. * noise(vec2(u * 16., id)))), crack = smoothstep(.4, .3, bark);
      vec3 c = mix(vec3(.05, .026, .016), vec3(.3, .15, .075), bark) * (.25 + .8 * up * (.55 + .45 * h));
      float hot = smoothstep(.62, .0, abs(u / len - .5) + .16 * noise(vec2(u * 22., id)));   // charred and glowing in the middle
      c = mix(c, c * .3, hot * .85);
      c += vec3(1., .27, .04) * crack * hot * 1.15 + vec3(.5, .15, .03) * pow(1. - up, 2.) * hot;
      float end = smoothstep(1.05, .95, length(vec2((len - u - r * .3) / (r * .36), v / rr)));   // the sawn end, with its rings
      float ring = .75 + .25 * sin(length(vec2((len - u - r * .3) / .36, v)) * 420. + 3. * noise(p * 60.));
      c = mix(c, vec3(.55, .33, .17) * ring * .75, end);
      return vec4(c, in_);
    }
    void over(inout vec3 c, vec4 s) { c = mix(c, s.rgb, s.a); }
    void main() {
      vec2 p = place(), q = p * vec2(5.2, 11.5); float row = floor(q.y); q.x += .5 * mod(row, 2.) + .03 * hash(vec2(row, 2.));
      vec2 id = vec2(floor(q.x), row), f = fract(q), e = min(f, 1. - f) / vec2(5.2, 11.5);
      float rough = fbm(p * 34.), edge = smoothstep(.003, .009, min(e.x, e.y) + (rough - .5) * .007);
      vec3 brick = mix(vec3(.4, .16, .1), vec3(.58, .27, .17), hash(id)) * (.6 + .5 * rough) * (.75 + .4 * hash(id + 7.));
      brick *= .86 + .28 * smoothstep(.0, .5, f.y) ;
      vec3 c = mix(vec3(.17, .125, .105) * (.6 + .6 * rough), brick, edge);
      float d = length((p - vec2(0., .2)) * vec2(.72, 1.));
      c *= vec3(1., .62, .36) * (1.25 * exp(-d * d * 3.2) + .11);
      c *= 1. - .62 * smoothstep(.34, .0, abs(p.x)) * smoothstep(.1, .7, p.y);   // soot above the fire
      float flo = smoothstep(.088, .08, p.y + .006 * rough);   // the stone it lies on
      vec3 stone = vec3(.3, .2, .15) * (.55 + .7 * fbm(p * vec2(9., 30.))) * vec3(1., .6, .36) * (1.5 * exp(-p.x * p.x * 2.6) + .1);
      c = mix(c, stone, flo);
      float bed = smoothstep(.5, .3, abs(p.x) + .1 * noise(p * 14.)) * smoothstep(.108, .07, p.y + .03 * noise(p * 26.)) * smoothstep(.022, .045, p.y);
      float coal = fbm(p * vec2(34., 46.)); c = mix(c, vec3(.05, .028, .02) + vec3(1., .3, .05) * smoothstep(.44, .7, coal) * 1.3, bed);
      over(c, stick(p, vec2(.47, .105), vec2(-.43, .125), .04, 1.));
      over(c, stick(p, vec2(-.34, .075), vec2(.4, .19), .036, 2.));
      over(c, stick(p, vec2(.3, .062), vec2(-.38, .2), .035, 3.));
      over(c, stick(p, vec2(-.46, .062), vec2(.44, .068), .043, 4.));
      // The mantelpiece the stockings hang from: an old beam, lit from below (beam: its lower edge and its height)
      if (beam.y > 0.) {
        vec2 r = gl_FragCoord.xy / size.y; float u = (r.y - beam.x) / beam.y, near = .95 + 1.25 * exp(-p.x * p.x * 1.1);
        c *= 1. - .6 * smoothstep(-1.5, 0., u) * step(u, 0.);
        float grain = fbm(vec2(r.x * 2.6, r.y * 95.) + 1.6 * noise(r * vec2(2.2, 9.))), line = smoothstep(.36, .3, fbm(vec2(r.x * 1.3 + 9., r.y * 150.)));
        vec3 wood = mix(vec3(.17, .075, .035), vec3(.5, .27, .13), grain) * (1. - .55 * line) * near;
        wood *= mix(1.2, .5, smoothstep(0., .8, u)) + .55 * smoothstep(.86, .93, u) * smoothstep(1., .96, u);   // worn upper edge
        wood *= .55 + .45 * smoothstep(0., .07, u);
        c = mix(c, wood * vec3(1., .74, .5), smoothstep(-.02, .02, u) * smoothstep(1.02, .98, u));
      }
      gl_FragColor = vec4(tint(c), 1.);
    }`;
  // The flames: three sheets of them behind each other, sparks, and the light that flickers on the bricks
  const FLAMES = NOISE + `
    float sheet(vec2 p, float wide, float high, float seed, float speed) {
      high *= 1. + .5 * gust; float y = (p.y - .07) / high; if (y < -.1 || y > 1.5) return 0.;
      float sway = (noise(vec2(p.y * 2.4 - t * speed * .8, seed + t * .13)) - .5) * .34 * max(y, 0.);
      float x = p.x + sway;
      // Tongues of different heights that come and go: narrow at the tip, with dark between them
      float tongue = .18 + 1.15 * noise(vec2(x * 7.5 + seed * 7., t * .7 + seed)) * noise(vec2(x * 3.1 - seed, t * .45)) + .4 * noise(vec2(x * 17. + seed, t * 1.3));
      float n = fbm(vec2(x * 8.5 + seed * 3., p.y * 3.6 - t * speed)), fine = fbm(vec2(x * 24. - seed, p.y * 6.5 - t * speed * 1.5));
      float side = 1. - pow(abs(p.x) / wide, 2.), body = side * (.45 + tongue) - y * 1.2 - .1;
      float v = body + (n - .5) * (.9 + 1.3 * max(y, 0.)) + (fine - .5) * .7;
      return (1. - exp(-2.1 * max(v, 0.))) * (1.8 - .75 * y) * smoothstep(1.35, .7, y) * smoothstep(wide * 1.02, wide * .72, abs(p.x)) * smoothstep(.03, .15, p.y + (n - .5) * .1);
    }
    vec3 heat(float h) { return vec3(1.05, .24, .02) * smoothstep(0., .6, h) + vec3(.1, .27, .03) * smoothstep(.4, 1.1, h) + vec3(.03, .23, .22) * smoothstep(1.02, 1.5, h); }
    void main() {
      vec2 p = place(); vec3 c = vec3(0.);
      c += heat(sheet(p, .42, .44, 1.7, 1.15)) * .7;
      c = max(c, heat(sheet(p + vec2(.05, 0.), .36, .37, 4.2, 1.45)) * .85);
      c = max(c, heat(sheet(p - vec2(.06, 0.), .3, .28, 8.6, 1.8)));
      float flick = .72 + .4 * noise(vec2(t * 3.1, 1.)) + .16 * noise(vec2(t * 9., 5.)) + .55 * gust;
      c += vec3(.36, .125, .03) * flick * exp(-dot(p - vec2(0., .2), p - vec2(0., .2)) * vec3(3.4));
      c += vec3(.55, .13, .015) * smoothstep(.45, .8, noise(p * vec2(26., 30.) + vec2(0., t * .3))) * smoothstep(.45, .2, abs(p.x)) * smoothstep(.1, .05, p.y) * smoothstep(.02, .05, p.y) * flick;
      for (int i = 0; i < SPARKS; i++) {
        float k = float(i), life = 2.6 + 2. * hash(vec2(k, 3.)), a = t / life + hash(vec2(k, 9.)), n = floor(a); a = fract(a);
        vec2 s = vec2((hash(vec2(k, n)) - .5) * .5 + .09 * sin(a * 7. + k * 2.) * a, .14 + a * (.4 + .5 * hash(vec2(n, k))));
        float r = length((p - s) * vec2(1., .7));
        c += vec3(1., .42, .08) * (1. - c.r * .8) * smoothstep(.0042, .0008, r) * (1. - a) * smoothstep(0., .08, a) * 1.3;
      }
      if (boom < 2.4) for (int i = 0; i < BURST; i++) {   // a log has just landed: sparks fly up and fall away
        float k = float(i), a = (hash(vec2(k, 31.)) - .5) * 2.1, v = .34 + .62 * hash(vec2(k, 77.)), life = .9 + 1.4 * hash(vec2(k, 13.));
        vec2 s = vec2(sin(a) * v * boom + .03 * sin(boom * 9. + k), .17 + cos(a) * v * boom - .2 * boom * boom);
        float r = length((p - s) * vec2(1., .75));
        c += vec3(1., .5, .12) * smoothstep(.0062, .001, r) * max(0., 1. - boom / life) * 1.6;
      }
      // the log in front stands dark before the flames
      c *= 1. - .82 * smoothstep(.012, -.006, p.y - .105 - .006 * p.x - .01 * (noise(vec2(p.x * 14., 36.)) - .5)) * smoothstep(.47, .455, abs(p.x)) * smoothstep(.02, .03, p.y);
      c = tint(c); float al = clamp(max(c.r, max(c.g, c.b)), 0., 1.);
      gl_FragColor = vec4(min(c, vec3(al)), al * .92);
    }`;

  function painter(cv, frag, oct, sparks, burst) {
    const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
    if (!gl) return null;
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }"], [gl.FRAGMENT_SHADER, `#define OCT ${oct}\n#define SPARKS ${sparks}\n#define BURST ${burst}\n` + frag]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("haard:", gl.getShaderInfoLog(s)); return null; }
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(pr, n), us = u("size"), un = Object.fromEntries(["t", "nine", "gust", "boom"].map(n => [n, u(n)])), uv = { spot: u("spot"), beam: u("beam") };
    return {
      draw(w, h, o) {
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, w, h); gl.uniform2f(us, w, h);
        for (const n in un) gl.uniform1f(un[n], o[n] || 0);
        for (const n in uv) gl.uniform2fv(uv[n], o[n]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      end() { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); },
    };
  }

  let box = null, room = null, fire = null, raf = 0, light = null, purple = false, full = false, drawn = 0, start = 0, landed = -1e9;
  let names = null, known = null, page = 0, shown = "", turn = 0, seen = null, queue = [], busy = false;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, wide = () => innerWidth > innerHeight;
  // A game, the slideshow or a notice fills the screen: nothing of the fire shows, so it need not burn.
  const covered = () => document.hidden || document.body.classList.contains("quiz") || !!document.querySelector(":is(#notice, #wifibig, #ending, #pause, #slides):not([hidden])");
  // Where the fire is: beside the music it burns between the cards, by itself in the middle and bigger. A narrow screen gets a smaller one.
  const spot = () => [full || !wide() ? 0.5 : 0.43, (full ? (wide() ? 1.18 : 1.5) : 1) * Math.min(1, innerWidth / innerHeight * 0.8)];
  // The mantelpiece, in parts of the height from the bottom; index.html hangs the stockings at the same place. Standing up it only fits without the music.
  const beam = () => !names || (!full && !wide()) ? [0, 0] : full ? [0.845, 0.045] : [0.885, 0.032];

  function hearth() {
    if (!room || !box) return;
    const k = Math.min(1, (light ? 720 : 1080) / innerHeight), w = Math.max(1, Math.round(innerWidth * k)), h = Math.max(1, Math.round(innerHeight * k));
    room.draw(w, h, { nine: +purple, spot: spot(), beam: beam() });
  }
  function flames(now) {
    const h = light ? 180 : 360, w = Math.max(1, Math.round(h * innerWidth / innerHeight)), s = Math.max(0, (now - landed) / 1000);
    fire.draw(w, h, { t: 40 + (now - start) / 1000 % 3600, nine: +purple, spot: spot(), beam: [0, 0], boom: s, gust: Math.min(1, s * 5) * Math.exp(-s / 2.2) });
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - drawn < (light ? 48 : 31) || covered()) return;
    drawn = now; flames(now);
  }
  function still() { hearth(); if (fire && !raf) flames(start); }
  function stop() {
    cancelAnimationFrame(raf); raf = 0; clearInterval(turn);
    if (room) room.end(); if (fire) fire.end();
    room = fire = null;
    if (box) box.remove(); box = null;
    document.querySelectorAll("#haardsay").forEach(e => e.remove());
    queue = []; busy = false; shown = ""; known = null; seen = null; names = null;
    document.body.classList.remove("haard", "haardvol", "haardsok");
  }
  addEventListener("resize", () => { if (box) { still(); hang(); } });

  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  /** A knitted stocking, three kinds, with a first name on its cuff. */
  function sock(name, i) {
    const k = i % 3, [wool, toe] = [["#b3202a", "#f3ead9"], ["#1f6b45", "#c9333a"], ["#efe4cf", "#b3202a"]][k];
    const word = [...String(name || "").trim().split(/\s+/)[0]], text = word.length > 9 ? word.slice(0, 8).join("") + "…" : word.join("");
    const knit = k === 0 ? `<g fill="${toe}">${[36, 50].map(y => `<path d="M14 ${y}h34v3.2H14zM14 ${y + 5.4}h34v1.4H14z"/>`).join("")}</g>`
      : k === 1 ? `<g fill="none" stroke="#f3ead9" stroke-width="2.2"><path d="M13 40l5.5-5 5.5 5 5.5-5 5.5 5 5.5-5 5.5 5"/><path d="M13 54l5.5-5 5.5 5 5.5-5 5.5 5 5.5-5 5.5 5"/></g>`
      : `<g fill="${toe}">${[[20, 36], [31, 36], [42, 36], [25.5, 46], [36.5, 46], [20, 56], [31, 56], [42, 56]].map(([x, y]) => `<path d="M${x} ${y - 3}l2.6 3-2.6 3-2.6-3z"/>`).join("")}</g>`;
    return `<svg viewBox="0 0 66 98"><defs><clipPath id="sok${i}"><path d="M15 18v40c0 8-2 11-2 18 0 12 10 17 20 15l17-4c10-3 12-15 4-20-5-3-7-7-7-13V18z"/></clipPath>
      <linearGradient id="sokl${i}" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient></defs>
      <path d="M46 8C43-1 52-2 50 8" fill="none" stroke="${toe}" stroke-width="2"/>
      <g clip-path="url(#sok${i})"><path d="M0 0h66v98H0z" fill="${wool}"/>${knit}<circle cx="12" cy="81" r="13" fill="${toe}"/><circle cx="60" cy="76" r="14" fill="${toe}"/>
        <path d="M0 0h66v98H0z" fill="url(#sokl${i})"/><path d="M12 62h50v36H12z" fill="#ff8a2a" opacity=".13"/></g>
      <rect x="6" y="6" width="50" height="19" rx="8.5" fill="#fbf6ec"/><path d="M8 20c8 4 38 4 46 0-1 4-4 5-8 5H15c-4 0-6-1-7-5z" fill="#c9b79a" opacity=".55"/>
      ${text ? `<text x="31" y="15.6" text-anchor="middle" dominant-baseline="central" font-size="${Math.min(14, 74 / Math.max(1, [...text].length)).toFixed(1)}">${esc(text)}</text>` : ""}</svg>`;
  }
  /** Hangs the stockings: as many as fit, the rest takes turns. A new guest's one drops into place. */
  function hang() {
    if (!box) return;
    let row = box.querySelector(".sokken");
    if (!names || !beam()[1]) { if (row) row.remove(); shown = ""; return; }
    if (!row) { row = document.createElement("div"); row.className = "sokken"; box.append(row); }
    const fit = full ? (wide() ? 8 : 4) : innerWidth / innerHeight > 1.6 ? 6 : 4, pages = Math.max(1, Math.ceil(names.length / fit));
    const fresh = known ? names.filter(n => !known.includes(n)) : [];
    if (fresh.length) page = Math.floor(names.lastIndexOf(fresh[fresh.length - 1]) / fit);   // show the newcomer right away
    known = names.slice(); page %= pages;
    const now = names.slice(page * fit, page * fit + fit);
    while (now.length < 3) now.push("");   // never one lonely stocking
    const key = JSON.stringify([page, now, full]);
    if (key === shown) return;
    const first = !shown, flip = !first && JSON.parse(shown)[0] !== page && !fresh.length; shown = key;
    const put = () => {
      row.innerHTML = now.map((n, i) => `<i class="${n && fresh.includes(n) ? "nieuw" : ""}" style="--i:${i}">${sock(n, page * fit + i)}</i>`).join("");
      row.classList.remove("weg");
    };
    if (flip) { row.classList.add("weg"); setTimeout(put, 600); } else put();
  }

  /** A guest threw a log: it falls in, the sparks fly and the fire flares up, with the name. One after the other. */
  function next() {
    if (busy || !box || !queue.length) return;
    const name = queue.shift();
    if (covered()) { next(); return; }
    busy = true;
    const [x, z] = spot(), H = innerHeight, size = H * 0.3 * z, to = H * (1 - 0.17 * z) - size * 0.2;
    const say = document.createElement("div");
    say.id = "haardsay"; say.className = "glass"; say.innerHTML = `<b>${esc(name)}</b> gooit hout op het vuur`;
    say.style.left = x * 100 + "%"; say.style.top = H * (1 - (!wide() ? 0.56 : full ? 0.5 : 0.375) * z) + "px";
    document.getElementById("shade").after(say);
    const land = () => { landed = performance.now(); if (typeof Sound !== "undefined") Sound.log(); };
    if (!calm()) {
      const log = document.createElement("div");
      log.className = "blok"; log.style.cssText = `left:${x * 100}%;width:${size}px;margin-left:${-size / 2}px`;
      log.innerHTML = `<svg viewBox="0 0 120 40"><defs><linearGradient id="blok" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b371f"/><stop offset=".4" stop-color="#7d4e2b"/><stop offset="1" stop-color="#2c170b"/></linearGradient></defs>
        <path d="M14 5q46-5 92 0v30q-46 5-92 0z" fill="url(#blok)"/><path d="M18 12q30-3 52 0t34-1M22 19q26 3 44 0t38 1M18 27q34-2 50 1t36-1" fill="none" stroke="#24120a" stroke-width="1.6" opacity=".75"/>
        <ellipse cx="106" cy="20" rx="8" ry="15" fill="#d2a06a"/><g fill="none" stroke="#8c5a30" stroke-width="1.3"><ellipse cx="106" cy="20" rx="5.4" ry="10.5"/><ellipse cx="106" cy="20" rx="2.8" ry="5.6"/></g><ellipse cx="106" cy="20" rx="8" ry="15" fill="none" stroke="#3a2010" stroke-width="1.6"/></svg>`;
      box.append(log);
      log.animate([{ transform: `translateY(${-size}px) rotate(-38deg)` }, { transform: `translateY(${to}px) rotate(9deg)` }], { duration: 760, easing: "cubic-bezier(.45, 0, .9, .6)", fill: "forwards" }).onfinish = () => {
        land();
        log.animate([{ opacity: 1, transform: `translateY(${to}px) rotate(9deg)` }, { opacity: 0, transform: `translateY(${to + size * 0.12}px) rotate(4deg)` }], { duration: 1500, easing: "ease-in", fill: "forwards" }).onfinish = () => log.remove();
      };
    } else land();
    setTimeout(() => { say.classList.add("weg"); setTimeout(() => say.remove(), 500); busy = false; next(); }, queue.length ? 2200 : 4200);
  }
  function logs(e) {
    if (!e) { seen = null; return; }
    if (seen !== null && e.n > seen) queue.push(...e.items.filter(([n]) => n > seen).map(([, name]) => name));
    seen = e.n;
    next();
  }

  /** f: what the Hub says about the fire, or null (off); nine: the 999-stand, purple flames. Called with every answer of the Hub. */
  function set(f, nine) {
    const lite = document.body.classList.contains("lite");
    if (!f) { if (box) stop(); return; }
    const was = JSON.stringify([purple, full, !!names]);
    if (!box || lite !== light) {
      stop();
      light = lite; start = performance.now();
      box = document.createElement("div"); box.id = "haard"; box.setAttribute("aria-hidden", "true");
      const a = document.createElement("canvas"), b = document.createElement("canvas");
      box.append(a, b); document.getElementById("shade").before(box);
      document.body.classList.add("haard");
      room = painter(a, ROOM, 5, 0, 0); fire = painter(b, FLAMES, light ? 3 : 4, light ? 6 : 16, light ? 12 : 30);
      turn = setInterval(() => { if (names && !covered()) { page++; hang(); } }, 14000);
    }
    purple = !!nine; full = !!f.full; names = f.socks || null;
    document.body.classList.toggle("haardvol", full); document.body.classList.toggle("haardsok", !!beam()[1]);
    if (!raf || was !== JSON.stringify([purple, full, !!names])) still();
    if (fire && !raf && !calm()) raf = requestAnimationFrame(tick);
    hang(); logs(f.logs);
  }
  return { set };
})();
