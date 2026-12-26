/** The startup animation of the screens (party.js) and the Hub's dashboard. Without GSAP the CSS animations of the page play instead. */
function splashIntro(gs, el, logo, hold, done, stay) {
  /* the dot of the logo falls in, writes the f, the tile slams behind it, the name comes out; then the dot swallows the screen and opens onto the party */
  el.classList.add("g", "voor");
  const name = el.querySelector(".name"), by = el.querySelector(".by"), px = logo.querySelector(".px"), f = logo.querySelector("path:not(.px)"), tile = logo.querySelector("rect"), g = px.parentNode, NS = "http://www.w3.org/2000/svg", klink = n => { try { Sound.play(n); } catch (e) { /* not yet */ } };
  name.replaceChildren(...[...name.textContent].map(c => { const s = document.createElement("span"); s.textContent = c; s.style.display = "inline-block"; return s; }));
  g.insertAdjacentHTML("afterbegin", `<mask id="spm" maskUnits="userSpaceOnUse" x="0" y="0" width="262" height="256"><g fill="none" stroke="#fff" stroke-width="46"><path d="M168 42H144A44 44 0 0 0 100 86V170A44 44 0 0 1 56 214H32"/><path d="M38 120H166"/></g></mask>`);
  f.setAttribute("mask", "url(#spm)");
  const [lijn, dwars] = g.querySelectorAll("#spm path"), lang = [lijn, dwars].map(p => p.getTotalLength()), bol = document.createElement("div"), schok = document.createElement("div"), eenheid = Math.min(innerHeight, innerWidth) / 100;
  [lijn, dwars].forEach((p, i) => { p.style.strokeDasharray = lang[i]; p.style.strokeDashoffset = lang[i]; });
  bol.style.cssText = "position:absolute;left:0;top:0;width:2px;height:2px;margin:-1px;border-radius:50%;background:#A1CCA5;visibility:hidden"; schok.style.cssText = "position:absolute;left:0;top:0;width:200px;height:200px;margin:-100px;border-radius:50%;border:3px solid #A1CCA5;visibility:hidden"; el.append(schok, bol);
  const plek = () => { const b = px.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width]; };
  const ring = (kracht, d) => { const [x, y] = plek(); gs.set(schok, { x, y, visibility: "visible" }); gs.fromTo(schok, { scale: .2, opacity: .9 }, { scale: kracht, opacity: 0, duration: d, ease: "power2.out" }); };
  const o = { r: 0 }, c = { svgOrigin: "202 44" }, op = { r: 0 }; let gx = 0, gy = 0;
  gs.set(tile, { scale: 0, transformOrigin: "50% 50%" }); gs.set(px, { ...c, x: -71, y: -420, scale: 1.5 }); gs.set(name.children, { yPercent: 115, rotation: 8 }); gs.set(by, { y: 14, opacity: 0 });
  const tl = gs.timeline({ onComplete: done })
    // it falls and bounces
    .to(px, { y: 84, duration: .42, ease: "power2.in" }, .1).call(() => { klink("spval"); ring(2.2, .7); }, null, .52)
    .to(px, { scaleX: 2.1, scaleY: .95, duration: .07, ease: "power2.out" }, .52).to(px, { scaleX: 1.35, scaleY: 1.7, duration: .16, ease: "power2.out" }, .59).to(px, { y: 10, duration: .24, ease: "power2.out" }, .59).to(px, { scaleX: 1, scaleY: 1, duration: .2 }, .78)
    // it swings up to its place while the f is written
    .to(px, { x: 0, duration: .5, ease: "power2.inOut" }, .8).to(px, { y: 0, duration: .5, ease: "back.out(2.4)" }, .84)
    .call(() => klink("spschrijf"), null, .92).to(lijn, { strokeDashoffset: 0, duration: .62, ease: "power2.inOut" }, .92).to(dwars, { strokeDashoffset: 0, duration: .3, ease: "power2.out" }, 1.36)
    // the tile
    .to(tile, { scale: 1, duration: .5, ease: "back.out(2)" }, 1.55).call(() => { klink("spland"); ring(5, .9); el.classList.remove("voor"); }, null, 1.66).fromTo(logo, { scale: 1.1 }, { scale: 1, duration: .5, ease: "elastic.out(1.1,.5)", immediateRender: false }, 1.66)
    .to(name.children, { yPercent: 0, rotation: 0, duration: .7, ease: "power4.out", stagger: .032 }, 1.62).to(by, { y: 0, opacity: 1, duration: .5, ease: "power3.out" }, 2.05);
  if (stay) return;   // the page carries the logo on itself
  // the dot takes over
  tl.to(px, { ...c, scale: .55, duration: .22, ease: "power2.inOut" }, 3.05)
    .call(() => { klink("spopen"); const [x, y, w] = plek(); gx = x; gy = y; gs.set(bol, { x, y, scale: w / 2, visibility: "visible" }); gs.to(bol, { scale: Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20, duration: .55, ease: "power3.in" }); }, null, 3.27)
    .call(() => { const R = Math.hypot(Math.max(gx, innerWidth - gx), Math.max(gy, innerHeight - gy)) + 20; gs.to(op, { r: R, duration: .7, ease: "power3.inOut", onUpdate: () => { const m = `radial-gradient(circle at ${gx}px ${gy}px, #0000 ${op.r}px, #000 ${op.r + 1}px)`; el.style.webkitMaskImage = m; el.style.maskImage = m; } }); if (document.getElementById("stage")) gs.fromTo("#stage", { scale: 1.06 }, { scale: 1, duration: 1, ease: "expo.out", clearProps: "transform" }); setTimeout(() => el.classList.add("open"), 420); }, null, 3.86)
    .to(o, { r: 1, duration: .02 }, 4.6);
}
