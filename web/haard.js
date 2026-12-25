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
    const u = n => gl.getUniformLocation(pr, n), us = u("size"), un = Object.fromEntries(["t", "nine", "gust", "boom", "real"].map(n => [n, u(n)])), uv = { spot: u("spot"), beam: u("beam") };
    const film = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, film);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return {
      /** The frame the video is at. False: it can't be read. */
      show(video) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); return !gl.getError(); },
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

  /** The video of the flames (flames.js), going round without sound. */
  let film = null, filmAt = -1, filmOk = false, filmUrl = "";
  function roll() {
    if (typeof FLAMES_MP4 === "undefined") return;
    if (!filmUrl) filmUrl = URL.createObjectURL(new Blob([Uint8Array.from(atob(FLAMES_MP4), c => c.charCodeAt(0))], { type: "video/mp4" }));
    film = document.createElement("video");
    Object.assign(film, { muted: true, loop: true, playsInline: true, src: filmUrl });
    film.setAttribute("muted", ""); film.setAttribute("playsinline", "");
    film.style.cssText = "position:absolute;width:2px;height:2px;opacity:.01;pointer-events:none";   // Safari only plays what is on the page
    box.append(film); filmAt = -1; filmOk = false;
    if (calm()) film.addEventListener("loadeddata", () => still(), { once: true });
    else film.play().catch(() => { /* not allowed or not possible: the drawn flames */ });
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
    if (film && film.readyState >= 2 && film.currentTime !== filmAt) {
      filmAt = film.currentTime;
      try { filmOk = fire.show(film); } catch { filmOk = false; }
      if (!filmOk) { film.remove(); film = null; }
    }
    const h = filmOk ? (light ? 300 : 540) : light ? 180 : 360, w = Math.max(1, Math.round(h * innerWidth / innerHeight)), s = Math.max(0, (now - landed) / 1000);
    fire.draw(w, h, { t: 40 + (now - start) / 1000 % 3600, nine: +purple, spot: spot(), beam: [0, 0], real: +filmOk, boom: s, gust: Math.min(1, s * 5) * Math.exp(-s / 2.2) });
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
    room = fire = null; film = null; filmOk = false;
    if (box) box.remove(); box = null;
    document.querySelectorAll("#haardsay").forEach(e => e.remove());
    queue = []; busy = false; shown = ""; known = null; seen = null; names = null;
    document.body.classList.remove("haard", "haardvol", "haardsok");
  }
  addEventListener("resize", () => { if (box) { still(); hang(); } });

  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  /** A knitted stocking with a first name on its fluffy cuff, drawn stitch by stitch, once. Three kinds. 66 by 98 units. */
  function sock(name, i) {
    const cv = document.createElement("canvas"), g = cv.getContext("2d"), K = light ? 3 : 5, kind = i % 3;
    cv.width = 78 * K; cv.height = 112 * K; g.scale(K, K); g.translate(6, 3);
    let seed = 7 + i * 131; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const RED = [168, 24, 34], CREAM = [241, 230, 208], GREEN = [26, 92, 58], [wool, trim] = [[RED, CREAM], [GREEN, CREAM], [CREAM, RED]][kind], foot = [CREAM, RED, RED][kind];
    const rgb = (c, l) => `rgb(${c.map(v => Math.max(0, Math.min(255, v * l)) | 0)})`;
    const leg = new Path2D("M14.5 17C15 32 15.6 45 14.6 56C13.6 65 11 70 11.4 78C12 89 21 95.5 32 94L51 90.6C61.5 88.6 64.5 78 57.5 71.4C52 66.6 48.6 62 48.2 54C47.8 42 48.4 30 48.8 17Z");
    // the loop it hangs from: a twisted cord
    for (const [w, c] of [[2.6, rgb(trim, .55)], [1.8, rgb(trim, .95)]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(46, 11); g.bezierCurveTo(42, -3, 54, -4, 50, 11); g.stroke(); }
    g.save(); g.shadowColor = "#000b"; g.shadowBlur = 5 * K; g.shadowOffsetX = 3 * K; g.shadowOffsetY = 5 * K; g.fillStyle = "#200"; g.fill(leg); g.restore();   // on the wall
    g.save(); g.clip(leg); g.fillStyle = rgb(wool, .42); g.fillRect(0, 0, 70, 100);
    const DX = 2.5, DY = 2.15;
    for (let row = 0, y = 15; y < 97; row++, y += DY) for (let col = 0, x = 8; x < 68; col++, x += DX) {
      let c = wool; const a = row - 6, m = (n, k) => ((n % k) + k) % k;
      if (Math.hypot(x - 11, (y - 82) * .95) < 13.5 || Math.hypot(x - 63, y - 78) < 14.5) c = foot;   // heel and toe
      else if (y < 62) {   // the pattern, as you knit it: stitch by stitch
        if (kind === 0 && ([4, 5, 14, 15].includes(a) || (a > 6 && a < 13 && Math.abs(m(col, 6) - 3) + Math.abs(a - 9.5) < 2.6))) c = trim;
        if (kind === 1 && [2, 3, 9, 10].some(b => a === b + Math.abs(m(col, 6) - 3))) c = trim;
        if (kind === 1 && (a === 7 && m(col, 6) === 0 || a === 15 && m(col, 2) === 0)) c = trim;
        if (kind === 2 && ((a === 1 || a === 15) && m(col, 2) || Math.abs(Math.abs(m(col, 8) - 4) - Math.abs(a - 8)) < .6 && Math.abs(a - 8) < 4 || a === 8 && m(col, 8) === 0)) c = trim;
      }
      const l = .86 + rnd() * .2;
      for (const d of [-1, 1]) {   // one stitch: two strands of wool leaning on each other
        const sx = x + d * DX * .24, sy = y;
        g.save(); g.translate(sx, sy); g.rotate(d * .5);
        g.fillStyle = rgb(c, l * (d < 0 ? 1 : .86)); g.beginPath(); g.ellipse(0, 0, DX * .3, DY * .74, 0, 0, 6.28); g.fill();
        if (!light) { g.fillStyle = "rgba(255,255,255,.13)"; g.beginPath(); g.ellipse(-.18, -.3, DX * .1, DY * .42, 0, 0, 6.28); g.fill(); }
        g.restore();
      }
    }
    const shade = (x0, y0, x1, y1, stops) => { const l = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => l.addColorStop(o, c)); g.fillStyle = l; g.fillRect(0, 0, 70, 100); };
    shade(12, 0, 52, 6, [[0, "rgba(0,0,0,.5)"], [.2, "rgba(0,0,0,.08)"], [.38, "rgba(255,240,220,.14)"], [.62, "rgba(0,0,0,.1)"], [1, "rgba(0,0,0,.55)"]]);   // it is round
    shade(0, 15, 0, 34, [[0, "rgba(0,0,0,.6)"], [1, "rgba(0,0,0,0)"]]);   // under the cuff
    g.lineCap = "round"; g.filter = "blur(" + .9 * K + "px)";
    for (const [w, c, d] of [[3, "rgba(0,0,0,.42)", 0], [1.5, "rgba(255,235,210,.2)", -2.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(50, 58 + d); g.quadraticCurveTo(38, 66 + d, 25, 63 + d); g.moveTo(53, 66 + d); g.quadraticCurveTo(42, 73 + d, 31, 70 + d); g.stroke(); }   // folds at the ankle
    g.filter = "none";
    const under = g.createLinearGradient(0, 98, 0, 52); under.addColorStop(0, purple ? "rgba(150,80,255,.5)" : "rgba(255,120,30,.5)"); under.addColorStop(1, "rgba(255,120,30,0)");
    g.globalCompositeOperation = "soft-light"; g.fillStyle = under; g.fillRect(0, 0, 70, 100); g.globalCompositeOperation = "lighter"; g.globalAlpha = .3; g.fillRect(0, 0, 70, 100);   // lit by the fire
    g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    // the cuff: thousands of soft hairs, the ones at the bottom in the shade
    const hairs = light ? 700 : 2200;
    g.fillStyle = "#cfc2ac"; g.beginPath(); g.roundRect ? g.roundRect(6.5, 7, 50, 17, 8) : g.rect(6.5, 7, 50, 17); g.fill();
    for (let n = 0; n < hairs; n++) {
      const x = 7 + rnd() * 49, y = 7 + 17 * Math.pow(rnd(), .85), out = Math.atan2((y - 15.5) * 2.4, x - 31.5) + (rnd() - .5) * 2, len = 1.4 + rnd() * 2.3;
      const l = 1.06 - .42 * Math.pow((y - 7) / 17, 1.8) - .2 * Math.pow(Math.abs(x - 29) / 27, 4) - rnd() * .1;
      g.strokeStyle = rgb([253, 247, 236], l); g.lineWidth = .32 + rnd() * .4;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(out) * len * .6, y + Math.sin(out) * len * .6, x + Math.cos(out + .4) * len, y + Math.sin(out + .4) * len + .4); g.stroke();
    }
    const word = [...String(name || "").trim().split(/\s+/)[0]], text = word.length > 9 ? word.slice(0, 8).join("") + "…" : word.join("");
    if (text) {   // embroidered
      let px = 14.5; g.font = `800 ${px}px Inter, system-ui, sans-serif`; px *= Math.min(1, 45 / g.measureText(text).width);
      Object.assign(g, { font: `800 ${px}px Inter, system-ui, sans-serif`, textAlign: "center", textBaseline: "middle", lineJoin: "round" });
      g.fillStyle = "rgba(255,255,255,.8)"; g.fillText(text, 31.5, 16.5); g.fillStyle = "#5c0d15"; g.fillText(text, 31.7, 15.9); g.fillStyle = "#a01824"; g.fillText(text, 31.4, 15.6);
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
      row.replaceChildren(...now.map((n, i) => {
        const e = document.createElement("i");
        e.style.setProperty("--i", i); if (n && fresh.includes(n)) e.className = "nieuw";
        e.append(sock(n, page * fit + i));
        return e;
      }));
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
      if (fire) roll();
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
