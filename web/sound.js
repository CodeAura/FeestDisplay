// FeestDisplay's sounds, made in code (Web Audio): no sound files; only the bangs of the fireworks are a recording (fireworks.js). One family of soft,
// round tones (a sine with a touch of its octave, a quick attack and a ringing tail), so a ding, a fanfare and the
// wheel's ticks sound like they belong together. Short on purpose: the music plays from the speaker, these only mark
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
    master.connect(lim); lim.connect(out); out.connect(top); top.connect(trim); trim.connect(ctx.destination);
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
    if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
    if (!on) hideHint();
  }
  /** New Year's Eve has its own volume, whatever the slider says: v is the level (2.8 is loud), 0 is the Hub's setting
   *  again. With most the setting counts, but never above v. */
  function loud(v, most = false) {
    if (v) warm();
    if (v === big && most === cap) return;
    big = v; cap = most;
    if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
  }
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
    // The guest wifi large on the screens: a signal that goes looking (three soft pings, each a step wider, like the
    // arcs of the wifi icon) and connects: two notes together on top.
    wifi: c => {
      [N.C5, N.G5, N.D5 * 2].forEach((f, i) => { tone(c, f, i * 0.17, 0.3, 0.3, "bell", "triangle"); tone(c, f, i * 0.17 + 0.085, 0.16, 0.09, "soft"); });
      tone(c, N.G6, 0.56, 1.2, 0.24); tone(c, N.B5 * 2, 0.62, 1.2, 0.16);
    },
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
    // The wheel's pointer passing a segment, and the stop.
    tick: c => noise(c, 0, 0.025, 0.5, 3200),
    clack: c => { noise(c, 0, 0.12, 0.9, 900); tone(c, 140, 0, 0.25, 0.35, "soft"); tone(c, N.C6, 0.08, 0.9, 0.22); },
    // The games, all in one family: round triangle tones, a soft thump under the big moments.
    // A question comes up (PubQuiz, Ik heb nog nooit, Raad het nummer, Waarheid of durven): a quick game-show sting.
    question: c => {
      noise(c, 0, 0.18, 0.7, 180); tone(c, 98, 0, 0.35, 0.35, "soft");
      [N.G5, N.C6, N.E6].forEach((f, i) => tone(c, f, 0.04 + i * 0.09, i === 2 ? 0.9 : 0.25, 0.28, "bell", "triangle"));
    },
    // The last five seconds of a clock: a woodblock tick, a little higher on the last one (see clock()).
    tock: c => { noise(c, 0, 0.03, 0.55, 1800); tone(c, 880, 0, 0.09, 0.2, "soft", "triangle"); },
    tockLast: c => { noise(c, 0, 0.03, 0.7, 2400); tone(c, 1175, 0, 0.12, 0.26, "soft", "triangle"); },
    // Time's up: two notes down, like a game show's horn, softened.
    timeup: c => { tone(c, 392, 0, 0.32, 0.34, "soft", "square"); tone(c, 294, 0.26, 0.6, 0.34, "soft", "square"); },
    // A guest answered: a small pop, so the room hears the answers come in.
    pop: c => tone(c, 1568 + Math.random() * 240, 0, 0.09, 0.14, "soft", "triangle"),
    // The answer comes up: a short drum roll, then the chord.
    reveal: c => {
      for (let i = 0; i < 9; i++) noise(c, i * 0.045, 0.035, 0.25 + i * 0.04, 260);
      [N.C6, N.E6, N.G6].forEach(f => tone(c, f, 0.42, 1.3, 0.2, "bell", "triangle"));
    },
    decor: () => {},   // only a holiday has a sound for its decoration
    // Buzz! open: go.
    // The host starts a game: two calls and a bright chord, so the room looks up.
    newgame: c => { [0, 0.16].forEach(t => tone(c, N.G5, t, 0.14, 0.32, "bell", "triangle")); noise(c, 0.3, 0.1, 0.5, 600);
      [N.C6, N.E6, N.G6].forEach(f => tone(c, f, 0.34, 1.1, 0.2, "bell", "triangle")); },
    go: c => { tone(c, N.E6, 0, 0.12, 0.3, "bell", "triangle"); tone(c, N.A5 * 2, 0.1, 0.5, 0.3, "bell", "triangle"); },
    // Waarheid of durven: done is a bright run up, skipped a soft "womp womp".
    yes: c => [N.E5, N.G5, N.C6, N.E6].forEach((f, i) => tone(c, f, i * 0.07, i === 3 ? 0.9 : 0.2, 0.26, "bell", "triangle")),
    womp: c => { tone(c, 220, 0, 0.35, 0.3, "soft", "sawtooth"); tone(c, 185, 0.32, 0.7, 0.3, "soft", "sawtooth"); },
    // A soft wrong on a phone: one low note, not a buzzer.
    nope: c => tone(c, 262, 0, 0.35, 0.22, "soft", "triangle"),
    // A guest's message comes on the screen: a soft whoosh of air, then a small bell.
    swoosh: c => { sweep(c, 0, 0.45, 0.35, 400, 3200); tone(c, N.G6, 0.32, 0.7, 0.12); },
    // A new rule from the wheel: a small bell, twice.
    rule: c => { tone(c, N.C7, 0, 0.5, 0.16); tone(c, N.G6, 0.12, 0.8, 0.14); },
    // The wheel lands on Iedereen or Regel: a thump and a cheer of three notes.
    special: c => { noise(c, 0, 0.2, 0.8, 160); [N.C6, N.E6, N.G6, N.C7].forEach((f, i) => tone(c, f, 0.05 + i * 0.06, 0.6, 0.22, "bell", "triangle")); },
    // Tussenstand: a longer drum roll, then one bright note.
    roll: c => {
      for (let i = 0; i < 18; i++) noise(c, i * 0.04, 0.03, 0.18 + i * 0.025, 240);
      tone(c, N.G6, 0.76, 1.2, 0.24, "bell", "triangle"); noise(c, 0.74, 0.16, 0.7, 180);
    },
    // A new leader at the top of the scoreboard: a quick run up, two notes at the top.
    leader: c => { [N.G5, N.C6, N.E6].forEach((f, i) => tone(c, f, i * 0.06, 0.2, 0.22, "bell", "triangle")); tone(c, N.G6, 0.2, 0.25, 0.26); tone(c, N.G6, 0.36, 0.9, 0.26); },
    // Party Break: a calm chord down. And when the party goes on: a bright run up.
    pause: c => [N.G5, N.E5, N.C5].forEach((f, i) => tone(c, f, i * 0.18, 1.4, 0.24, "soft", "triangle")),
    resume: c => [N.C5, N.E5, N.G5, N.C6, N.E6].forEach((f, i) => tone(c, f, i * 0.07, i === 4 ? 1.2 : 0.25, 0.26, "bell", "triangle")),
    // The last song of the evening (or before the Party Break): three slow, warm notes that ask for one more dance.
    lastsong: c => {
      [N.G5, N.E5, N.C6].forEach((f, i) => tone(c, f, i * 0.26, i === 2 ? 1.6 : 0.6, 0.28, "bell", "triangle"));
      tone(c, N.E6, 0.6, 1.5, 0.16);
    },
    // The Party Break is coming: a station's chime, two notes down and one back up.
    soon: c => [N.C6, N.G5, N.A5].forEach((f, i) => tone(c, f, i * 0.2, i === 2 ? 1.2 : 0.4, 0.28)),
    // The thank-you screen: a slow, warm close, the chord ringing out.
    outro: c => {
      [N.C5, N.G5, N.E6].forEach((f, i) => tone(c, f, i * 0.28, 2.2, 0.2, "bell", "triangle"));
      [N.C6, N.E6, N.G6].forEach(f => tone(c, f, 0.9, 2.6, 0.14, "soft", "triangle"));
    },
    // The update reveal: the logo lands (a deep thump, a shimmer), and every new game slides in on a whoosh.
    land: c => { noise(c, 0, 0.35, 1, 120); tone(c, 65, 0, 0.6, 0.45, "soft"); [N.C6, N.G6, N.C7].forEach((f, i) => tone(c, f, 0.1 + i * 0.05, 1.4, 0.12)); },
    slide: c => sweep(c, 0, 0.35, 0.25, 600, 2600),
    // The welcome show: the logo lands as in the reveal. Its slides and its end only sound on a holiday (see DAY).
    welcome: c => SOUNDS.land(c),
    card: () => {},
    bye: () => {},
    // A guest's request starts: a warm run up and a bell on top, a little "this one is for you".
    request: c => {
      [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(c, f, i * 0.08, 0.3, 0.22, "bell", "triangle"));
      tone(c, N.E6, 0.34, 1.2, 0.2); tone(c, N.G6, 0.46, 1.3, 0.14);
    },
    // The host's dashboard: a request (two knocks and a bright note), a message (a small double ping), and a screen that
    // went away (two notes down, the same on every holiday: a warning should always sound like one).
    hostreq: c => { [0, 0.12].forEach(t => tone(c, N.C5, t, 0.1, 0.34, "soft", "triangle")); tone(c, N.G6, 0.26, 0.9, 0.28); },
    hostmsg: c => { tone(c, N.A5, 0, 0.25, 0.28); tone(c, N.D5 * 2, 0.11, 0.8, 0.28); },
    hostgone: c => { tone(c, N.A5, 0, 0.3, 0.34, "bell", "triangle"); tone(c, N.D5, 0.24, 0.9, 0.34, "bell", "triangle"); },
    // The DJ writes to the host (an urgent one is "alert"), and the host's answer on the DJ page: a little turn.
    hostdj: c => { [N.G5, N.C6, N.G5].forEach((f, i) => tone(c, f, i * 0.11, i === 2 ? 0.7 : 0.16, 0.32, "bell", "triangle")); },
    // Your turn, on the phone: three quick, bright notes you hear in a pocket.
    turn: c => [N.E6, N.G6, N.C7].forEach((f, i) => tone(c, f, i * 0.1, i === 2 ? 0.7 : 0.18, 0.34, "bell", "triangle")),
  };

  // On a holiday the moments sound like the decoration. A day has an instrument (v), a percussion (hit), four notes going
  // up (up), two going down (time's up) and a tune: whole for the winner, its first notes for a notice (motif) and a new
  // game (call). The guest wifi has a few notes of its own (wifi: [note, start, length] in seconds). The hit is about as loud as the notes: under music it is what makes the day recognisable. The tune is
  // written as [note, start, length] in beats. Notes are MIDI numbers (C5 = 72).
  // The tunes are all free of rights: Jingle Bells (1857), Auld Lang Syne, the Wilhelmus, Happy Birthday (1893), Bach.
  const F = m => 440 * Math.pow(2, (m - 69) / 12);
  const sleigh = (c, t, g = 1, n = 5) => { for (let i = 0; i < n; i++) { const at = t + i * 0.085, k = g * (i % 2 ? 0.6 : 1); noise(c, at, 0.07, 1.5 * k, 5200); [2637, 3322, 4186].forEach(f => tone(c, f, at, 0.13, 0.13 * k)); } };
  const crackle = (c, t, g = 1, n = 6) => { noise(c, t, 0.3, 0.8 * g, 600); for (let i = 0; i < n; i++) noise(c, t + i * 0.05 + Math.random() * 0.03, 0.04, 0.9 * g, 2600); };
  const drum = (c, t, g = 1) => { noise(c, t, 0.14, 0.7 * g, 170); tone(c, 92, t, 0.2, 0.3 * g, "soft"); };
  const DAYS = {
    // Small bells (a struck bar rings at 2.76 times its note too), and sleigh bells for the drum.
    kerst: { v: (c, f, t, len, g) => { tone(c, f, t, len + 0.5, g); tone(c, f * 2.76, t, 0.22, g * 0.22); }, hit: sleigh,
      wifi: [[84, 0, 0.16], [91, 0.17, 0.16], [88, 0.34, 0.16], [96, 0.51, 0.8]],
      up: [84, 88, 91, 96], down: [83, 79], beat: 0.16, motif: 3, call: 6,
      tune: [[88, 0, 1], [88, 1, 1], [88, 2, 2], [88, 4, 1], [88, 5, 1], [88, 6, 2], [88, 8, 1], [91, 9, 1], [84, 10, 1.5], [86, 11.5, 0.5], [88, 12, 4]] },
    // A bright chime with fireworks crackling behind it.
    oudnieuw: { v: (c, f, t, len, g) => { tone(c, f, t, len + 0.3, g); tone(c, f * 1.005, t, len, g * 0.5, "bell", "triangle"); }, hit: crackle,
      wifi: [[77, 0, 0.12], [84, 0.13, 0.12], [89, 0.26, 0.3], [93, 0.56, 0.9]],
      up: [77, 81, 84, 89], down: [77, 72], beat: 0.2, motif: 4, call: 5,
      tune: [[72, 0, 1], [77, 1, 1.5], [77, 2.5, 0.5], [77, 3, 1], [81, 4, 1], [79, 5, 1.5], [77, 6.5, 0.5], [79, 7, 1], [81, 8, 3]] },
    // A brass band with a drum.
    koningsdag: { v: (c, f, t, len, g) => { tone(c, f, t, len, g * 1.1, "soft", "sawtooth"); tone(c, f / 2, t, len, g * 0.7, "soft", "triangle"); }, hit: drum,
      wifi: [[67, 0, 0.13], [67, 0.16, 0.13], [74, 0.32, 0.22], [79, 0.56, 0.6]],
      up: [67, 71, 74, 79], down: [74, 67], beat: 0.24, motif: 3, call: 6,
      tune: [[74, 0, 1], [79, 1, 1], [79, 2, 1], [81, 3, 1], [81, 4, 1], [83, 5, 3]] },
    // A toy horn and a big drum.
    carnaval: { v: (c, f, t, len, g) => { tone(c, f, t, len, g * 0.8, "soft", "square"); tone(c, f * 1.01, t, len, g * 0.45, "soft", "sawtooth"); }, hit: drum,
      wifi: [[79, 0, 0.1], [76, 0.13, 0.1], [79, 0.26, 0.1], [84, 0.42, 0.45]],
      up: [67, 72, 76, 79], down: [70, 64], beat: 0.15, motif: 4, call: 6,
      tune: [[67, 0, 1], [72, 1, 1], [76, 2, 1], [79, 3, 2], [76, 5, 1], [79, 6, 4]] },
    // A hollow organ, a little out of tune, and a breath of wind.
    halloween: { v: (c, f, t, len, g) => { tone(c, f, t, len + 0.15, g, "soft", "triangle"); tone(c, f * 1.012, t, len + 0.15, g * 0.6, "soft", "sawtooth"); }, hit: (c, t, g = 1) => sweep(c, t, 0.5, 0.35 * g, 900, 220),
      wifi: [[62, 0, 0.28], [68, 0.3, 0.28], [65, 0.6, 0.28], [74, 0.9, 0.9]],
      up: [62, 65, 68, 74], down: [65, 59], beat: 0.13, motif: 3, call: 9,
      tune: [[81, 0, 0.6], [79, 0.8, 0.6], [81, 1.6, 4], [79, 6.5, 0.8], [77, 7.3, 0.8], [76, 8.1, 0.8], [74, 8.9, 0.8], [73, 9.7, 2], [74, 12, 4]] },
    // A party blower and a pop.
    verjaardag: { v: (c, f, t, len, g) => { tone(c, f, t, len, g * 0.65, "soft", "square"); tone(c, f * 2, t, len + 0.2, g * 0.6); }, hit: (c, t, g = 1) => { noise(c, t, 0.05, 0.9 * g, 1500); noise(c, t + 0.05, 0.25, 0.2 * g, 5200); },
      wifi: [[72, 0, 0.12], [79, 0.15, 0.12], [76, 0.3, 0.12], [84, 0.45, 0.2], [88, 0.66, 0.6]],
      up: [72, 76, 79, 84], down: [72, 67], beat: 0.24, motif: 4, call: 6,
      tune: [[79, 0, 0.75], [79, 0.75, 0.25], [81, 1, 1], [79, 2, 1], [84, 3, 1], [83, 4, 2.5]] },
  };
  /** The day's version of a moment, or undefined: then it sounds as always (ticks, a tap, a wrong answer). */
  const tune = (c, d, n, t = 0, g = 0.3) => {   // the first n notes of the day's tune
    d.tune.slice(0, n).forEach(([m, at, len]) => d.v(c, F(m), t + at * d.beat, len * d.beat * 0.92, g));
    return t + (d.tune[n - 1][1] + d.tune[n - 1][2]) * d.beat;
  };
  const DAY = {
    ding: (c, d) => { d.hit(c, 0); tune(c, d, d.motif, 0.12); },
    wifi: (c, d) => { d.wifi.forEach(([m, at, len]) => d.v(c, F(m), at, len, 0.28)); d.hit(c, d.wifi[d.wifi.length - 1][1], 0.8); },
    decor: (c, d) => { d.hit(c, 0); d.hit(c, tune(c, d, d.call, 0.12) - 0.1, 0.7); },   // the decoration goes up
    alert: (c, d) => { [0, 0.5].forEach(t => { d.hit(c, t); d.v(c, F(d.up[3]), t, 0.2, 0.34); d.v(c, F(d.up[1]), t + 0.2, 0.26, 0.34); }); },
    swoosh: (c, d) => { d.hit(c, 0, 0.6); d.v(c, F(d.up[3]), 0.2, 0.5, 0.2); },
    rule: (c, d) => { d.v(c, F(d.up[3]), 0, 0.2, 0.24); d.v(c, F(d.up[2]), 0.14, 0.5, 0.24); d.hit(c, 0.14, 0.6); },
    roll: (c, d) => { for (let i = 0; i < 18; i++) noise(c, i * 0.04, 0.03, 0.18 + i * 0.025, 240); d.hit(c, 0.74); d.v(c, F(d.up[3]), 0.76, 0.8, 0.28); },
    pause: (c, d) => { d.hit(c, 0, 0.6); [2, 1, 0].forEach((k, i) => d.v(c, F(d.up[k]), i * 0.2, i === 2 ? 0.9 : 0.25, 0.24)); },
    hostreq: (c, d) => { d.hit(c, 0, 0.5); [0, 0.12].forEach(t => d.v(c, F(d.up[1]), t, 0.1, 0.26)); d.v(c, F(d.up[3]), 0.26, 0.6, 0.28); },
    hostmsg: (c, d) => { d.v(c, F(d.up[2]), 0, 0.12, 0.26); d.v(c, F(d.up[3]), 0.13, 0.5, 0.26); d.hit(c, 0.13, 0.4); },
    lastsong: (c, d) => { [1, 0, 2].forEach((k, i) => d.v(c, F(d.up[k]), i * 0.28, i === 2 ? 1.1 : 0.26, 0.26)); d.v(c, F(d.up[3]), 0.62, 1, 0.16); d.hit(c, 0.56, 0.7); },
    soon: (c, d) => { d.hit(c, 0, 0.7); [3, 1, 2].forEach((k, i) => d.v(c, F(d.up[k]), 0.08 + i * 0.2, i === 2 ? 0.8 : 0.18, 0.26)); },
    question: (c, d) => { d.hit(c, 0); d.up.slice(1).forEach((m, i) => d.v(c, F(m), 0.04 + i * 0.1, i === 2 ? 0.7 : 0.2, 0.28)); },
    reveal: (c, d) => { for (let i = 0; i < 9; i++) noise(c, i * 0.045, 0.035, 0.2 + i * 0.03, 260); d.hit(c, 0.42); d.up.slice(1).forEach(m => d.v(c, F(m), 0.42, 1, 0.18)); },
    hostdj: (c, d) => { [1, 3, 1].forEach((n, i) => d.v(c, F(d.up[n]), i * 0.13, i === 2 ? 0.5 : 0.12, 0.26)); d.hit(c, 0.26, 0.4); },
    yes: (c, d) => d.up.forEach((m, i) => d.v(c, F(m), i * 0.08, i === 3 ? 0.7 : 0.16, 0.26)),
    bingo: (c, d) => { d.up.forEach((m, i) => d.v(c, F(m), i * 0.08, 0.16, 0.26)); d.up.slice(1).forEach(m => d.v(c, F(m), 0.4, 1, 0.18)); d.hit(c, 0.4); d.hit(c, 0.75, 0.7); },
    timeup: (c, d) => { d.v(c, F(d.down[0]), 0, 0.28, 0.32); d.v(c, F(d.down[1]), 0.26, 0.55, 0.32); },
    special: (c, d) => { d.hit(c, 0); d.up.forEach((m, i) => d.v(c, F(m), 0.05 + i * 0.06, 0.5, 0.22)); d.hit(c, 0.4, 0.6); },
    clack: (c, d) => { noise(c, 0, 0.12, 0.9, 900); d.hit(c, 0.05, 0.7); d.v(c, F(d.up[2]), 0.08, 0.6, 0.22); },
    leader: (c, d) => { d.up.slice(0, 3).forEach((m, i) => d.v(c, F(m), i * 0.07, 0.14, 0.22)); [0.22, 0.38].forEach((t, i) => d.v(c, F(d.up[3]), t, i ? 0.7 : 0.12, 0.26)); },
    resume: (c, d) => { d.hit(c, 0); d.up.forEach((m, i) => d.v(c, F(m), i * 0.1, i === 3 ? 0.9 : 0.2, 0.26)); d.hit(c, 0.45, 0.7); },
    newgame: (c, d) => { d.hit(c, 0); const end = tune(c, d, d.call, 0.05); d.up.slice(1).forEach(m => d.v(c, F(m), end, 0.8, 0.2)); d.hit(c, end); },
    request: (c, d) => { d.up.forEach((m, i) => d.v(c, F(m), i * 0.09, 0.25, 0.2)); d.v(c, F(d.up[2]), 0.42, 0.9, 0.2); },
    fanfare: (c, d) => {
      d.tune.forEach(([m, at, len]) => d.v(c, F(m), at * d.beat, len * d.beat * 0.92, 0.28));
      const end = d.tune[d.tune.length - 1][1] * d.beat;
      d.hit(c, 0, 0.7); d.hit(c, end); d.hit(c, end + 0.3, 0.6);
    },
  };
  // The Pakjesrace, a Christmas game: always Christmas, whatever decoration is up. Sleigh bells and the first notes at the
  // start line, a crack of the whip, hooves and bells while they run, a bell for who is in, and Jingle Bells for the winner.
  const X = DAYS.kerst;
  SOUNDS.raceline = c => { sleigh(c, 0, 0.8, 7); tune(c, X, 6, 0.3, 0.28); };
  SOUNDS.racego = c => { noise(c, 0, 0.05, 1.6, 2600); noise(c, 0.05, 0.14, 0.7, 900); sleigh(c, 0.1, 1, 8); X.up.forEach((m, i) => X.v(c, F(m), 0.12 + i * 0.07, i === 3 ? 0.7 : 0.14, 0.28)); };
  SOUNDS.racetrot = c => { [0, 0.11, 0.3, 0.41].forEach((t, i) => { noise(c, t, 0.05, i % 2 ? 0.45 : 0.7, 520); tone(c, i % 2 ? 210 : 165, t, 0.07, 0.12, "soft"); }); sleigh(c, 0, 0.32, 2); sleigh(c, 0.3, 0.32, 2); };
  SOUNDS.racein = c => { X.v(c, F(96), 0, 0.7, 0.3); X.v(c, F(91), 0.1, 0.8, 0.2); sleigh(c, 0.05, 0.6, 4); };
  SOUNDS.racewin = c => { DAY.fanfare(c, X); sleigh(c, 1.28, 0.5, 6); };
  // The welcome show: the logo lands and the day's tune starts, every slide gets a small accent, the whole tune closes it.
  DAY.welcome = (c, d) => { noise(c, 0, 0.35, 1, 120); tone(c, 65, 0, 0.6, 0.45, "soft"); d.hit(c, 0.12); d.hit(c, tune(c, d, d.call, 0.35) - 0.1, 0.7); };
  DAY.card = (c, d) => { d.hit(c, 0, 0.28); d.v(c, F(d.up[1]), 0.1, 0.16, 0.16); d.v(c, F(d.up[3]), 0.24, 0.5, 0.16); };
  DAY.bye = DAY.fanfare;
  DAY.outro = DAY.fanfare;   // the thank-you screen closes the evening with the day's tune

  /** Air that rises: filtered noise whose filter sweeps from f0 to f1. */
  function sweep(c, t, len, g, f0, f1) {
    const at = c.currentTime + t, n = Math.max(1, Math.floor(c.sampleRate * len));
    const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain();
    s.buffer = buf; f.type = "bandpass"; f.Q.value = 2;
    f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len);
    a.gain.value = g;
    s.connect(f); f.connect(a); a.connect(master);
    s.start(at);
  }

  /** Play one sound by name, when sound is on here. */
  function play(name) {
    if (!on || !SOUNDS[name]) return;
    const c = ready();
    if (!c) return;
    const d = DAYS[theme];
    if (d && DAY[name]) DAY[name](c, d);
    else SOUNDS[name](c);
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
      noise(c, t, 0.022, 0.45, 3200);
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
      tone(c, 900 + k * 40, t * 0.9, 0.05, 0.12, "soft", "triangle");
    }
    setTimeout(() => play("tockLast"), ms);
  }

  /** A list that comes in row by row (the top of a round): one note per row, up a scale, every gap seconds. */
  function ladder(rows, delay = 0.2, gap = 0.12) {
    if (!on || !rows) return;
    const c = ready();
    if (!c) return;
    const scale = [N.C6, N.D5 * 2, N.E6, N.G6, N.A5 * 2, N.C7];
    for (let i = 0; i < Math.min(rows, scale.length); i++) tone(c, scale[i], delay + i * gap, 0.3, 0.16, "bell", "triangle");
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
    [53, 60, 65, 69, 72, 77].forEach(k => tone(c, F(k), 0.02, 1.8, 0.1, "soft", "sawtooth"));
  }

  /** The New Year countdown, one call a second with the seconds left. A deep gong opens the minute, a heartbeat comes in
   *  at 30, from 20 a big drum with a note that climbs, from 10 a double beat with brass, from 5 the tension swells and
   *  the last three have a roll. 0: the big bang, a cymbal and a chord, then the day's fanfare. */
  function countdown(secs) {
    if (!on) return;
    const c = ready();
    if (!c) return;
    if (secs === 60) { thud(c, 110, 55, 0, 2.6, 0.22); [220, 331, 467].forEach(f => tone(c, f, 0, 2.4, 0.06)); }
    else if (secs > 20) { if (secs <= 30) { thud(c, 70, 45, 0, 0.22, 0.24); thud(c, 62, 42, 0.24, 0.26, 0.17); } }
    else if (secs > 10) { thud(c, 130, 55, 0, 0.6, 0.6); noise(c, 0, 0.12, 0.9, 300); tone(c, F(65 + 20 - secs), 0, 0.45, 0.22, "soft", "triangle"); }
    else if (secs > 0) {
      const m = 65 + (10 - secs);   // F, a step higher every second: at midnight the chord it was climbing to
      thud(c, 150, 45, 0, 0.7, 0.9); noise(c, 0, 0.14, 0.9, 200); thud(c, 120, 50, 0.5, 0.3, 0.45);
      [m - 12, m - 5, m].forEach(k => tone(c, F(k), 0, 0.5, 0.13, "soft", "sawtooth"));
      if (secs === 5) riser(c, 5);
      if (secs <= 3) for (let i = 0; i < 12; i++) noise(c, 0.08 + i * 0.075, 0.05, 0.25 + 0.1 * (3 - secs) + i * 0.015, 1900);
    } else {
      blast(c);
      setTimeout(() => play("fanfare"), 1500);
    }
  }

  /** The maker's logo flying in: the tension on its own, len seconds, until it slams down. */
  function whoosh(len) { const c = on && ready(); if (c) riser(c, len); }

  function bang() { const c = on && ready(); if (c) blast(c); }
  /** The maker's words, landing one by one: a drum and a brass chord each, climbing to the last (i: 0 to 4). */
  function word(i) {
    const c = on && ready();
    if (!c) return;
    const end = i === 4;
    thud(c, 150, 45, 0, end ? 1.2 : 0.7, 1); noise(c, 0, end ? 1.2 : 0.2, end ? 0.5 : 1.2, end ? 6000 : 220);
    [[41, 53, 60, 65, 69], [46, 53, 62, 65, 70], [43, 55, 62, 67, 71], [48, 55, 64, 67, 72], [41, 53, 65, 72, 77]][i]
      .forEach(k => tone(c, F(k), 0.01, end ? 1.6 : 0.6, end ? 0.13 : 0.2, "soft", "sawtooth"));
  }
  /** Vuurpijl op scherp: the tension, one beat a call. k (0 to 1): how far it is; higher and harder as it goes. */
  function climb(k) {
    const c = on && ready();
    if (!c) return;
    thud(c, 90 + 60 * k, 45, 0, 0.22, 0.9 + 0.9 * k);
    tone(c, F(60 + Math.round(24 * k)), 0, 0.2, 0.5 + 0.35 * k, "soft", "triangle");
  }
  /** A run of small bells going up. */
  function sparkle() {
    const c = on && ready();
    if (c) [77, 81, 84, 89, 93, 96, 101].forEach((k, i) => tone(c, F(k), i * 0.07, 1.1, 0.16));
  }
  /** The maker's name: the bang, a roll that swells under it, and the chord once more. */
  function finale() {
    const c = on && ready();
    if (!c) return;
    blast(c); [84, 89, 93].forEach((k, i) => tone(c, F(k), 0.05 + i * 0.06, 2.2, 0.16, "bell", "triangle"));
    for (let i = 0; i < 9; i++) thud(c, 110, 60, 0.5 + i * 0.09, 0.2, 0.2 + i * 0.05);
    thud(c, 150, 38, 1.35, 1.6, 0.9); noise(c, 1.35, 1.5, 0.4, 6500);
    [53, 60, 65, 72, 77, 81].forEach(k => tone(c, F(k), 1.35, 1.8, 0.1, "soft", "sawtooth"));
  }

  /** Fireworks: a real recording (fireworks.js, only on the screens), cut into its bangs. */
  const BANGS = [[1.39, 0.5], [2.17, 0.65], [2.82, 0.5], [3.33, 1.5]], HISS = 0.4;   // [start, length] in the recording; how loud a rocket is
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
  function piece(c, from, len, g, near, rate) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), at = c.currentTime, end = at + len / rate;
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
  }
  function shell(g = 1) {
    const c = on && ready();
    if (!c) return;
    warm();
    const [from, len] = BANGS[Math.floor(Math.random() * BANGS.length)];
    if (fire) piece(c, from, len, 2 * g, g, 0.88 + Math.random() * 0.24);
  }

  /** A vote to skip the song: a pop that climbs an octave as the votes (part, 0 to 1) get close to enough. */
  function vote(part) {
    if (!on) return;
    const c = ready();
    if (c) tone(c, 700 * Math.pow(2, Math.max(0, Math.min(1, part))), 0, 0.14, 0.24, "soft", "triangle");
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

  return { configure, play, spin, tap, count, ladder, vote, feel, setTheme, countdown, rocket, shell, loud, whoosh, bang, word, sparkle, finale, climb };
})();
