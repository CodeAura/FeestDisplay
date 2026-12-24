// FeestDisplay card for Home Assistant: `type: custom:feestdisplay-card`.
// FeestDisplay as a card in your dashboard, or full screen over the whole Home Assistant window (without the
// sidebar and header): for a wall tablet or a TV running the dashboard.
//
// Install: copy web/ to /config/www/feestdisplay/ and add the resource
//   /local/feestdisplay/feestdisplay-card.js   (type: JavaScript module)
//
//   type: custom:feestdisplay-card
//   entity: media_player.woonkamer      # optional: else whatever plays
//   fullscreen: true                    # over the whole Home Assistant window
//   hub: http://192.168.1.20:8770       # optional: notices, break and Wi-Fi from the FeestDisplay Hub
//   name: Woonkamer-tablet              # optional: this screen's name in the hub
//   lite: true                          # optional: cheaper effects for a slow tablet (else it finds out itself)
//   height: 480px                       # card height when not full screen
const BASE = new URL(".", import.meta.url).pathname.replace(/\/$/, "");
// The screen itself, inlined by tools/build_ha.py for the HACS / one-file version (null in web/: then the card
// loads index.html next to it).
const SRCDOC = /*FEESTDISPLAY_SRCDOC*/null;

class FeestDisplayCard extends HTMLElement {
  setConfig(config) {
    if (config.entity && !/^media_player\./.test(config.entity)) throw new Error("entity moet een media_player zijn");
    this._config = { height: "480px", fullscreen: false, ...config };
    this._render();
  }

