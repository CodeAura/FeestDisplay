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
    master.connect(lim); lim.connect(out); out.connect(top); top.connect(trim);
    last = ctx.createGain(); last.gain.value = soft;   // after both limiters, or they would lift it again
    trim.connect(last); last.connect(ctx.destination);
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
    // A new version is ready: two steps up and an open chord that shines, unlike anything that waits for an answer.
    hostupdate: c => {
      [N.C5, N.G5, N.E5, N.C6].forEach((f, i) => tone(c, f, i * 0.13, 0.32, 0.28, "bell", "triangle"));
      [N.E6, N.G6].forEach((f, i) => tone(c, f, 0.56 + i * 0.05, 1.3, 0.2)); tone(c, N.C7, 0.74, 1.2, 0.1);
    },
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


  // The island opens and closes, a small line of news in it
  SOUNDS.eiland = c => { sweep(c, 0, 0.3, 0.3, 500, 2600); tone(c, N.G5, 0.05, 0.3, 0.2); tone(c, N.C6, 0.15, 0.7, 0.24); };
  SOUNDS.eilanddicht = c => { tone(c, N.C6, 0, 0.16, 0.1, "soft"); tone(c, N.G5, 0.09, 0.3, 0.1, "soft"); };
  SOUNDS.pil = c => { tone(c, N.E6, 0, 0.12, 0.12, "soft"); tone(c, N.A5, 0.07, 0.3, 0.12, "soft"); };
  // The title of a game: two halves that slam together, and apart again
  SOUNDS.titelin = c => { noise(c, 0, 0.28, 1.1, 110); tone(c, 62, 0, 0.5, 0.42, "soft"); noise(c, 0, 0.05, 0.5, 1500); };
  SOUNDS.titeluit = c => { sweep(c, 0, 0.55, 0.42, 300, 3400); };
  // A name lands
  SOUNDS.naam = c => { noise(c, 0, 0.2, 0.9, 150); tone(c, 78, 0, 0.4, 0.36, "soft"); [N.C6, N.E6, N.G6].forEach((f, i) => tone(c, f, 0.04 + i * 0.05, 0.9, 0.2)); };
  SOUNDS.kaart = c => { noise(c, 0, 0.06, 0.55, 750); tone(c, 330, 0, 0.12, 0.16, "soft"); };
  SOUNDS.rij = c => { noise(c, 0, 0.035, 0.35, 1900); tone(c, N.E5, 0, 0.12, 0.1, "soft"); };
  SOUNDS.druk = c => { noise(c, 0, 0.05, 1.1, 420); tone(c, 105, 0, 0.18, 0.4, "soft"); noise(c, 0.13, 0.04, 0.5, 1100); };
  // The next song: air that rises, the cover fills the screen, flies off and lands in its place
  SOUNDS.wisselin = c => sweep(c, 0, 0.56, 0.45, 220, 3600);
  SOUNDS.wisselvol = c => { noise(c, 0, 0.4, 1.2, 100); tone(c, 55, 0, 0.7, 0.45, "soft"); tone(c, N.G5, 0.02, 0.9, 0.14); };
  SOUNDS.wisseluit = c => sweep(c, 0, 0.8, 0.34, 3000, 260);
  SOUNDS.wisselland = c => { noise(c, 0, 0.08, 0.6, 380); tone(c, N.C6, 0.01, 0.5, 0.16); };
  // A photo: the shutter, then the picture is there
  SOUNDS.foto = c => { noise(c, 0, 0.03, 1, 3400); noise(c, 0.075, 0.045, 0.8, 2100); tone(c, N.G5, 0.12, 0.6, 0.16); };
  SOUNDS.fotoweg = c => sweep(c, 0, 0.4, 0.22, 2200, 500);
  SOUNDS.dia = c => sweep(c, 0, 0.9, 0.12, 500, 1700);
  SOUNDS.balk = c => { sweep(c, 0, 0.3, 0.4, 500, 3800); noise(c, 0.28, 0.12, 0.7, 240); };
  SOUNDS.vel = c => { noise(c, 0, 0.16, 0.4, 2600); noise(c, 0.2, 0.09, 0.5, 500); };
  SOUNDS.radstop = c => { noise(c, 0, 0.12, 1, 900); noise(c, 0, 0.3, 1, 120); tone(c, 70, 0, 0.6, 0.42, "soft"); tone(c, N.C6, 0.06, 0.9, 0.22); };
  // Sinterklaas: a wooden flute and hooves on the roof ("Zie ginds komt de stoomboot", a folk tune from before 1850)
  const hoef = (c, t, g = 1) => [0, 0.12, 0.3, 0.42].forEach((x, i) => { noise(c, t + x, 0.05, (i % 2 ? 0.6 : 0.95) * g, 560); tone(c, i % 2 ? 230 : 180, t + x, 0.07, 0.16 * g, "soft"); });
  DAYS.sint = { v: (c, f, t, len, g) => { tone(c, f, t, len + 0.1, g, "soft", "triangle"); tone(c, f * 2, t, len, g * 0.35, "soft"); }, hit: hoef,
    wifi: [[72, 0, 0.14], [76, 0.16, 0.14], [79, 0.32, 0.5]], up: [72, 76, 79, 84], down: [76, 72], beat: 0.2, motif: 4, call: 6,
    tune: [[67, 0, 1], [72, 1, 1], [72, 2, 1], [72, 3, 1], [76, 4, 2], [72, 6, 1], [76, 7, 1], [79, 8, 3]] };
  // The same moments on a holiday: the day's own instrument and drum on top of the hit
  const plof = (c, g = 1) => { noise(c, 0, 0.24, g, 120); tone(c, 66, 0, 0.45, 0.4 * g, "soft"); };
  DAY.eiland = (c, d) => { sweep(c, 0, 0.3, 0.22, 500, 2600); d.v(c, F(d.up[1]), 0.05, 0.14, 0.18); d.v(c, F(d.up[3]), 0.17, 0.4, 0.22); d.hit(c, 0.17, 0.3); };
  DAY.eilanddicht = (c, d) => { d.v(c, F(d.up[2]), 0, 0.1, 0.09); d.v(c, F(d.up[0]), 0.1, 0.2, 0.09); };
  DAY.pil = (c, d) => { d.v(c, F(d.up[2]), 0, 0.08, 0.12); d.v(c, F(d.up[1]), 0.09, 0.2, 0.12); };
  DAY.titelin = (c, d) => { plof(c); d.hit(c, 0, 0.7); d.v(c, F(d.up[0]), 0, 0.5, 0.2); d.v(c, F(d.up[2]), 0, 0.5, 0.16); };
  DAY.titeluit = (c, d) => { SOUNDS.titeluit(c); d.hit(c, 0.3, 0.3); };
  DAY.naam = (c, d) => { plof(c, 0.8); d.hit(c, 0, 0.8); d.up.forEach((m, i) => d.v(c, F(m), 0.04 + i * 0.08, i === 3 ? 0.7 : 0.12, 0.24)); };
  DAY.rij = (c, d) => { noise(c, 0, 0.035, 0.3, 1900); d.v(c, F(d.up[0]), 0, 0.09, 0.12); };
  DAY.kaart = (c, d) => { noise(c, 0, 0.06, 0.5, 750); d.v(c, F(d.up[1]), 0, 0.1, 0.13); };
  DAY.wisselvol = (c, d) => { plof(c, 1.1); d.hit(c, 0.05, 0.7); d.v(c, F(d.up[0]), 0.02, 0.5, 0.18); d.v(c, F(d.up[2]), 0.16, 0.5, 0.18); };
  DAY.wisselland = (c, d) => { noise(c, 0, 0.08, 0.5, 380); d.v(c, F(d.up[3]), 0.01, 0.35, 0.16); };
  DAY.foto = (c, d) => { noise(c, 0, 0.03, 1, 3400); noise(c, 0.075, 0.045, 0.8, 2100); d.v(c, F(d.up[1]), 0.12, 0.12, 0.16); d.v(c, F(d.up[2]), 0.24, 0.4, 0.16); };
  DAY.balk = (c, d) => { SOUNDS.balk(c); d.hit(c, 0.28, 0.7); };
  DAY.radstop = (c, d) => { noise(c, 0, 0.12, 1, 900); plof(c); d.hit(c, 0.05, 0.8); d.v(c, F(d.up[3]), 0.06, 0.6, 0.24); };
  /** What guests do, heard: n steps up a scale that is never out of tune, in the day's own instrument. */
  const TRAP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  function trap(n, g = 0.14) { if (!on) return; const c = ready(); if (!c) return; const d = DAYS[theme], f = F((d ? d.up[0] : 72) + TRAP[Math.min(n, TRAP.length - 1)]); if (d) d.v(c, f, 0, 0.12, g); else { tone(c, f, 0, 0.22, g); noise(c, 0, 0.02, 0.25, 3000); } }
  /** The pen on the paper, as long as the stroke. */
  function pen(n) { if (!on) return; const c = ready(); if (!c) return; for (let i = 0; i < Math.min(4, n); i++) sweep(c, i * 0.09 + Math.random() * 0.02, 0.08, 0.16, 2600 + Math.random() * 900, 3800 + Math.random() * 900); }
  SOUNDS.inhaal = c => { sweep(c, 0, 0.28, 0.4, 700, 3200); sleigh(c, 0.06, 0.45, 3); tone(c, N.G5, 0.04, 0.12, 0.16); tone(c, N.C6, 0.14, 0.35, 0.18); };
  // The startup: the dot falls, writes the f, the tile lands, the screen opens
  SOUNDS.spval = c => { noise(c, 0, 0.06, 0.6, 500); tone(c, 190, 0, 0.16, 0.3, "soft"); tone(c, N.E5, 0.02, 0.25, 0.12); };
  SOUNDS.spschrijf = c => { sweep(c, 0, 0.62, 0.32, 700, 3400); [N.C5, N.E5, N.G5].forEach((f, i) => tone(c, f, i * 0.17, 0.3, 0.12)); };
  SOUNDS.spland = c => { noise(c, 0, 0.3, 1.1, 110); tone(c, 65, 0, 0.6, 0.45, "soft"); [N.C5, N.G5, N.C6, N.E6].forEach((f, i) => tone(c, f, 0.02 + i * 0.03, 1.2, 0.16)); };
  DAY.spland = (c, d) => { noise(c, 0, 0.3, 1.1, 110); tone(c, 65, 0, 0.6, 0.45, "soft"); d.hit(c, 0.02, 0.8); d.up.forEach((m, i) => d.v(c, F(m), 0.04 + i * 0.07, i === 3 ? 0.8 : 0.12, 0.22)); };
  SOUNDS.spopen = c => { sweep(c, 0, 0.58, 0.45, 250, 3600); noise(c, 0.58, 0.3, 0.9, 120); tone(c, N.C6, 0.6, 0.9, 0.16); tone(c, N.G5, 0.6, 0.9, 0.12); };
  SOUNDS.ruil = c => { sweep(c, 0, 0.5, 0.35, 400, 3000); noise(c, 0.44, 0.09, 0.7, 300); };
  // The end of the evening: a number slams in and counts up, the winner, and the record that slows down for the Party Break
  SOUNDS.eindcijfer = c => { noise(c, 0, 0.2, 1, 130); tone(c, 70, 0, 0.4, 0.38, "soft"); noise(c, 0, 0.04, 0.45, 1700); };
  SOUNDS.eindtel = c => { for (let i = 0; i < 11; i++) { const t = 0.6 * (1 - Math.sqrt(1 - i / 11)); noise(c, t, 0.02, 0.3, 2600); tone(c, 700 + i * 55, t, 0.05, 0.07, "soft"); } tone(c, N.C6, 0.6, 0.5, 0.16); };
  SOUNDS.eindwinst = c => { noise(c, 0, 0.35, 1.2, 110); tone(c, 58, 0, 0.7, 0.45, "soft"); [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(c, f, 0.03 + i * 0.09, 0.4, 0.22, "bell", "triangle")); [N.C6, N.E6, N.G6].forEach(f => tone(c, f, 0.45, 1.5, 0.17)); };
  SOUNDS.plaatstop = c => { sweep(c, 0, 2.4, 0.5, 1900, 90); [N.G5, N.E5, N.C5, N.G5 / 2, N.E5 / 2, N.C5 / 2].forEach((f, i) => tone(c, f, 0.06 * i * (i + 4), 0.3 + i * 0.12, 0.15, "soft", "triangle")); for (let i = 0; i < 7; i++) noise(c, 0.3 + i * i * 0.05, 0.02, 0.35, 3600); };
  DAY.eindcijfer = (c, d) => { plof(c, 0.9); d.hit(c, 0, 0.6); };
  DAY.eindwinst = (c, d) => { plof(c, 1.1); d.hit(c, 0, 0.9); d.up.forEach((m, i) => d.v(c, F(m), 0.04 + i * 0.1, i === 3 ? 1.1 : 0.14, 0.26)); d.hit(c, 0.44, 0.6); };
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
  function shell(g = 1) {
    const c = on && ready();
    if (!c) return;
    warm();
    const [from, len] = BANGS[Math.floor(Math.random() * BANGS.length)];
    if (fire) piece(c, from, len, 2 * g, g, 0.88 + Math.random() * 0.24);
  }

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

  return { trap, pen, hearth, log, configure, play, spin, tap, count, ladder, vote, feel, setTheme, countdown, rocket, shell, loud, whoosh, bang, word, sparkle, finale, climb, santa, gothic };
})();
