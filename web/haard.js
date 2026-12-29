// The fireplace behind the music (Christmas, on with a switch in the dashboard): a brick hearth with logs, drawn once, and the
// flames over it, scaled up, so a tv keeps up (WebGL). The flames are real gas, calculated beforehand (tools/vuur.py) and played as
// a video of its heat (flames.js); a screen that can't play it draws simpler ones itself. Without WebGL: a still, warm glow (index.html).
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
    float gap(vec2 p) {   // 1 inside the opening of the fireplace
      return smoothstep(.603, .597, abs(p.x)) * smoothstep(.004, -.004, p.y - .665 + .13 * p.x * p.x); }
    vec2 place() { return vec2(gl_FragCoord.x - size.x * spot.x, gl_FragCoord.y) / size.y / spot.y; }
  `;
  // The hearth: a brick wall with an arched opening, sooty firebricks inside, a stone slab, and the logs. Everything has relief, lit by the fire.
  const ROOM = NOISE + `
    vec4 stick(vec2 p, vec2 a, vec2 b, float r, float id) {   // colour and how much of it
      vec2 d = b - a, n = normalize(d); float len = length(d), u = dot(p - a, n), v = dot(p - a, vec2(-n.y, n.x));
      float rr = r * (1. + .13 * (noise(vec2(u * 14., id * 9.)) - .5) + .05 * (noise(vec2(u * 60., v * 20. + id)) - .5));
      float in_ = smoothstep(.004, -.002, abs(v) - rr) * smoothstep(-.003, .003, u) * smoothstep(-.003, .003, len - u);
      float h = clamp(v / rr, -1., 1.), up = sqrt(1. - h * h);
      vec2 g = vec2(u * 38. + id * 7. + 1.5 * noise(vec2(u * 60., v * 90. + id)), v / rr * 3. + 1.8 * noise(vec2(u * 34., v * 40. + id))), k = floor(g), w = fract(g); float d1 = 9., d2 = 9.;
      for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {   // charred wood breaks up in little blocks
        vec2 o = vec2(x, y), q = o + vec2(hash(k + o), hash(k + o + 31.)) * .85 - w; float e = dot(q, q * vec2(.55, 1.));
        if (e < d1) { d2 = d1; d1 = e; } else if (e < d2) d2 = e;
      }
      float crack = smoothstep(.02 + .16 * noise(vec2(u * 25., v * 50. + id)), .0, sqrt(d2) - sqrt(d1)), bark = fbm(vec2(u * 26. + id * 5., v * 120. + 2. * noise(vec2(u * 20., id))));
      float hot = smoothstep(.66, .1, abs(u / len - .5) + .3 * (noise(vec2(u * 13., id * 3.)) - .4));   // burnt through in the middle
      vec3 wood = mix(vec3(.07, .035, .02), vec3(.34, .19, .1), bark) * (1. - .6 * crack), coal = mix(vec3(.018, .013, .012), vec3(.13, .1, .085), bark * bark * 1.5) * (1. - .7 * crack);
      vec3 c = mix(wood, coal, hot) * (.3 + 1.5 * up * (.5 + .5 * h)) * vec3(1.25, .86, .6);
      float ash = smoothstep(.5, .72, fbm(vec2(u * 34., v * 60. + id * 9.))) * smoothstep(.1, .8, h) * hot;
      c = mix(c, vec3(.5, .4, .33) * (.35 + .6 * bark), ash * .75);
      float ember = crack * hot * smoothstep(.6, .9, noise(vec2(u * 9. + id * 4., v * 22.)) + .1 * (1. - h));
      c += vec3(1., .26, .03) * ember * 1.25 + vec3(.5, .4, .12) * ember * ember * smoothstep(.55, .8, noise(vec2(u * 40., v * 60.))) + vec3(.55, .13, .02) * hot * smoothstep(-.35, -1., h) * .8;
      float end = smoothstep(1.05, .95, length(vec2((len - u - r * .3) / (r * .36), v / rr)));   // the sawn end, with its rings
      vec2 y = vec2((len - u - r * .3) / .36, v) / r; float far = length(y - vec2(.12, -.1)), turn = atan(y.y, y.x);
      float ring = .8 + .2 * sin(far * 21. + 3.5 * noise(y * 2.6 + id)) * (.5 + noise(y * 9.)), split = smoothstep(.09, .0, abs(fract(turn * .8 + id * .37 + .12 * noise(y * 5.)) - .5) * far) * smoothstep(.1, .35, far);
      vec3 sawn = mix(vec3(.5, .31, .17), vec3(.3, .16, .085), smoothstep(.2, .95, far + .2 * noise(y * 4.))) * ring * (1. - .6 * split);
      sawn = mix(sawn, vec3(.05, .03, .02), smoothstep(.8, .93, far + .1 * noise(y * 7.)));   // the bark round it
      c = mix(c, sawn * .62, end);
      return vec4(c, in_);
    }
    // Bricks of n to a height: colour, and how far they stick out
    vec4 brick(vec2 p, vec2 n, float seed) {
      p += .006 * (vec2(noise(p * 28. + seed), noise(p * 28. + 9.)) - .5);
      vec2 q = p * n; float row = floor(q.y); q.x += .5 * mod(row, 2.) + .08 * hash(vec2(row, seed));
      vec2 id = floor(q), f = fract(q), e = min(f, 1. - f) / n, k = max(.013 - e, 0.);
      float m = smoothstep(.0105, .0045, length(k) + .004 * (noise(p * 95.) - .5)), rough = fbm(p * 42. + id * 3.7), pit = smoothstep(.74, .9, noise(p * 210. + id)) * step(.5, noise(p * 30.));
      vec3 c = mix(vec3(.3, .115, .075), vec3(.56, .27, .17), hash(id + seed)) * (.62 + .75 * rough) * (hash(id + 5.) > .84 ? .5 : 1.) * (1. - .45 * pit);
      c = mix(c, vec3(.5, .42, .36), .35 * smoothstep(.55, .8, fbm(p * 13. + id)));   // old lime
      c = mix(vec3(.36, .31, .27) * (.55 + .7 * noise(p * 170.)), c, m);
      return vec4(c, m * (.009 + .004 * hash(id + 2.) + .007 * rough - .003 * pit) + (1. - m) * .003 * noise(p * 150.));
    }
    vec4 stone(vec2 p) {
      float a = fbm(p * vec2(7., 22.)), b = fbm(p * vec2(60., 130.)), j = smoothstep(.003, .007, abs(mod(p.x + .29, .58) - .29) + .002 * noise(p * 80.));
      return vec4(mix(vec3(.2, .17, .15), vec3(.42, .36, .31), a) * (.65 + .6 * b) * (.35 + .65 * j), (.005 * a + .006 * b) * j);
    }
    // What is there: the wall in front, the row of standing bricks over the opening, or the inside, seen a little from the front
    vec4 build(vec2 p, float in_) {
      if (in_ > .5) {
        float s = clamp((abs(p.x) - .43) / .17, 0., 1.), k = mix(1., 1.24, s), flo = .15 - .1 * s;
        if (p.y < flo) return stone(vec2(p.x / (1.35 - p.y * 2.), p.y * 2.4));
        vec2 q = s > 0. ? vec2(2. + s * .26 + (p.x < 0. ? 3. : 0.), .36 + (p.y - .36) / k) : p;
        return brick(q, vec2(6.6, 15.5), 4.);
      }
      if (p.y < .05) return stone(p + 3.);
      float arch = p.y - .665 + .13 * p.x * p.x;
      if (arch < .115 && abs(p.x) < .66 && arch > -.02) return brick(vec2(arch * .98 + 7., p.x * (1. - .1 * arch) + .013), vec2(8.4, 21.), 8.);
      return brick(p, vec2(4.6, 12.6), 1.);
    }
    void over(inout vec3 c, vec4 s) { c = mix(c, s.rgb, s.a); }
    void main() {
      vec2 p = place(); float in_ = gap(p), e = .0016;
      vec4 b = build(p, in_);
      vec2 g = vec2(build(p + vec2(e, 0.), in_).a, build(p + vec2(0., e), in_).a) - b.a;
      vec3 n = normalize(vec3(-g / e * .36, 1.)), c; float s = clamp((abs(p.x) - .43) / .17, 0., 1.);
      if (in_ > .5) {
        float floor_ = step(p.y, .15 - .1 * s);
        n = normalize(n + (s > 0. ? vec3(-sign(p.x) * 1.1, 0., -.35) : vec3(0.)) * (1. - floor_) + vec3(0., 1.2, 0.) * floor_);
        vec3 l = vec3(.0, .27, .17) - vec3(p * vec2(.8, 1.), .0); float d = dot(l, l);
        float soot = smoothstep(.0, .42, p.y + .2 * (fbm(p * 6.) - .5)) * smoothstep(.75, .1, abs(p.x) + .1 * noise(p * 5.));
        c = b.rgb * mix(vec3(.8), vec3(.16, .14, .135), soot * (1. - floor_));
        c *= vec3(1., .63, .36) * (max(dot(n, normalize(l)), 0.) * .36 / (.09 + d) + .05);
        float ash = floor_ * smoothstep(.62, .2, abs(p.x) + .25 * (fbm(p * vec2(9., 30.)) - .4)), grit = fbm(p * vec2(70., 110.));
        c = mix(c, vec3(.5, .37, .28) * (.25 + .8 * grit) * (.9 - .9 * abs(p.x)), ash * .8);
        float coal = smoothstep(.55, .74, fbm(p * vec2(36., 60.) + 3.)) * smoothstep(.46, .2, abs(p.x)) * floor_;
        c += vec3(1., .27, .04) * coal * 1.1;
        c *= .45 + .55 * smoothstep(.0, .05, .6 - abs(p.x)); c *= .4 + .6 * smoothstep(0., .1, .665 - .13 * p.x * p.x - p.y);   // the shade of the front
      } else {
        // In front the fire only reaches round the edge; the room itself is dim and warm
        vec2 o = vec2(max(abs(p.x) - .6, 0.), max(p.y - .6, 0.)); float d = length(o), flat_ = step(p.y, .05);
        vec3 l = normalize(vec3(-sign(p.x) * (o.x + .06) * step(.001, o.x), -(o.y + .05) * step(.001, o.y), .3)), room = normalize(vec3(-.35, .75, .7));
        c = b.rgb * (vec3(1., .62, .36) * max(dot(n, l), 0.) * (.75 * exp(-d * 5.5) + .2 * exp(-d * 1.4)) + vec3(.34, .24, .2) * max(dot(n, room), 0.) * .5);
        c += b.rgb * flat_ * vec3(1., .5, .2) * (1.5 * exp(-p.x * p.x * 3.2)) * (.6 + 26. * b.a);
        c *= 1. - .55 * flat_ * smoothstep(.034, .05, p.y) * step(.6, abs(p.x));   // where the wall stands on the slab
        c *= .75 + .25 * smoothstep(.0, .012, d);   // the worn edge of the opening
      }
      c *= 1. - .6 * smoothstep(.5, .3, abs(p.x)) * smoothstep(.05, .0, abs(p.y - .022)) * step(p.y, .05);   // under the logs
      over(c, stick(p, vec2(.47, .105), vec2(-.43, .125), .04, 1.));
      over(c, stick(p, vec2(-.34, .075), vec2(.4, .19), .036, 2.));
      over(c, stick(p, vec2(.3, .062), vec2(-.38, .2), .035, 3.));
      over(c, stick(p, vec2(-.46, .062), vec2(.44, .068), .043, 4.));
      // The mantelpiece the stockings hang from: an old beam, lit from below (beam: its lower edge and its height)
      if (beam.y > 0.) {
        vec2 r = gl_FragCoord.xy / size.y; float u = (r.y - beam.x) / beam.y, near = .95 + 1.25 * exp(-p.x * p.x * 1.1);
        c *= 1. - .6 * smoothstep(-1.5, 0., u) * step(u, 0.);
        vec2 w = vec2(r.x * 3.2, r.y * 62.); float knot = 0.;
        for (int i = 0; i < 4; i++) { vec2 o = vec2(.21 + float(i) * .47 + .13 * hash(vec2(float(i), 4.)), beam.x + beam.y * (.3 + .4 * hash(vec2(float(i), 8.)))) - r; float k = exp(-dot(o * vec2(26., 95.), o * vec2(26., 95.))); w.y += 5. * k * sign(o.y); knot = max(knot, k); }
        w.y += 2.2 * noise(vec2(r.x * 4., r.y * 9.)); float grain = fbm(w), line = smoothstep(.42, .3, fbm(vec2(w.x * .7 + 9., w.y * 1.7)));
        vec3 wood = mix(vec3(.13, .062, .032), vec3(.4, .22, .115), grain) * (1. - .7 * line) * (1. - .6 * knot * knot) * near;
        wood *= mix(1.2, .5, smoothstep(0., .8, u)) + .55 * smoothstep(.86, .93, u) * smoothstep(1., .96, u);   // worn upper edge
        wood *= .55 + .45 * smoothstep(0., .07, u);
        c = mix(c, wood * vec3(1., .74, .5), smoothstep(-.02, .02, u) * smoothstep(1.02, .98, u));
      }
      gl_FragColor = vec4(tint(c), 1.);
    }`;
  // The flames: three sheets of them behind each other, sparks, and the light that flickers on the bricks
  const FLAMES = NOISE + `
    uniform sampler2D film; uniform float real;   // real: the video is playing
    float hot(vec2 p, float wide, float high) {   // how hot it is there in the video
      vec2 q = vec2(p.x / wide + .5, 1. - ((p.y - .085) / (1. + .22 * gust) + .075) / high);
      if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 0.;
      return texture2D(film, q).r * smoothstep(0., .16, q.y) * smoothstep(0., .06, min(q.x, 1. - q.x));
    }
    vec3 burning(vec2 p) {
      float a = hot(p, 1.16, .84), b = hot(vec2(.05 - p.x, p.y - .012), 1.02, .66);   // the same fire once more behind it, mirrored and lower: no holes
      a = pow(a, .8); b = pow(b, .85) * .8;
      float h = (1. - (1. - a) * (1. - b * .75)) * (1. + .2 * gust);
      h += (hash(gl_FragCoord.xy + fract(t)) - .5) * .012 * step(.01, h);
      return vec3(smoothstep(.03, .42, h) * 1.1, .92 * pow(smoothstep(.0, .98, h), 1.2), .6 * smoothstep(.6, 1.08, h) + .05 * smoothstep(.1, .5, h));
    }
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
      if (real > .5) c = burning(p);
      else {
        c += heat(sheet(p, .42, .44, 1.7, 1.15)) * .7;
        c = max(c, heat(sheet(p + vec2(.05, 0.), .36, .37, 4.2, 1.45)) * .85);
        c = max(c, heat(sheet(p - vec2(.06, 0.), .3, .28, 8.6, 1.8)));
      }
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
      c *= 1. - .86 * smoothstep(.02, -.03, p.y - .1 + .055 * (noise(vec2(p.x * 11., t * .8)) - .3) * noise(vec2(p.x * 37., t * 1.7))) * smoothstep(.47, .455, abs(p.x)) * smoothstep(.02, .03, p.y);
      c *= mix(.0, 1., gap(p)); c += vec3(.16, .055, .014) * flick * (1. - gap(p)) * exp(-dot(p - vec2(0., .1), p - vec2(0., .1)) * 1.7);   // the bricks in front hide them
      c = tint(c); float al = clamp(max(c.r, max(c.g, c.b)), 0., 1.);
      gl_FragColor = vec4(min(c, vec3(al)), al * .92);
    }`;

  function painter(cv, frag, oct, sparks, burst, strips = 1) {
    const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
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
    const u = n => gl.getUniformLocation(pr, n), us = u("size"), un = Object.fromEntries(["t", "nine", "gust", "boom", "real"].map(n => [n, u(n)])), uv = { spot: u("spot"), beam: u("beam") };
    const film = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, film);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    let sized = false;
    return {
      /** The frame the video is at. False: it can't be read. */
      show(video) {
        if (sized) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGB, gl.UNSIGNED_BYTE, video); return true; }   // no getError here: it waits for the graphics chip, every frame
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
        return sized = !gl.getError();
      },
      draw(w, h, o) {
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, w, h); gl.uniform2f(us, w, h);
        for (const n in un) gl.uniform1f(un[n], o[n] || 0);
        for (const n in uv) gl.uniform2fv(uv[n], o[n]);
        if (strips < 2) return void gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.SCISSOR_TEST);   // a big drawing in pieces: a chip that is busy with one thing too long gets reset
        for (let i = 0; i < strips; i++) { gl.scissor(0, Math.floor(h * i / strips), w, Math.ceil(h / strips) + 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
      },
      /** One of the pieces of the drawing. */
      strip(w, h, o, i, n) {
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, w, h); gl.uniform2f(us, w, h);
        for (const k in un) gl.uniform1f(un[k], o[k] || 0);
        for (const k in uv) gl.uniform2fv(uv[k], o[k]);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.floor(h * i / n), w, Math.ceil(h / n) + 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      end() { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); },
    };
  }

  /** The video of the flames (flames.js), going round without sound. */
  let film = null, filmAt = -1, filmOk = false, filmUrl = "";
  function roll() {
    if (typeof FLAMES_MP4 === "undefined") return;
    if (!filmUrl) filmUrl = URL.createObjectURL(new Blob([Uint8Array.from(atob(FLAMES_MP4), c => c.charCodeAt(0))], { type: "video/mp4" }));
    film = document.createElement("video");
    Object.assign(film, { muted: true, loop: true, playsInline: true, src: filmUrl });
    film.setAttribute("muted", ""); film.setAttribute("playsinline", "");
    film.style.cssText = "position:absolute;width:2px;height:2px;opacity:.01;pointer-events:none";   // Safari only plays what is on the page
    if (tv || light) film.style.display = "none";   // on the page it costs a television a third of its pictures
    box.append(film); filmAt = -1; filmOk = false;
    if (calm()) film.addEventListener("loadeddata", () => still(), { once: true });
    else film.play().catch(() => { /* not allowed or not possible: the drawn flames */ });
  }
  let box = null, room = null, fire = null, raf = 0, light = null, purple = false, full = false, drawn = 0, start = 0, landed = -1e9;
  let losses = 0, last = 0, again = 0;   // how often the browser took the drawing away, and the timer that starts it again
  const tv = typeof SpotiPartyTV !== "undefined";   // a television has little memory: smaller drawings
  const easy = () => light || losses > 1;   // a screen where that keeps happening gets the lighter fire
  let names = null, known = null, page = 0, shown = "", turn = 0, seen = null, queue = [], busy = false;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, wide = () => innerWidth > innerHeight;
  // A game, the slideshow or a notice fills the screen: nothing of the fire shows, so it need not burn.
  const covered = () => document.hidden || document.body.classList.contains("quiz") || !!document.querySelector(":is(#notice, #wifibig, #ending, #pause, #slides):not([hidden])");
  // Where the fire is: beside the music it burns between the cards, by itself in the middle and bigger. A narrow screen gets a smaller one.
  const spot = () => [full || !wide() ? 0.5 : 0.43, (full ? (wide() ? 1.18 : 1.5) : 1) * Math.min(1, innerWidth / innerHeight * 0.8)];
  // The mantelpiece, in parts of the height from the bottom; index.html hangs the stockings at the same place. Standing up it only fits without the music.
  const beam = () => !names || (!full && !wide()) ? [0, 0] : full ? [0.845, 0.045] : [0.885, 0.032];

  /** A slow screen stood still for seconds while the hearth was drawn. There it is laid in rows, one between two frames: first
      small and soft, so it is there at once, then sharp. That one is kept, for the next time. */
  let laid = 0;
  const KEEP = "haard_muur";
  function bricks(cv, pen, w, h) {
    const to = room, my = ++laid, o = { nine: +purple, spot: spot(), beam: beam() }, key = JSON.stringify([1, w, h, o]);
    const show = pic => {
      const first = !to.dataset.laid; if (first) to.style.opacity = 0;
      to.width = w; to.height = h; to.getContext("2d").drawImage(pic, 0, 0, w, h); to.dataset.laid = 1;
      if (first) { void to.offsetWidth; to.style.transition = "opacity 1s"; to.style.opacity = 1; }
    };
    const lay = (W, H, n, done) => {
      const pic = document.createElement("canvas"), g = pic.getContext("2d"); pic.width = W; pic.height = H; let i = 0;
      (function row() {
        if (my !== laid || room !== to) return pen.end();
        if (cv.getContext("webgl").isContextLost()) { if (!again) retry(60000); return; }
        pen.strip(W, H, o, i, n);
        const y = Math.max(0, H - Math.floor(H * i / n) - Math.ceil(H / n) - 1), k = Math.min(H - y, Math.ceil(H / n) + 1);   // webgl counts from the bottom
        g.drawImage(cv, 0, y, W, k, 0, y, W, k);
        if (++i < n) setTimeout(row, 60); else done(pic);
      })();
    };
    const fresh = () => lay(Math.round(w / 4), Math.round(h / 4), 3, small => {
      show(small);
      lay(w, h, 40, pic => {
        pen.end(); show(pic);
        try { localStorage.setItem(KEEP, JSON.stringify([key, pic.toDataURL("image/jpeg", .85)])); } catch { /* no room: it is laid again next time */ }
      });
    });
    let kept = null; try { kept = JSON.parse(localStorage.getItem(KEEP)); } catch { /* nothing kept */ }
    if (!kept || kept[0] !== key) fresh();
    else { const im = new Image(); im.onload = () => { if (my === laid && room === to) show(im); pen.end(); }; im.onerror = fresh; im.src = kept[1]; }
    return true;
  }
  function hearth() {
    if (!room || !box) return false;
    const k = Math.min(1, (easy() || tv ? 440 : 1080) / innerHeight), w = Math.max(1, Math.round(innerWidth * k)), h = Math.max(1, Math.round(innerHeight * k));
    // Drawn on the graphics chip once and kept as an ordinary picture: that can't be taken away, and the chip only has the flames left
    const cv = document.createElement("canvas"), pen = painter(cv, ROOM, easy() || tv ? 4 : 5, 0, 0, 12);
    if (!pen) return false;
    if (easy() || tv) return bricks(cv, pen, w, h);
    pen.draw(w, h, { nine: +purple, spot: spot(), beam: beam() });
    const ok = !cv.getContext("webgl").isContextLost();
    if (ok) { room.width = w; room.height = h; room.getContext("2d").drawImage(cv, 0, 0); }
    pen.end();
    return ok;
  }
  function flames(now) {
    if (film && film.readyState >= 2 && film.currentTime !== filmAt) {
      filmAt = film.currentTime;
      try { filmOk = fire.show(film); } catch { filmOk = false; }
      if (!filmOk) { film.remove(); film = null; }
    }
    const h = filmOk ? (easy() || tv ? 210 : 540) : easy() || tv ? 180 : 360, w = Math.max(1, Math.round(h * innerWidth / innerHeight)), s = Math.max(0, (now - landed) / 1000);
    fire.draw(w, h, { t: 40 + (now - start) / 1000 % 3600, nine: +purple, spot: spot(), beam: [0, 0], real: +filmOk, boom: s, gust: Math.min(1, s * 5) * Math.exp(-s / 2.2) });
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - drawn < (easy() || tv ? 62 : 31) || covered()) return;
    drawn = now; flames(now);
  }
  /** The two canvases, the hearth and the flames over it, and the video. still() draws them. */
  function build() {
    const a = document.createElement("canvas"), b = document.createElement("canvas");
    b.addEventListener("webglcontextlost", lost);
    a.addEventListener("contextrestored", () => { if (box && room === a) hearth(); });
    box.prepend(a, b);
    room = a; fire = painter(b, FLAMES, easy() || tv ? 3 : 4, easy() || tv ? 3 : 16, easy() || tv ? 8 : 30);
    if (fire) roll(); else { b.style.visibility = "hidden"; retry(60000); }   // no flames for now, just the hearth
  }
  /** A busy graphics chip, or a computer that slept: the browser takes the drawing away and shows a white page with a broken
      picture. Hide that at once, and light the fire again a moment later. */
  function lost(e) {
    e.preventDefault();
    if (!box || e.target.parentNode !== box) return;   // we stopped it ourselves
    e.target.style.visibility = "hidden";
    if (!again) {
      const now = performance.now(); if (now - last > 600000) losses = Math.min(losses, 1); last = now;   // long ago: start quickly again
      losses++; retry(Math.min(60000, 1000 * 2 ** losses));
    }
  }
  function retry(wait) {
    clearTimeout(again);
    again = setTimeout(() => {
      again = 0;
      if (!box) return;
      cancelAnimationFrame(raf); raf = 0;
      const old = fire; room = fire = null;
      box.querySelectorAll(":scope > canvas, :scope > video").forEach(c => c.remove());
      film = null; filmOk = false; if (old) old.end();
      build(); still(); shown = ""; hang();
      if (fire && !calm()) raf = requestAnimationFrame(tick);
    }, wait);
  }
  function still() { if (!hearth() && box && !again) retry(60000); if (fire && !raf) flames(start); }
  /** The 999 on the back wall, between the hearth and the flames. */
  function neon() {
    let e = box.querySelector(".neon");
    if (!purple || !full || !room) { if (e) e.remove(); return; }
    if (!e) {
      e = document.createElementNS("http://www.w3.org/2000/svg", "svg"); e.setAttribute("class", "neon"); e.setAttribute("viewBox", "54.5 125 190.5 87");
      e.innerHTML = [-128.1, -64.1, 0].map(x => `<use href="#nine-one" transform="translate(${x})"/>`).join("");   // the shape is in index.html
    }
    if (room.nextSibling !== e) room.after(e);
  }
  /** With only the hearth on the screen, a guest's message stands above the song instead of above the lyrics, so the fire and the words stay free. */
  function shoutTo(id) {
    const m = document.getElementById("shout"), to = document.getElementById(id);
    if (m && to && m.parentNode !== to) to.prepend(m);
  }
  function stop() {
    shoutTo("lyrics");
    cancelAnimationFrame(raf); raf = 0; clearInterval(turn); clearTimeout(again); again = 0;
    if (fire) fire.end();
    room = fire = null; film = null; filmOk = false;
    if (box) box.remove(); box = null;
    document.querySelectorAll("#haardsay").forEach(e => e.remove());
    queue = []; busy = false; shown = ""; known = null; seen = null; names = null;
    document.body.classList.remove("haard", "haardvol", "haardsok");
  }
  addEventListener("resize", () => { if (box) { still(); hang(); } });

  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  // The stocking, seen as it hangs from its loop at (0, 0): the left and right end of a row of stitches, from the leg to the toe
  const ROWS = [[0, -48, 240, 177, 360], [10, -67, 325, 140, 418], [27, -117, 460, 90, 528], [36, -183, 550, 89, 563], [42, -173, 605, 92, 573], [50, -130, 652, 97, 588],
    [56, -95, 678, 102, 606], [59, -82, 698, 108, 628], [67, -40, 755, 133, 682], [70, -25, 773, 139, 704], [76, 8, 796, 133, 750], [80, 50, 807, 103, 788]];
  const HEART = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."], CROSS = [".X.X.", "XX.XX", ".....", "XX.XX", ".X.X."];
  const DEER = [".X.X........", ".XXX........", "..X.........", ".XXX........", "XXXX........", "..XX........", "..XXXXXXXX..", "..XXXXXXXXX.", "..XXXXXXXX.X", "..XX...XXX..", "..X.X..X.X..", "..X.X..X.X..", "..X..X.X..X."];
  // The two colours of wool: red, dark green, night blue, cream with red, plum, and grey
  const WOOL = [[[186, 16, 34], [246, 240, 230]], [[20, 92, 56], [246, 240, 230]], [[30, 54, 116], [246, 240, 230]], [[240, 231, 212], [182, 20, 36]], [[108, 26, 74], [246, 232, 214]], [[112, 118, 128], [248, 244, 238]]];
  /** A knitted stocking in two colours, with a first name on its ribbed cuff, drawn stitch by stitch, once. Three patterns, six colours. 66 by 98 units. */
  const made = new Map(), sort = (name, i) => [name, i % 6, purple, light].join("|");
  function sock(name, i) {
    const key = sort(name, i);
    if (!made.has(key)) { if (made.size > 40) made.clear(); made.set(key, knit(name, i)); }
    if (light || tv) { const im = new Image(), from = made.get(key); im.src = from.url ??= from.toDataURL(); return im; }   // a picture: every canvas over the fire is one more layer for the graphics chip
    const from = made.get(key), cv = document.createElement("canvas"); cv.width = from.width; cv.height = from.height; cv.getContext("2d").drawImage(from, 0, 0);
    return cv;
  }
  function knit(name, i) {
    const cv = document.createElement("canvas"), g = cv.getContext("2d"), K = light || tv ? 4 : 7, kind = i % 3, COLS = 27, U = 1 / 8.2;
    cv.width = 78 * K; cv.height = 112 * K; g.scale(K, K); g.translate(26, 4); g.scale(U, U); g.rotate(-0.17);
    let seed = 7 + i * 131; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const [MAIN, SECOND] = WOOL[i % WOOL.length], pale = MAIN[1] > 200, rgb = (c, l) => `rgb(${c.map(v => Math.max(0, Math.min(255, v * l)) | 0)})`;
    const edge = (r, k) => {   // smoothly along the rows above
      let n = 0; while (n < ROWS.length - 2 && ROWS[n + 1][0] <= r) n++;
      const a = ROWS[Math.max(0, n - 1)], b = ROWS[n], c = ROWS[n + 1], d = ROWS[Math.min(ROWS.length - 1, n + 2)], t = (r - b[0]) / (c[0] - b[0]);
      const m1 = (c[k] - a[k]) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (d[k] - b[k]) / (d[0] - b[0]) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m2;
    };
    const at = (r, w) => {   // the place of a stitch; a row sags a little in the middle
      const lx = edge(r, 1), ly = edge(r, 2), rx = edge(r, 3), ry = edge(r, 4), d = Math.hypot(rx - lx, ry - ly) || 1, bow = Math.sin(Math.PI * w) * 13;
      return [lx + (rx - lx) * w - (ry - ly) / d * bow, ly + (ry - ly) * w + (rx - lx) / d * bow];
    };
    const cuff = (u, v) => {   // the turned-over cuff: u along it, v down
      const out = Math.sin(Math.PI * v) * 7, x0 = -33 - 17 * v - out, y0 = 78 + 147 * v, x1 = 273 - 86 * v + out * .6, y1 = 245 + 110 * v;
      return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(Math.PI * u) * (v * 12 - 5)];
    };
    const line = pts => { const q = new Path2D(); pts.forEach(([x, y], n) => n ? q.lineTo(x, y) : q.moveTo(x, y)); q.closePath(); return q; };
    const steps = (n, f) => Array.from({ length: n + 1 }, (_, k) => f(k / n));
    const body = line([...steps(60, t => at(t * 80, 0)), ...steps(14, t => at(80, t)), ...steps(60, t => at(80 - t * 80, 1))]);
    const top = line([...steps(20, t => cuff(t, 0)), ...steps(8, t => cuff(1, t)), ...steps(20, t => cuff(1 - t, 1)), ...steps(8, t => cuff(0, 1 - t))]);
    // Fluff along an edge: wool is never quite smooth
    const fluff = (pts, c) => { for (const [x, y] of pts) for (let n = 0; n < 3; n++) { const a = rnd() * 6.28, l = 4 + rnd() * 6, px = x + rnd() * 6 - 3, py = y + rnd() * 6 - 3; g.strokeStyle = rgb(c, .6 + rnd() * .4); g.lineWidth = .9; g.globalAlpha = .55; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke(); } g.globalAlpha = 1; };
    // One stitch: two strands of wool leaning on each other. (ax, ay) runs along the row, (dx, dy) to the next one
    const stitch = (x, y, ax, ay, dx, dy, c, l) => {
      const wide = Math.hypot(ax, ay), high = Math.hypot(dx, dy), turn = Math.atan2(dy, dx) - Math.PI / 2;
      for (const d of [-1, 1]) {
        g.save(); g.translate(x + ax * .25 * d, y + ay * .25 * d); g.rotate(turn + d * .48);
        g.fillStyle = rgb(c, l * (d < 0 ? 1.04 : .88)); g.beginPath(); g.ellipse(0, 0, wide * .31, high * .74, 0, 0, 6.28); g.fill();
        if (!light) { g.fillStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.ellipse(-wide * .07, -high * .1, wide * .1, high * .45, 0, 0, 6.28); g.fill(); }
        g.restore();
      }
    };

    // the loop it hangs from, over a small iron hook
    g.lineCap = "butt"; g.lineJoin = "round";
    for (const [w, c] of [[19, rgb(MAIN, .5)], [15, rgb(MAIN, .88)]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-12, 100); g.lineTo(-17, 14); g.quadraticCurveTo(-1, -10, 17, 14); g.lineTo(8, 108); g.stroke(); }
    g.lineWidth = 1.6; g.strokeStyle = "rgba(20,0,4,.5)"; for (let y = 16; y < 100; y += 6) for (const x of [-16 + y * .05, 17 - y * .1]) { g.beginPath(); g.moveTo(x - 6, y - 3); g.lineTo(x, y + 2); g.lineTo(x + 6, y - 3); g.stroke(); }
    g.fillStyle = "#1b1512"; g.beginPath(); g.arc(0, 2, 9, 0, 6.28); g.fill(); g.fillStyle = "#8a6a52"; g.beginPath(); g.arc(-2.5, -.5, 3, 0, 6.28); g.fill();
    g.save(); Object.assign(g, { shadowColor: "#000c", shadowBlur: 5 * K, shadowOffsetX: 3 * K, shadowOffsetY: 5 * K, fillStyle: "#2a0207" }); g.fill(body); g.fill(top); g.restore();   // on the wall
    fluff([...steps(110, t => at(t * 80, 0)), ...steps(110, t => at(t * 80, 1)), ...steps(12, t => at(80, t))], MAIN);

    // what colour a stitch has: hearts, a white band with a star, a tree or a deer, a red heel, dots, stripes with hearts, a red toe
    const has = (m, r, c) => !!(m[r] && m[r][c] === "X"), mod = (n, k) => ((n % k) + k) % k, band = kind === 1 ? CROSS : HEART;
    const wool = (r, c) => {
      const a = Math.abs(c - 13), b = Math.abs(r - 19), hi = Math.max(a, b), lo = Math.min(a, b);
      const small = r0 => has(band, r - r0, mod(c - 13 + (band[0].length >> 1), 9));
      if (r < 2 || r === 55 || r === 56 || r === 58 || r === 67 || r === 69 || r === 70) return SECOND;
      if (r < 10) return small(kind === 1 ? 4 : 3) ? SECOND : MAIN;
      if (r < 27) {
        if (a > 9 || r < 11) return r > 12 && r < 24 && (a === 11 && mod(r, 6) === 3 || (a === 10 || a === 12) && mod(r, 6) === 2) ? MAIN : SECOND;
        const y = r - 11;
        if (kind === 0) return lo < hi && lo >= [9, 9, 1, 1, 1, 1, 2, 3][hi] && lo <= [0, 0, 1, 2, 3, 4, 4, 3][hi] ? MAIN : SECOND;
        if (kind === 1) return a <= [0, 1, 1, 2, 1, 3, 2, 4, 3, 5, 4, 6, 0, 0][y - 1] && (a === 0 || mod(a + y, 4) !== 2) ? MAIN : SECOND;
        return has(DEER, y - 1, c - 7) ? MAIN : SECOND;
      }
      if (r === 50) return mod(c, 4) === 1 ? SECOND : MAIN;
      return r >= 60 && r < 67 && small(kind === 1 ? 61 : 60) ? SECOND : MAIN;
    };
    g.save(); g.clip(body); g.fillStyle = rgb(MAIN, .4); g.fillRect(-300, 0, 700, 900);
    for (let r = 0; r < 80; r++) for (let c = 0; c < COLS; c++) {
      const w = (c + .5) / COLS, [x, y] = at(r + .5, w), [x2, y2] = at(r + 1.5, w), [x3, y3] = at(r + .5, w + 1 / COLS);
      const round = .5 + .58 * Math.pow(Math.sin(Math.PI * Math.min(.97, w * .9 + .06)), .7), fold = 1 - .34 * Math.exp(-(((r - 33) / 5) ** 2)) * Math.max(0, w - .45) * 1.8, under = r < 5 ? .55 + r * .09 : 1;
      stitch(x, y, x3 - x, y3 - y, x2 - x, y2 - y, wool(r, c), round * fold * under * (.93 + rnd() * .14));
    }
    // the light of the fire from below
    const low = g.createLinearGradient(0, 810, 0, 430); low.addColorStop(0, purple ? "rgba(150,80,255,.34)" : "rgba(255,130,40,.34)"); low.addColorStop(1, "rgba(255,120,30,0)");
    g.globalCompositeOperation = "soft-light"; g.fillStyle = low; g.fillRect(-300, 0, 700, 900); g.globalCompositeOperation = "lighter"; g.globalAlpha = .3; g.fillRect(-300, 0, 700, 900);
    g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";

    // the cuff: thick ribs, knitted lengthways
    const RIBS = 14, TIERS = 15;
    fluff([...steps(60, t => cuff(t, 0)), ...steps(24, t => cuff(1, t)), ...steps(60, t => cuff(t, 1)), ...steps(24, t => cuff(0, t))], SECOND);
    g.save(); g.lineJoin = "round"; g.strokeStyle = g.fillStyle = rgb(SECOND, .42); g.lineWidth = 9; g.stroke(top); g.fill(top);
    for (let c = 0; c < RIBS * 2; c++) for (let r = 0; r < TIERS; r++) {
      const u = (c + .5 + (c % 2 ? -.12 : .12)) / (RIBS * 2), v = (r + .5) / TIERS, [x, y] = cuff(u, v), [x2, y2] = cuff(u, v + 1 / TIERS), [x3, y3] = cuff(u + .82 / (RIBS * 2), v);
      stitch(x, y, x3 - x, y3 - y, x2 - x, y2 - y, SECOND, (c % 2 ? .92 : 1.05) * (.62 + .46 * Math.pow(Math.sin(Math.PI * (u * .84 + .06)), .7)) * (.8 + .26 * Math.sin(Math.PI * Math.min(1, v * 1.1))) * (.94 + rnd() * .12));
    }
    g.restore();
    const word = [...String(name || "").trim().split(/\s+/)[0]], text = word.length > 9 ? word.slice(0, 8).join("") + "…" : word.join("");
    if (text) {   // letters cut out of felt in the colour of the stocking, sewn on with a thread of the same colour
      const [a, b] = [cuff(.05, .5), cuff(.95, .5)], place = g.getTransform(), font = n => `900 ${n}px Inter, system-ui, sans-serif`, W = cv.width, H = cv.height;
      g.font = font(118); const px = 118 * Math.min(1, 304 / g.measureText(text).width);
      const layer = from => { const o = document.createElement("canvas"); o.width = W; o.height = H; const q = o.getContext("2d"); if (from) q.drawImage(from, 0, 0); return [o, q]; };
      const cut = (from, r) => {   // the letters, smaller by r all round
        const [o, q] = layer(from); q.globalCompositeOperation = "destination-in";
        for (let n = 0; n < 12; n++) q.drawImage(from, Math.cos(n * .5236) * r, Math.sin(n * .5236) * r);
        return o;
      };
      const paint = (o, c) => { const q = o.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, W, H); return o; };
      const [mask, m] = layer(); m.setTransform(place); m.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 4); m.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      Object.assign(m, { font: font(px), textAlign: "center", textBaseline: "middle", fillStyle: rgb(MAIN, pale ? 1.02 : .9) }); m.fillText(text, 0, 0);
      const [felt, q] = layer(mask); q.setTransform(m.getTransform()); q.globalCompositeOperation = "source-atop";
      for (let n = 0; n < (light || tv ? 1500 : 5200); n++) {   // pressed wool: short fibres every way
        const x = (rnd() * 2 - 1) * 170, y = (rnd() * 2 - 1) * 66, t = rnd() * 6.28, len = 4 + rnd() * 9;
        q.strokeStyle = rnd() < .5 ? `rgba(0,0,0,${.06 + rnd() * .14})` : `rgba(255,255,255,${.04 + rnd() * .12})`; q.lineWidth = .7 + rnd() * 1.1;
        q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(t) * len * .5 + 2, y + Math.sin(t) * len * .5, x + Math.cos(t + .6) * len, y + Math.sin(t + .6) * len); q.stroke();
      }
      q.setTransform(1, 0, 0, 1, 0, 0);
      const u = K * U * px / 100, rim = (dx, dy, c, alpha) => { const [o, e] = layer(mask); e.globalCompositeOperation = "destination-out"; e.drawImage(mask, dx * u, dy * u); q.globalAlpha = alpha; q.drawImage(paint(o, c), 0, 0); q.globalAlpha = 1; };
      rim(2, 3, "#fff", .3); rim(-2.5, -4, "#000", .42);   // it is thick: light on the upper edge, shade under the lower one
      const [thread, z] = layer(cut(mask, 4.6 * u)); z.globalCompositeOperation = "destination-out"; z.drawImage(cut(mask, 7 * u), 0, 0);
      z.lineWidth = 3.4 * u; z.strokeStyle = "#000"; z.beginPath(); for (let x = -H; x < W + H; x += 11 * u) { z.moveTo(x, 0); z.lineTo(x + H * .7, H); } z.stroke();   // from a line to stitches
      const [dent] = layer(thread); q.globalAlpha = .5; q.drawImage(paint(dent, "#000"), .8 * u, 1.4 * u); q.globalAlpha = pale ? .7 : .8; q.drawImage(paint(thread, pale ? "#c9b48e" : rgb(MAIN.map(v => v * .55 + 118), 1)), 0, 0);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); Object.assign(g, { shadowColor: "rgba(0,0,0,.7)", shadowBlur: .7 * K, shadowOffsetX: .2 * K, shadowOffsetY: .45 * K }); g.drawImage(felt, 0, 0); g.restore();
    }
    return cv;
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
    const key = JSON.stringify([page, now, full, purple]);
    if (key === shown) return;
    const first = !shown, flip = !first && JSON.parse(shown)[0] !== page && !fresh.length; shown = key;
    const put = () => {
      let late = 0;
      row.replaceChildren(...now.map((n, i) => {
        const e = document.createElement("i");
        e.style.setProperty("--i", i); if (n && fresh.includes(n)) e.className = "nieuw";
        // Knitting takes a television a moment: one at a time, so nothing stutters
        const at = page * fit + i, hangUp = () => e.append(sock(n, at));
        if (made.has(sort(n, at))) hangUp(); else setTimeout(() => { if (e.isConnected) hangUp(); }, late++ * 260);
        return e;
      }));
      row.classList.remove("weg");
    };
    if (flip) { row.classList.add("weg"); setTimeout(put, 600); } else put();
  }

  // ---- the log a guest throws: a real round of wood in three dimensions, calculated point by point (no graphics chip needed) ----
  const mix = (a, b, k) => a + (b - a) * k, step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const dice = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  /** Smooth noise; it repeats every `round` in y, so the bark closes round the log. */
  function blur(x, y, round = 4096) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = ((j % round) + round) % round, q = (p + 1) % round;
    return mix(mix(dice(i, p), dice(i + 1, p), a), mix(dice(i, q), dice(i + 1, q), a), b);
  }
  const BW = 256, BH = 192, CW = 128;
  let wood = null;
  /** The bark (colour, height, slope) and the sawn end with its rings: made once. */
  function timber() {
    if (wood) return wood;
    const high = new Float32Array(BW * BH), skin = new Uint8Array(BW * BH * 3), seed = new Float32Array(BW * BH), end = new Uint8Array(CW * CW * 3);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const u = x / BW, v = y / BH, o = y * BW + x, bend = 1.6 * blur(u * 6, v * 8, 8);
      const long = step(.04, .5, Math.abs(2 * blur(u * 7 + 3, v * 30 + bend, 30) - 1)), across = step(.0, .3, Math.abs(2 * blur(u * 30 + bend, v * 18, 18) - 1));   // deep furrows along it, cracks across
      const fine = .5 * blur(u * 60, v * 64, 64) + .5 * blur(u * 120, v * 128, 128);
      const h = high[o] = Math.min(1, long * (.45 + .55 * across) * (.72 + .45 * fine)), patch = blur(u * 5 + 9, v * 5, 5), tone = .7 + .6 * fine;
      seed[o] = blur(u * 14 + 5, v * 14, 14) * .7 + fine * .3;
      for (let c = 0; c < 3; c++) skin[o * 3 + c] = Math.min(255, mix([30, 18, 11][c], mix([116, 78, 50][c], [134, 118, 98][c], step(.45, .8, patch)), h) * tone);
    }
    for (let y = 0; y < CW; y++) for (let x = 0; x < CW; x++) {
      const X = x / CW * 2 - 1, Y = y / CW * 2 - 1, an = Math.atan2(Y + .06, X - .08), r = Math.hypot(X, Y), rr = Math.hypot(X - .08 * (1 - r), Y + .06 * (1 - r)) * (1 + .07 * blur(an * 1.3 + 8, 3) + .03 * blur(an * 4 + 20, r * 3));
      const ring = Math.pow(.5 + .5 * Math.sin(rr * 58 + 2.4 * blur(rr * 7, 1)), 2.2);
      let split = 0; for (const [at, len] of [[.5, .82], [2.3, .55], [-1.1, .7], [-2.6, .4]]) { const d = Math.abs(Math.atan2(Math.sin(an - at + .12 * (blur(r * 9, at) - .5)), Math.cos(an - at))) * r; split = Math.max(split, step(.02, .004, d) * step(len, len - .15, r)); }
      const tone = (.88 + .2 * blur(X * 40, Y * 40) + .05 * Math.sin((X * .9 + Y * .35) * 85)) * (1 - .75 * split), bark = step(.87, .92, r + .03 * blur(an * 6 + 30, 2));
      for (let c = 0; c < 3; c++) end[(y * CW + x) * 3 + c] = Math.min(255, mix(mix(mix([206, 158, 102][c], [150, 98, 54][c], ring * .75), [150, 92, 52][c], step(.5, .1, rr) * .55) * tone, [40, 25, 16][c], bark));
    }
    return wood = { high, skin, seed, end };
  }
  /** One picture of the log. yaw, tilt, roll: how it lies; light: where the fire is from here, and how strong; burn: 0 fresh .. 1 eaten by the flames. */
  function carve(g, N, { yaw, tilt, roll, light: [lx, ly, lz, power], burn, time }) {
    const { high, skin, seed, end } = timber(), img = g.createImageData(N, N), out = img.data, R = .25, unit = 2.3 / N;
    const Ax = Math.cos(yaw) * Math.cos(tilt), Ay = Math.cos(yaw) * Math.sin(tilt), Az = Math.sin(yaw), q = Math.hypot(Ax, Ay);
    const Bx = Ay / q, By = -Ax / q, Cx = -Az * By, Cy = Az * Bx, Cz = Ax * By - Ay * Bx;   // B and C stand square on the log
    const a = 1 - Az * Az, side = Math.sign(Az) || 1, char = Math.min(1, burn * 2.2), glow = purple ? [150, 70, 255] : [255, 104, 22], flame = purple ? [214, 165, 255] : [255, 200, 70], ruddy = purple ? [118, 44, 230] : [255, 92, 8], lamp = purple ? [.85, .55, 1.35] : [1.45, .82, .4];
    const meet = (X, Y, w, r) => { const b = -w * Az, d = b * b - a * (X * X + Y * Y - w * w - r * r); return d < 0 ? null : [(-b + Math.sqrt(d)) / a, d]; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const X = (i + .5 - N / 2) * unit, Y = (N / 2 - j - .5) * unit, w = X * Ax + Y * Ay;
      if (Math.abs(X * Ay - Y * Ax) > R * 1.06 * q || Math.abs(w) > q * (q + R * 1.06)) continue;
      let hit = meet(X, Y, w, R * 1.04), cr, cg, cb, nx, ny, nz, h = .5, sd = .5, al = 1, on = false;
      if (hit && Math.abs(w + hit[0] * Az) <= 1) {
        for (let pass = 0; pass < 2 && hit; pass++) {   // the bark is uneven, also at the edge
          const u = w + hit[0] * Az; if (Math.abs(u) > 1) { hit = null; break; }
          nx = X - u * Ax; ny = Y - u * Ay; nz = hit[0] - u * Az;
          const th = Math.atan2(nx * Cx + ny * Cy + nz * Cz, nx * Bx + ny * By) + roll, bx = Math.min(BW - 1, (u + 1) / 2 * BW | 0), by = ((th / 6.28319 % 1 + 1) % 1) * BH | 0, o = by * BW + bx;
          h = high[o]; sd = seed[o];
          if (!pass) { hit = meet(X, Y, w, R * (.955 + .085 * h + .03 * Math.sin(u * 3 + 1))); continue; }
          const l = Math.hypot(nx, ny, nz), du = high[by * BW + Math.min(BW - 1, bx + 1)] - high[by * BW + Math.max(0, bx - 1)], dv = high[(by + 1) % BH * BW + bx] - high[(by + BH - 1) % BH * BW + bx];
          nx /= l; ny /= l; nz /= l;
          const Tx = Ay * nz - Az * ny, Ty = Az * nx - Ax * nz, Tz = Ax * ny - Ay * nx;
          nx -= du * .7 * Ax + dv * 1.1 * Tx; ny -= du * .7 * Ay + dv * 1.1 * Ty; nz -= du * .7 * Az + dv * 1.1 * Tz;
          cr = skin[o * 3]; cg = skin[o * 3 + 1]; cb = skin[o * 3 + 2]; al = Math.min(1, hit[1] / (2 * R * a) / unit); on = true;
        }
      }
      if (!on && Math.abs(Az) > .02) {   // the sawn end that faces us
        const z = (side - w) / Az, px = X - side * Ax, py = Y - side * Ay, pz = z - side * Az, r = Math.hypot(px, py, pz) / (R * 1.03);
        if (r < 1) {
          const e1 = (px * Bx + py * By) / R, e2 = (px * Cx + py * Cy + pz * Cz) / R, c = Math.cos(roll), s = Math.sin(roll);
          const o = (Math.min(CW - 1, ((e1 * s + e2 * c) * .5 + .5) * CW | 0) * CW + Math.min(CW - 1, ((e1 * c - e2 * s) * .5 + .5) * CW | 0)) * 3;
          cr = end[o]; cg = end[o + 1]; cb = end[o + 2]; nx = side * Ax; ny = side * Ay; nz = side * Az; h = .75; sd = .35 + .5 * (1 - r) ; al = Math.min(1, (1 - r) * R / unit + .5); on = true;
        }
      }
      if (!on) continue;
      const l = Math.hypot(nx, ny, nz), fire = Math.max(0, ((nx * lx + ny * ly + nz * lz) / l + .22) / 1.22) * power, room = .26 + .24 * Math.max(0, ny / l * .5 + nz / l * .7), deep = .45 + .55 * h;
      let r = cr * (room * 1.1 + fire * lamp[0]) * deep, gr = cg * (room * .85 + fire * lamp[1]) * deep, b = cb * (room * .7 + fire * lamp[2]) * deep;
      if (burn > 0) {
        // it chars from below, embers glow in the furrows, and tongues of flame come round the front until it is gone
        const low = (.3 - Y) * .9, k = step(sd * .9, sd * .9 + .25, char * 1.25 + low * char), ember = k * Math.pow(1 - h, 3.5) * char * step(.3, .75, blur(X * 7, Y * 7 + time * .9)) * 1.1, dark = .16 + .1 * h;
        r = mix(r, r * dark + 5, k) + glow[0] * ember; gr = mix(gr, gr * dark + 4, k) + glow[1] * ember; b = mix(b, b * dark + 4, k) + glow[2] * ember;
        const sway = X + .1 * Math.sin(Y * 7 - time * 5), n = blur(sway * 7 + 40, Y * 1.5 - time * 1.9) * .6 + blur(sway * 16 + 7, Y * 3.2 - time * 3.4) * .4;   // tall narrow tongues
        const lick = step(0, .8, burn * 2.1 - .12 - (Y - X * Math.tan(tilt) + R) / (2 * R) * .95 + (n - .5) * 1.9);
        al *= 1 - step(burn > .75 ? .35 : .7, 1, lick);
        const tongue = Math.min(1, lick * 1.7), bright = step(.2, .9, lick); r = mix(r, mix(ruddy[0], flame[0], bright), tongue); gr = mix(gr, mix(ruddy[1], flame[1], bright), tongue); b = mix(b, mix(ruddy[2], flame[2], bright), tongue);
      }
      const o = (j * N + i) * 4; out[o] = r; out[o + 1] = gr; out[o + 2] = b; out[o + 3] = al * 255;
    }
    g.putImageData(img, 0, 0);
  }
  /** Throw it: from beside the screen's foot, close by and big, in an arc into the fire. It lands, bounces, settles and burns. */
  function toss(x, z, land) {
    const H = innerHeight, size = H * .36 * z, N = Math.round(Math.min(easy() || tv ? 104 : 400, size * 1.15 * Math.min(2, devicePixelRatio || 1))), from = Math.random() < .5 ? -1 : 1;
    const cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = cv.height = N; cv.className = "blok";
    cv.style.cssText = `width:${size * 1.15}px;height:${size * 1.15}px;left:${x * innerWidth - size * .575}px;top:${H * (1 - .158 * z) - size * .575}px;visibility:hidden`;
    box.append(cv);
    const FLY = .95, HOP = .24, REST = .16, BURN = 7, rest = { yaw: .42 * from + .08 * Math.random(), tilt: -.09 * from, roll: Math.random() * 6 }, t0 = performance.now();
    let down = false, last = -1;
    const go = now => {
      if (!box || !cv.isConnected) return;
      const t = (now - t0) / 1000, burnt = t - FLY - HOP - REST;
      if (burnt > BURN || (covered() && t > .1)) { cv.remove(); if (!down) land(); return; }
      requestAnimationFrame(go);
      if (t - last < (easy() || tv ? (burnt > 0 ? .16 : .045) : burnt > 0 ? .08 : 0)) return;   // lying still it needs few pictures
      last = t;
      const flick = .85 + .3 * blur(t * 7, 3);
      let dx = 0, dy = 0, big = 1, pose = { ...rest }, light = [0, -.8, .55, 1.5 * flick];
      if (t < FLY) {
        const k = Math.max(0, t / FLY), deep = mix(.42, 1, 1 - (1 - k) ** 1.5), left = 1 - k;
        big = 1 / deep;
        dx = from * H * .62 * left * z; dy = H * (.62 * left - 2.05 * k * left) * z;   // up first, then down into it
        pose = { yaw: rest.yaw + from * .75 * left, tilt: rest.tilt + from * 2.5 * left, roll: rest.roll - 5 * left };
        const far = Math.hypot(dx, dy) || 1; light = [-dx / far * .8, dy / far * .8, -.55 * left + .5 * k, 1.5 * flick * (.35 + .65 * k * k)];
      } else {
        if (!down) { down = true; land(); }
        const b = t - FLY;
        if (b < HOP) { const k = b / HOP; dy = -H * .075 * k * (1 - k) * 4 * z * .6; dx = from * H * .012 * (1 - k); pose.tilt += from * .2 * Math.sin(k * 3.1416); pose.roll += (1 - k) * -.5; }
        else if (b < HOP + REST) { const k = (b - HOP) / REST; dy = -H * .009 * k * (1 - k) * 4 * z; pose.tilt -= from * .05 * Math.sin(k * 3.1416); }
        else { dy = H * .03 * z * step(1.5, BURN, burnt); pose.roll += .12 * step(2, 4, burnt); }   // it sinks into the embers
      }
      carve(g, N, { ...pose, light, burn: Math.max(0, burnt / BURN), time: t });
      cv.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(${big.toFixed(3)})`; cv.style.visibility = "";
    };
    requestAnimationFrame(go);
  }

  /** The flame the words come out of: heat starts in the shape of the letters, rises, sways and cools, and gets the colours of fire. */
  function blaze(say) {
    const b = say.querySelector("b"), em = parseFloat(getComputedStyle(b).fontSize), wide = say.offsetWidth, tall = say.offsetHeight, side = em * .5, up = em * .9;
    const k = (easy() || tv ? 17 : 40) / em, W = Math.min(480, Math.ceil((wide + side * 2) * k)), H = Math.ceil((tall + up + em * .1) * k), cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true });
    cv.width = W; cv.height = H; cv.style.cssText = `left:${-side}px;top:${-up}px;width:${wide + side * 2}px;height:${tall + up + em * .1}px`;
    for (const line of [b, say.querySelector("em")]) {
      const css = getComputedStyle(line);
      Object.assign(g, { font: `${css.fontWeight} ${parseFloat(css.fontSize) * k}px ${css.fontFamily}`, textAlign: "center", textBaseline: "middle", fillStyle: "#fff" });
      g.fillText(line.textContent, W / 2, (up + line.offsetTop + line.offsetHeight / 2) * k, line.offsetWidth * k);
    }
    const mask = g.getImageData(0, 0, W, H).data, img = g.createImageData(W, H), out = img.data;
    let heat = new Float32Array(W * H), next = new Float32Array(W * H), last = 0, t0 = 0;
    const ramp = purple ? [[70, 12, 170], [140, 60, 255], [205, 150, 255], [255, 245, 255]] : [[190, 22, 0], [255, 84, 0], [255, 176, 28], [255, 246, 190]];
    const cool = 1.25 / (em * 1.15 * k), step1 = (easy() || tv ? 1.5 : 1.35);
    say.prepend(cv);
    const go = now => {
      if (!cv.isConnected) return;
      requestAnimationFrame(go);
      if (now - last < (easy() || tv ? 85 : 30)) return;
      last = now; t0 = t0 || now;
      const t = (now - t0) / 1000, dying = say.classList.contains("weg"), rest = step(.75, 1.7, t), chill = cool * step1 * mix(1, 3.4, rest);   // high at first, then low
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const o = y * W + x, sway = (blur(x * .16 + 9, y * .11 - t * 7) - .5) * 3.4 + (blur(x * .05, t * 1.7) - .5) * 1.2;
        const sx = Math.min(W - 2, Math.max(0, x + sway)), sy = Math.min(H - 1.01, y + step1), i = sx | 0, j = sy | 0, a = sx - i, c = sy - j, q = j * W + i, d = q + W < W * H ? W : 0;
        let v = (heat[q] * (1 - a) + heat[q + 1] * a) * (1 - c) + (heat[q + d] * (1 - a) + heat[q + d + 1] * a) * c;
        v -= chill * (.35 + 1.5 * blur(x * .2 + 50, y * .16 - t * 5));
        if (!dying && mask[o * 4 + 3] > 90) v = Math.max(v, mix(.7, .42, rest) * Math.min(1, t * 4) + .5 * blur(x * .22, y * .22 - t * 6));
        next[o] = v > 0 ? v : 0;
        const h = Math.min(.999, next[o]) * 3, n = h | 0, f = h - n, p = o * 4;
        for (let e = 0; e < 3; e++) out[p + e] = ramp[n][e] + (ramp[n + 1][e] - ramp[n][e]) * f;
        out[p + 3] = 255 * Math.min(1, next[o] * 2.6);
      }
      [heat, next] = [next, heat]; g.putImageData(img, 0, 0);
    };
    requestAnimationFrame(go);
  }

  /** A guest threw a log: it falls in, the sparks fly and the fire flares up, with the name. One after the other. */
  function next() {
    if (busy || !box || !queue.length) return;
    const name = queue.shift();
    if (covered()) { next(); return; }
    busy = true;
    const [x, z] = spot(), H = innerHeight;
    const say = document.createElement("div");
    // The words come out of a flame; then only small ones lick along the edges
    say.id = "haardsay"; say.style.setProperty("--n", Math.max(4, name.length));
    say.innerHTML = `<b><span>${esc(name)}</span></b><em><span>gooit hout op het vuur</span></em>` +
      (light || calm() ? "" : Array.from({ length: 7 }, () => `<i style="left:${(4 + Math.random() * 92).toFixed(1)}%;--d:${(Math.random() * 2.6).toFixed(2)}s;--x:${((Math.random() - .5) * 3).toFixed(2)}em"></i>`).join(""));
    say.style.left = x * 100 + "%"; say.style.top = H * (full ? 0.63 : wide() ? 0.645 : 1 - 0.535 * z) + "px";
    document.getElementById("shade").after(say);
    if (!calm()) blaze(say);
    const land = () => { landed = performance.now(); if (typeof Sound !== "undefined") Sound.log(); };
    if (!calm()) {
      toss(x, z, land);
    } else land();
    setTimeout(() => { say.classList.add("weg"); setTimeout(() => say.remove(), 1000); busy = false; next(); }, queue.length ? 2200 : 4200);
  }
  function logs(e) {
    if (!e) { seen = null; return; }
    if (seen !== null && e.n > seen) queue.push(...e.items.filter(([n]) => n > seen).map(([, name]) => name));
    seen = e.n;
    if (!wood) setTimeout(timber, 5000);   // ready before the first throw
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
      document.getElementById("shade").before(box);
      document.body.classList.add("haard");
      build();
      turn = setInterval(() => { if (names && !covered()) { page++; hang(); } }, 14000);
    }
    purple = !!nine; full = !!f.full; shoutTo(full ? "song" : "lyrics"); names = f.socks || null;
    document.body.classList.toggle("haardvol", full); document.body.classList.toggle("haardsok", !!beam()[1]);
    if (!raf || was !== JSON.stringify([purple, full, !!names])) still();
    if (fire && !raf && !calm()) raf = requestAnimationFrame(tick);
    neon(); hang(); logs(f.logs);
  }
  return { set, knit, carve };
})();