  set hass(hass) { this._hass = hass; }   // the page inside reads the states from the dashboard itself

  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, rows: 6, min_rows: 3 }; }
  static getStubConfig() { return { fullscreen: false }; }

  _query() {
    const c = this._config, q = new URLSearchParams({ source: "ha", kiosk: "1", kind: "ha" });
    if (c.entity) q.set("entity", c.entity);
    if (c.hub) q.set("hub", c.hub);
    if (c.name) q.set("name", c.name);
    if (typeof c.lite === "boolean") q.set("lite", c.lite ? "1" : "0");
    return q.toString();
  }

  _src() { return SRCDOC ? "" : `${BASE}/index.html?${this._query()}`; }

  _render() {
    if (!this._config) return;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const c = this._config, full = c.fullscreen && !this._exited;
    const src = this._src();
    const key = `${src || this._query()}|${full}`;
    if (this._shown === key) return;
    this._shown = key;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card { overflow: hidden; height: ${full ? "0" : c.height}; position: relative; background: #0a110b; }
        iframe { border: 0; width: 100%; height: 100%; display: block; background: #0a110b; }
        .full { position: fixed; inset: 0; z-index: 9999; background: #0a110b; }
        .exit { position: absolute; top: 12px; left: 12px; z-index: 2; width: 40px; height: 40px; border-radius: 50%;
          border: 1px solid #fff3; background: #0008; color: #fff; font-size: 18px; cursor: pointer; opacity: 0;
          transition: opacity .3s; }
        .full:hover .exit, .exit:focus { opacity: 1; }
        .badge { position: absolute; left: 10px; bottom: 10px; z-index: 2; font: 12px system-ui, sans-serif;
          color: #fff; background: #000a; padding: 4px 10px; border-radius: 99px; }
        .badge a { color: #a1cca5; }
      </style>
      ${full
        ? `<ha-card></ha-card><div class="full"><button class="exit" title="Terug naar het dashboard">✕</button>
             <iframe src="${src}" allow="fullscreen; autoplay"></iframe></div>`
        : `<ha-card><iframe src="${src}" allow="fullscreen; autoplay"></iframe></ha-card>`}`;
    if (SRCDOC) {
      // One-file version: the page goes in as srcdoc (same origin as the dashboard, so it reads Home Assistant's
      // states), with the card's options in front of the scripts.
      const opts = `<script>window.SP_PARAMS=${JSON.stringify(this._query())};<\/script>`;
      this.shadowRoot.querySelector("iframe").srcdoc = SRCDOC.replace("<head>", "<head>" + opts);
    }
    const exit = this.shadowRoot.querySelector(".exit");
    if (exit) exit.onclick = () => { this._exited = true; this._render(); };
  }

  connectedCallback() {
    // Back to full screen when you come back to this dashboard.
    if (this._exited) { this._exited = false; this._render(); }
  }
}

if (!customElements.get("feestdisplay-card")) {
  customElements.define("feestdisplay-card", FeestDisplayCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "feestdisplay-card",
    name: "FeestDisplay",
    description: "Wat er speelt, met songtekst en Jam-QR. Ook volledig scherm over heel Home Assistant.",
    preview: false,
  });
}

// ---------- FeestDisplay Hub card: `type: custom:feestdisplay-hub-card` ----------
// The Hub's controls in your Home Assistant dashboard, behind the Hub's PIN:
//
//   type: custom:feestdisplay-hub-card
//   hub: http://192.168.1.20:8770       # the Hub's address, as on its dashboard
//
// The PIN is asked on each device and kept only until the browser (or the Home Assistant app) closes, or until you
// lock the card. Wrong PINs lock the device out for a while, like the Hub's own dashboard. Home Assistant must be
// opened on your own network over http:// (an https:// address can't reach the Hub, which runs on http://).
const HUB_ICONS = {
  prev: "M6 6h2v12H6zm3.5 6 8.5 6V6z", next: "M16 6h2v12h-2zM6 18l8.5-6L6 6z",
  play: "M8 5v14l11-7z", pause: "M6 19h4V5H6zm8-14v14h4V5z",
  down: "M19 13H5v-2h14z", up: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z",
  lock: "M12 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4m6-9h-1V6A5 5 0 0 0 7 6v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2M8.9 6a3.1 3.1 0 0 1 6.2 0v2H8.9z",
};
const hubIcon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HUB_ICONS[n]}"/></svg>`;
const hubEsc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

class FeestDisplayHubCard extends HTMLElement {
  setConfig(config) {
    let hub = String(config.hub || "").trim().replace(/\/$/, "");
    if (!hub) throw new Error("Vul bij hub het adres van je FeestDisplay Hub in, bijvoorbeeld http://192.168.1.20:8770");
    if (!/^https?:\/\//.test(hub)) hub = "http://" + hub;
    try { const u = new URL(hub); if (!u.port && u.protocol === "http:") u.port = "8770"; hub = u.origin; }
    catch { throw new Error("Dat is geen geldig adres voor de Hub."); }
    this._hub = hub;
    this._key = "spotiparty.hubpin." + hub;
    this._pin = sessionStorage.getItem(this._key) || "";
    this._state = null;
    this._render();
  }
  set hass(hass) { this._hass = hass; }
  getCardSize() { return 7; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  static getStubConfig() { return { hub: "http://192.168.1.20:8770" }; }

  connectedCallback() {
    this._render();
    this._timer = setInterval(() => { if (this._pin && !document.hidden) this._load(); }, 3000);
    if (this._pin) this._load();
  }
  disconnectedCallback() { clearInterval(this._timer); }

  async _api(path, body) {
    const r = await fetch(`${this._hub}/api/admin/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { "X-SpotiParty-Pin": this._pin, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => { throw new Error(location.protocol === "https:" && this._hub.startsWith("http:")
      ? "Home Assistant draait via https://, de Hub via http://: de browser blokkeert dat. Open Home Assistant via http:// op je eigen netwerk."
      : "De Hub is niet bereikbaar op " + this._hub + "."); });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) { this._lock(data.setup ? "Kies eerst een PIN in het dashboard van de Hub." : data.error || "PIN klopt niet."); throw new Error(""); }
    if (!r.ok) throw new Error(data.error || `Er ging iets mis (${r.status}).`);
    return data;
  }
  async _load() {
    try { this._state = await this._api("state"); this._err = ""; }
    catch (e) { if (e.message) this._err = e.message; }
    this._render();
  }
  _lock(why) {
    this._pin = "";
    this._state = null;
    sessionStorage.removeItem(this._key);
    this._lockMsg = why || "";
    this._render(true);
  }
  async _do(path, body, done) {
    try { await this._api(path, body); this._note = done || ""; this._err = ""; await this._load(); this._render(true); }
    catch (e) { if (e.message) { this._err = e.message; this._render(true); } }
  }

  _render(force) {
    if (!this._hub) return;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
      this.shadowRoot.addEventListener("submit", (e) => { e.preventDefault(); this._submit(e.target); });
      this.shadowRoot.addEventListener("change", (e) => this._change(e.target));
    }
    const active = this.shadowRoot.activeElement;
    if (!force && active && active.matches("input, select")) return;   // don't redraw under someone's typing (the poll)
    const s = this._state;
    this.shadowRoot.innerHTML = `<style>${HUB_CSS}</style><ha-card>
      <div class="head"><div class="logo"><svg viewBox="0 0 256 256" aria-hidden="true"><defs><linearGradient id="hc-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#709775"/><stop offset=".5" stop-color="#415D43"/><stop offset="1" stop-color="#111D13"/></linearGradient></defs><rect width="256" height="256" rx="56" fill="url(#hc-g)"/><g transform="translate(128 128) scale(.82) translate(-131 -128)"><path fill="#FFFFFF" d="M144 25A17 17 0 0 1 144 59A27 27 0 0 0 117 86V103H142A17 17 0 0 1 142 137H117V170A61 61 0 0 1 56 231A17 17 0 0 1 56 197A27 27 0 0 0 83 170V137H62A17 17 0 0 1 62 103H83V86A61 61 0 0 1 144 25Z"/><path class="px" fill="#A1CCA5" d="M182 44A20 20 0 1 1 222 44A20 20 0 1 1 182 44Z"/></g></svg></div><div><b>FeestDisplay Hub</b><small>${hubEsc(s ? s.name : this._hub)}</small></div>
        ${s ? `<button class="icon" data-a="lock" title="Vergrendelen">${hubIcon("lock")}</button>` : ""}</div>
      ${s ? this._panel(s) : this._login()}
    </ha-card>`;
  }

  _login() {
    return `<form class="login" data-f="pin">
      <p>Vul de PIN van je Hub in om hem te bedienen.</p>
      <input name="pin" type="password" inputmode="numeric" autocomplete="off" placeholder="PIN" maxlength="12" aria-label="PIN">
      <button class="go" type="submit">Ontgrendelen</button>
      ${this._lockMsg ? `<p class="err">${hubEsc(this._lockMsg)}</p>` : ""}
    </form>`;
  }

  _panel(s) {
    // DJ Mode: VirtualDJ plays and the DJ controls the music; Spotify's buttons, queue and "Stem het volgende" don't apply.
    const dj = !!(s.dj && s.dj.name);
    const site = s.dj && s.dj.site || "";   // juicewrld.io: the Hub only follows it
    const p = (dj || site ? s.dj.player : s.spotify && s.spotify.player) || null, pa = s.party || {}, on = (s.screens || []).filter((x) => x.online).length;
    const b = s.brk, left = b && !b.resumed ? Math.max(0, Math.ceil((b.until - s.now) / 60000)) : 0;
    const toggle = (a, label, isOn) => `<button class="chip ${isOn ? "on" : ""}" data-a="${a}" data-on="${isOn ? 0 : 1}">${label}</button>`;
    return `
      <div class="now">
        ${p && p.title ? `${p.art ? `<img src="${hubEsc(p.art)}" alt="">` : `<div class="art"></div>`}
          <div class="song"><b>${hubEsc(p.title)}</b><small>${hubEsc(p.artist)}${p.playing ? "" : " · gepauzeerd"}</small></div>`
        : `<div class="song"><b>Er speelt niets</b><small>${dj ? `DJ Mode met ${hubEsc(s.dj.name)}: wacht op de eerste plaat` : site ? `Zet muziek aan op ${hubEsc(site)}` : s.spotify && s.spotify.linked ? "Zet muziek aan in Spotify" : "Koppel Spotify in het dashboard van de Hub"}</small></div>`}
      </div>
      ${dj ? `<p class="st">DJ Mode met ${hubEsc(s.dj.name)}${s.dj.dj ? ` · ${hubEsc(s.dj.dj)}` : ""}: de DJ bedient de muziek.</p>
      ${s.dj.error ? `<p class="err">${hubEsc(s.dj.error)}</p>` : ""}` : site ? `<p class="st">Muziek van ${hubEsc(site)}: bedien je op de pc waar hij speelt.</p>
      ${s.dj.error ? `<p class="err">${hubEsc(s.dj.error)}</p>` : ""}` : `<div class="media">
        <button class="icon" data-a="media" data-cmd="volume_down" title="Zachter">${hubIcon("down")}</button>
        <button class="icon" data-a="media" data-cmd="previous" title="Vorige">${hubIcon("prev")}</button>
        <button class="icon big" data-a="media" data-cmd="${p && p.playing ? "pause" : "play"}" title="${p && p.playing ? "Pauze" : "Afspelen"}">${hubIcon(p && p.playing ? "pause" : "play")}</button>
        <button class="icon" data-a="media" data-cmd="next" title="Volgende">${hubIcon("next")}</button>
        <button class="icon" data-a="media" data-cmd="volume_up" title="Harder">${hubIcon("up")}</button>
      </div>`}
      <p class="sub">${on} ${on === 1 ? "scherm" : "schermen"} online</p>

      <h4>Melding op de schermen</h4>
      ${s.notice ? `<div class="live">“${hubEsc(s.notice.text)}” <button class="chip" data-a="notice-clear">Weghalen</button></div>` : ""}
      <form class="row" data-f="notice">
        <input name="text" maxlength="280" placeholder="Bijvoorbeeld: De pizza's zijn er!" aria-label="Melding">
        <select name="style" aria-label="Stijl"><option value="info">Gewoon</option><option value="party">Feest</option><option value="alert">Belangrijk</option></select>
        <button class="go" type="submit">Sturen</button>
      </form>

      <h4>Korte pauze</h4>
      ${left ? `<div class="live">${hubEsc(b.title || "Pauze")}: nog ${left} min <button class="chip" data-a="break-extend">+5 min</button><button class="chip" data-a="break-clear">Stoppen</button></div>`
        : `<div class="chips">${[5, 10, 15, 30].map((m) => `<button class="chip" data-a="break" data-min="${m}">${m} min</button>`).join("")}</div>`}

      <h4>Afsluiten en Party Break</h4>
      ${this._end(s)}

      <h4>Feestspellen</h4>
      <div class="chips">
        ${toggle("quiz", "Raad het nummer", pa.quiz_on)}
        ${dj || site ? "" : toggle("next", "Stem het volgende nummer", pa.next_on)}
        ${toggle("bingo", "Muziekbingo", !!pa.bingo)}
        ${toggle("year", "Raad het jaar", pa.year_on)}
        ${toggle("buzz", "Snelle ronde", pa.buzz_on)}
        ${toggle("nooit", "Ik heb nog nooit", pa.nooit_on)}
        ${toggle("trivia", "PubQuiz", pa.trivia_on)}
        ${toggle("rad", "Rad van fortuin", pa.rad_on)}
        ${pa.rad_on ? `<button class="chip" data-a="rad-spin">Draaien</button>` : ""}
        ${toggle("wod", "Waarheid of durven", pa.wod_on)}
        ${pa.wod_on ? `<button class="chip" data-a="wod-pick">Volgende speler</button>` : ""}
        ${pa.wod && pa.wod.live && pa.wod.choice ? `<button class="chip" data-a="wod-ok">Gedaan</button><button class="chip" data-a="wod-skip">Overgeslagen</button>` : ""}
        ${toggle("tek", "Tekenen en raden", pa.tek_on)}
        ${pa.tek_on ? `<button class="chip" data-a="tek-pick">Volgende tekenaar</button>` : ""}
        ${pa.tek ? `<button class="chip" data-a="tek-stop">Tekening weg</button>` : ""}
        ${pa.race_season ? toggle("race", "Pakjesrace", pa.race_on) : ""}
        ${pa.race_on ? `<button class="chip" data-a="race-go">Race starten</button>` : ""}
        ${pa.pijl_season ? toggle("pijl", "Vuurpijl op scherp", pa.pijl_on) : ""}
        ${pa.pijl_on ? `<button class="chip" data-a="pijl-go">Aansteken</button>` : ""}
        ${toggle("spicy", "Pittig (18+)", pa.spicy)}
      </div>
      ${this._games(pa)}
      <div class="chips" style="margin-top:8px">
        <button class="chip" data-a="winner" data-kind="stand">Tussenstand</button>
        <button class="chip" data-a="winner" data-kind="winner">Winnaar tonen</button>
        <button class="chip" data-a="new-party">Nieuw feest</button>
      </div>

      <h4>Verzoeknummers</h4>
      <div class="chips">${toggle("requests", "Gasten mogen aanvragen", pa.req_on)}</div>
      ${(pa.reqs || []).map((r) => `<div class="live"><span><b>${hubEsc(r.title)}</b> <small>${hubEsc(r.artist)} · van ${hubEsc(r.name)}</small></span>
        <button class="chip" data-a="request" data-id="${hubEsc(r.id)}" data-on="1">${dj ? "Straks" : "In de wachtrij"}</button><button class="chip" data-a="request" data-id="${hubEsc(r.id)}" data-on="0">Nee</button></div>`).join("")}

      <h4>Berichten van gasten</h4>
      <div class="chips">
        ${toggle("msg-on", "Gasten mogen berichten sturen", pa.msg_on)}
        ${pa.msg_on ? toggle("msg-auto", "Zonder goedkeuren", pa.msg_auto) : ""}
      </div>
      ${pa.msg_on && pa.msg_queue ? `<p class="st">${pa.msg_queue} ${pa.msg_queue === 1 ? "bericht" : "berichten"} in de wachtrij voor het scherm</p>` : ""}
      ${(pa.msgs || []).map((m) => `<div class="live"><span>${m.photo ? `<img class="thumb" src="${hubEsc(this._hub)}/foto/${hubEsc(m.photo)}.jpg" alt="">` : ""}<b>${hubEsc(m.name)}</b>: ${hubEsc(m.text)}</span>
        <button class="chip" data-a="message" data-id="${hubEsc(m.id)}" data-on="1">Op het scherm</button><button class="chip" data-a="message" data-id="${hubEsc(m.id)}" data-on="0">Weg</button></div>`).join("")}
      <form class="row" data-f="host-msg">
        <input name="text" maxlength="140" placeholder="Zelf een bericht op het scherm zetten" aria-label="Bericht">
        <button type="submit">Sturen</button>
      </form>

      <h4>Op de schermen</h4>
      <div class="chips">
        ${toggle("lyrics", "Songtekst", s.party.lyrics_on !== false)}
        ${toggle("karaoke", "Karaoke", s.party.karaoke)}
        ${toggle("clean", "Alleen de muziek", s.party.clean)}
      </div>
      ${this._lite(s)}

      <h4>Foto's en lampen</h4>
      <div class="chips">
        ${toggle("slides", pa.album_now ? "Slideshow stoppen" : "Slideshow nu tonen", pa.album_now)}
        ${s.lights && s.lights.ids && s.lights.ids.length ? toggle("lights", "Lampen", s.lights.on) : ""}
      </div>

      ${this._err ? `<p class="err">${hubEsc(this._err)}</p>` : this._note ? `<p class="ok">${hubEsc(this._note)}</p>` : ""}
      <a class="dash" href="${hubEsc(this._hub)}/" target="_blank" rel="noopener">Open het hele dashboard</a>`;
  }

  /** The light mode per screen that is on (an older screen can't: it says nothing about it). */
  _lite(s) {
    const can = (s.screens || []).filter((x) => x.online && typeof x.lite === "boolean");
    return can.length ? `<h4>Lichte stand</h4><p class="st">Zuinigere effecten voor een scherm dat hapert.</p><div class="chips">${can.map((x) =>
      `<button class="chip ${x.lite ? "on" : ""}" aria-pressed="${x.lite}" data-a="lite" data-id="${hubEsc(x.id)}" data-on="${x.lite ? 0 : 1}">${hubEsc(x.name)}</button>`).join("")}</div>` : "";
  }

  /** What the game that is on is doing now, its "Automatisch" choice, and the buttons it needs (as in the dashboard). */
  _games(pa) {
    const at = (ms, what) => ms ? ` ${what}: om ${new Date(ms).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}.` : "";
    const auto = (game, label) => {   // the dashboard has a slider (1 to 30 minutes); here a short list, plus what is set
      const now = +pa[game + "_auto"] || 0, list = [...new Set([0, 1, 2, 3, 5, 10, 15, 20, 30, now])].sort((a, b) => a - b);
      return `<label class="row auto">Automatisch <select data-auto="${game}" aria-label="Automatisch">${list
        .map((m) => `<option value="${m}" ${now === m ? "selected" : ""}>${!m ? `Uit: ik klik zelf op ${label}` : m === 1 ? "Elke minuut" : `Elke ${m} minuten`}</option>`).join("")}</select></label>`;
    };
    const out = [];
    const bz = pa.buzz;
    if (bz && bz.who) out.push(`<div class="live"><span><b>${hubEsc(bz.who)}</b> drukte als eerste. Is de titel goed?</span>
      <button class="chip" data-a="buzz-ok" data-on="1">Goed</button><button class="chip" data-a="buzz-ok" data-on="0">Fout</button></div>`);
    if (pa.nooit_on) {
      const no = pa.nooit, nr = no && no.result;
      out.push(`<p class="st">${no ? `Ik heb nog nooit <b>${hubEsc(no.q)}</b>. ` + (no.open ? `${no.n} ${no.n === 1 ? "antwoord" : "antwoorden"} tot nu toe.`
        : nr.pct === null ? `Te weinig antwoorden (${nr.n}) voor een percentage.` : `<b>${nr.pct}%</b> deed het wel (${nr.did} van ${nr.n}).`) : ""}${at(pa.nooit_next, "Volgende vraag")}</p>
      <form class="row" data-f="nooit"><input name="text" maxlength="120" placeholder="Eigen vraag (leeg: uit de lijst)" aria-label="Eigen vraag"><button type="submit">Volgende vraag</button></form>
      ${auto("nooit", "Volgende vraag")}`);
    }
    if (pa.trivia_on) {
      const tv = pa.trivia;
      out.push(`<p class="st">${tv ? `<b>${hubEsc(tv.q)}</b> ` + (tv.right ? `Antwoord: ${hubEsc(tv.right)}. ` : "") + (tv.open ? `${tv.n} ${tv.n === 1 ? "antwoord" : "antwoorden"} tot nu toe.`
        : !tv.answers.length ? "Niemand heeft geantwoord." : tv.answers.map(a => `${a.ok ? "✓ " : ""}${hubEsc(a.text)} (${a.n})`).join(" · ")) : ""}${at(pa.trivia_next, "Volgende vraag")}</p>
      <form class="row" data-f="trivia"><input name="text" maxlength="120" placeholder="Eigen vraag (leeg: uit de lijst)" aria-label="Eigen vraag"><button type="submit">Volgende vraag</button></form>
      ${auto("trivia", "Volgende vraag")}`);
    }
    if (pa.tek_on) {
      out.push(`<p class="st">${pa.tek_players || 0} ${pa.tek_players === 1 ? "gast tekent" : "gasten tekenen"} mee.` +
        (!pa.tek ? "" : ` <b>${hubEsc(pa.tek.name)}</b> ${pa.tek.phase === "choose" ? "kiest een woord." : pa.tek.phase === "draw" ? "tekent nu." : "is klaar."}`) +
        `${at(pa.tek_next, "Volgende tekenaar")}</p>
      ${auto("tek", "Volgende tekenaar")}`);
    }
    if (pa.wod_on) {
      const wd = pa.wod;
      out.push(`<p class="st">${pa.wod_players || 0} ${pa.wod_players === 1 ? "gast doet" : "gasten doen"} mee.` + (!wd ? ""
        : wd.done !== null ? ` <b>${hubEsc(wd.name)}</b>: ${wd.done ? "gedaan" : "overgeslagen"}.`
        : !wd.live ? ` <b>${hubEsc(wd.name)}</b> koos niet op tijd.`
        : !wd.choice ? ` <b>${hubEsc(wd.name)}</b> kiest nu waarheid of durven.`
        : ` <b>${hubEsc(wd.name)}</b> · ${wd.choice === "truth" ? "Waarheid" : "Durven"}: ${hubEsc(wd.text)}`) + `${at(pa.wod_next, "Volgende speler")}</p>
      ${auto("wod", "Volgende speler")}`);
    }
    if (pa.rad_on) {
      out.push(`<p class="st">${pa.rad_players || 0} ${pa.rad_players === 1 ? "gast staat" : "gasten staan"} op het rad.` +
        (!pa.rad ? "" : pa.rad.spinning ? " Het rad draait…" : ` <b>${hubEsc(pa.rad.name)}</b>: ${hubEsc(pa.rad.what)}`) + `${at(pa.rad_next, "Volgende keer draaien")}</p>
      ${auto("rad", "Draaien")}`);
    }
    return out.join("");
  }

  _change(el) {
    const game = el.dataset && el.dataset.auto;
    if (!game) return;
    const mins = +el.value;
    this._do(game, { auto: mins }, mins ? `Vanaf nu elke ${mins} minuten vanzelf.` : "Automatisch staat uit.");
  }

  /** Afsluiten (a thank-you screen after the last song) and the big pause ("Feest gepauzeerd", only resumed by hand). */
  _end(s) {
    const e = s.end;
    if (e) {
      const live = (text, buttons) => `<div class="live">${text} ${buttons}</div>`;
      const pnow = `<button class="chip" data-a="end-now">Nu Party Break</button>`, stop = `<button class="chip" data-a="end-clear" data-done="De Party Break is gestopt.">Stoppen</button>`;
      if (e.kind === "pause" && e.phase === "soon") return live(`Party Break gepland, ongeveer om ${new Date(e.until * 1000).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}. Hij begint pas als jij hem start.`,
        `<button class="go" data-a="bigpause-go">Laatste nummer</button>${pnow}${stop}`);
      if (e.kind === "pause" && (e.phase === "vote" || e.phase === "last")) return live(e.phase === "vote"
        ? "Gasten stemmen op het laatste nummer. Daarna begint de Party Break." : "Het laatste nummer voor de Party Break speelt.", pnow + stop);
      if (e.kind === "pause") return live(`Feest gepauzeerd${e.resume ? `, verder om ${hubEsc(e.resume)}` : ""}.`,
        `<button class="go" data-a="end-clear" data-done="Het feest gaat weer verder.">Feest gaat verder</button>`);
      if (e.phase === "thanks") return live(`Het bedankscherm staat op de schermen.`,
        `<button class="chip" data-a="end-clear" data-done="Het bedankscherm is weg.">Weghalen</button>`);
      return live(e.phase === "vote" ? "De gasten stemmen op het laatste nummer." : "Het laatste nummer speelt.",
        `<button class="chip" data-a="end-now">Nu bedanken</button><button class="chip" data-a="end-clear" data-done="Afsluiten is gestopt.">Stoppen</button>`);
    }
    const prof = (s.end_cfg && s.end_cfg.profile) || "rustig";
    return `${s.end_due ? `<div class="live"><span>Het is ${hubEsc(s.end_due)}: tijd om af te ronden?</span><button class="chip" data-a="end-later">Nog niet</button></div>` : ""}
      <div class="row">
        <select name="last" aria-label="Laatste nummer">
          <option value="now">Dit nummer is het laatste</option><option value="vote">Gasten stemmen op het laatste</option><option value="none">Meteen bedanken</option>
        </select>
        <button class="chip ${prof === "rustig" ? "on" : ""}" data-a="end" data-profile="rustig">Rustig afronden</button>
        <button class="chip ${prof === "direct" ? "on" : ""}" data-a="end" data-profile="direct">Direct afsluiten</button>
      </div>
      <form class="row" data-f="bigpause" style="margin-top:8px">
        <input name="title" maxlength="80" placeholder="Titel, bijv. We zijn bij het Veerhuys" aria-label="Titel">
        <input name="text" maxlength="160" placeholder="Tweede tekst" aria-label="Tweede tekst">
        <input name="resume" type="time" aria-label="Feest gaat verder om" title="Feest gaat verder om">
        <button class="go" type="submit">Party Break</button>
      </form>`;
  }

  async _submit(f) {
    const d = Object.fromEntries(new FormData(f));
    if (f.dataset.f === "pin") {
      this._pin = String(d.pin || "").trim();
      if (!this._pin) return;
      this._lockMsg = "";
      try {
        this._state = await this._api("state");
        sessionStorage.setItem(this._key, this._pin);
        this._err = this._note = "";
        this._render(true);
      } catch (e) { if (e.message) this._lock(e.message); }
    } else if (f.dataset.f === "bigpause") {
      await this._do("bigpause", { title: d.title, text: d.text, resume: d.resume, music: true },
        "Het feest is gepauzeerd. Het gaat alleen verder als je op Feest gaat verder drukt.");
    } else if (f.dataset.f === "nooit") {
      await this._do("nooit", { text: d.text || "" }, "De vraag staat op de schermen.");
    } else if (f.dataset.f === "trivia") {
      await this._do("trivia", { text: d.text || "" }, "De vraag staat op de schermen.");
    } else if (f.dataset.f === "host-msg") {
      if (!String(d.text || "").trim()) return;
      await this._do("host-msg", { text: d.text }, "Je bericht staat in de wachtrij voor het scherm.");
    } else if (f.dataset.f === "notice") {
      if (!String(d.text || "").trim()) return;
      await this._do("notice", { text: d.text, style: d.style, seconds: 30 }, "De melding staat 30 seconden op de schermen.");
    }
  }

  _click(e) {
    const b = e.target.closest("button[data-a]");
    if (!b) return;
    const a = b.dataset.a, on = b.dataset.on === "1";
    if (a === "lock") return this._lock("");
    if (a === "media") return this._do("media", { cmd: b.dataset.cmd });
    if (a === "notice-clear") return this._do("notice-clear", {}, "De melding is weg.");
    if (a === "break") return this._do("break", { minutes: +b.dataset.min }, `Pauze van ${b.dataset.min} minuten gestart.`);
    if (a === "break-extend") return this._do("break-extend", { minutes: 5 }, "De pauze duurt 5 minuten langer.");
    if (a === "break-clear") return this._do("break-clear", {}, "De pauze is gestopt.");
    if (a === "end") {
      const last = this.shadowRoot.querySelector("select[name=last]").value;
      if (!confirm(last === "none" ? "Nu afsluiten? Het bedankscherm komt meteen op alle schermen." : "Afsluiten? Na het laatste nummer komt het bedankscherm.")) return;
      return this._do("end", { profile: b.dataset.profile, last }, last === "none" ? "Het bedankscherm staat op de schermen."
        : last === "vote" ? "De gasten stemmen nu op het laatste nummer." : "Na dit nummer komt het bedankscherm.");
    }
    if (a === "end-now") return this._do("end-now", {}, "Het bedankscherm staat op de schermen.");
    if (a === "end-clear") return this._do("end-clear", {}, b.dataset.done);
    if (a === "buzz-ok") return this._do("buzz-verdict", { ok: on }, on ? "Goed: de punten zijn binnen." : "Fout: de buzzer gaat weer open.");
    if (a === "spicy") return this._do("spicy", { on }, on ? "Ook ondeugende vragen en opdrachten." : "Pittig staat uit.");
    if (a === "new-party") {
      if (!confirm("Nieuw feest? Alle punten en de stand gaan terug naar nul.")) return;
      return this._do("new-party", {}, "Een nieuw feest: alle punten staan op nul.");
    }
    if (a === "msg-on") return this._do("messages", { on }, on ? "Gasten kunnen berichten sturen." : "Berichten staan uit.");
    if (a === "msg-auto") return this._do("messages", { auto: on }, on ? "Berichten gaan zonder goedkeuren op het scherm." : "Jij keurt berichten eerst goed.");
    if (a === "message") return this._do("message", { id: b.dataset.id, ok: on }, on ? "Staat in de wachtrij voor het scherm." : "Weggehaald.");
    if (a === "lyrics") return this._do("party", { lyrics_on: on }, on ? "De songtekst staat op de schermen." : "Geen songtekst op de schermen.");
    if (a === "karaoke") return this._do("party", { karaoke: on }, on ? "Karaoke staat aan." : "Karaoke staat uit.");
    if (a === "lite") return this._do("screen", { id: b.dataset.id, lite: on }, on ? "De lichte stand staat aan." : "De lichte stand staat uit.");
    if (a === "clean") return this._do("party", { clean: on }, on ? "Alleen de muziek: geen QR-codes op de schermen." : "De QR-codes staan weer op de schermen.");
    if (a === "end-later") return this._do("end-later", {}, "Vanavond vraagt hij het niet meer.");
    if (a === "bigpause-go") return this._do("bigpause-go", {}, "Dit is het laatste nummer voor de Party Break.");
    if (a === "rad-spin") return this._do("rad", {}, "Het rad draait op de schermen.");
    if (a === "wod-pick") return this._do("wod", {}, "De volgende speler is gekozen.");
    if (a === "pijl-go") return this._do("pijl", {}, "De schermen tellen af. Over 10 seconden gaat hij de lucht in.");
    if (a === "race-go") return this._do("race", {}, "De schermen tellen af. Over 10 seconden begint het.");
    if (a === "tek-pick") return this._do("tek", {}, "De volgende tekenaar is gekozen.");
    if (a === "tek-stop") return this._do("tek", { stop: true }, "De tekening is van de schermen.");
    if (a === "wod-ok" || a === "wod-skip") return this._do("wod", { ok: a === "wod-ok" }, a === "wod-ok" ? "Gedaan: 25 punten." : "Overgeslagen.");
    if (["quiz", "next", "bingo", "year", "buzz", "nooit", "trivia", "wod", "rad", "tek", "race", "pijl"].includes(a)) return this._do(a, { on }, on ? "Staat aan." : "Staat uit.");
    if (a === "requests") return this._do("requests", { on }, on ? "Gasten kunnen nummers aanvragen." : "Verzoeknummers staan uit.");
    if (a === "request") return this._do("request", { id: b.dataset.id, ok: on }, !on ? "Afgewezen." : this._state && this._state.dj && this._state.dj.name ? "Staat op de DJ-pagina bij Straks draaien." : "Staat in de wachtrij.");
    if (a === "winner") return this._do("winner", { kind: b.dataset.kind }, "Staat 30 seconden op alle schermen.");
    if (a === "slides") return this._do("messages", { album_now: on }, on ? "De slideshow staat op de schermen." : "De slideshow is gestopt.");
    if (a === "lights") return this._do("lights", { on }, on ? "De lampen doen mee." : "De lampen staan weer zoals voor het feest.");
  }
}

// The Hub dashboard's own colours (hub/dashboard.html), not Home Assistant's theme: it looks like the Hub.
const HUB_CSS = `
  :host { display: block; --accent: #a1cca5; --bg: #0a110b; --card: #142016; --line: #ffffff1f; --muted: #b4c4b5; --err: #ff7b72; }
  /* brand-controls: checkboxes, radio buttons, selects, sliders, focus and selection in FeestDisplay's colours, not the browser's. */
  :host { color-scheme: dark; accent-color: var(--accent); caret-color: var(--accent); }
  ::selection { background: color-mix(in srgb, var(--accent) 45%, transparent); color: #fff; }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  input[type="checkbox"], input[type="radio"] { -webkit-appearance: none; appearance: none; display: inline-block; flex: none;
    width: 18px; height: 18px; margin: 0; padding: 0; border: 1.5px solid #ffffff59; border-radius: 6px; background: transparent center / 14px no-repeat;
    vertical-align: middle; cursor: pointer; transition: background-color .15s, border-color .15s; }
  input[type="radio"] { border-radius: 50%; }
  input[type="checkbox"]:hover, input[type="radio"]:hover { border-color: var(--accent); }
  input[type="checkbox"]:checked { border-color: var(--accent); background-color: var(--accent); background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.5l3 3 6-7' fill='none' stroke='%230a110b' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"); }
  input[type="radio"]:checked { border-color: var(--accent); background: radial-gradient(circle, var(--accent) 0 4px, transparent 4.5px); }
  input[type="checkbox"]:disabled, input[type="radio"]:disabled { opacity: .4; cursor: default; }
  select:not([multiple]) { -webkit-appearance: none; appearance: none; padding-right: 36px; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4 6l4 4 4-4' fill='none' stroke='%23a1cca5' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 12px center; background-size: 16px; cursor: pointer; }
  option { background: #111a12; color: #fff; }
  input[type="range"] { accent-color: var(--accent); cursor: pointer; }
  /* /brand-controls */
  * { box-sizing: border-box; }
  ha-card { display: block; padding: 16px 18px; color: #fff; background: var(--card); border: 1px solid var(--line); border-radius: 16px;
    font: 15px/1.45 system-ui, "Segoe UI", Roboto, sans-serif; overflow: hidden; }
  .head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
  .head > div:nth-child(2) { flex: 1; min-width: 0; }
  .head b { display: block; font-size: 16px; }
  .head small, .sub, .song small { color: var(--muted); font-size: 13px; }
  .logo { width: 36px; height: 36px; flex: none; }
  .logo svg { display: block; width: 100%; height: 100%; }
  h4 { margin: 18px 0 8px; font-size: 13px; font-weight: 600; color: var(--muted); }
  .now { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 16px; border: 1px solid var(--line);
    background: radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 60%), var(--bg); }
  .now img, .now .art { width: 56px; height: 56px; border-radius: 10px; object-fit: cover; background: #2f4232; flex: none; }
  .song { min-width: 0; }
  .song b, .song small { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .media { display: flex; justify-content: center; align-items: center; gap: 10px; margin: 14px 0 4px; }
  .sub { text-align: center; margin: 4px 0 0; }
  button { font: inherit; font-size: 14px; cursor: pointer; border: 0; border-radius: 10px; background: #2f4232; color: #fff; }
  button:hover { filter: brightness(1.15); }
  .icon { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; padding: 0; }
  .icon svg { width: 22px; height: 22px; fill: currentColor; }
  .head .icon { background: none; color: var(--muted); }
  .icon.big { width: 60px; height: 60px; background: var(--accent); color: #000; }
  .icon.big svg { width: 30px; height: 30px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { padding: 8px 12px; }
  .chip.on { outline: 2px solid var(--accent); background: color-mix(in srgb, var(--accent) 22%, #2f4232); }
  .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .row input { flex: 1 1 180px; }
  input, select { font: inherit; padding: 10px 12px; border-radius: 10px; border: 1px solid #fff3; background: var(--bg);
    color: #fff; min-width: 0; }
  input:focus, select:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
  .go { padding: 10px 16px; background: var(--accent); color: #000; font-weight: 600; }
  .st { color: var(--muted); font-size: 13px; margin: 8px 0; }
  .auto { margin: 6px 0 4px; color: var(--muted); font-size: 13px; }
  .thumb { width: 40px; height: 40px; object-fit: cover; border-radius: 6px; vertical-align: middle; margin-right: 8px; }
  .live { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; font-size: 14px; }
  .login { display: flex; flex-direction: column; gap: 10px; }
  .login p { margin: 0; color: var(--muted); font-size: 14px; }
  .login input { font-size: 20px; letter-spacing: .3em; text-align: center; }
  .err { color: var(--err); margin: 12px 0 0; font-size: 13px; }
  .ok { color: var(--accent); margin: 12px 0 0; font-size: 13px; }
  .dash { display: inline-block; margin-top: 14px; color: var(--accent); font-size: 14px; }
`;

// The names from when the app was called SpotiParty: dashboards made then keep working (not in the card picker).
if (!customElements.get("spotiparty-card")) customElements.define("spotiparty-card", class extends FeestDisplayCard {});
if (!customElements.get("spotiparty-hub-card")) customElements.define("spotiparty-hub-card", class extends FeestDisplayHubCard {});

if (!customElements.get("feestdisplay-hub-card")) {
  customElements.define("feestdisplay-hub-card", FeestDisplayHubCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "feestdisplay-hub-card",
    name: "FeestDisplay Hub",
    description: "Bedien je FeestDisplay Hub: muziek, meldingen, pauze, afsluiten, Party Break, feestspellen, slideshow en lampen. Beveiligd met de PIN van de Hub.",
    preview: false,
  });
}
