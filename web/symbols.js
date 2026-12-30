/** The symbols of the screens, the guest page and the dashboard. Icon.svg() gives these first and Lucide (icons.js) for the rest; Icon.solid() swaps what the page already shows. */
/* ---------- one set of symbols: solid shapes in one colour, same roundness everywhere ---------- */
const GLYPH = (() => {
  const f = d => `<path fill="currentColor" stroke="none" fill-rule="evenodd" d="${d}"/>`, l = (d, w = 2.8) => `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
  const vol = d => `<path fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="${d}"/>`;
  const rond = "M12 1.8a10.2 10.2 0 1 0 0 20.4a10.2 10.2 0 1 0 0-20.4Z";
  const ster = vol("M12 3.2l2.6 5.7 6.2.7-4.6 4.2 1.3 6.1L12 16.8l-5.5 3.1 1.3-6.1L3.2 9.6l6.2-.7Z");
  // The badges behind a name (Icon.rollen): a crown, two people, a hand, a cake, a record, a glass and a chef's hat.
  const kroon = vol("M3.6 7.6l4.600 3.700L12 4.600l3.800 6.700 4.600-3.700-1.700 9.200H5.300Z") + l("M5.600 20.600h12.800", 2.600);
  const mede = `<circle cx="8.600" cy="7.800" r="4.200" fill="currentColor" stroke="none"/>` + f("M1.200 20.600c0-4.600 3-7.200 7.400-7.200s7.400 2.600 7.400 7.200Z") + l("M15.800 4.600a3.600 3.600 0 0 1 0 6.600M18.800 14.400c1.800 1 2.800 2.800 2.900 5", 2.400);
  const glas = vol("M3.800 4.400h16.400L12 13.200Z") + l("M12 13v7.200M7.400 20.800h9.200", 2.600);
  const muts = f("M7 15.400V14a5 5 0 1 1 .9-9.700 5.100 5.100 0 0 1 8.200 0A5 5 0 1 1 17 14v1.400Z") + f("M7 17.200h10v2.600a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2Z");
  const taart = f("M12 .6c1.500 1.600 2.200 2.500 2.200 3.500a2.200 2.200 0 0 1-4.400 0c0-1 .7-1.900 2.200-3.500Z") + l("M12 7.600v2", 2.800) + f("M5.400 9.200h13.200a3.200 3.200 0 0 1 3.200 3.200v7.800a2 2 0 0 1-2 2H4.200a2 2 0 0 1-2-2v-7.800a3.200 3.200 0 0 1 3.200-3.200ZM2.200 14.200v2.300c1.700 0 1.700 1.400 3.300 1.400s1.600-1.400 3.250-1.400 1.600 1.400 3.250 1.400 1.600-1.400 3.250-1.400 1.600 1.400 3.250 1.400 1.600-1.400 3.300-1.400v-2.300c-1.700 0-1.700 1.400-3.300 1.400s-1.600-1.400-3.250-1.400-1.600 1.400-3.250 1.400-1.600-1.400-3.250-1.400-1.600 1.400-3.250 1.400-1.600-1.400-3.300-1.400Z");
  const plaat = f("M12 1.800a10.200 10.200 0 1 0 0 20.400a10.200 10.200 0 1 0 0-20.400ZM12 9.200a2.800 2.800 0 1 1 0 5.600a2.800 2.800 0 1 1 0-5.600ZM12 4.300a7.700 7.700 0 0 0-7.700 7.700h1.900a5.800 5.800 0 0 1 5.800-5.800ZM12 19.700a7.700 7.700 0 0 0 7.700-7.700h-1.900a5.800 5.800 0 0 1-5.800 5.800Z");
  return {
    "volume-x": vol("M3.4 9.400h3.800L12 5.200v13.600l-4.800-4.200H3.400Z") + l("M16.200 9.200l5.200 5.600M21.400 9.200l-5.200 5.600", 2.600),
    "rol-host": kroon, "rol-mede-host": mede, "rol-jarig": taart, "rol-dj": plaat, "rol-bar": glas, "rol-keuken": muts,
    "mic-vocal": `<rect x="7.8" y="1.8" width="8.4" height="13" rx="4.2" fill="currentColor" stroke="none"/>` + l("M4.6 11.5a7.4 7.4 0 0 0 14.8 0M12 19v2.6", 2.6),
    automodus: l("M3.4 10.6A8.800 8.800 0 0 1 19 6.700M20.600 13.400A8.800 8.800 0 0 1 5 17.300", 2.5) + vol("M20.600 3.600v4.600H16ZM3.400 20.400v-4.600H8Z") + vol("M10.400 9.300l4.600 2.700-4.600 2.700Z"),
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
    flag: l("M5.200 21.200V3.200", 2.8) + vol("M6.400 4.200h12.600l-3.200 4.600 3.200 4.600H6.400Z"),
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
    list: l("M8.500 5.500h12M8.500 12h12M8.500 18.500h12M3.500 5.500h.01M3.500 12h.01M3.500 18.500h.01", 3.200),
    "list-music": l("M3 5.5h12M3 11.5h8M3 17.5h6") + `<circle cx="16" cy="18" r="3.4" fill="currentColor" stroke="none"/>` + l("M18.300 17.5V8.5l3 1.2", 2.300),
    house: vol("M12 3.4 3.6 10.4V20h5.600v-5.600h5.600V20h5.600v-9.600Z"),
    tv: f("M5 6.500h14a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9.500a3 3 0 0 1 3-3Z") + l("M7.800 2.500 12 6.500l4.200-4", 2.4),
    monitor: f("M5 3h14a3 3 0 0 1 3 3v8.500a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z") + l("M8 21h8", 2.6),
    settings: `<path fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" fill-rule="evenodd" d="M9.8 4.7L10.0 1.8L14.0 1.8L14.2 4.7L15.5 5.3L17.8 3.4L20.6 6.2L18.7 8.5L19.3 9.8L22.2 10.0L22.2 14.0L19.3 14.2L18.7 15.5L20.6 17.8L17.8 20.6L15.5 18.7L14.2 19.3L14.0 22.2L10.0 22.2L9.8 19.3L8.5 18.7L6.2 20.6L3.4 17.8L5.3 15.5L4.7 14.2L1.8 14.0L1.8 10.0L4.7 9.8L5.3 8.5L3.4 6.2L6.2 3.4L8.5 5.3ZM12 8.300a3.700 3.700 0 1 0 0 7.400a3.700 3.700 0 1 0 0-7.400Z"/>`,
    play: vol("M7 4.200 19 12 7 19.800Z"), "skip-back": vol("M19.2 5l-9.600 7 9.600 7Z") + l("M4.8 5v14", 3),
    "volume-1": vol("M3.500 9.500h3.700L12 5.200v13.600l-4.800-4.300H3.500Z") + l("M16 9.300a4 4 0 0 1 0 5.400", 2.6),
    "volume-2": vol("M3.500 9.500h3.700L12 5.200v13.600l-4.800-4.300H3.500Z") + l("M16 9.300a4 4 0 0 1 0 5.400M18.900 6.200a8.300 8.300 0 0 1 0 11.600", 2.6),
    lightbulb: vol("M12 2.800a6.400 6.400 0 0 0-3.700 11.600c.5.400.7 1 .7 1.600h6c0-.6.2-1.200.7-1.600A6.400 6.400 0 0 0 12 2.800Z") + l("M9.800 20.500h4.400", 2.6),
    lock: f("M6.500 10.500h11A2.500 2.500 0 0 1 20 13v6.500a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 19.500V13a2.500 2.500 0 0 1 2.500-2.500Z") + l("M7.800 10.500V7.200a4.200 4.200 0 0 1 8.400 0v3.300", 2.6),
    download: l("M12 3v11M7 9.800l5 5 5-5M4 20.500h16"), "arrow-left": l("M20 12H4.500M11 5l-7 7 7 7", 3), plus: l("M12 4.500v15M4.500 12h15", 3.2), menu: l("M4 6.500h16M4 12h16M4 17.500h16", 2.8),
    "sliders-horizontal": l("M3 7h8M19 7h2M3 17h2M13 17h8", 2.6) + `<circle cx="15" cy="7" r="3.300" fill="currentColor" stroke="none"/><circle cx="9" cy="17" r="3.300" fill="currentColor" stroke="none"/>`,
    "grip-vertical": [5, 12, 19].map(y => [8.500, 15.500].map(x => `<circle cx="${x}" cy="${y}" r="1.900" fill="currentColor" stroke="none"/>`).join("")).join(""),
    "door-closed": f("M7 2.500h10A2 2 0 0 1 19 4.500V20h2v2H3v-2h2V4.500a2 2 0 0 1 2-2ZM14.800 11a1.400 1.400 0 1 0 0 2.800a1.400 1.400 0 1 0 0-2.800Z"),
    "flip-horizontal-2": vol("M3.500 18.500 9 6v12.500ZM20.500 18.500 15 6v12.500Z") + l("M12 3v2.500M12 10.800v2.500M12 18.500V21", 2.2),
    "paw-print": `<ellipse cx="4.900" cy="11.500" rx="2.200" ry="2.700" fill="currentColor" stroke="none"/><ellipse cx="9.300" cy="6" rx="2.300" ry="3" fill="currentColor" stroke="none"/><ellipse cx="14.700" cy="6" rx="2.300" ry="3" fill="currentColor" stroke="none"/><ellipse cx="19.100" cy="11.500" rx="2.200" ry="2.700" fill="currentColor" stroke="none"/>` + vol("M12 12c-2.600 0-5 3.300-5 5.700 0 3.300 3.300 2 5 2s5 1.300 5-2c0-2.400-2.400-5.700-5-5.700Z"),
    "qr-code": [[3, 3], [14, 3], [3, 14]].map(([x, y]) => `<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M${x + 1.500} ${y}h4a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500h-4a1.500 1.500 0 0 1-1.500-1.500v-4a1.500 1.500 0 0 1 1.500-1.500ZM${x + 2.200} ${y + 2.200}v2.600h2.600v-2.600Z"/>`).join("") + f("M14 14h3v3h-3ZM18 18h3v3h-3ZM18.500 14H21v2.500h-2.500ZM14 18.500h2.500V21H14Z"),
    cpu: f("M8 5h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM9.500 9.500v5h5v-5Z") + l("M9 2v2.500M15 2v2.500M9 19.500V22M15 19.500V22M2 9h2.500M2 15h2.500M19.500 9H22M19.500 15H22", 2.2),
    laptop: f("M6 4h12a2.500 2.500 0 0 1 2.500 2.500V16h-17V6.500A2.500 2.500 0 0 1 6 4Z") + l("M2.800 19.500h18.400", 2.8),
    footprints: `<g fill="currentColor" stroke="none"><ellipse cx="7.500" cy="7.500" rx="3.300" ry="4.700"/><rect x="5" y="13.600" width="5" height="4.200" rx="2.100"/><ellipse cx="16.500" cy="10.800" rx="3.300" ry="4.700"/><rect x="14" y="16.900" width="5" height="4.200" rx="2.100"/></g>`,
    cigarette: `<rect x="2" y="14" width="13.500" height="5" rx="1.300" fill="currentColor" stroke="none"/><rect x="17" y="14" width="2" height="5" rx=".7" fill="currentColor" stroke="none"/><rect x="20.200" y="14" width="2" height="5" rx=".7" fill="currentColor" stroke="none"/>` + l("M17.600 10.500c0-2.400-2.800-2-2.800-4.200M21.300 10.500c0-3.700-2.900-3.800-2.900-6.500", 2.2),
    moon: vol("M10 3.600a8.600 8.600 0 1 0 10.400 10.400A7.600 7.600 0 0 1 10 3.600Z"),
    wine: vol("M7.200 3h9.600c.7 4.500-.6 9-4.800 9s-5.500-4.500-4.800-9Z") + l("M12 12.500v8M8 21h8", 2.6),
    recycle: l("M19.800 10a8.200 8.200 0 0 0-14.600-3M4.200 14a8.200 8.200 0 0 0 14.600 3", 2.8) + vol("M3.800 3.500v5h5ZM20.200 20.500v-5h-5Z"),
    car: f("M6.700 5h10.600a2.500 2.500 0 0 1 2.400 1.700l1.300 4A3 3 0 0 1 22 13v5.500a1.500 1.500 0 0 1-1.500 1.500h-1A1.500 1.500 0 0 1 18 18.500V18H6v.500A1.500 1.500 0 0 1 4.500 20h-1A1.500 1.500 0 0 1 2 18.500V13a3 3 0 0 1 1-2.300l1.300-4A2.500 2.500 0 0 1 6.700 5ZM7 7.400l-1 3.100h12l-1-3.100ZM6.300 12.800a1.400 1.400 0 1 0 0 2.800a1.400 1.400 0 1 0 0-2.800ZM17.700 12.800a1.400 1.400 0 1 0 0 2.800a1.400 1.400 0 1 0 0-2.800Z"),
    search: l("M10.500 3.800a6.700 6.700 0 1 0 0 13.400a6.700 6.700 0 1 0 0-13.400ZM15.600 15.600l4.900 4.900", 3),
    x: l("M5.5 5.5l13 13M18.5 5.5l-13 13", 3.2), check: l("M4 12.5l5.300 5.2L20 6.5", 3.2)
  };
})();
GLYPH["rol-hulp"] = GLYPH.hand; GLYPH["circle-help"] = GLYPH["help-circle"] = GLYPH["circle-question-mark"]; GLYPH.image = GLYPH.images; GLYPH["message-square"] = GLYPH["message-square-text"];
{ const oud = Icon.svg.bind(Icon), nieuw = (n, c = "") => GLYPH[n] ? `<svg class="ic${c ? " " + c : ""}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${GLYPH[n]}</svg>` : oud(n, c).replace('stroke-width="2"', 'stroke-width="2.6"'), was = new Map(); const t = document.createElement("div");
  for (const n of Object.keys(GLYPH)) { t.innerHTML = oud(n); if (t.firstChild) was.set(t.firstChild.innerHTML, n); }
  Icon.fill = (root = document) => root.querySelectorAll("i[data-icon]").forEach(e => { e.outerHTML = nieuw(e.dataset.icon, e.className); });
  Icon.svg = nieuw; Icon.solid = () => document.querySelectorAll("svg.ic").forEach(e => { const n = was.get(e.innerHTML); if (n) { e.innerHTML = GLYPH[n]; ["stroke", "stroke-width"].forEach(a => e.removeAttribute(a)); } }); Icon.solid(); }
/** The badges behind a name, by number (sp_hosts.stars). The word is in the CSS (data-r), so the name stays the name; woord: write it out. */
Icon.rollen = (v, woord) => [["", "Hulp", "Host", "Mede-host"][v & 3], v & 4 && "Jarig", v & 8 && "DJ", v & 16 && "Bar", v & 32 && "Keuken"].filter(Boolean).map(r => `<span class="rol ${r === "Bar" ? "rbar" : r.toLowerCase()}"${woord ? "" : ` data-r="${r}"`}>${Icon.svg("rol-" + r.toLowerCase())}${woord ? r : ""}</span>`).join("");
