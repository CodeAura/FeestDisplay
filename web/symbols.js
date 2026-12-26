/** The symbols of the screens and the guest page. Icon.svg() gives these first and Lucide (icons.js) for the rest; Icon.solid() swaps what the page already shows. */
/* ---------- one set of symbols: solid shapes in one colour, same roundness everywhere ---------- */
const GLYPH = (() => {
  const f = d => `<path fill="currentColor" stroke="none" fill-rule="evenodd" d="${d}"/>`, l = (d, w = 2.8) => `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
  const vol = d => `<path fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="${d}"/>`;
  const rond = "M12 1.8a10.2 10.2 0 1 0 0 20.4a10.2 10.2 0 1 0 0-20.4Z";
  const ster = vol("M12 3.2l2.6 5.7 6.2.7-4.6 4.2 1.3 6.1L12 16.8l-5.5 3.1 1.3-6.1L3.2 9.6l6.2-.7Z");
  return {
    "mic-vocal": `<rect x="7.8" y="1.8" width="8.4" height="13" rx="4.2" fill="currentColor" stroke="none"/>` + l("M4.6 11.5a7.4 7.4 0 0 0 14.8 0M12 19v2.6", 2.6),
    rocket: f("M12 1.2c3.300 2.500 4.600 5.900 4.600 9.500V17H7.400v-6.300c0-3.600 1.300-7 4.600-9.500ZM12 7a2 2 0 1 0 0 4a2 2 0 1 0 0-4Z") + vol("M5.800 12.500 3.200 18.500l2.600-.8ZM18.200 12.500l2.600 6-2.600-.8Z") + l("M12 19.300v2.700", 2.800),
    hand: l("M7.6 12V6.2M11 11V3.8M14.4 11V4.6M17.8 12.5V7.4", 2.7) + vol("M7.4 11.5h10.6v3.300a5.900 5.900 0 0 1-10.300 3.900L4.2 14.300a1.300 1.300 0 0 1 2-1.7l1.2 1Z"),
    flame: vol("M12.6 2.6c.6 3.6 5.900 5.7 5.900 11.2a6.5 6.5 0 0 1-13 0c0-2.7 1.300-4.4 2.6-5.8.4 1.5 1.100 2.300 2 2.7C9.8 7.8 10.6 4.7 12.6 2.6Z"),
    trophy: vol("M7.4 3h9.2v6.6a4.6 4.6 0 0 1-9.2 0Z") + l("M6.6 5H3.4c0 3 1.2 5 4 5.4M17.4 5h3.2c0 3-1.2 5-4 5.4", 2.2) + l("M12 14.5v4M8 21h8", 2.8),
    pencil: vol("M15.2 4.2l4.6 4.6L8.6 20l-5.4 1 1-5.4Z"),
    music: l("M8.8 17.5V5.2l10.8-2v12.300", 2.7) + `<circle cx="6" cy="17.7" r="3.7" fill="currentColor" stroke="none"/><circle cx="16.8" cy="15.7" r="3.7" fill="currentColor" stroke="none"/>`,
    hourglass: l("M5.4 2.8h13.2M5.4 21.2h13.2") + vol("M7.6 3.5h8.8c0 4.2-2 6.2-3.6 8.5 1.6 2.300 3.6 4.300 3.6 8.5H7.6c0-4.2 2-6.2 3.6-8.5-1.6-2.300-3.6-4.300-3.6-8.5Z"),
    bell: vol("M12 3a6 6 0 0 0-6 6c0 4.2-1.2 5.6-2.2 7.4h16.4C19.2 14.6 18 13.2 18 9a6 6 0 0 0-6-6Z") + l("M9.8 20.8h4.4"),
    "grid-3x3": [3, 9.5, 16].map(y => [3, 9.5, 16].map(x => `<rect x="${x}" y="${y}" width="5" height="5" rx="1.4" fill="currentColor" stroke="none"/>`).join("")).join(""),
    vote: f("M4.5 10.5h3l3 3h3l3-3h3A2 2 0 0 1 21.5 12.5v6a2.5 2.5 0 0 1-2.5 2.5H5a2.5 2.5 0 0 1-2.5-2.5v-6a2 2 0 0 1 2-2Z") + l("M8.4 6l2.6 2.6 5-5.6"),
    "skip-forward": vol("M4.8 5l9.6 7-9.6 7Z") + l("M19.2 5v14", 3),
    "message-square-text": f("M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6.5L7.6 21.7A1 1 0 0 1 6 20.900V18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM7.5 7.300a1.2 1.2 0 0 0 0 2.4h9a1.2 1.2 0 0 0 0-2.4ZM7.5 11.5a1.2 1.2 0 0 0 0 2.4h5.5a1.2 1.2 0 0 0 0-2.4Z"),
    camera: f("M9 3.5h6l1.7 2.5H19a3 3 0 0 1 3 3v8.5a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h2.300ZM12 8.4a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9Z"),
    images: f("M5 3.5h14a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3ZM8 7a2 2 0 1 0 0 4a2 2 0 1 0 0-4ZM4.8 17.8h14.4l-5-7-3.7 4.7-2-2Z"),
    users: `<circle cx="9" cy="7.5" r="4.2" fill="currentColor" stroke="none"/>` + f("M1.5 20.5c0-4.4 3.2-7.2 7.5-7.2s7.5 2.8 7.5 7.2Z") + l("M16.5 4.2a3.6 3.6 0 0 1 0 6.6M19 14.300c1.8 1 2.900 3 3 5.300", 2.4),
    "circle-check": f(rond + "M16 7.900l-5.5 5.7-2.5-2.4a1.300 1.300 0 0 0-1.8 1.900l3.5 3.300a1.300 1.300 0 0 0 1.8 0l6.4-6.7A1.300 1.300 0 0 0 16 7.900Z"),
    "circle-question-mark": f(rond) + `<path d="M9 9.300a3.100 3.100 0 1 1 4.7 2.7c-1.100.6-1.7 1.100-1.7 2.300M12 17.4v.01" fill="none" stroke="#17171b" stroke-width="2.4" stroke-linecap="round"/>`,
    timer: f("M12 4.4a8.900 8.900 0 1 0 0 17.8a8.900 8.900 0 1 0 0-17.8ZM12 7.900a1.2 1.2 0 0 0-1.2 1.2v4.4a1.2 1.2 0 0 0 2.4 0V9.100A1.2 1.2 0 0 0 12 7.900Z") + l("M9.6 1.900h4.8", 2.6),
    crown: vol("M3.2 7.2l4.5 3.900L12 4l4.300 7.100 4.5-3.900-1.7 11.6H4.900Z"),
    wifi: l("M2.6 9.2a13.6 13.6 0 0 1 18.8 0M6.4 13.4a8.2 8.2 0 0 1 11.2 0") + `<circle cx="12" cy="18" r="2.100" fill="currentColor" stroke="none"/>`,
    "wifi-off": l("M2.6 9.2a13.6 13.6 0 0 1 4.6-3M11 5.300a13.6 13.6 0 0 1 10.400 3.900M6.4 13.4a8.2 8.2 0 0 1 3.600-2.100M16 12.200l1.600 1.200M3.500 2.800l17 17.400") + `<circle cx="12" cy="18" r="2.100" fill="currentColor" stroke="none"/>`,
    pause: `<rect x="5" y="3.5" width="5" height="17" rx="1.7" fill="currentColor" stroke="none"/><rect x="14" y="3.5" width="5" height="17" rx="1.7" fill="currentColor" stroke="none"/>`,
    coffee: f("M3 8h14v7a5.5 5.5 0 0 1-5.5 5.5h-3A5.5 5.5 0 0 1 3 15Z") + l("M17.2 10h1.300a2.6 2.6 0 0 1 0 5.2h-1.7", 2.300) + l("M7.5 2.5v2.300M12.5 2.5v2.300", 2.300),
    megaphone: vol("M4 9h5l9.5-5v15L9 14.5H4Z") + l("M7.6 15.5l1.300 5", 3),
    "triangle-alert": f("M10 3.7a2.300 2.300 0 0 1 4 0l8 14a2.300 2.300 0 0 1-2 3.5H4a2.300 2.300 0 0 1-2-3.5ZM12 7.7a1.300 1.300 0 0 0-1.300 1.300v4a1.300 1.300 0 0 0 2.6 0V9A1.300 1.300 0 0 0 12 7.7ZM12 15.5a1.4 1.4 0 1 0 0 2.8a1.4 1.4 0 1 0 0-2.8Z"),
    sparkles: ster, star: ster,
    "party-popper": vol("M8.2 8.8l7 7L3.6 20.4Z") + l("M12.5 7.5c1.5-1 1.7-2.8.9-4.5M16.5 11.5c1.100-1.7 2.900-1.900 4.5-1M16 8l3.5-3.5", 2.4),
    gift: f("M3.5 12.8h7.300V22H6a2.5 2.5 0 0 1-2.5-2.5ZM13.2 12.8h7.300v6.7A2.5 2.5 0 0 1 18 22h-4.8ZM3.5 7h7.300v4H2.5V8a1 1 0 0 1 1-1ZM13.2 7h7.300a1 1 0 0 1 1 1v3h-8.300Z") + l("M12 6.5C8 6.5 6.5 4.7 7.5 3.2S11.5 3 12 6.5C12.5 3 15.5 1.7 16.5 3.2S16 6.5 12 6.5", 2.100),
    headphones: l("M4 15v-2.5a8 8 0 0 1 16 0V15") + `<rect x="2.6" y="13.5" width="5.4" height="8" rx="2.2" fill="currentColor" stroke="none"/><rect x="16" y="13.5" width="5.4" height="8" rx="2.2" fill="currentColor" stroke="none"/>`,
    "thumbs-down": f("M2.5 4.5h3.7v10H2.5ZM8 4h9.300a2.300 2.300 0 0 1 2.300 1.8l1.8 6.7a2.300 2.300 0 0 1-2.2 2.900h-4.7l.6 3.900a2.2 2.2 0 0 1-4.100 1.4L8 14.5Z"),
    smartphone: f("M8 1.5h8a2.5 2.5 0 0 1 2.5 2.5v16a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 20V4A2.5 2.5 0 0 1 8 1.5ZM10.5 18a1 1 0 0 0 0 2h3a1 1 0 0 0 0-2Z"),
    "list-music": l("M3 5.5h12M3 11.5h8M3 17.5h6") + `<circle cx="16" cy="18" r="3.4" fill="currentColor" stroke="none"/>` + l("M18.300 17.5V8.5l3 1.2", 2.300),
    x: l("M5.5 5.5l13 13M18.5 5.5l-13 13", 3.2), check: l("M4 12.5l5.300 5.2L20 6.5", 3.2)
  };
})();
GLYPH["circle-help"] = GLYPH["help-circle"] = GLYPH["circle-question-mark"]; GLYPH.image = GLYPH.images; GLYPH["message-square"] = GLYPH["message-square-text"];
{ const oud = Icon.svg.bind(Icon), nieuw = (n, c = "") => GLYPH[n] ? `<svg class="ic${c ? " " + c : ""}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${GLYPH[n]}</svg>` : oud(n, c).replace('stroke-width="2"', 'stroke-width="2.6"'), was = new Map(); const t = document.createElement("div");
  for (const n of Object.keys(GLYPH)) { t.innerHTML = oud(n); if (t.firstChild) was.set(t.firstChild.innerHTML, n); }
  Icon.svg = nieuw; Icon.solid = () => document.querySelectorAll("svg.ic").forEach(e => { const n = was.get(e.innerHTML); if (n) { e.innerHTML = GLYPH[n]; ["stroke", "stroke-width"].forEach(a => e.removeAttribute(a)); } }); Icon.solid(); }
