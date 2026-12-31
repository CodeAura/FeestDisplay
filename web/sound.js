// FeestDisplay's sounds, made in code (Web Audio): no sound files; only the bangs of the fireworks are a recording (fireworks.js).
// Every moment is written once and played on a kit: soft, warm keys normally, and each decoration and the 999-stand has its own
// instruments, drums and tune. Short on purpose: the music plays from the speaker, these only mark
// a moment. The screens play them when the Hub says so (one screen, or all); the guest page only a tap under a finger.
"use strict";
const Sound = (() => {
  let ctx = null, master = null, out = null, on = false, vol = 0.4, hint = null, hintTimer = 0, theme = "", big = 0, cap = false;

  function audio() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    // iPhone: "ambient" follows the silent switch, so a muted phone stays quiet.
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) { /* older Safari */ }
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.2;
    // A soft limiter after everything: the loudest moments (a fanfare, the logo landing) never jump out over the music.
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -24; lim.knee.value = 12; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.25;
    // The volume comes after the limiter: that one makes everything about 9 dB louder by itself (its "makeup gain"),
    // and before it half the volume was not half as loud.
    out = ctx.createGain();
    out.gain.value = level();
    // "Harder dan Spotify" would push the peaks past what a speaker can play: a second limiter holds only those. Below
    // its threshold nothing changes, so its own makeup gain (1.7 dB) is taken off again.
    const top = ctx.createDynamicsCompressor(), trim = ctx.createGain();
    top.threshold.value = -3; top.knee.value = 0; top.ratio.value = 20; top.attack.value = 0.001; top.release.value = 0.1;
    trim.gain.value = 0.821;
    master.connect(lim); lim.connect(out); out.connect(top); top.connect(trim);
    last = ctx.createGain(); last.gain.value = soft;   // after both limiters, or they would lift it again
    trim.connect(last); last.connect(ctx.destination);
    // The guests' fireworks have a way of their own, always over the music: see guests()
    crowd = ctx.createGain(); crowd.gain.value = 0.2; crowdOut = ctx.createGain(); crowdOut.gain.value = 0;
    const hold = ctx.createDynamicsCompressor();
    hold.threshold.value = -24; hold.knee.value = 12; hold.ratio.value = 8; hold.attack.value = 0.003; hold.release.value = 0.25;
    crowd.connect(hold); hold.connect(crowdOut); crowdOut.connect(top);
    return ctx;
  }

  // A browser lets a page make sound only after a click or a key. Any first touch unlocks it.
  function unlock() {
    const c = audio();
    if (c && c.state === "suspended") c.resume().then(hideHint, () => {});
  }
  ["pointerdown", "keydown", "touchend"].forEach(e => addEventListener(e, unlock, { passive: true }));

  /** The Hub's setting: on or off, and how loud (Spotify's volume already in it): up to 100 stays
   *  under the music, up to 625 is over it. near: a phone in a hand. */
  function configure(o) {
    on = !!(o && o.on);
    vol = o && o.near ? 1.2 : Math.max(0, Math.min(6.25, ((o && o.vol) ?? 50) / 100)) * 0.8;
    above = Math.min(9, ((o && o.over) || 900) / 100) * 0.8;
    if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
    if (!on) hideHint();
    hearth(wantHearth);
  }
  /** New Year's Eve has its own volume, whatever the slider says: v is the level (2.8 is loud), 0 is the Hub's setting
   *  again. With most the setting counts, but never above v. */
  function loud(v, most = false) {
    if (v) warm();
    if (v === big && most === cap) return;
    big = v; cap = most;
    if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
  }
  let crowd = null, crowdOut = null, above = 7.2;
  /** What a guest sets off is heard over the music, wherever the host's slider stands. fn makes its sound at once, so for that
   *  moment it goes out through the guests' own way. */
  function guests(fn) {
    if (!on || !ready()) return;
    crowdOut.gain.setTargetAtTime(Math.max(level(), above), ctx.currentTime, 0.02);
    const usual = master;
    master = crowd;
    try { fn(); } finally { master = usual; }
  }
  let soft = 1, softTimer = 0, last = null;   // Father Christmas: see santa()
  const level = () => !big ? vol : cap ? Math.min(vol, big) : big;

  // A browser that blocks sound: a small note on the screen, once, that a click or a key turns it on.
  function showHint() {
    if (!document.body || document.body.dataset.soundHint === "seen") return;
    if (!hint) {
      hint = document.createElement("div");
      hint.id = "soundhint";
      hint.textContent = "Klik of druk op een toets voor geluid";
      document.body.append(hint);
    }
    hint.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(hideHint, 10000);
  }
  function hideHint() {
    if (hint) hint.hidden = true;
    if (ctx && ctx.state === "running" && document.body) document.body.dataset.soundHint = "seen";
  }

  function ready() {
    const c = audio();
    if (!c) return null;
    if (c.state === "suspended") { c.resume().catch(() => {}); if (c.state === "suspended") { showHint(); return null; } }
    return c;
  }

  // ---- The building blocks -----------------------------------------------------------------------------------------
  // A small room gives every sound the same space, a sine that shakes another one (FM) gives keys, bells and mallets,
  // and one long piece of noise is cut up for everything with air in it: cheap enough for a TV.
  const F = m => 440 * Math.pow(2, (m - 69) / 12);   // MIDI number to Hz (C5 = 72)
  let space = null, grain = null;
  function hall(c) {
    if (space) return space;
    const R = c.sampleRate, n = Math.ceil(R * 1.1), b = c.createBuffer(2, n, R), echo = c.createConvolver();
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const p = i / n; y += (Math.random() * 2 - 1 - y) * (0.7 - 0.5 * p); d[i] = y * Math.exp(-6 * p); } }
    echo.buffer = b; space = c.createGain(); space.connect(echo); echo.connect(master);
    return space;
  }
  function sand(c) {
    if (grain) return grain;
    const n = c.sampleRate * 2, d = (grain = c.createBuffer(1, n, c.sampleRate)).getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return grain;
  }
  /** What every voice goes through: attack (a), a while at full strength (hold, 0 to 1 of len), and out. wet: how much room. */
  function env(c, t, len, g, { a = 0.004, hold = 0, wet = 0.18, pan = 0 } = {}) {
    const at = c.currentTime + t, e = c.createGain();
    e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(g, at + a);
    if (hold) e.gain.setValueAtTime(g, at + Math.max(a, len * hold));
    e.gain.exponentialRampToValueAtTime(0.0001, at + len);
    let to = e;
    if (pan && c.createStereoPanner) { to = c.createStereoPanner(); to.pan.value = pan; e.connect(to); }
    to.connect(master);
    if (wet) { const w = c.createGain(); w.gain.value = wet; to.connect(w); w.connect(hall(c)); }
    return e;
  }
  function osc(c, to, f, t, len, type = "sine", g = 1) {
    const at = c.currentTime + t, o = c.createOscillator();
    o.type = type; o.frequency.value = f;
    if (g === 1) o.connect(to); else { const a = c.createGain(); a.gain.value = g; o.connect(a); a.connect(to); }
    o.start(at); o.stop(at + len + 0.05);
    return o;
  }
  /** FM: ratio says what it is made of (whole: warm, odd: metal), index how bright the stroke is, die how fast that goes. */
  function fm(c, f, t, len, g, ratio, index, die, o) {
    const e = env(c, t, len, g, o), at = c.currentTime + t, car = osc(c, e, f, t, len), m = c.createOscillator(), d = c.createGain();
    m.frequency.value = f * ratio; d.gain.setValueAtTime(f * ratio * index, at); d.gain.exponentialRampToValueAtTime(0.01, at + die);
    m.connect(d); d.connect(car.frequency); m.start(at); m.stop(at + len + 0.05);
    return e;
  }
  /** A plain round tone. shape: "bell" rings, "soft" fades. */
  function tone(c, f, t, len, g, shape = "bell", type = "sine") {
    const e = env(c, t, len, g, { a: 0.006, wet: shape === "bell" ? 0.2 : 0.1 });
    osc(c, e, f, t, len, type); osc(c, e, f * 2, t, len, "sine", shape === "bell" ? 0.2 : 0.1);
  }
  /** A short burst of filtered noise: a click, a tick, the skin of a drum. */
  function noise(c, t, len, g, freq, Q = 1.2) {
    const at = c.currentTime + t, s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain();
    s.buffer = sand(c); s.loop = true; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = Q;
    a.gain.setValueAtTime(g, at); a.gain.linearRampToValueAtTime(0, at + len);
    s.connect(f); f.connect(a); a.connect(master); s.start(at, Math.random() * 1.9); s.stop(at + len + 0.01);
  }
  /** Air that moves: noise whose filter goes from f0 to f1 while it crosses the room. */
  function sweep(c, t, len, g, f0, f1) {
    const at = c.currentTime + t, s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    s.buffer = sand(c); s.loop = true; f.type = "bandpass"; f.Q.value = 0.9;
    f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len);
    const top = at + len * (f1 > f0 ? 0.72 : 0.25);
    a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(g * 1.05, top); a.gain.linearRampToValueAtTime(0, at + len);
    if (p.pan) { const side = f1 > f0 ? 0.55 : -0.55; p.pan.setValueAtTime(-side, at); p.pan.linearRampToValueAtTime(side, at + len); }
    s.connect(f); f.connect(a); a.connect(p); p.connect(master); s.start(at, Math.random()); s.stop(at + len + 0.02);
  }
  /** Something heavy lands. */
  const boem = (c, t = 0, g = 1) => { thud(c, 125, 46, t, 0.5, 0.5 * g); noise(c, t, 0.09, 0.8 * g, 170); noise(c, t, 0.012, 0.35 * g, 2400); };

  // ---- The instruments ---------------------------------------------------------------------------------------------
  /** FeestDisplay's own voice: soft keys. A felt hammer on a warm, round tone with the octave under it, nothing that tinkles. */
  const keys = (c, f, t, len, g, pan = 0) => {
    const l = len + 0.4, e = env(c, t, l, g * 0.82, { a: 0.012, hold: 0.12, wet: 0.22, pan }), p = c.createBiquadFilter(), at = c.currentTime + t, m = c.createOscillator(), d = c.createGain();
    p.type = "lowpass"; p.frequency.setValueAtTime(Math.min(4200, f * 5), at); p.frequency.exponentialRampToValueAtTime(f * 1.8, at + 0.35); p.connect(e);
    const o = osc(c, p, f, t, l); osc(c, p, f * 1.003, t, l, "triangle", 0.5); osc(c, p, f / 2, t, l, "sine", 0.45);
    m.frequency.value = f; d.gain.setValueAtTime(f * 0.9, at); d.gain.exponentialRampToValueAtTime(f * 0.08, at + 0.25); m.connect(d); d.connect(o.frequency); m.start(at); m.stop(at + l);
  };
  /** Brass: the sound opens as it is blown. */
  const brass = (c, f, t, len, g) => {
    const e = env(c, t, len + 0.08, g, { a: 0.025, hold: 0.6, wet: 0.2 }), at = c.currentTime + t, l = c.createBiquadFilter();
    l.type = "lowpass"; l.Q.value = 1.5; l.frequency.setValueAtTime(f * 1.2, at); l.frequency.exponentialRampToValueAtTime(Math.min(9000, f * 5), at + 0.06); l.frequency.exponentialRampToValueAtTime(f * 2, at + len + 0.08);
    l.connect(e); osc(c, l, f * 0.997, t, len + 0.08, "sawtooth", 0.62); osc(c, l, f * 1.004, t, len + 0.08, "sawtooth", 0.62);
  };
  /** A plucked steel string (a burst of noise going round, a little duller each time), made once and played at any pitch. */
  let string = null;
  function pluck(c, f, t, len, g, pan = 0) {
    if (!string) {
      const R = c.sampleRate, N = Math.round(R / 220), n = Math.ceil(R * 2.4), d = (string = c.createBuffer(1, n, R)).getChannelData(0);
      let y = 0; for (let i = 0; i <= N; i++) { y += (Math.random() * 2 - 1 - y) * 0.55; d[i] = y; }
      for (let i = N + 1; i < n; i++) d[i] = 0.4985 * (d[i - N] + d[i - N - 1]);
      let top = 0; for (const x of d) top = Math.max(top, Math.abs(x)); for (let i = 0; i < n; i++) d[i] /= top;
      string.hz = R / (N + 0.5);
    }
    const s = c.createBufferSource(), e = env(c, t, Math.max(0.5, len + 0.7), g, { a: 0.002, hold: 0.3, wet: 0.5, pan });
    s.buffer = string; s.playbackRate.value = f / string.hz; s.connect(e); s.start(c.currentTime + t);
  }
  // Sleigh bells: eight little bells shaken together, struck once in a buffer.
  let bel = null;
  function sleigh(c, t, g = 1, n = 5) {
    if (!bel) {
      const R = c.sampleRate, d = (bel = c.createBuffer(1, Math.ceil(R * 0.4), R)).getChannelData(0);
      for (let b = 0; b < 8; b++) { const f = 2300 * Math.pow(2.3, b / 7), from = Math.floor(R * Math.random() * 0.03);
        [[1, 1, 0.09], [1.53, 0.7, 0.06], [2.24, 0.4, 0.035]].forEach(([k, a, die]) => { const w = 2 * Math.PI * f * k / R; if (w < 2.9) for (let i = from; i < d.length; i++) d[i] += Math.sin(w * (i - from)) * a * 0.09 * Math.exp((from - i) / (die * R)); }); }
      for (let i = 0, e = Math.floor(R * 0.02); i < e; i++) d[d.length - 1 - i] *= i / e;
    }
    for (let i = 0; i < n; i++) { const s = c.createBufferSource(), a = c.createGain(); s.buffer = bel; s.playbackRate.value = 0.94 + Math.random() * 0.12; a.gain.value = 0.85 * g * (i % 2 ? 0.55 : 1); s.connect(a); a.connect(master); s.start(c.currentTime + t + i * 0.09); }
  }
  const snaar = (c, t, g) => { noise(c, t, 0.13, 0.85 * g, 2300, 0.6); thud(c, 230, 150, t, 0.1, 0.2 * g); };   // a snare drum

  // ---- The kits ----------------------------------------------------------------------------------------------------
  // A kit is what a day sounds like: an instrument (v), a percussion (hit), four notes going up (up), two going down
  // (down), a tune with its first notes for a notice (motif) and a new game (call), and a scale for what guests do.
  // Every moment below is written once and played on the kit of today, so the timing fits the pictures on all of them.
  // The tunes are free of rights (a folk tune or a composer long gone) or our own.
  const DUR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], MOL = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
  const HUIS = { v: keys, hit: (c, t, g = 1) => { thud(c, 150, 62, t, 0.24, 0.32 * g); noise(c, t, 0.04, 0.3 * g, 1500, 0.7); }, up: [60, 67, 72, 76], down: [67, 60], beat: 0.15, motif: 2, call: 4, scale: DUR,
    wifi: [[60, 0, 0.12], [67, 0.17, 0.12], [74, 0.34, 0.14], [79, 0.56, 0.8]],
    tune: [[67, 0, 1], [72, 1, 1], [74, 2, 1], [76, 3, 2], [74, 5, 1], [72, 6, 1], [79, 7, 4]] };
  const JINGLE = [[88, 0, 1], [88, 1, 1], [88, 2, 2], [88, 4, 1], [88, 5, 1], [88, 6, 2], [88, 8, 1], [91, 9, 1], [84, 10, 1.5], [86, 11.5, 0.5], [88, 12, 4]];
  const DAYS = {
    // A celesta and a strap of sleigh bells; Deck the Halls (Welsh, 16th century).
    kerst: { v: (c, f, t, len, g, pan) => { const e = fm(c, f, t, len + 0.6, g, 3, 0.35, 0.2, { wet: 0.4, pan }); osc(c, e, f * 4, t, 0.3, "sine", 0.1); }, hit: sleigh, scale: DUR,
      wifi: [[84, 0, 0.16], [91, 0.17, 0.16], [88, 0.34, 0.16], [96, 0.51, 0.8]], up: [79, 84, 88, 91], down: [83, 79], beat: 0.17, motif: 5, call: 8,
      tune: [[91, 0, 1.5], [89, 1.5, 0.5], [88, 2, 1], [86, 3, 1], [84, 4, 1], [86, 5, 1], [88, 6, 1], [84, 7, 1], [86, 8, 0.5], [88, 8.5, 0.5], [89, 9, 0.5], [86, 9.5, 0.5], [88, 10, 1.5], [86, 11.5, 0.5], [84, 12, 1], [83, 13, 1], [84, 14, 3]] },
    // A warm organ of chimes, a cork and the bubbles after it; Auld Lang Syne.
    oudnieuw: { v: (c, f, t, len, g, pan) => { const e = fm(c, f, t, len + 0.4, g * 0.75, 1, 0.8, 0.3, { a: 0.012, hold: 0.2, wet: 0.35, pan }); osc(c, e, f * 1.004, t, len + 0.4, "triangle", 0.5); osc(c, e, f / 2, t, len + 0.4, "sine", 0.5); }, scale: DUR,
      hit: (c, t, g = 1) => { thud(c, 520, 170, t, 0.09, 0.5 * g); noise(c, t, 0.03, 1.1 * g, 1100); for (let i = 0; i < 7; i++) { const f = 1300 + Math.random() * 2300; fm(c, f, t + 0.08 + i * 0.045 + Math.random() * 0.03, 0.05, 0.09 * g, 1, 0.4, 0.03, { wet: 0, pan: Math.random() - 0.5 }); } },
      wifi: [[77, 0, 0.12], [84, 0.13, 0.12], [89, 0.26, 0.3], [93, 0.56, 0.9]], up: [77, 81, 84, 89], down: [77, 72], beat: 0.2, motif: 4, call: 5,
      tune: [[72, 0, 1], [77, 1, 1.5], [77, 2.5, 0.5], [77, 3, 1], [81, 4, 1], [79, 5, 1.5], [77, 6.5, 0.5], [79, 7, 1], [81, 8, 3]] },
    // A brass band with a marching drum; the Wilhelmus.
    koningsdag: { v: (c, f, t, len, g) => { brass(c, f, t, len, g * 0.72); osc(c, env(c, t, len, g * 0.35, { a: 0.02, hold: 0.5 }), f / 2, t, len, "triangle"); }, scale: DUR,
      hit: (c, t, g = 1) => { thud(c, 110, 58, t, 0.26, 0.5 * g); [0, 0.07, 0.14].forEach((x, i) => snaar(c, t + x, (i === 2 ? 0.8 : 0.4) * g)); },
      wifi: [[67, 0, 0.13], [67, 0.16, 0.13], [74, 0.32, 0.22], [79, 0.56, 0.6]], up: [67, 71, 74, 79], down: [74, 67], beat: 0.24, motif: 3, call: 6,
      tune: [[74, 0, 1], [79, 1, 1], [79, 2, 1], [81, 3, 1], [81, 4, 1], [83, 5, 3]] },
    // An accordion, a big drum and a cymbal; a tune of our own.
    carnaval: { v: (c, f, t, len, g, pan) => { const e = env(c, t, len + 0.05, g * 0.7, { a: 0.018, hold: 0.75, wet: 0.15, pan }), l = c.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = 3200; l.connect(e);
        [[0.994, 0.4, "square"], [1.006, 0.4, "square"], [2.003, 0.35, "sawtooth"]].forEach(([k, a, w]) => osc(c, l, f * k, t, len + 0.05, w, a)); }, scale: DUR,
      hit: (c, t, g = 1) => { thud(c, 120, 52, t, 0.3, 0.6 * g); noise(c, t, 0.3, 0.4 * g, 7200, 0.5); },
      wifi: [[79, 0, 0.1], [76, 0.13, 0.1], [79, 0.26, 0.1], [84, 0.42, 0.45]], up: [67, 72, 76, 79], down: [70, 64], beat: 0.15, motif: 4, call: 8,
      tune: [[67, 0, 0.5], [67, 0.5, 0.5], [72, 1, 1], [76, 2, 1], [72, 3, 1], [79, 4, 1.5], [76, 5.5, 0.5], [84, 6, 2], [79, 8, 1], [81, 9, 1], [83, 10, 1], [84, 11, 3]] },
    // A singing saw that slides into its notes, a kettledrum and the wind; In the Hall of the Mountain King (Grieg).
    halloween: { v: (c, f, t, len, g, pan) => { const l = len + 0.18, e = env(c, t, l, g, { a: 0.03, hold: 0.55, wet: 0.5, pan }), at = c.currentTime + t, o = osc(c, e, f, t, l), w = c.createOscillator(), d = c.createGain();
        o.frequency.setValueAtTime(f * 0.93, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.07); w.frequency.value = 6.2; d.gain.value = f * 0.012; w.connect(d); d.connect(o.frequency); w.start(at); w.stop(at + l);
        osc(c, e, f / 2, t, l, "triangle", 0.55); osc(c, e, f * 1.498, t, l, "sine", 0.12); }, scale: MOL,
      hit: (c, t, g = 1) => { thud(c, 98, 73, t, 0.7, 0.45 * g); sweep(c, t, 0.7, 0.3 * g, 900, 240); },
      wifi: [[62, 0, 0.28], [68, 0.3, 0.28], [65, 0.6, 0.28], [74, 0.9, 0.9]], up: [62, 65, 68, 74], down: [65, 59], beat: 0.19, motif: 5, call: 7,
      tune: [[71, 0, 0.9], [73, 1, 0.9], [74, 2, 0.9], [76, 3, 0.9], [78, 4, 0.9], [74, 5, 0.9], [78, 6, 1.8], [77, 8, 0.9], [73, 9, 0.9], [77, 10, 1.8], [76, 12, 0.9], [72, 13, 0.9], [76, 14, 1], [71, 16, 3]] },
    // A music box with a paper trumpet behind it, and a party popper; Happy Birthday (1893).
    verjaardag: { v: (c, f, t, len, g, pan) => { fm(c, f * 2, t, len + 0.45, g * 0.6, 3.5, 0.4, 0.07, { wet: 0.3, pan }); const e = env(c, t, len, g * 0.6, { a: 0.02, hold: 0.7, wet: 0.1 }), b = c.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = f * 2.4; b.Q.value = 0.8; b.connect(e); osc(c, b, f, t, len, "sawtooth"); }, scale: DUR,
      hit: (c, t, g = 1) => { noise(c, t, 0.04, 1.2 * g, 1300); thud(c, 300, 110, t, 0.12, 0.35 * g); for (let i = 0; i < 9; i++) noise(c, t + 0.06 + i * 0.035 + Math.random() * 0.02, 0.02, 0.3 * g * (1 - i / 11), 5200 + Math.random() * 2600); },
      wifi: [[72, 0, 0.12], [79, 0.15, 0.12], [76, 0.3, 0.12], [84, 0.45, 0.2], [88, 0.66, 0.6]], up: [72, 76, 79, 84], down: [72, 67], beat: 0.24, motif: 4, call: 6,
      tune: [[79, 0, 0.75], [79, 0.75, 0.25], [81, 1, 1], [79, 2, 1], [84, 3, 1], [83, 4, 2.5]] },
    // A wooden recorder with breath in it, and hooves on the roof; Zie ginds komt de stoomboot (before 1850).
    sint: { v: (c, f, t, len, g, pan) => { const l = len + 0.1, e = env(c, t, l, g * 0.7, { a: 0.03, hold: 0.7, wet: 0.3, pan }); osc(c, e, f, t, l, "triangle"); osc(c, e, f * 2, t, l, "sine", 0.22); noise(c, t, Math.min(0.12, l), g * 0.7, f * 2, 3); }, scale: DUR,
      hit: (c, t, g = 1) => [0, 0.12, 0.3, 0.42].forEach((x, i) => knock(c, t + x, (i % 2 ? 0.16 : 0.26) * g, i % 2 ? 2.1 : 1.7)),
      wifi: [[72, 0, 0.14], [76, 0.16, 0.14], [79, 0.32, 0.5]], up: [72, 76, 79, 84], down: [76, 72], beat: 0.2, motif: 4, call: 6,
      tune: [[67, 0, 1], [72, 1, 1], [72, 2, 1], [72, 3, 1], [76, 4, 2], [72, 6, 1], [76, 7, 1], [79, 8, 3]] },
    // The 999-stand: a plucked guitar in a wide room, an 808 and hats that roll, in A minor; a tune of our own.
    nine: { v: (c, f, t, len, g, pan) => { pluck(c, f, t, len, g * 1.5, pan); osc(c, env(c, t, len + 0.4, g * 0.3, { a: 0.03, wet: 0.5 }), f / 2, t, len + 0.4); }, scale: MOL,
      hit: (c, t, g = 1) => { thud(c, 165, 46, t, 0.75, 0.6 * g); [0, 0.06, 0.12, 0.24].forEach((x, i) => noise(c, t + x, 0.03, (i ? 0.22 : 0.4) * g, 8800, 0.8)); },
      wifi: [[69, 0, 0.14], [76, 0.17, 0.14], [84, 0.34, 0.14], [88, 0.51, 0.9]], up: [69, 76, 79, 84], down: [76, 69], beat: 0.3, motif: 4, call: 4,
      tune: [[69, 0, 1], [76, 0.5, 1], [84, 1, 1], [83, 1.5, 1], [65, 2, 1], [72, 2.5, 1], [81, 3, 1], [79, 3.5, 1], [69, 4, 1], [76, 4.5, 1], [84, 5, 1], [88, 5.5, 3]] },
  };
  /** Today's kit. The 999-stand goes over the decoration, as its colours do. */
  const kit = () => DAYS[document.documentElement.classList.contains("nine") || document.body && document.body.classList.contains("nine") ? "nine" : theme] || HUIS;
  /** The first n notes of a tune; returns when it is done. */
  const tune = (c, k, n = k.tune.length, t = 0, g = 0.28) => {
    k.tune.slice(0, n).forEach(([m, at, len]) => k.v(c, F(m), t + at * k.beat, len * k.beat * 0.92, g));
    return t + (k.tune[n - 1][1] + k.tune[n - 1][2]) * k.beat;
  };
  /** Note i of the four, a run of them, and the top three together, spread over the room. */
  const nt = (c, k, i, t, len, g, pan) => k.v(c, F(k.up[i]), t, len, g, pan);
  const run = (c, k, t, gap, last, g) => k.up.forEach((m, i) => k.v(c, F(m), t + i * gap, i === 3 ? last : gap * 1.4, g, i * 0.2 - 0.3));
  const chord = (c, k, t, len, g) => k.up.slice(1).forEach((m, i) => k.v(c, F(m), t + i * 0.012, len, g, i * 0.4 - 0.4));
  const roffel = (c, n, gap, g0, g1) => { for (let i = 0; i < n; i++) snaar(c, i * gap, g0 + (g1 - g0) * i / n); };

  // ---- The moments -------------------------------------------------------------------------------------------------
  const SOUNDS = {
    // A guest's tap on the phone: barely there.
    tap: c => fm(c, 1250, 0, 0.06, 0.13, 2, 0.3, 0.02, { wet: 0 }),
    // A notice; an important one, twice as present; a guest's message; the wifi that goes looking and connects.
    ding: (c, k) => { k.hit(c, 0, 0.8); const end = tune(c, k, k.motif, 0.05, 0.3); if (k === HUIS) nt(c, k, 3, end, 0.9, 0.28); },
    alert: (c, k) => { [0, 0.5].forEach(t => { boem(c, t, 0.6); k.hit(c, t, 0.6); nt(c, k, 3, t, 0.16, 0.38); nt(c, k, 1, t + 0.17, 0.26, 0.38); }); },
    swoosh: (c, k) => { sweep(c, 0, 0.4, 0.34, 380, 3000); nt(c, k, 1, 0.24, 0.1, 0.16, -0.3); nt(c, k, 3, 0.33, 0.6, 0.2, 0.3); },
    wifi: (c, k) => { k.wifi.forEach(([m, at, len], i) => k.v(c, F(m), at, len, 0.27, i * 0.25 - 0.35)); k.hit(c, k.wifi[k.wifi.length - 1][1], 0.8); },
    // The winner of the evening, bingo, the end of the evening.
    fanfare: (c, k) => { const at = k.tune[k.tune.length - 1][1] * k.beat; k.hit(c, 0, 0.7); tune(c, k); boem(c, at, 0.8); k.hit(c, at); chord(c, k, at, 1.1, 0.13); k.hit(c, at + 0.3, 0.6); },
    bingo: (c, k) => { run(c, k, 0, 0.08, 0.2, 0.26); boem(c, 0.38, 0.7); k.hit(c, 0.38); chord(c, k, 0.4, 1.1, 0.2); k.hit(c, 0.75, 0.6); },
    outro: (c, k) => { if (k !== HUIS) return SOUNDS.fanfare(c, k); [48, 55, 64].forEach((m, i) => k.v(c, F(m), i * 0.28, 1.8, 0.22, i * 0.3 - 0.3)); chord(c, k, 0.9, 2.2, 0.16); },
    // Snelle ronde: someone pressed first. A rubber stop with two notes that rub.
    buzz: c => { const e = env(c, 0, 0.42, 0.34, { a: 0.006, hold: 0.7, wet: 0.12 }), l = c.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = 1700; l.connect(e); osc(c, l, 174.6, 0, 0.42, "sawtooth", 0.8); osc(c, l, 185, 0, 0.42, "square", 0.5); boem(c, 0, 0.6); },
    go: (c, k) => { nt(c, k, 1, 0, 0.09, 0.3, -0.3); nt(c, k, 3, 0.1, 0.5, 0.34, 0.3); k.hit(c, 0.1, 0.6); },
    // The wheel: the pointer on a pin, and the stop.
    tick: c => { noise(c, 0, 0.02, 0.5, 2600, 2); thud(c, 900, 620, 0, 0.03, 0.12); },
    clack: (c, k) => { knock(c, 0, 0.3, 1.5); k.hit(c, 0.05, 0.6); nt(c, k, 2, 0.08, 0.7, 0.24); },
    radstop: (c, k) => { knock(c, 0, 0.4, 1.2); boem(c); k.hit(c, 0.05, 0.8); nt(c, k, 2, 0.06, 0.2, 0.2); nt(c, k, 3, 0.18, 0.7, 0.24); },
    special: (c, k) => { boem(c); k.hit(c, 0); run(c, k, 0.05, 0.06, 0.6, 0.24); k.hit(c, 0.4, 0.6); },
    rule: (c, k) => { nt(c, k, 3, 0, 0.14, 0.22, -0.2); nt(c, k, 2, 0.14, 0.6, 0.22, 0.2); k.hit(c, 0.14, 0.4); },
    // The games: a question, the clock's last seconds, time's up, an answer, the solution.
    question: (c, k) => { boem(c, 0, 0.7); k.hit(c, 0, 0.8); [1, 2, 3].forEach((i, n) => nt(c, k, i, 0.04 + n * 0.1, n === 2 ? 0.7 : 0.12, 0.27, n * 0.3 - 0.3)); },
    tock: c => { knock(c, 0, 0.2, 3.1); fm(c, 880, 0, 0.08, 0.16, 2, 0.4, 0.02, { wet: 0.1 }); },
    tockLast: c => { knock(c, 0, 0.26, 4); fm(c, 1175, 0, 0.14, 0.22, 2, 0.4, 0.03, { wet: 0.2 }); },
    timeup: (c, k) => { k.v(c, F(k.down[0]), 0, 0.24, 0.34); k.v(c, F(k.down[1]), 0.26, 0.6, 0.34); boem(c, 0.26, 0.6); },
    pop: c => { const f = 620 + Math.random() * 240, o = osc(c, env(c, 0, 0.09, 0.24, { a: 0.003, wet: 0.08, pan: Math.random() - 0.5 }), f, 0, 0.09), at = c.currentTime; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 2.3, at + 0.06); },
    reveal: (c, k) => { roffel(c, 9, 0.045, 0.12, 0.4); boem(c, 0.42, 0.7); k.hit(c, 0.42, 0.8); chord(c, k, 0.42, 1.1, 0.2); },
    yes: (c, k) => run(c, k, 0, 0.075, 0.7, 0.27),
    womp: c => [[233, 0, 0.3], [220, 0.3, 0.3], [207, 0.6, 0.65]].forEach(([f, t, l]) => brass(c, f, t, l, 0.24)),
    nope: c => { fm(c, 233, 0, 0.16, 0.26, 1, 0.5, 0.08, { wet: 0.05 }); fm(c, 196, 0.12, 0.3, 0.26, 1, 0.5, 0.1, { wet: 0.05 }); },
    turn: (c, k) => { run(c, k, 0, 0.09, 0.6, 0.34); },
    newgame: (c, k) => { k.hit(c, 0); const end = tune(c, k, k.call, 0.05); boem(c, end, 0.8); k.hit(c, end); chord(c, k, end, 0.9, 0.2); },
    // The scoreboard: a drum roll and a note at .76 s; someone new at the top.
    roll: (c, k) => { roffel(c, 18, 0.04, 0.08, 0.42); boem(c, 0.74, 0.8); k.hit(c, 0.74); nt(c, k, 1, 0.76, 0.9, 0.16, -0.3); nt(c, k, 3, 0.76, 0.9, 0.26, 0.2); },
    leader: (c, k) => { [0, 1, 2].forEach(i => nt(c, k, i, i * 0.07, 0.1, 0.22, i * 0.2 - 0.3)); nt(c, k, 3, 0.22, 0.12, 0.27); nt(c, k, 3, 0.38, 0.8, 0.27); k.hit(c, 0.38, 0.6); },
    // The evening: the break comes, starts and ends; the last song; a guest's request.
    soon: (c, k) => { k.hit(c, 0, 0.6); [3, 1, 2].forEach((i, n) => nt(c, k, i, 0.08 + n * 0.2, n === 2 ? 0.9 : 0.16, 0.27)); },
    pause: (c, k) => { k.hit(c, 0, 0.5); [2, 1, 0].forEach((i, n) => nt(c, k, i, n * 0.2, n === 2 ? 1.1 : 0.22, 0.25)); },
    resume: (c, k) => { k.hit(c, 0); run(c, k, 0, 0.1, 0.9, 0.26); boem(c, 0.42, 0.7); k.hit(c, 0.42, 0.8); chord(c, k, 0.45, 0.9, 0.12); },
    lastsong: (c, k) => { [1, 0, 2].forEach((i, n) => nt(c, k, i, n * 0.28, n === 2 ? 1.2 : 0.26, 0.27, n * 0.3 - 0.3)); nt(c, k, 3, 0.62, 1.1, 0.17); k.hit(c, 0.56, 0.6); },
    request: (c, k) => { run(c, k, 0, 0.09, 0.4, 0.21); nt(c, k, 2, 0.42, 0.9, 0.2, -0.2); nt(c, k, 3, 0.5, 1, 0.14, 0.3); },
    // The shows: the logo lands, a slide comes, the end. Slides, the end and the decoration only sound on a special day.
    land: (c, k) => { boem(c, 0, 1.1); sweep(c, 0.02, 0.5, 0.12, 3000, 700); run(c, k, 0.06, 0.06, 1.1, 0.17); },
    welcome: (c, k) => { if (k === HUIS) return SOUNDS.land(c, k); boem(c, 0, 1.1); k.hit(c, 0.12); k.hit(c, tune(c, k, k.call, 0.35) - 0.1, 0.7); },
    slide: c => sweep(c, 0, 0.35, 0.28, 520, 2700),
    card: (c, k) => { if (k !== HUIS) { k.hit(c, 0, 0.28); nt(c, k, 1, 0.1, 0.16, 0.16); nt(c, k, 3, 0.24, 0.5, 0.16); } },
    bye: (c, k) => { if (k !== HUIS) SOUNDS.fanfare(c, k); },
    decor: (c, k) => { if (k !== HUIS) { k.hit(c, 0); k.hit(c, tune(c, k, k.call, 0.12) - 0.1, 0.7); } },
    // The host's dashboard and the DJ. A screen that went away sounds the same every day: a warning should.
    hostreq: (c, k) => { knock(c, 0, 0.26, 2.2); knock(c, 0.13, 0.26, 2.2); nt(c, k, 1, 0.26, 0.1, 0.24); nt(c, k, 3, 0.36, 0.7, 0.28); },
    hostmsg: (c, k) => { nt(c, k, 2, 0, 0.1, 0.27); nt(c, k, 3, 0.12, 0.6, 0.27); },
    hostgone: c => { keys(c, F(72), 0, 0.2, 0.36); keys(c, F(65), 0.22, 0.2, 0.36); keys(c, F(60), 0.44, 0.7, 0.36); },
    hostdj: (c, k) => { [1, 3, 1].forEach((i, n) => nt(c, k, i, n * 0.12, n === 2 ? 0.6 : 0.09, 0.3)); knock(c, 0.24, 0.12, 2.4); },
    hostupdate: (c, k) => { sweep(c, 0, 0.5, 0.14, 500, 3000); [0, 1, 0, 2].forEach((i, n) => nt(c, k, i, n * 0.13, 0.16, 0.27)); chord(c, k, 0.56, 1.3, 0.19); },
    // The island opens, closes, and a line of news in it.
    eiland: (c, k) => { sweep(c, 0, 0.3, 0.26, 460, 2500); nt(c, k, 1, 0.05, 0.12, 0.2, -0.2); nt(c, k, 3, 0.15, 0.5, 0.23, 0.2); },
    eilanddicht: (c, k) => { nt(c, k, 2, 0, 0.08, 0.1); nt(c, k, 0, 0.09, 0.2, 0.1); },
    pil: (c, k) => { nt(c, k, 2, 0, 0.07, 0.13); nt(c, k, 1, 0.08, 0.22, 0.13); },
    // A game's title: two halves slam together and apart; a name, a card, a row, the buzzer pressed, a sleigh overtakes.
    titelin: (c, k) => { boem(c, 0, 1.1); k.hit(c, 0, 0.6); nt(c, k, 0, 0, 0.5, 0.2, -0.4); nt(c, k, 2, 0, 0.5, 0.16, 0.4); },
    titeluit: c => sweep(c, 0, 0.55, 0.42, 300, 3300),
    naam: (c, k) => { boem(c, 0, 0.9); k.hit(c, 0, 0.7); run(c, k, 0.04, 0.07, 0.8, 0.23); },
    kaart: (c, k) => { noise(c, 0, 0.05, 0.6, 900); nt(c, k, 1, 0, 0.08, 0.14); },
    rij: (c, k) => { noise(c, 0, 0.025, 0.35, 2300); nt(c, k, 0, 0, 0.07, 0.13); },
    druk: c => { thud(c, 180, 70, 0, 0.16, 0.6); noise(c, 0, 0.03, 1, 520); noise(c, 0.13, 0.03, 0.5, 1500); },
    inhaal: (c, k) => { sweep(c, 0, 0.28, 0.4, 700, 3200); sleigh(c, 0.06, 0.5, 3); nt(c, k, 1, 0.04, 0.1, 0.17, -0.3); nt(c, k, 2, 0.14, 0.35, 0.19, 0.3); },
    // The next song: air rises, the cover fills the screen, flies off and lands.
    wisselin: c => sweep(c, 0, 0.56, 0.45, 220, 3600),
    wisselvol: (c, k) => { boem(c, 0, 1.2); k.hit(c, 0.05, 0.5); nt(c, k, 0, 0.02, 0.8, 0.18, -0.4); nt(c, k, 2, 0.12, 0.8, 0.18, 0.4); },
    wisseluit: c => sweep(c, 0, 0.8, 0.34, 3000, 260),
    wisselland: (c, k) => { noise(c, 0, 0.06, 0.6, 420); thud(c, 160, 80, 0, 0.14, 0.25); nt(c, k, 3, 0.01, 0.4, 0.17); },
    // Another music source: a record scratched back and forth, and the needle that drops on it.
    scratch: c => { [[0, 0.13, 420, 2900], [0.13, 0.1, 2700, 520], [0.23, 0.09, 520, 3300], [0.32, 0.08, 3000, 700], [0.4, 0.09, 600, 3700], [0.49, 0.21, 3300, 300]].forEach(([t, l, a, b], i) => { sweep(c, t, l, 0.75, a, b); if (i % 2) noise(c, t, 0.02, 0.5, 1800); }); },
    // The reveal of a source per screen (Reveal.bronnen): one short score in C, whatever the day. Every cue lands on its picture.
    brdonker: c => { [36, 43, 48].forEach((m, i) => { const e = env(c, 0, 2.6, 0.2 - i * 0.04, { a: 0.5, hold: 0.5, wet: 0.4, pan: i * 0.3 - 0.3 }), l = c.createBiquadFilter(), at = c.currentTime; l.type = "lowpass"; l.frequency.setValueAtTime(120, at); l.frequency.exponentialRampToValueAtTime(900, at + 1.8); l.connect(e); osc(c, l, F(m) * 0.997, 0, 2.6, "sawtooth", 0.5); osc(c, l, F(m) * 1.003, 0, 2.6, "sawtooth", 0.5); }); sweep(c, 0, 0.55, 0.3, 260, 2600); },
    brwoord: c => { boem(c, 0, 1.1); [48, 55, 60].forEach((m, i) => keys(c, F(m), 0.01, 0.8, 0.2, i * 0.4 - 0.4)); },
    brwoord2: c => { boem(c, 0, 1.3); snaar(c, 0, 0.35); [53, 60, 65, 69].forEach((m, i) => keys(c, F(m), 0.01, 0.8, 0.18, i * 0.3 - 0.45)); sweep(c, 0.55, 0.6, 0.3, 300, 3200); },
    // A television set down: wood, weight, and a note that climbs from left to right.
    ...Object.fromEntries([55, 60, 64].map((m, i) => ["brtv" + i, c => { thud(c, 120, 48, 0, 0.3, 0.6); knock(c, 0, 0.35, 0.8 + i * 0.15); keys(c, F(m), 0.02, 0.35, 0.2, i * 0.6 - 0.6); }])),
    // The camera flies past, and a television comes on: a relay, a spark, and its picture opening up.
    brvlucht: c => { sweep(c, 0, 0.42, 0.55, 180, 2400); sweep(c, 0.36, 0.34, 0.4, 2400, 260); },
    braan: c => { knock(c, 0, 0.3, 2.4); noise(c, 0, 0.03, 0.7, 4200); const e = env(c, 0, 0.3, 0.16, { a: 0.004, wet: 0.25 }), at = c.currentTime, o = osc(c, e, 180, 0, 0.3, "triangle"); o.frequency.setValueAtTime(180, at); o.frequency.exponentialRampToValueAtTime(1500, at + 0.14); thud(c, 110, 44, 0.12, 0.4, 0.6); },
    // Spotify: two bars of a song, a bass and chords off the beat.
    brlied: c => { [0, 0.3, 0.6, 0.9].forEach((t, i) => { thud(c, 140, 46, t, 0.2, 0.55); noise(c, t + 0.15, 0.03, 0.3, 7600); osc(c, env(c, t, 0.24, 0.3, { a: 0.008, hold: 0.4, wet: 0 }), F([36, 36, 41, 43][i]), t, 0.24, "triangle"); }); [[0.15, [64, 67, 72]], [0.45, [64, 67, 72]], [0.75, [65, 69, 72]], [1.05, [67, 71, 74]]].forEach(([t, ms]) => ms.forEach((m, i) => keys(c, F(m), t, 0.1, 0.15, i * 0.5 - 0.5))); },
    // VirtualDJ: the record falls on the table and crackles; a stab of brass scratched under a hand (the same strokes as the picture), then it runs.
    brplaat: c => { thud(c, 130, 50, 0, 0.35, 0.75); knock(c, 0, 0.3, 0.9); [0.06, 0.11, 0.17, 0.22, 0.29, 0.33].forEach(t => noise(c, t, 0.01, 0.45, 2600 + Math.random() * 2600)); },
    brscratch: c => { let t = 0; const at = c.currentTime, e = env(c, 0, 0.72, 0.4, { a: 0.004, hold: 0.9, wet: 0.08 }), l = c.createBiquadFilter(), os = [220, 277.2, 329.6].map(f => osc(c, l, f, 0, 0.72, "sawtooth", 0.4)); l.type = "bandpass"; l.Q.value = 1.6; l.connect(e);
      [[0.13, 0.5, 2.6], [0.1, 2.2, 0.6], [0.09, 0.6, 2.9], [0.08, 2.4, 0.7], [0.09, 0.7, 3.2], [0.21, 2.8, 0.4]].forEach(([d, a, b]) => { [...os.map((o, i) => [o.frequency, [220, 277.2, 329.6][i]]), [l.frequency, 900]].forEach(([par, f]) => { par.setValueAtTime(f * a, at + t); par.exponentialRampToValueAtTime(f * b, at + t + d); }); sweep(c, t, d, 0.35, 900 * a, 900 * b); noise(c, t, 0.012, 0.45, 2100); t += d; });
      [0.76, 1.0].forEach(x => { thud(c, 150, 46, x, 0.2, 0.6); noise(c, x + 0.12, 0.03, 0.35, 7000); }); snaar(c, 1.0, 0.4); },
    // juicewrld.io: three nines, each a string, an 808 and a snare, one step down to home.
    ...Object.fromEntries([[41, 65, 72], [43, 67, 74], [45, 69, 76]].map(([b, m, h], i) => ["brnegen" + i, c => { const at = c.currentTime, len = i < 2 ? 0.34 : 1, e = env(c, 0, len, 0.4, { a: 0.004, hold: 0.3, wet: 0 }), o = osc(c, e, F(b - 12), 0, len); o.frequency.setValueAtTime(F(b) * 1.5, at); o.frequency.exponentialRampToValueAtTime(F(b - 12), at + 0.06); osc(c, e, F(b), 0, len, "triangle", 0.4); snaar(c, 0, 0.4); pluck(c, F(m), 0, len, 0.42, i * 0.5 - 0.5); pluck(c, F(h), 0.03, len, 0.34, 0.5 - i * 0.5); if (i === 2) [0.12, 0.18, 0.24, 0.3].forEach(t => noise(c, t, 0.025, 0.3, 8800)); }])),
    // All three together: the air is drawn in, everything lands on one wide chord, and then they play as one band.
    brzuig: c => { sweep(c, 0, 0.62, 0.6, 240, 5200); for (let i = 0; i < 8; i++) snaar(c, 0.08 + i * 0.066, 0.06 + i * 0.03); },
    brsamen: c => { boem(c, 0, 1.6); noise(c, 0, 0.7, 0.35, 6800, 0.5); osc(c, env(c, 0, 1.1, 0.5, { a: 0.004, hold: 0.3, wet: 0 }), F(36), 0, 1.1, "triangle"); [36, 48, 55, 60].forEach(m => brass(c, F(m), 0, 0.95, 0.3)); [60, 64, 67, 72, 76].forEach((m, i) => keys(c, F(m), 0.01 + i * 0.018, 1, 0.24, i * 0.35 - 0.7)); [72, 76, 79, 84].forEach((m, i) => pluck(c, F(m), 0.18 + i * 0.09, 0.5, 0.24, i * 0.4 - 0.6)); },
    brband: c => { [[41, [65, 69, 72]], [43, [67, 71, 74]], [48, [67, 72, 76]], [48, [72, 76, 79]]].forEach(([b, ms], i) => { const t = i * 0.46; thud(c, 150, 46, t, 0.22, 0.65); [0, 0.115, 0.23, 0.345].forEach(x => noise(c, t + x, 0.025, x === 0.23 ? 0.4 : 0.2, 7800)); if (i % 2) snaar(c, t, 0.45);
      osc(c, env(c, t, 0.4, 0.3, { a: 0.008, hold: 0.5, wet: 0 }), F(b - 12), t, 0.4, "triangle"); ms.forEach((m, n) => keys(c, F(m), t, i === 3 ? 0.9 : 0.3, 0.15, n * 0.5 - 0.5)); pluck(c, F(ms[2] + 12), t + 0.23, 0.2, 0.2, i % 2 ? 0.5 : -0.5); }); },
    // The Automodus: the games fly past in the ring, a tick for each (the same slowing down as the picture), and one is chosen.
    amrol: c => { for (let k = 0; k < 13; k++) { const t = 2.3 * (1 - Math.sqrt(1 - (k + 0.5) / 13)); noise(c, t, 0.018, 0.5, 2300 + k * 90, 2); thud(c, 520 + k * 22, 300, t, 0.05, 0.22); keys(c, F([60, 64, 67, 72][k % 4]), t, 0.09, 0.07 + k * 0.004, k % 2 ? 0.4 : -0.4); } sweep(c, 0, 1.1, 0.22, 500, 2600); },
    amland: c => { boem(c, 0, 1.1); [60, 64, 67, 72].forEach((m, i) => keys(c, F(m), 0.01 + i * 0.012, 0.8, 0.2, i * 0.4 - 0.6)); [79, 84].forEach((m, i) => pluck(c, F(m), 0.08 + i * 0.09, 0.4, 0.24, i ? 0.5 : -0.5)); },
    // The guests (Reveal.gasten): a room that fills up, five badges up the scale, chatter, and the plug pulled out of it
    gavol: c => { for (let k = 0; k < 16; k++) { const t = 0.05 * k + (k % 3) * 0.012; knock(c, t, 0.12, 0.7 + (k * 7 % 9) * 0.09); keys(c, F([55, 60, 62, 64, 67][k % 5]), t, 0.16, 0.06, (k % 7) / 3.5 - 0.9); } sweep(c, 0, 0.8, 0.2, 300, 2600); },
    ...Object.fromEntries([60, 62, 64, 67, 72].map((m, i) => ["garol" + i, c => { thud(c, 130, 46, 0, 0.26, 0.6); knock(c, 0, 0.3, 0.9 + i * 0.1); [m - 12, m, m + 7].forEach((x, j) => keys(c, F(x), 0.01, 0.5, 0.17, j * 0.4 - 0.4)); pluck(c, F(m + 12), 0.03, 0.3, 0.22, i * 0.35 - 0.7); }])),
    ...Object.fromEntries([76, 71, 79].map((m, i) => ["gapop" + i, c => { pluck(c, F(m), 0, 0.12, 0.26, i * 0.5 - 0.5); knock(c, 0, 0.16, 1.4); }])),
    gastil: c => { thud(c, 170, 34, 0, 0.5, 0.95); knock(c, 0, 0.5, 0.6); const e = env(c, 0, 0.42, 0.3, { a: 0.003, hold: 0.1, wet: 0 }), o = osc(c, e, F(64), 0, 0.42), at = c.currentTime; o.frequency.setValueAtTime(F(64), at); o.frequency.exponentialRampToValueAtTime(40, at + 0.4); },
    brweg: c => { sweep(c, 0, 0.5, 0.35, 3000, 240); thud(c, 90, 40, 0.42, 0.4, 0.5); },
    // Verrassing: Happy Birthday (1893), whole, a line at a time so a show that is stopped stops singing. On the birthday kit.
    ...Object.fromEntries([[67, 67, 69, 67, 72, 71], [67, 67, 69, 67, 74, 72], [67, 67, 79, 76, 72, 71, 69], [77, 77, 76, 72, 74, 72]].map((ms, r) => ["jarig" + r, c => {
      const k = DAYS.verjaardag, lang = ms.length === 7 ? [0.75, 0.25, 1, 1, 1, 1, 2] : [0.75, 0.25, 1, 1, 1, 2]; let t = 0;
      ms.forEach((m, i) => { k.v(c, F(m), t * 0.36, lang[i] * 0.33, 0.26, i % 2 ? 0.25 : -0.25); if (i > 1) { keys(c, F([48, 43, 48, 41][r] + (i % 2 ? 7 : 0)), t * 0.36, 0.3, 0.16); if (i === 2) thud(c, 120, 52, t * 0.36, 0.25, 0.35); } t += lang[i]; });
      if (r === 3) { const e = (t - 2) * 0.36; boem(c, e, 0.7); [60, 64, 67, 76].forEach((m, i) => keys(c, F(m), e, 1.4, 0.16, i * 0.4 - 0.6)); k.hit(c, e); } }])),
    // The other surprises, each on the instrument that suits it: the Bridal Chorus (Wagner), Pomp and Circumstance (Elgar),
    // the Cradle Song (Brahms) and Auld Lang Syne. Notes with their length in beats; all free of rights.
    ...Object.fromEntries(Object.entries({
      bruid0: ["oudnieuw", 0.36, [[72, 1.5], [77, 0.75], [77, 0.25], [77, 3]]], bruid1: ["oudnieuw", 0.36, [[72, 1.5], [79, 0.75], [76, 0.25], [77, 4]], [65, 69, 72]],
      slaag0: ["koningsdag", 0.4, [[72, 2], [71, 0.5], [72, 0.5], [74, 1], [69, 2], [67, 2]]], slaag1: ["koningsdag", 0.4, [[65, 2], [64, 0.5], [65, 0.5], [67, 1], [62, 3]], [62, 67, 71]],
      wieg0: ["kerst", 0.42, [[76, 0.5], [76, 0.5], [79, 2], [76, 0.5], [76, 0.5], [79, 2]]], wieg1: ["kerst", 0.42, [[76, 0.5], [79, 0.5], [84, 1], [83, 1], [81, 1], [81, 1], [79, 2]], [72, 76, 79]],
      vaarwel: ["oudnieuw", 0.42, [[72, 1], [77, 1.5], [77, 0.5], [77, 1], [81, 1], [79, 1.5], [77, 0.5], [79, 1], [81, 3]], [65, 69, 72]],
    }).map(([naam, [set, tel, ms, slot]]) => [naam, c => { const k = DAYS[set]; let t = 0; ms.forEach(([m, l], i) => { k.v(c, F(m), t * tel, l * tel * 0.94, 0.27, i % 2 ? 0.25 : -0.25); if (l >= 1) keys(c, F(m - 24), t * tel, 0.5, 0.12); t += l; });
      if (slot) { const e = (t - ms[ms.length - 1][1]) * tel; slot.forEach((m, i) => keys(c, F(m), e, 1.3, 0.13, i * 0.5 - 0.5)); } }])),
    // Four beats of a kick and a hat, as the record starts to play.
    djbeat: c => { [0, 1, 2, 3].forEach(i => { thud(c, 150, 46, i * 0.46, 0.22, 0.6); noise(c, i * 0.46 + 0.23, 0.035, 0.32, 6500); if (i % 2) noise(c, i * 0.46, 0.09, 0.5, 1900, 0.7); }); },
    naald: (c, k) => { thud(c, 150, 70, 0, 0.12, 0.35); [0.04, 0.11, 0.23, 0.31, 0.46].forEach(t => noise(c, t, 0.012, 0.4, 3200)); k.hit(c, 0, 0.4); chord(c, k, 0.06, 0.9, 0.13); },
    // A photo: the shutter and the picture; it leaves; a slide of the slideshow; a bar; a sheet of paper.
    foto: (c, k) => { noise(c, 0, 0.022, 1.1, 3600); noise(c, 0.07, 0.035, 0.9, 1900); thud(c, 240, 120, 0.07, 0.05, 0.25); nt(c, k, 1, 0.12, 0.1, 0.17, -0.2); nt(c, k, 2, 0.22, 0.5, 0.17, 0.2); },
    fotoweg: c => sweep(c, 0, 0.4, 0.24, 2200, 480),
    dia: c => sweep(c, 0, 0.9, 0.13, 480, 1700),
    balk: (c, k) => { sweep(c, 0, 0.3, 0.4, 480, 3800); boem(c, 0.28, 0.6); k.hit(c, 0.28, 0.5); },
    vel: c => { noise(c, 0, 0.05, 0.35, 3400, 0.6); noise(c, 0.05, 0.13, 0.5, 2300, 0.6); noise(c, 0.2, 0.06, 0.6, 520); },
    // The startup: the dot falls, writes the f, the tile lands, the screen opens; and an old part of the screen replaced.
    spval: c => { thud(c, 260, 110, 0, 0.2, 0.42); noise(c, 0, 0.03, 0.5, 1400); keys(c, F(64), 0.02, 0.15, 0.16); },
    spschrijf: c => { sweep(c, 0, 0.62, 0.3, 700, 3300); [60, 67, 72].forEach((m, i) => keys(c, F(m), i * 0.17, 0.15, 0.14, i * 0.3 - 0.3)); },
    spland: (c, k) => { boem(c, 0, 1.15); k.hit(c, 0.02, 0.5); run(c, k, 0.03, 0.05, 1, 0.19); },
    spopen: (c, k) => { sweep(c, 0, 0.58, 0.45, 250, 3600); boem(c, 0.58, 0.9); chord(c, k, 0.6, 0.8, 0.13); },
    ruil: c => { sweep(c, 0, 0.5, 0.35, 400, 3000); noise(c, 0.44, 0.07, 0.8, 340); thud(c, 170, 80, 0.44, 0.14, 0.3); },
    // The end of the evening: a number slams in, counts up (.6 s), the winner; and the record slows down for the break.
    eindcijfer: (c, k) => { boem(c); k.hit(c, 0, 0.4); },
    eindtel: (c, k) => { for (let i = 0; i < 11; i++) { const t = 0.6 * (1 - Math.sqrt(1 - i / 11)); noise(c, t, 0.015, 0.3, 2900); fm(c, 660 + i * 60, t, 0.05, 0.09, 2, 0.3, 0.02, { wet: 0.05 }); } nt(c, k, 3, 0.6, 0.5, 0.18); },
    eindwinst: (c, k) => { boem(c, 0, 1.2); k.hit(c, 0, 0.9); run(c, k, 0.03, 0.1, 0.3, 0.25); boem(c, 0.45, 0.6); chord(c, k, 0.45, 1.4, 0.19); k.hit(c, 0.45, 0.6); },
    plaatstop: (c, k) => {   // one chord on a record that is held: everything in it goes down together
      const at = c.currentTime, e = env(c, 0, 2.4, 0.3, { a: 0.01, hold: 0.5, wet: 0.2 }), l = c.createBiquadFilter();
      l.type = "lowpass"; l.frequency.setValueAtTime(3400, at); l.frequency.exponentialRampToValueAtTime(140, at + 2.3); l.connect(e);
      k.up.forEach(m => { const o = osc(c, l, F(m) / 2, 0, 2.4, "sawtooth", 0.3); o.frequency.setValueAtTime(F(m) / 2, at); o.frequency.exponentialRampToValueAtTime(F(m) / 14, at + 2.3); });
      for (let i = 0; i < 7; i++) noise(c, 0.1 + i * i * 0.05, 0.02, 0.4, 3600);
    },
  };
  // The Pakjesrace, a Christmas game: always Christmas, whatever decoration is up. Sleigh bells and the first notes at the
  // start line, a crack of the whip, hooves and bells while they run, a bell for who is in, and Jingle Bells for the winner.
  const X = { ...DAYS.kerst, tune: JINGLE, beat: 0.16 };
  SOUNDS.raceline = c => { sleigh(c, 0, 0.9, 7); tune(c, X, 6, 0.3, 0.28); };
  SOUNDS.racego = c => { noise(c, 0, 0.035, 1.8, 2900); noise(c, 0.035, 0.14, 0.7, 900); sleigh(c, 0.1, 1.1, 8); run(c, X, 0.12, 0.07, 0.7, 0.28); };
  SOUNDS.racetrot = c => { [0, 0.11, 0.3, 0.41].forEach((t, i) => { noise(c, t, 0.045, i % 2 ? 0.45 : 0.7, 560); thud(c, i % 2 ? 250 : 200, 130, t, 0.06, 0.16); }); sleigh(c, 0, 0.35, 2); sleigh(c, 0.3, 0.35, 2); };
  SOUNDS.racein = c => { X.v(c, F(96), 0, 0.7, 0.3); X.v(c, F(91), 0.1, 0.8, 0.2); sleigh(c, 0.05, 0.6, 4); };
  SOUNDS.racewin = c => { SOUNDS.fanfare(c, X); sleigh(c, 1.28, 0.5, 6); };

  /** What guests do, heard: n steps up a scale that is never out of tune, on today's instrument. */
  function trap(n, g = 0.14) { if (!on) return; const c = ready(); if (!c) return; const k = kit(); k.v(c, F(k.up[0] + k.scale[Math.min(n, k.scale.length - 1)]), 0, 0.1, g); }
  /** The pen on the paper, as long as the stroke. */
  function pen(n) { if (!on) return; const c = ready(); if (!c) return; for (let i = 0; i < Math.min(4, n); i++) noise(c, i * 0.09 + Math.random() * 0.02, 0.085, 0.2, 2500 + Math.random() * 1500, 0.8); }
  /** Play one sound by name, when sound is on here. as: on that kit ("" for the usual one), whatever is up today. */
  function play(name, as) {
    if (!on || !SOUNDS[name]) return;
    const c = ready();
    if (c) SOUNDS[name](c, as === undefined ? kit() : DAYS[as] || HUIS);
  }
  /** The decoration on the screens (decor.js): the moments then sound like that day. "" for the usual sounds. */
  function setTheme(t) { theme = t || ""; }

  /** The wheel: ticks that slow down with it over ms milliseconds (the same curve as its turn), then the stop. */
  function spin(ms, segments = 40) {
    if (!on) return;
    const c = ready();
    if (!c) return;
    // The wheel turns along cubic-bezier(.15, .7, .1, 1): fast at first, a long slow end. Ticks follow the angle.
    const bez = (p1, p2, t) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
    const at = x => {   // time (0..1) at which the wheel has turned x (0..1) of the way
      let lo = 0, hi = 1;
      for (let i = 0; i < 24; i++) {
        const m = (lo + hi) / 2;
        if (bez(.7, 1, m) < x) lo = m; else hi = m;
      }
      return bez(.15, .1, (lo + hi) / 2);
    };
    let last = -1;
    for (let k = 1; k < segments; k++) {
      const t = at(k / segments) * ms / 1000;
      if (t - last < 0.045) continue;   // too fast to hear apart: a rattle, not a buzz
      last = t;
      noise(c, t, 0.02, 0.5, 2600, 2); thud(c, 900, 620, t, 0.03, 0.1);
    }
    setTimeout(() => play("clack"), ms);
  }

  /** A number that counts up over ms: soft ticks that slow down with it (ease out), then a small stop. */
  function count(ms, steps = 14) {
    if (!on) return;
    const c = ready();
    if (!c) return;
    for (let k = 1; k <= steps; k++) {
      const t = (1 - Math.pow(1 - k / steps, 2.2)) * ms / 1000;   // close to the bar's ease-out
      fm(c, 780 + k * 45, t * 0.9, 0.05, 0.13, 2, 0.3, 0.02, { wet: 0.05 });
    }
    setTimeout(() => play("tockLast"), ms);
  }

  /** A list that comes in row by row (the top of a round): one note per row, up a scale, every gap seconds. */
  function ladder(rows, delay = 0.2, gap = 0.12) {
    if (!on || !rows) return;
    const c = ready();
    if (!c) return;
    const k = kit();
    for (let i = 0; i < Math.min(rows, 6); i++) k.v(c, F(k.up[0] + 12 + k.scale[i]), delay + i * gap, 0.16, 0.12);
  }

  /** A low thud that falls in pitch, from f0 to f1: a big drum, a shell going off. The same three times as high rides
   *  along: a tv's small speakers can't play the low part, and this is what makes the drum heard there. */
  function thud(c, f0, f1, t, len, g) {
    [[1, 1, len], [3, 0.4, len * 0.6]].forEach(([k, part, l]) => {
      const at = c.currentTime + t, o = c.createOscillator(), a = c.createGain();
      o.type = k === 1 ? "sine" : "triangle";
      o.frequency.setValueAtTime(f0 * k, at); o.frequency.exponentialRampToValueAtTime(f1 * k, at + l * 0.5);
      a.gain.setValueAtTime(0.0001, at); a.gain.exponentialRampToValueAtTime(g * part, at + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, at + l);
      o.connect(a); a.connect(master); o.start(at); o.stop(at + l + 0.05);
    });
  }
  /** Tension: air and a low string that swell and climb for len seconds, and stop dead. */
  function riser(c, len) {
    const at = c.currentTime, n = c.sampleRate, buf = c.createBuffer(1, n, n), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), o = c.createOscillator(), low = c.createBiquadFilter(), a = c.createGain(), b = c.createGain();
    s.buffer = buf; s.loop = true; f.type = "bandpass"; f.Q.value = 1.5;
    f.frequency.setValueAtTime(300, at); f.frequency.exponentialRampToValueAtTime(5000, at + len);
    o.type = "sawtooth"; o.frequency.setValueAtTime(87, at); o.frequency.exponentialRampToValueAtTime(349, at + len);
    low.type = "lowpass"; low.frequency.setValueAtTime(200, at); low.frequency.exponentialRampToValueAtTime(2400, at + len);
    [[a, 0.5], [b, 0.16]].forEach(([e, g]) => { e.gain.setValueAtTime(0.01, at); e.gain.exponentialRampToValueAtTime(g, at + len - 0.03); e.gain.linearRampToValueAtTime(0, at + len); });
    s.connect(f); f.connect(a); a.connect(master); o.connect(low); low.connect(b); b.connect(master);
    s.start(at); o.start(at); s.stop(at + len); o.stop(at + len);
  }

  /** The big bang: a deep hit, a cymbal and a wide chord. */
  function blast(c) {
    thud(c, 170, 32, 0, 2.6, 1); noise(c, 0, 0.9, 1.4, 110); noise(c, 0, 2.2, 0.5, 6500);
    [53, 60, 65, 69, 72, 77].forEach(k => brass(c, F(k), 0.02, 1.8, 0.1));
  }

  /** A church bell: struck once, with the hum an octave under it and the minor third every real bell has. */
  function toll(c, f, t, g, len = 4.5, pan = 0) {
    [[0.5, 0.5, 1], [1, 0.8, 0.75], [1.19, 0.5, 0.6], [1.5, 0.22, 0.45], [2, 0.7, 0.5], [2.67, 0.24, 0.28], [4.1, 0.14, 0.16]]
      .forEach(([k, part, l]) => osc(c, env(c, t, len * l, g * part, { a: 0.003, wet: 0.45, pan }), f * k, t, len * l));
    noise(c, t, 0.02, g * 1.4, Math.min(6000, f * 5));
  }
  /** Warm strings: they swell in and fade. */
  function strings(c, notes, t, len, g, a = 0.25) {
    const low = c.createBiquadFilter(), at = c.currentTime + t; low.type = "lowpass"; low.Q.value = 0.4;
    low.frequency.setValueAtTime(500, at); low.frequency.linearRampToValueAtTime(1900, at + a + 0.1); low.frequency.linearRampToValueAtTime(700, at + len);
    const e = env(c, t, len, g, { a, hold: 0.45, wet: 0.35 }); low.connect(e);
    notes.forEach(k => [-4, 5].forEach(d => osc(c, low, F(k) * Math.pow(2, d / 1200), t, len, "sawtooth", 0.4)));
  }
  /** Burning powder: a hiss that crackles, len seconds. */
  function burn(c, len, g, pitch = 1) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), at = c.currentTime, edge = Math.min(0.12, len / 4);
    s.buffer = hiss(c); s.loop = true; s.playbackRate.value = pitch; f.type = "bandpass"; f.frequency.value = 3600 * pitch; f.Q.value = 0.5;
    a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(g, at + edge); a.gain.setValueAtTime(g, at + len); a.gain.linearRampToValueAtTime(0, at + len + edge);
    s.connect(f); f.connect(a); a.connect(master); s.start(at, Math.random()); s.stop(at + len + edge + 0.02);
    for (let t = 0; t < len; t += 0.03 + Math.random() * 0.16) noise(c, t, 0.004 + Math.random() * 0.01, g * (1 + Math.random() * 3), 2200 + Math.random() * 4000);
  }
  /** The golden fountains beside the words (decor.js). */
  function fountain(len, power) { const c = on && ready(); if (c) burn(c, len, 0.2 + 0.3 * power, 0.8); }
  /** A real bang under a drum, if the recording is there. */
  const real = (c, part, g, rate = 1, wait = 0, near = 1) => { if (fire) piece(c, part, g, near, rate, wait); };
  /** The maker's message: warm strings and bells, with real bangs where something lands. */
  function maker(what, i = 0) {
    const c = on && ready();
    if (!c) return;
    warm();
    if (what === "dust") {   // the year burns up into sparks, and they start to turn
      burn(c, 0.7, 0.5, 1.1); real(c, "spit", 1.6); real(c, "rain", 1, 1.05, 0.35); strings(c, [41, 48, 55, 60, 67], 0.3, 2.4, 0.11, 1.3);
      [89, 84, 91, 86, 93].forEach((k, n) => toll(c, F(k), 0.45 + n * 0.32, 0.05, 2, n % 2 ? 0.5 : -0.5));
    }
    else if (what === "slam") { thud(c, 150, 34, 0, 2.2, 1); noise(c, 0, 0.5, 1, 120); real(c, "wide", 2); real(c, "deep", 1.6, 0.9, 0.04); toll(c, F(53), 0.02, 0.3, 6); strings(c, [41, 48, 53, 57, 60], 0.05, 3, 0.12, 0.08); }
    else if (what === "dot") { real(c, "mum", 1.9); real(c, "spit", 1.2, 1, 0.6); [77, 81, 84, 89].forEach((k, n) => toll(c, F(k), n * 0.09, 0.09, 2.4, n * 0.2 - 0.3)); }
    else if (what === "song") {   // warm strings and a felt piano: a run up with every line the sparks write, home when the name lands
      strings(c, [41, 48, 53, 57], 0, 1.3, 0.12, 0.35); strings(c, [46, 53, 58, 62, 65], 1, 1.5, 0.13, 0.4);
      strings(c, [50, 57, 62, 65], 2.55, 1.6, 0.11, 0.35); strings(c, [46, 53, 58, 65], 3.7, 1.1, 0.1, 0.35); strings(c, [48, 55, 60, 64, 70], 4.5, 0.85, 0.14, 0.3);
      [[53, 0.1], [57, 0.24], [60, 0.38], [65, 0.52], [69, 0.66], [58, 1], [62, 1.14], [65, 1.28], [70, 1.42], [74, 1.56], [77, 1.7], [82, 1.84], [81, 2.7], [77, 2.95], [74, 3.2], [72, 3.45], [70, 3.7], [72, 3.95], [74, 4.2], [76, 4.5], [79, 4.75]]
        .forEach(([k, at], n) => keys(c, F(k), at, 1.3, 0.26, n % 2 ? 0.25 : -0.25));
    }
    else if (what === "land") {   // the big name stands
      thud(c, 135, 42, 0, 1.7, 0.95); noise(c, 0, 0.3, 0.7, 150); real(c, "boom", 1.5, 0.95); real(c, "spit", 0.9, 1, 0.3);
      strings(c, [41, 53, 60, 65, 69, 72], 0, 1.8, 0.15, 0.05); [65, 77].forEach(k => toll(c, F(k), 0, 0.13, 4.5));
    }
    else if (what === "name") {
      thud(c, 150, 36, 0, 2.2, 1); real(c, "boom", 2); real(c, "rain", 1, 1, 0.7); real(c, "rain", 0.8, 0.86, 1.4);
      strings(c, [41, 48, 53, 60, 65, 69, 72], 0, 4.2, 0.17, 0.1); [53, 65, 72, 77].forEach((k, n) => toll(c, F(k), n * 0.05, n ? 0.12 : 0.26, 6));
    }
    else if (what === "minute") {   // the last half hour, softer than the music: another minute gone (i: how many are left). A small clock, a step higher every five minutes, and then with a second stroke
      const f = F([82, 79, 77, 74, 72, 70][Math.min(5, Math.floor(i / 5))] - 5), five = i % 5 === 0;
      noise(c, 0, 0.012, 0.5, 2600); toll(c, f, 0, 0.34, 2.6); toll(c, f * 1.5, 0.2, 0.2, 2.2, 0.25);
      if (five) { toll(c, f, 0.62, 0.34, 3); toll(c, f * 2, 0.82, 0.19, 3, -0.25); strings(c, [53, 60, 65], 0, 2.6, 0.09, 0.5); }
    }
    // The wish on New Year's Eve and New Year's Day (glas.js), moment by moment, so that it is quiet at once when somebody clicks it away.
    else if (what === "wensop") {   // the city comes up, and the strings swell all the way to the bang
      strings(c, [41, 48, 55, 60], 0, 2.3, 0.13, 1.8); [65, 69, 72].forEach((k, n) => keys(c, F(k), 0.35 + n * 0.16, 1.6, 0.18, n * 0.3 - 0.3));
    }
    else if (what === "wensknal") {   // the first bang, with the big words coming out of it
      thud(c, 150, 36, 0, 2, 0.9); real(c, "boom", 1.7); real(c, "wide", 0.9, 1, 0.05);
      strings(c, [41, 48, 53, 57, 60, 65], 0.02, 2.6, 0.15, 0.06); [53, 65, 72].forEach((k, n) => toll(c, F(k), n * 0.06, n ? 0.12 : 0.24, 5));
    }
    else if (what === "wensvonk") {   // its sparks turn round and swirl to the logo: a run up, softer than the dot that ends it
      burn(c, 1.1, 0.16, 1.2); strings(c, [46, 53, 58, 62], 0, 1.7, 0.09, 0.4); [65, 67, 70, 72, 74, 77, 79, 82].forEach((k, n) => keys(c, F(k), 0.1 + n * 0.15, 1, 0.13 + n * 0.012, n % 2 ? 0.4 : -0.4));
    }
    else if (what === "wensmaat") {   // under the words: a bar of 1.7 s each time, the last one home
      const [low, high] = [[[46, 53, 58, 62], [74, 70, 77, 74]], [[50, 57, 60, 65], [77, 72, 69, 72]], [[48, 55, 60, 64], [76, 72, 79, 76]], [[41, 53, 57, 60, 65], [77, 81, 84, 89]]][i];
      strings(c, low, 0, i === 3 ? 3.4 : 2.1, 0.1, 0.4); high.forEach((k, n) => keys(c, F(k), n * 0.425, i === 3 && n === 3 ? 3 : 1.4, 0.2, n % 2 ? 0.3 : -0.3)); toll(c, F(low[0] + 12), 0, i === 3 ? 0.16 : 0.07, 4);
    }
    else if (what === "rest") {   // softly on, while the words stand
      [[41, 53, 57, 60], [46, 53, 58, 62], [50, 57, 60, 65], [48, 55, 60, 64], [41, 53, 57, 60]].forEach((k, n) => strings(c, k, n * 2.4, n === 4 ? 4.5 : 2.8, 0.08, 0.6));
      [72, 69, 65, 69, 74, 70, 65, 70, 77, 74, 69, 74, 76, 72, 67, 72, 77].forEach((k, n) => keys(c, F(k), n * 0.6, n === 16 ? 4 : 1.8, 0.2, n % 2 ? 0.3 : -0.3));
      toll(c, F(53), 0, 0.12, 6); toll(c, F(65), 9.6, 0.1, 6);
    }
  }

  /** The New Year countdown, one call a second with the seconds left. A gong opens the minute; the fuse is lit and hisses all the way, louder and louder;
   *  a heartbeat comes in at 30, big drums at 20, from 10 a cannon far off and strings that climb to the chord of midnight, and
   *  the last three have a roll. 0: real bangs, and the church bells ring in the new year. */
  const tick = (c, t, high, g) => { noise(c, t, 0.014, g * 2.2, high ? 3400 : 2300, 5); knock(c, t, g * 0.5, high ? 3.1 : 2.4); };
  /** The clock that grows out of the island, once a second from 119 to 61. A clock ticks and a heart beats under it, both heavier
   *  every second; every ten seconds a church bell strikes and the strings go a chord further, away from the F of midnight, so
   *  the gong at 60 comes as a relief. The ticks double at 90, and in the last five seconds everything runs up to that gong. */
  const NEAR = { 119: [41, 48], 110: [38, 50, 53], 100: [46, 53, 58], 90: [43, 55, 58, 62], 80: [48, 55, 60, 64], 70: [48, 58, 64, 67, 72] };
  function heart(secs) {
    const c = on && ready();
    if (!c) return;
    const p = Math.max(0, Math.min(1, (120 - secs) / 60)), chord = NEAR[secs];
    tick(c, 0, secs % 2, 0.2 + 0.24 * p);
    if (secs <= 90) tick(c, 0.5, !(secs % 2), 0.1 + 0.16 * p);
    if (secs <= 70) [0.25, 0.75].forEach(t => tick(c, t, true, 0.07 + 0.1 * p));
    if (chord) {
      strings(c, chord, 0, secs === 119 ? 9.6 : 10.6, 0.075 + 0.085 * p, 1.6);
      toll(c, F(chord[chord.length - 1] + (secs === 119 ? 5 : 0)), 0, 0.2 + 0.14 * p, 5);
      boem(c, 0, 0.8 + 0.4 * p);
      if (secs === 119) riser(c, 0.5); else sweep(c, 0, 0.7, 0.12 + 0.1 * p, 2600, 500);
    } else { thud(c, 88, 42, 0, 0.24, 0.2 + 0.42 * p); thud(c, 74, 38, 0.2, 0.2, 0.11 + 0.25 * p); }
    if (secs === 65) riser(c, 4.9);
    if (secs <= 63) for (let i = 0; i < 10; i++) thud(c, 150, 95, i * 0.1, 0.1, 0.1 + 0.07 * (63 - secs) + i * 0.008);   // a roll
  }
  const STRIKES = { 50: [65, [41, 48, 53]], 40: [67, [46, 53, 58]], 30: [69, [43, 50, 58, 62]], 20: [72], 10: [77] };   // from 20 the drums and strings are there already
  function countdown(secs) {
    if (!on) return;
    const c = ready();
    if (!c) return;
    warm();
    if (secs) burn(c, 1, 0.07 + 0.2 * Math.pow((60 - Math.min(60, secs)) / 60, 2));
    if (secs > 20 && secs < 60) { tick(c, 0, secs % 2, 0.36); if (secs > 30) { thud(c, 88, 42, 0, 0.24, 0.4); thud(c, 74, 38, 0.2, 0.2, 0.24); } }   // the clock and the heart go on
    const slag = STRIKES[secs];
    if (slag) {   // every ten seconds the church bell, a step higher and heavier each time
      const p = (60 - secs) / 50;
      toll(c, F(slag[0]), 0, 0.36 + 0.16 * p, 6); toll(c, F(slag[0] - 12), 0, 0.2 + 0.1 * p, 6);
      boem(c, 0, 1 + 0.3 * p); sweep(c, 0, 0.8, 0.2 + 0.14 * p, 2800, 450);
      if (slag[1]) strings(c, slag[1], 0, 10.4, 0.1 + 0.07 * p, 1.2);
    }
    if (secs === 60) {   // the gong, and in its ring the fuse catches
      thud(c, 105, 50, 0, 3, 0.8); noise(c, 0, 0.1, 0.5, 260);
      [[110, 1.4, 11, 0.26], [165.5, 2.76, 9, 0.17], [277, 1.41, 6, 0.1]].forEach(([f, k, len, g]) => fm(c, f, 0, len, g, k, 1.6, 2.2, { wet: 0.5 }));
      sweep(c, 0.9, 0.5, 0.7, 700, 5200);
    }
    else if (secs > 20) { if (secs <= 30) { thud(c, 70, 45, 0, 0.22, 0.34); thud(c, 62, 42, 0.24, 0.26, 0.24); } }
    else if (secs > 10) { const g = 0.6 + (20 - secs) * 0.03; thud(c, 125, 46, 0, 0.7, g); noise(c, 0, 0.1, g, 170); if (secs % 2) thud(c, 100, 50, 0.5, 0.3, 0.3); if (secs === 20 || secs === 15) strings(c, [41, 48], 0, 5.4, 0.12, 1.5); }
    else if (secs > 0) {
      const m = 65 - secs;   // a step higher every second: at midnight it is the F it was climbing to
      thud(c, 140, 40, 0, 0.9, 0.95); noise(c, 0, 0.14, 1, 150); thud(c, 115, 50, 0.5, 0.3, 0.5);
      real(c, "deep", 0.5 + 0.06 * (10 - secs), 0.8, 0, 0.1);
      strings(c, [m - 24, m - 12, m - 5, m], 0, 1.1, 0.1 + 0.008 * (10 - secs), 0.06);
      if (secs === 5) riser(c, 5);
      if (secs <= 3) for (let i = 0; i < 12; i++) thud(c, 190, 120, 0.08 + i * 0.075, 0.09, 0.16 + 0.1 * (3 - secs) + i * 0.012);
    } else {
      thud(c, 170, 32, 0, 2.6, 1); noise(c, 0, 0.9, 1.4, 110); noise(c, 0, 2.2, 0.4, 6500);
      real(c, "wide", 2.4); real(c, "deep", 2, 0.9, 0.05); real(c, "boom", 1.8, 1, 0.32); real(c, "mum", 1.6, 1, 0.7);
      strings(c, [41, 48, 53, 57, 60, 65, 69, 77], 0, 4.5, 0.2, 0.05);
      toll(c, F(53), 0.3, 0.34, 7);
      [1.3, 7.2].forEach((from, n) => [77, 74, 72, 69, 67, 65, 77, 72, 69, 65].forEach((k, i) => toll(c, F(k), from + i * 0.42, n ? 0.24 : 0.34, 3.6, i % 2 ? 0.35 : -0.35)));
    }
  }

  /** The maker's logo flying in: the tension on its own, len seconds, until it slams down. */
  function whoosh(len) { const c = on && ready(); if (c) riser(c, len); }

  function bang() { const c = on && ready(); if (c) blast(c); }
  /** Vuurpijl op scherp: the tension, one beat a call. k (0 to 1): how far it is; higher and harder as it goes. */
  function climb(k) {
    const c = on && ready();
    if (!c) return;
    thud(c, 90 + 60 * k, 45, 0, 0.22, 0.9 + 0.9 * k);
    fm(c, F(60 + Math.round(24 * k)), 0, 0.2, 0.5 + 0.35 * k, 2, 0.8, 0.08, { wet: 0.2 });
  }
  /** A run of small bells going up. */
  function sparkle() {
    const c = on && ready();
    if (c) [77, 81, 84, 89, 93, 96, 101].forEach((k, i) => DAYS.oudnieuw.v(c, F(k), i * 0.07, 0.8, 0.16, i * 0.15 - 0.45));
  }
  /** Fireworks: real recordings (fireworks.js, only on the screens), cut into their parts. Every shape of decor.js has a sound
   *  of its own: [part, how loud, seconds later, speed]. When one crackles, you see it too (decor.js, POP). A plain ball gets one of the BANGS. */
  const BANGS = ["wide", "boom", "far"], HISS = 0.4;   // HISS: how loud a rocket is
  const SHELLS = {
    mum: [["mum", 1], ["spit", 0.8, 0.75]],                      // a bang that crackles on
    rain: [["soft", 1, 0, 0.9], ["rain", 0.8, 0.55], ["rain", 0.55, 1.25, 0.86], ["spit", 0.3, 2, 0.8]],   // soft, and it crackles all the way down
    palm: [["deep", 1.25, 0, 0.94]],                             // the heaviest
    ring: [["dry", 1, 0, 1.1]],                                  // short and dry
    heart: [["beat", 0.8, 0, 0.8], ["beat", 1, 0.27, 0.74]],     // a heartbeat
    star: [["bright", 1, 0, 1.08], ["spit", 0.55, 0.12, 1.25]],  // bright, with a sparkle
    crack: [["old", 1.1, 0], ["spit", 0.8, 0.8], ["spit", 0.5, 1.05, 1.1]],   // a plain ball that crackles as it burns out
  };
  let fire = null, asked = false;
  /** Unpacks the recording, once. The countdown calls this well before the first rocket goes. */
  function warm() {
    if (asked || !ctx || !on || typeof FIREWORKS === "undefined") return;
    asked = true;
    const raw = atob(FIREWORKS), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    ctx.decodeAudioData(bytes.buffer, (b) => { fire = b; }, () => { /* no fireworks to hear, the rest goes on */ });
  }
  /** Plays a piece of it, g: how loud. Far away (a small `near`, 0 to 1) it is a little duller. */
  function piece(c, part, g, near, rate, wait = 0, most = 9) {
    const [from, all] = FIREWORK_PARTS[part], len = Math.min(all, most * rate);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), at = c.currentTime + wait, end = at + len / rate;
    s.buffer = fire; s.playbackRate.value = rate;
    f.type = "lowpass"; f.frequency.value = 4000 + 14000 * near;
    a.gain.setValueAtTime(g, at); a.gain.setValueAtTime(g, end - 0.1); a.gain.linearRampToValueAtTime(0, end);
    s.connect(f); f.connect(a); a.connect(master); s.start(at, from, len);
  }
  /** A rocket going up (it takes len seconds): a puff as it leaves, then a sputtering hiss that climbs and dies away. Made
   *  here, of noise only: the one in the recording screams. g: how loud and near, 0 to 1. */
  let hissing = null;
  function hiss(c) {   // two seconds of it, made once
    if (hissing) return hissing;
    const n = c.sampleRate * 2, d = (hissing = c.createBuffer(1, n, c.sampleRate)).getChannelData(0);
    let burn = 1, to = 1, slow = 0;
    for (let i = 0; i < n; i++) {
      if (i % 420 === 0) to = 0.45 + Math.random() * 0.55;   // the powder burns unevenly, some hundred times a second
      burn += (to - burn) * 0.01;
      const w = Math.random() * 2 - 1;
      slow += (w - slow) * 0.12;   // softer than plain white noise
      d[i] = (slow * 1.6 + w * 0.22) * burn;
    }
    return hissing;
  }
  function rocket(len, g = 1) {
    const c = on && ready();
    if (!c) return;
    warm();
    const at = c.currentTime, end = at + len, pitch = 0.85 + Math.random() * 0.3;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), low = c.createBiquadFilter(), a = c.createGain();
    s.buffer = hiss(c); s.loop = true; s.playbackRate.value = pitch;
    low.type = "highpass"; low.frequency.value = 350;
    f.type = "bandpass"; f.Q.value = 0.45;   // wide: a narrow one would whistle
    f.frequency.setValueAtTime(700 * pitch, at); f.frequency.exponentialRampToValueAtTime(3200 * pitch, end);
    a.gain.setValueAtTime(0.0001, at); a.gain.exponentialRampToValueAtTime(HISS * g, at + Math.min(0.09, len / 4));
    a.gain.exponentialRampToValueAtTime(HISS * g * 0.18, end - 0.03); a.gain.linearRampToValueAtTime(0, end);
    s.connect(low); low.connect(f); f.connect(a); a.connect(master);
    s.start(at, Math.random()); s.stop(end);
    noise(c, 0, 0.13, 0.5 * g, 210);
    if (fire && len > 0.9 && Math.random() < 0.25) piece(c, Math.random() < 0.5 ? "fly1" : "fly2", 1.3 * g, g, 0.85 + Math.random() * 0.2, 0, len);   // one in four whistles
  }
  // The fireplace (haard.js): it goes on for hours under the music, so it is soft, and never louder than the music, also
  // with "Harder dan Spotify". Two loops of different lengths, the breath of the flames and the crackling, so you never hear it repeat.
  let wantHearth = false, ember = null, wood = null;
  function firewood(c) {
    if (wood) return wood;
    const R = c.sampleRate, r = Math.random;
    const loop = (sec, fill) => {   // the last second fades over into the first: no seam
      const n = Math.round(R * sec), x = R, b = c.createBuffer(2, n, R);
      const ch = [new Float32Array(n + x), new Float32Array(n + x)];
      fill(ch, n + x);
      ch.forEach((d, k) => {
        const o = b.getChannelData(k); o.set(d.subarray(0, n));
        for (let i = 0; i < x; i++) { const a = i / x; o[i] = d[i] * Math.sqrt(a) + d[n + i] * Math.sqrt(1 - a); }
      });
      return b;
    };
    const breath = loop(7, ([L, Q], n) => {
      for (const d of [L, Q]) {
        let slow = 0, low = 0, to = 1, g = 1;
        for (let i = 0; i < n; i++) {
          if (i % 9000 === 0) to = 0.55 + r() * 0.75;   // the draught comes and goes
          g += (to - g) * 0.00012;
          const w = r() * 2 - 1;
          slow += (w - slow) * 0.045; low += (slow - low) * 0.006;
          d[i] = (slow - low) * 0.5 * g;
        }
      }
    });
    const crackle = loop(19, ([L, Q], n) => {
      // One snap: a click of a few milliseconds that rings in the wood for a moment
      const snap = (at, g, f, die, pan) => {
        const w = 2 * Math.PI * f / R, k = 2 * Math.cos(w), e0 = Math.exp(-1 / (die * R)), len = Math.min(n - at, Math.ceil(die * 7 * R));
        let y1 = -Math.sin(w), y2 = -Math.sin(2 * w), e = g, hp = 0;
        for (let i = 0; i < len; i++) {
          const y = k * y1 - y2; y2 = y1; y1 = y;
          const z = r() * 2 - 1; hp += (z - hp) * 0.35;
          const v = (y * 0.45 + (z - hp) * 0.9) * e * Math.min(1, i / 6);
          L[at + i] += v * (1 - pan); Q[at + i] += v * pan; e *= e0;
        }
      };
      let t = 0, busy = 1;
      while (t < n - R * 0.2) {
        if (r() < 0.05) busy = 0.35 + r() * 1.9;   // quiet for a while, then it catches again
        t += Math.ceil(-Math.log(1 - r()) * R * 0.085 / busy);
        if (t >= n - R * 0.2) break;
        snap(t, 0.05 + 0.4 * Math.pow(r(), 5), 1400 + 4200 * r(), 0.0012 + 0.004 * r(), 0.25 + 0.5 * r());
      }
      for (let p = R * (1.5 + r()); p < n - R; p += R * (2.4 + r() * 4)) {   // a log pops: a knock, and a spray of sparks after it
        const at = Math.floor(p), pan = 0.3 + 0.4 * r(), hard = 0.5 + 0.5 * r();
        snap(at, 0.75 * hard, 420 + 420 * r(), 0.011, pan); snap(at, 0.6 * hard, 2300, 0.004, pan);
        for (let i = 0, s = at; i < 5 + r() * 9; i++) { s += Math.floor(R * (0.008 + r() * 0.05)); snap(s, 0.28 * hard * Math.pow(0.86, i), 2200 + 3600 * r(), 0.0022, pan); }
      }
    });
    return wood = [[breath, 0.9], [crackle, 0.85]];
  }
  /** The crackling on or off. Called with every answer of the Hub. */
  function hearth(yes) {
    wantHearth = !!yes;
    const go = wantHearth && on && level() > 0;
    if (!go) {
      if (!ember) return;
      const old = ember; ember = null;
      old.bus.gain.cancelScheduledValues(ctx.currentTime);
      old.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
      setTimeout(() => { old.src.forEach(s => s.stop()); old.bus.disconnect(); }, 2500);
      return;
    }
    const c = audio();
    if (!c) return;
    if (!ember) {
      if (c.state === "suspended") { c.resume().catch(() => {}); showHint(); }
      const bus = c.createGain(); bus.gain.value = 0;
      ember = { bus, src: firewood(c).map(([b, g]) => {
        const s = c.createBufferSource(), a = c.createGain();
        s.buffer = b; s.loop = true; a.gain.value = g; s.connect(a); a.connect(bus); s.start(0, Math.random() * b.duration);
        return s;
      }) };
      bus.connect(out);   // past the first limiter, that would pump with every snap
    }
    ember.bus.gain.setTargetAtTime(Math.min(1, 0.8 / level()), c.currentTime, 0.8);
  }
  /** Wood on wood: a round log rings short and dull, in a few tones that don't fit a scale, with a dry tick on top. */
  function knock(c, t, g, tune = 1) {
    for (const [f, part, len] of [[118, 1, 0.16], [203, 0.75, 0.11], [347, 0.5, 0.075], [561, 0.34, 0.05], [894, 0.2, 0.032]]) {
      const at = c.currentTime + t, o = c.createOscillator(), a = c.createGain(), hz = f * tune * (0.97 + Math.random() * 0.06);
      o.frequency.setValueAtTime(hz * 1.12, at); o.frequency.exponentialRampToValueAtTime(hz, at + 0.02);
      a.gain.setValueAtTime(0.0001, at); a.gain.exponentialRampToValueAtTime(g * part, at + 0.002); a.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(a); a.connect(master); o.start(at); o.stop(at + len + 0.03);
    }
    noise(c, t, 0.018, g * 0.9, 1500 * tune); noise(c, t, 0.05, g * 0.8, 420 * tune);
  }
  /** Air that swells and dies away: the flames that reach round something new. */
  function gust(c, t, len, g, from, to) {
    const at = c.currentTime + t, n = Math.floor(c.sampleRate * len), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0, low = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * 0.2; d[i] = low * 2.4; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain();
    s.buffer = buf; f.type = "bandpass"; f.Q.value = 0.6;
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len * 0.4); f.frequency.exponentialRampToValueAtTime(from, at + len);
    a.gain.setValueAtTime(0.0001, at); a.gain.exponentialRampToValueAtTime(g, at + len * 0.3); a.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f); f.connect(a); a.connect(master); s.start(at);
  }
  /** A log in the fire (haard.js, at the moment it lands): the blow, the bounce and the last roll, sparks, and then it catches. */
  function log() {
    const c = on && ready();
    if (!c) return;
    const tune = 0.92 + Math.random() * 0.16;
    thud(c, 135, 60, 0, 0.26, 0.42); knock(c, 0, 0.42, tune); knock(c, 0.035, 0.2, tune * 1.31);   // against the logs that lie there
    knock(c, 0.24, 0.13, tune * 1.06); knock(c, 0.4, 0.05, tune * 0.94);   // haard.js: HOP and REST
    noise(c, 0.42, 0.16, 0.07, 700);
    for (let i = 0, t = 0.02; i < 26; i++) { t += 0.012 + Math.random() * 0.022 * (1 + i / 5); noise(c, t, 0.004 + Math.random() * 0.01, 0.42 * Math.pow(0.93, i), 2400 + Math.random() * 3800); }
    gust(c, 0.2, 1.6, 0.24, 170, 420);
    for (let t = 0.9; t < 5.5; t += 0.05 + Math.random() * 0.3) {   // the bark crackles, now and then a real snap
      const snap = Math.random() < 0.14, g = (snap ? 0.7 : 0.14 + Math.random() * 0.3) * Math.min(1, (6 - t) / 2);
      noise(c, t, snap ? 0.014 : 0.003 + Math.random() * 0.006, g, snap ? 1300 + Math.random() * 900 : 2600 + Math.random() * 3600);
      if (snap) noise(c, t + 0.008, 0.05, g * 0.35, 600);
    }
  }
  /** A shell going off, g: how loud and near; shape: one of SHELLS, or none. */
  function shell(g = 1, shape = "") {
    const c = on && ready();
    if (!c) return;
    warm();
    if (!fire) return;
    const any = 0.93 + Math.random() * 0.14;   // no two alike
    for (const [part, loud, wait, rate = 1] of SHELLS[shape] || [[BANGS[Math.floor(Math.random() * BANGS.length)], 1]]) piece(c, part, 2 * g * loud, g, rate * any, wait);
  }

  /** The sparks of a guest's firework that crackle as they burn up, wait seconds after its bang. */
  function crackle(g, wait) { const c = on && ready(); if (c && fire) piece(c, "spit", 1.5 * g, g, 0.94 + Math.random() * 0.12, wait); }

  // Father Christmas (24, 25 and 26 December): real bells instead of tones. A bell is struck once in a buffer, with the
  // overtones metal has (they don't fit a scale, and the high ones die first), and played at the pitch that is needed.
  let xm = null, xbus = null;
  function bells(c) {
    if (xm) return xm;
    const R = c.sampleRate, strike = (len, parts, hits = [[0, 1]]) => {
      const b = c.createBuffer(1, Math.ceil(R * len), R), d = b.getChannelData(0);
      for (const [f, g, die] of parts) for (const [t0, hard] of hits) {
        const w = 2 * Math.PI * f / R, k = 2 * Math.cos(w), fall = Math.exp(-1 / (die * R));
        let y1 = -Math.sin(w), y2 = -Math.sin(2 * w), e = g * hard;   // a sine by addition: quick, also on a TV
        for (let i = Math.floor(t0 * R); i < d.length; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; d[i] += y * e; e *= fall; }
      }
      for (let i = 0, n = Math.min(R * 0.03, d.length); i < n; i++) d[d.length - 1 - i] *= i / n;
      return b;
    };
    const r = Math.random, sum = p => p.map(([f, g, t]) => [f, g / p.reduce((a, x) => a + x[1], 0), t]);
    xm = {
      // A strap of sixteen cast brass bells, from large to small, no two alike. The iron ball inside rattles on for a
      // moment after every shake: that is the "ching" of a sleigh, rather than a ping.
      small: [...Array(16)].map((_, n) => {
        const f = 1750 * Math.pow(2.75, n / 15) * (0.97 + r() * 0.06), hits = [];
        for (let t = 0, g = 1; g > 0.08; t += 0.007 + r() * 0.022, g *= 0.62 + r() * 0.2) hits.push([t, g]);
        return strike(0.7, sum([[f, 1, 0.16], [f * 1.012, 0.7, 0.14], [f * (1.52 + r() * 0.12), 0.75, 0.1], [f * (2.2 + r() * 0.2), 0.6, 0.065], [f * (2.9 + r() * 0.3), 0.4, 0.04]].filter(x => x[0] < R * 0.45)), hits);
      }),
      hand: strike(2.6, sum([[1046.5, 1, 0.75], [1049.8, 0.5, 0.7], [2093, 0.3, 0.45], [3139, 0.4, 0.3], [4340, 0.16, 0.16], [5690, 0.1, 0.09], [7300, 0.05, 0.05]])),
      tower: strike(4.5, sum([[130.8, 0.5, 1.9], [261.6, 0.9, 1.5], [262.5, 0.4, 1.5], [311, 0.55, 1.1], [392, 0.3, 0.9], [523, 0.8, 0.8], [659, 0.25, 0.5], [784, 0.3, 0.4], [1064, 0.2, 0.25], [1590, 0.1, 0.12]])),
    };
    const room = c.createBuffer(2, Math.ceil(R * 1.6), R);   // a snowy square: a short, soft echo
    for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (r() * 2 - 1) * Math.exp(-i / (R * 0.32)); }
    xm.room = room;
    return xm;
  }
  /** "Ho ho ho!": a deep voice, made the way a throat does it. Breath and then a buzzing voice, through the resonances of
   *  a big mouth saying "oh". Every ho starts high and drops, and the last one is the longest. */
  function laugh(c) {
    if (xm.ho) return xm.ho;
    const R = c.sampleRate, b = xm.ho = c.createBuffer(1, Math.ceil(R * 1.9), R), d = b.getChannelData(0);
    const FORM = [[470, 1, 70], [790, 0.6, 90], [2250, 0.13, 160], [2900, 0.1, 200], [3500, 0.05, 260]];
    for (const [t0, len, top, low, loudness] of [[0, 0.36, 158, 112, 0.9], [0.47, 0.36, 150, 104, 1], [0.94, 0.75, 142, 82, 1]]) {
      const st = FORM.map(() => [0, 0]), n = Math.floor(len * R), from = Math.floor(t0 * R);
      let phase = 0, wob = 0, soft = 0;
      for (let i = 0; i < n && from + i < d.length; i++) {
        const t = i / R, p = i / n, voiced = Math.min(1, Math.max(0, (t - 0.05) / 0.045));
        wob += (Math.random() - 0.5 - wob) * 0.002;
        phase += (low + (top - low) * Math.pow(1 - p, 1.4)) * (1 + wob * 0.5 + 0.012 * Math.sin(2 * Math.PI * 5.5 * t)) / R;
        if (phase >= 1) phase -= 1;
        // The vocal cords open slowly and close fast: that snap is what makes a voice a voice.
        const cords = phase < 0.6 ? Math.sin(Math.PI * phase / 1.2) ** 2 : phase < 0.7 ? Math.cos(Math.PI * (phase - 0.6) / 0.2) : 0;
        const air = Math.random() * 2 - 1, src = voiced * (cords - 0.32) + air * (0.3 * (1 - voiced) + 0.035);
        soft += (src - soft) * 0.45;
        const env = Math.min(1, t / 0.02) * Math.pow(Math.min(1, (1 - p) / 0.45), 1.3) * loudness;
        let y = soft * 0.12;
        FORM.forEach(([f, g, bw], k) => {
          const q = Math.exp(-Math.PI * bw / R), ff = k < 2 ? f * (1 - 0.14 * p) : f, v = src * (1 - q) * 4 + 2 * q * Math.cos(2 * Math.PI * ff / R) * st[k][0] - q * q * st[k][1];
          st[k][1] = st[k][0]; st[k][0] = v; y += v * g * (k % 2 ? -1 : 1);
        });
        d[from + i] += y * env;
      }
    }
    let peak = 0;
    for (const x of d) peak = Math.max(peak, Math.abs(x));
    for (let i = 0; i < d.length; i++) d[i] /= peak;
    return b;
  }
  /** "Merry Christmas!" in the voice the device has itself, as low as it goes. An Android TV has none for a page: there he
   *  only waves. */
  function wishes() {
    const T = window.speechSynthesis;
    if (!T || !window.SpeechSynthesisUtterance) return;
    const u = new SpeechSynthesisUtterance("Merry Christmas!"), en = T.getVoices().filter(v => /^en/i.test(v.lang));
    u.voice = en.find(v => /daniel|arthur|male|david|george|guy|ryan|reed|rocko|grandpa/i.test(v.name) && !/female/i.test(v.name)) || en[0] || null;
    u.lang = u.voice ? u.voice.lang : "en-GB"; u.pitch = 0.45; u.rate = 0.85; u.volume = Math.min(1, level() * 1.6) * soft;
    T.speak(u);
  }
  /** part: "ho" (he calls), "say" (he wishes), "far" (they pass the moon), "in" (they come closer), "merry" (Jingle Bells on handbells), "bye" (away
   *  again), "stop" (clicked away). */
  function santa(part) {
    // He comes at every start, so a little under everything else (4 dB), until a moment after his last sound.
    const low = v => { soft = v; if (last) last.gain.setTargetAtTime(v, ctx.currentTime, 0.05); };
    clearTimeout(softTimer);
    softTimer = setTimeout(low, { stop: 600, merry: 10000, bye: 2600 }[part] || 4000, 1);
    if (part === "stop") { if (window.speechSynthesis) speechSynthesis.cancel(); if (xbus) xbus.gain.setTargetAtTime(0, ctx.currentTime, 0.15); xbus = null; return; }
    const c = on && ready();
    if (!c) return;
    low(0.63);
    const b = bells(c), now = c.currentTime + 0.03;
    if (!xbus) {
      const echo = c.createConvolver(), wet = c.createGain();
      xbus = c.createGain(); echo.buffer = b.room; wet.gain.value = 0.35;
      xbus.connect(master); xbus.connect(echo); echo.connect(wet); wet.connect(master);
    }
    const hit = (buf, t, g, rate = 1, to = xbus) => {
      const s = c.createBufferSource(), a = c.createGain();
      s.buffer = buf; s.playbackRate.value = rate; a.gain.value = g; s.connect(a); a.connect(to); s.start(now + t);
    };
    // The strap on a trotting reindeer: down on the step, a lighter shake as it comes up again ("ching-a, ching-a"),
    // never quite even and never quite together. Under it the runners slide through the snow.
    const jingle = (t, len, step, g0, g1, near = 1) => {
      const a = c.createGain(), f = c.createBiquadFilter();
      f.type = "lowpass"; f.frequency.setValueAtTime(near < 1 ? 3800 : 14000, now);   // far away they sound duller
      a.gain.setValueAtTime(g0, now + t); a.gain.exponentialRampToValueAtTime(g1, now + t + len);
      a.connect(f); f.connect(xbus);
      const shake = (at, many, hard) => { for (let n = 0; n < many; n++)
        hit(b.small[Math.floor(Math.random() * 16)], at + Math.pow(Math.random(), 1.6) * 0.075, hard * (0.35 + Math.random() * 0.65), 0.985 + Math.random() * 0.03, a); };
      for (let i = 0; i * step < len - 0.05; i++) {
        const at = t + i * step + Math.random() * 0.016;
        shake(at, 14, 0.62 * (0.85 + Math.random() * 0.3));
        shake(at + step * 0.6, 7, 0.34 * (0.8 + Math.random() * 0.4));
      }
      const snow = c.createBufferSource(), band = c.createBiquadFilter(), sg = c.createGain();
      snow.buffer = hiss(c); snow.loop = true; snow.playbackRate.value = 0.55;
      band.type = "bandpass"; band.frequency.value = 900; band.Q.value = 0.5;
      sg.gain.setValueAtTime(0, now + t); sg.gain.linearRampToValueAtTime(0.16, now + t + 0.4); sg.gain.setValueAtTime(0.16, now + t + len - 0.35); sg.gain.linearRampToValueAtTime(0, now + t + len);
      snow.connect(band); band.connect(sg); sg.connect(a); snow.start(now + t); snow.stop(now + t + len);
    };
    if (part === "say") { hit(b.tower, 0, 1.6); wishes(); }
    else if (part === "ho") hit(laugh(c), 0, 3.4);
    else if (part === "far") jingle(0, 3.2, 0.36, 0.5, 0.7, 0.5);
    else if (part === "in") jingle(0, 2.4, 0.34, 0.25, 1.5);
    else if (part === "bye") jingle(0, 2.2, 0.3, 1.5, 0.12);
    else if (part === "merry") {
      const q = 0.215, C = 72, E = 76, G = 79, D = 74, F4 = 77;
      const tune = [[E, 0], [E, 1], [E, 2], [E, 4], [E, 5], [E, 6], [E, 8], [G, 9], [C, 10], [D, 11.5], [E, 12],
        [F4, 16], [F4, 17], [F4, 18], [F4, 19.5], [F4, 20], [E, 21], [E, 22], [E, 23], [G, 24], [G, 25], [F4, 26], [D, 27], [C, 28]];
      const under = { 72: 67, 74: 71, 76: 72, 77: 74, 79: 76 }, up = m => Math.pow(2, (m + 12 - 84) / 12);
      hit(b.tower, 0, 2.2); hit(b.tower, 28 * q, 2);
      tune.forEach(([m, t]) => { hit(b.hand, t * q, 1.5, up(m)); hit(b.hand, t * q + 0.012, 0.7, up(under[m])); });
      [[0, 60], [4, 60], [8, 60], [12, 60], [16, 65], [20, 60], [24, 67], [28, 60]].forEach(([t, m]) => { hit(b.hand, t * q, 1, up(m - 12)); hit(b.hand, (t + 2) * q, 0.6, up(m)); });
      [84, 88, 91, 96].forEach((m, i) => hit(b.hand, 28 * q + i * 0.07, 0.7, up(m - 12) * 1));
      jingle(0, 28 * q, 2 * q, 0.7, 0.7); jingle(28 * q, 1.3, 0.13, 0.9, 0.08);
    }
  }

  // The reveal of juicewrld.io: a dark cathedral with the amps turned up. The tower bell, a pipe
  // organ and a choir in C minor, under them a torn guitar, an 808 and trap drums.
  let gbus = null, pipes = null, nave = null;
  /** part: "warm" (get the bell and the echo ready), "beat" (a heart), "rise" (the choir swells, 1.1 s), "site" (the first
   *  blow), "nine" (i: 0 to 2, a chord each), "name" (home in C minor), "look" (the organ in full), "stop" (clicked away). */
  function gothic(part, i = 0) {
    if (part === "stop") { if (gbus) gbus.gain.setTargetAtTime(0, ctx.currentTime, 0.15); gbus = null; return; }
    const c = on && ready();
    if (!c) return;
    const b = bells(c), now = c.currentTime + 0.02;
    if (!gbus) {
      if (!nave) {
        nave = c.createBuffer(2, Math.ceil(c.sampleRate * 3.6), c.sampleRate);
        for (let ch = 0; ch < 2; ch++) {   // stone: the high part of the echo dies first
          const d = nave.getChannelData(ch); let y = 0;
          for (let n = 0; n < d.length; n++) { const p = n / d.length; y += (Math.random() * 2 - 1 - y) * (0.55 - 0.45 * p); d[n] = y * Math.exp(-5.5 * p); }
        }
        // One pipe with its stops: 16, 8, 4, 2 2/3 and 2 foot, and a little mixture on top.
        const re = new Float32Array(25), im = new Float32Array(25);
        [[1, 0.55], [2, 1], [4, 0.6], [6, 0.24], [8, 0.34], [12, 0.12], [16, 0.12], [24, 0.05]].forEach(([k, g]) => { im[k] = g; });
        pipes = c.createPeriodicWave(re, im);
      }
      const echo = c.createConvolver(), wet = c.createGain();
      gbus = c.createGain(); echo.buffer = nave; wet.gain.value = 0.55;
      gbus.connect(master); gbus.connect(echo); echo.connect(wet); wet.connect(master);
    }
    const swell = (t, len, g, up, down) => {
      const a = c.createGain();
      a.gain.setValueAtTime(0, now + t); a.gain.linearRampToValueAtTime(g, now + t + up);
      a.gain.setValueAtTime(g, now + t + Math.max(up, len - down)); a.gain.linearRampToValueAtTime(0, now + t + len);
      a.connect(gbus);
      return a;
    };
    const voice = (to, f, t, len, off, wave) => {
      const o = c.createOscillator();
      if (wave) o.type = wave; else o.setPeriodicWave(pipes);
      o.frequency.value = f; o.detune.value = off; o.connect(to); o.start(now + t); o.stop(now + t + len + 0.02);
      return o;
    };
    const organ = (notes, t, len, g) => { const a = swell(t, len, g / notes.length, 0.03, Math.min(0.4, len * 0.4)); notes.forEach(m => { voice(a, F(m) / 2, t, len, -4); voice(a, F(m) / 2, t, len, 4); }); };
    const choir = (notes, t, len, g, up, down) => {   // "aah": buzzing voices through the resonances of a throat
      const a = swell(t, len, g / notes.length, up, down), wob = c.createOscillator(), deep = c.createGain();
      wob.frequency.value = 5.2; deep.gain.value = 14; wob.connect(deep); wob.start(now + t); wob.stop(now + t + len + 0.02);
      const throat = [[620, 5, 1], [1050, 7, 0.6], [2600, 9, 0.2]].map(([f, q, v]) => {
        const p = c.createBiquadFilter(), e = c.createGain();
        p.type = "bandpass"; p.frequency.value = f; p.Q.value = q; e.gain.value = v; p.connect(e); e.connect(a);
        return p;
      });
      const all = c.createGain(); throat.forEach(p => all.connect(p));
      notes.forEach(m => [-11, 0, 9].forEach(off => deep.connect(voice(all, F(m), t, len, off, "sawtooth").detune)));
    };
    const toll = (t, g, rate = 1) => {
      const s = c.createBufferSource(), a = c.createGain();
      s.buffer = b.tower; s.playbackRate.value = rate; a.gain.value = g; s.connect(a); a.connect(gbus); s.start(now + t);
    };
    const torn = drive => {   // overdriven: the tops of the wave are cut off
      const w = c.createWaveShaper(), curve = new Float32Array(1025);
      for (let n = 0; n < 1025; n++) curve[n] = Math.tanh((n / 512 - 1) * drive);
      w.curve = curve; w.oversample = "2x";
      return w;
    };
    const guitar = (root, t, len, g) => {   // a power chord: no third, so it fits the organ whatever that plays
      const a = swell(t, len, g, 0.006, Math.min(0.5, len * 0.5)), box = c.createBiquadFilter(), cut = c.createBiquadFilter(), w = torn(14), pre = c.createGain();
      cut.type = "highpass"; cut.frequency.value = 90; box.type = "lowpass"; box.frequency.value = 3400; pre.gain.value = 0.3;
      pre.connect(cut); cut.connect(w); w.connect(box); box.connect(a);
      [0, 7, 12].forEach(k => [-7, 7].forEach(off => voice(pre, F(root + k), t, len, off, "sawtooth")));
    };
    const sub = (m, t, len, g) => {   // the 808: a sine that drops, a little torn, so a small speaker has it too
      const at = now + t, o = c.createOscillator(), a = c.createGain(), w = torn(3), v = c.createGain();
      o.frequency.setValueAtTime(F(m) * 3, at); o.frequency.exponentialRampToValueAtTime(F(m), at + 0.07);
      a.gain.setValueAtTime(1, at); a.gain.exponentialRampToValueAtTime(0.02, at + len); a.gain.linearRampToValueAtTime(0, at + len + 0.03); v.gain.value = g;
      o.connect(a); a.connect(w); w.connect(v); v.connect(master); o.start(at); o.stop(at + len + 0.05);
    };
    const hat = (t, g) => noise(c, t, 0.035, g, 9000), snare = t => { noise(c, t, 0.2, 1.1, 1900); noise(c, t + 0.012, 0.12, 0.7, 4200); thud(c, 210, 120, t, 0.12, 0.5); };
    const glitch = t => { for (let n = 0; n < 7; n++) noise(c, t + n * 0.028, 0.018, n % 3 ? 0.55 : 0.9, [5200, 900, 7400, 2600][n % 4]); };
    if (part === "beat") { glitch(0.42); sub(24, 0, 0.5, 0.35); thud(c, 72, 38, 0, 0.4, 0.8); thud(c, 62, 36, 0.2, 0.45, 0.5); toll(0, 0.35, 0.5); }
    else if (part === "rise") { choir([48, 55, 60, 63, 66, 72], 0, 1.15, 1.9, 1.05, 0.08); organ([36, 42], 0, 1.1, 0.35); for (let n = 0; n < 16; n++) hat(1.1 * (1 - Math.pow(1 - n / 16, 1.6)), 0.12 + n * 0.04); }
    else if (part === "site") { sub(24, 0, 1.8, 0.75); guitar(36, 0, 2.4, 0.42); glitch(0.5); thud(c, 130, 30, 0, 2.4, 1); toll(0, 1.5); toll(0, 0.9, 0.5); organ([36, 48, 55, 60, 63, 67], 0, 2.6, 0.75); choir([60, 63, 67], 0.25, 3.4, 1.1, 0.8, 1.6); toll(2.2, 0.8); }
    else if (part === "nine") { sub([24, 20, 19][i], 0, 0.5, 0.7); guitar([36, 32, 31][i], 0, i < 2 ? 0.34 : 0.6, 0.45); snare(0); glitch(0.2); thud(c, 140, 40, 0, 0.8, 0.9); toll(0, 0.9, [1, 0.794, 0.749][i]); organ([[36, 48, 55, 60, 63, 72], [32, 44, 56, 60, 63, 72], [31, 43, 55, 59, 65, 74]][i], 0, i < 2 ? 0.52 : 0.75, 0.8); }
    else if (part === "name") { sub(24, 0, 2.2, 0.8); guitar(36, 0, 2.3, 0.5); snare(0); thud(c, 150, 28, 0, 2.6, 1); toll(0, 1.6); toll(0, 1, 0.5); organ([36, 43, 48, 60, 63, 67, 75], 0, 2.2, 0.85); choir([60, 63, 67, 72, 75], 0, 2.4, 2, 0.12, 0.9); }
    else if (part === "look") {
      // A run down the minor scale, and the whole organ lands under it: Ab, Bb and home.
      [84, 83, 80, 79, 77, 75, 74, 72].forEach((m, n) => organ([m, m - 12], n * 0.085, 0.13, 0.42));
      thud(c, 140, 28, 0, 1.6, 0.9);
      [[0.72, 1.1, [32, 44, 56, 60, 63, 68]], [1.82, 1.1, [34, 46, 58, 62, 65, 70]], [2.92, 3.2, [36, 43, 48, 60, 63, 67, 72]]].forEach(([t, len, notes], n) => {
        guitar([32, 34, 36][n], t, len, 0.4); organ(notes, t, len, 0.7); choir(notes.slice(-3), t, len + 0.3, 1.5, 0.2, 0.5); toll(t, n === 2 ? 1.4 : 0.8, [0.794, 0.891, 1][n]); thud(c, 110, 32, t, 1, 0.6);
      });
      // Trap under it, at 140: the 808, a snare on the three, and hats that roll.
      const q = 60 / 140 / 2;
      [[0.72, 20], [1.82, 22], [2.92, 24], [2.92 + 3 * q, 24], [2.92 + 8 * q, 24], [2.92 + 11 * q, 31]].forEach(([t, m]) => sub(m, t, 0.75, 0.6));
      [1.27, 2.37, 2.92 + 4 * q, 2.92 + 12 * q].forEach(snare);
      for (let n = 0; n < 16; n++) { const t = 2.92 + n * q; hat(t, 0.34); if (n % 8 === 6) [1, 2, 3].forEach(k => hat(t + k * q / 4, 0.24)); else if (n % 8 === 3) [1, 2].forEach(k => hat(t + k * q / 3, 0.24)); }
    }
  }

  /** A vote to skip the song: a pop that climbs an octave as the votes (part, 0 to 1) get close to enough. */
  function vote(part) {
    if (!on) return;
    const c = ready();
    if (c) fm(c, 620 * Math.pow(2, Math.max(0, Math.min(1, part))), 0, 0.16, 0.26, 2, 0.5, 0.04, { wet: 0.15 });
  }

  /** The phone: your turn, or your answer right or wrong. A sound and, where the phone can, a buzz to feel it. */
  function feel(name, pattern) {
    if (!on) return;
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* not allowed here */ }
    play(name);
  }

  /** The guest page: a tap and, where the phone can, a short buzz under the finger. */
  function tap() {
    if (!on) return;
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* not allowed here */ }
    play("tap");
  }

  return { trap, pen, hearth, log, configure, play, spin, tap, count, ladder, vote, feel, setTheme, guests, countdown, heart, rocket, shell, crackle, fountain, maker, loud, whoosh, bang, sparkle, climb, santa, gothic };
})();
