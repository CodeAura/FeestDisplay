// FeestDisplay's sounds, made in code (Web Audio): no sound files, nobody else's recordings. One family of soft,
// round tones (a sine with a touch of its octave, a quick attack and a ringing tail), so a ding, a fanfare and the
// wheel's ticks sound like they belong together. Short on purpose: the music plays from the speaker, these only mark
// a moment. The screens play them when the Hub says so (one screen, or all); the guest page only a tap under a finger.
"use strict";
const Sound = (() => {
  let ctx = null, master = null, on = false, vol = 0.5, hint = null, hintTimer = 0;

  function audio() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    // iPhone: "ambient" follows the silent switch, so a muted phone stays quiet.
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) { /* older Safari */ }
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = vol;
    master.connect(ctx.destination);
    return ctx;
  }

  // A browser lets a page make sound only after a click or a key. Any first touch unlocks it.
  function unlock() {
    const c = audio();
    if (c && c.state === "suspended") c.resume().then(hideHint, () => {});
  }
  ["pointerdown", "keydown", "touchend"].forEach(e => addEventListener(e, unlock, { passive: true }));

  /** The Hub's setting: on or off, and how loud (0 to 100). */
  function configure(o) {
    on = !!(o && o.on);
    vol = Math.max(0, Math.min(1, ((o && o.vol) ?? 50) / 100)) * 0.8;
    if (master) master.gain.setTargetAtTime(vol, ctx.currentTime, 0.05);
    if (!on) hideHint();
  }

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

  /** One tone: frequency f (Hz) at time t (s from now), length len, loudness g, shape: "bell" rings, "soft" fades. */
  function tone(c, f, t, len, g, shape = "bell", type = "sine") {
    const at = c.currentTime + t, o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), b = c.createGain();
    o.type = type; o.frequency.value = f;
    o2.type = "sine"; o2.frequency.value = f * 2;   // the octave: what makes it round rather than a beep
    b.gain.value = shape === "bell" ? 0.25 : 0.12;
    o2.connect(b); b.connect(a); o.connect(a); a.connect(master);
    a.gain.setValueAtTime(0.0001, at);
    a.gain.exponentialRampToValueAtTime(g, at + 0.008);
    a.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.start(at); o2.start(at); o.stop(at + len + 0.05); o2.stop(at + len + 0.05);
  }

  /** A short burst of filtered noise: the wheel's click and the stop. */
  function noise(c, t, len, g, freq) {
    const at = c.currentTime + t, n = Math.max(1, Math.floor(c.sampleRate * len));
    const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain();
    s.buffer = buf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 1.2;
    a.gain.value = g;
    s.connect(f); f.connect(a); a.connect(master);
    s.start(at);
  }

  const N = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, E6: 1318.5, G6: 1568, C7: 2093 };

  const SOUNDS = {
    // A guest's tap on the phone: barely there.
    tap: c => tone(c, 1400, 0, 0.06, 0.12, "soft"),
    // A notice: two notes, up.
    ding: c => { tone(c, N.E6, 0, 1.1, 0.32); tone(c, N.B5 * 2, 0.14, 1.4, 0.26); },
    // Belangrijk: three notes down and up, twice as present.
    alert: c => { [N.A5, N.E5, N.A5].forEach((f, i) => tone(c, f, i * 0.22, 0.9, 0.42, "bell", "triangle")); },
    // Bingo: a quick run up, landing on a bright top note.
    bingo: c => { [N.C6, N.E6, N.G6, N.C7].forEach((f, i) => tone(c, f, i * 0.08, i === 3 ? 1.4 : 0.35, 0.3)); },
    // Winnaar van de avond and midnight: a small fanfare, then the chord rings out.
    fanfare: c => {
      [N.C5, N.E5, N.G5].forEach((f, i) => tone(c, f, i * 0.13, 0.3, 0.3, "bell", "triangle"));
      [N.C6, N.E6, N.G6].forEach(f => tone(c, f, 0.42, 1.6, 0.2, "bell", "triangle"));
    },
    // Snelle ronde: someone pressed first. A low, round buzz.
    buzz: c => { tone(c, 196, 0, 0.45, 0.4, "soft", "square"); tone(c, 147, 0, 0.45, 0.3, "soft", "sawtooth"); },
    // The midnight countdown, the last ten seconds.
    count: c => tone(c, N.A5, 0, 0.18, 0.22, "soft"),
    // The wheel's pointer passing a segment, and the stop.
    tick: c => noise(c, 0, 0.025, 0.5, 3200),
    clack: c => { noise(c, 0, 0.12, 0.9, 900); tone(c, 140, 0, 0.25, 0.35, "soft"); tone(c, N.C6, 0.08, 0.9, 0.22); },
  };

  /** Play one sound by name, when sound is on here. */
  function play(name) {
    if (!on || !SOUNDS[name]) return;
    const c = ready();
    if (c) SOUNDS[name](c);
  }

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
      noise(c, t, 0.022, 0.45, 3200);
    }
    setTimeout(() => play("clack"), ms);
  }

  /** The guest page: a tap and, where the phone can, a short buzz under the finger. */
  function tap() {
    if (!on) return;
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* not allowed here */ }
    play("tap");
  }

  return { configure, play, spin, tap };
})();
