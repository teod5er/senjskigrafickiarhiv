(() => {
  "use strict";

  const DATA = (window.ARHIV || []).filter(d => d && d.slug && d.naziv);

  // Polja koja se prikazuju na unutarnjoj stranici, ovim redom.
  const LABELS = {
    godina: "Godina",
    dizajner: "Dizajner",
    narucitelj: "Naručitelj",
    kategorija: "Kategorija",
    tehnika: "Tehnika",
    dimenzije: "Dimenzije",
    fond: "Fond / zbirka",
    izvor: "Izvor"
  };

  // Link za "Želite doprinijeti?" na stranici O projektu (obrazac)
  const CONTRIBUTE_URL = "https://tally.so/r/jeLrNY";

  const canvas = document.getElementById("canvas");
  const plane = document.getElementById("plane");
  const detail = document.getElementById("detail");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const mod = (a, n) => ((a % n) + n) % n;

  const icon = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="square" stroke-linejoin="miter" stroke-miterlimit="10" aria-hidden="true"><path d="${d}"/></svg>`;
  // oštre strelice: ravni krajevi, šiljasti kutovi
  const ICON = {
    close: icon("M6 6l12 12M18 6L6 18"),
    prev: icon("M19 12H6M11 6l-6 6 6 6"),
    next: icon("M5 12h13M13 6l6 6-6 6"),
    down: icon("M12 4v12M6 10.5l6 6 6-6M5 20.5h14")
  };

  // Logo ili, dok slike nema, tipografski znak s nazivom
  const mark = (d, alt = "") => d.slika
    ? `<img class="logo" src="${esc(d.slika)}" alt="${esc(alt)}" draggable="false">`
    : `<span class="ph">${esc(d.naziv)}</span>`;

  if (!DATA.length) { document.body.classList.remove("intro"); return; }

  /* ---------------- Infinite canvas ---------------- */

  let tile = 0, gap = 0, cell = 0;
  let x = 0, y = 0;          // pomak ravnine
  let vx = 0, vy = 0;        // inercija
  const tiles = new Map();   // "c,r" -> element
  // Korak po redu tako da se susjedi što rjeđe ponavljaju
  const rowStep = DATA.length > 3 ? Math.max(2, Math.round(DATA.length * 0.38)) : 1;

  function measure() {
    const phone = innerWidth < 760;
    // na mobitelu veće pločice i razmaci (oko dvije pločice u širini ekrana)
    tile = phone
      ? Math.round(Math.min(220, innerWidth * 0.42))
      : Math.round(Math.min(280, Math.max(130, innerWidth * 0.15)));
    gap = Math.round(tile * (phone ? 0.5 : 0.55));
    cell = tile + gap;
    document.documentElement.style.setProperty("--tile", tile + "px");
  }

  // Sve slike jednog znaka: logo pa fotografije iz galerije
  const missing = new Set();
  const allImages = d => [d.slika, ...(Array.isArray(d.galerija) ? d.galerija : [])].filter(Boolean);


  function itemAt(c, r) {
    return mod(c + r * rowStep, DATA.length);
  }

  function makeTile(i) {
    const d = DATA[i];
    const a = document.createElement("a");
    a.className = "tile";
    a.href = "#/" + encodeURIComponent(d.slug);
    a.draggable = false;
    a.setAttribute("aria-label", d.naziv);
    a.innerHTML = mark(d) + (d.slika ? `<span class="cap">${esc(d.naziv)}</span>` : "");
    return a;
  }

  function render() {
    const W = innerWidth, H = innerHeight;
    const c0 = Math.floor(-x / cell) - 1;
    const c1 = Math.ceil((W - x) / cell) + 1;
    const r0 = Math.floor(-y / cell) - 2;
    const r1 = Math.ceil((H - y) / cell) + 1;
    const seen = new Set();

    for (let c = c0; c <= c1; c++) {
      // Svaki drugi stupac pomaknut za pola polja
      const off = mod(c, 2) ? cell / 2 : 0;
      for (let r = r0; r <= r1; r++) {
        const key = c + "," + r;
        seen.add(key);
        let el = tiles.get(key);
        if (!el) {
          el = makeTile(itemAt(c, r));
          tiles.set(key, el);
          plane.appendChild(el);
        }
        el.style.transform = `translate3d(${c * cell + x}px, ${r * cell + off + y}px, 0)`;
      }
    }
    for (const [key, el] of tiles) {
      if (!seen.has(key)) { el.remove(); tiles.delete(key); }
    }
  }

  let raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0;
    if (!dragging && (Math.abs(vx) > 0.1 || Math.abs(vy) > 0.1)) {
      x += vx; y += vy;
      vx *= 0.94; vy *= 0.94;
      raf = requestAnimationFrame(frame);
    }
    render();
  }

  // Povlačenje
  let dragging = false, down = false, moved = 0, lx = 0, ly = 0, lt = 0;

  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    down = true; moved = 0;
    lx = e.clientX; ly = e.clientY; lt = performance.now();
    vx = vy = 0;
  });

  addEventListener("pointermove", e => {
    if (!down) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    const now = performance.now(), dt = Math.max(1, now - lt);
    lx = e.clientX; ly = e.clientY; lt = now;
    moved += Math.abs(dx) + Math.abs(dy);
    if (!dragging && moved > 6) {
      dragging = true;
      canvas.classList.add("dragging");
    }
    if (dragging) {
      x += dx; y += dy;
      vx = dx * (16 / dt); vy = dy * (16 / dt);
      schedule();
    }
  });

  function endDrag() {
    if (!down) return;
    down = false;
    if (dragging) {
      dragging = false;
      // Ukloni klasu tek nakon klika, da povlačenje ne otvori logotip
      setTimeout(() => canvas.classList.remove("dragging"), 0);
      schedule();
    }
  }
  addEventListener("pointerup", endDrag);
  addEventListener("pointercancel", endDrag);

  // Kotačić / trackpad
  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    const k = e.deltaMode === 1 ? 32 : 1;
    x -= (e.shiftKey ? e.deltaY : e.deltaX) * k;
    y -= (e.shiftKey ? 0 : e.deltaY) * k;
    vx = vy = 0;
    schedule();
  }, { passive: false });

  // Tipkovnica
  addEventListener("keydown", e => {
    if (!detail.hidden) {
      if (e.key === "Escape") location.hash = "#/";
      if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && galleryGo) {
        galleryGo(e.key === "ArrowLeft" ? -1 : 1);
      }
      return;
    }
    const step = cell * 0.6;
    const map = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const m = map[e.key];
    if (m) { e.preventDefault(); vx = m[0] / 10; vy = m[1] / 10; schedule(); }
  });

  addEventListener("resize", () => { measure(); render(); });

  // Lagano lebdenje: ravnina polako klizi da se vidi da se canvas može pomicati.
  // Stalno se kreće; staje samo dok korisnik povlači, skrola ili koristi strelice.
  const DRIFT = 22;          // px u sekundi
  const DRIFT_IDLE = 900;    // ms mirovanja prije nego krene ponovno
  let lastInput = -Infinity, driftK = 0, driftT = 0;
  const poke = () => { lastInput = performance.now(); };
  ["pointerdown", "wheel", "keydown"].forEach(t => addEventListener(t, poke, { passive: true }));

  function drift(now) {
    const dt = Math.min(50, now - (driftT || now));
    driftT = now;
    const on = !document.body.classList.contains("intro") && detail.hidden && cur === -1 &&
      !down && Math.abs(vx) + Math.abs(vy) < 0.1 && now - lastInput > DRIFT_IDLE;
    driftK += ((on ? 1 : 0) - driftK) * Math.min(1, dt / (on ? 600 : 180));
    if (driftK > 0.001) {
      // cijeli canvas klizi prema dolje
      y += DRIFT * driftK * dt / 1000;
      if (!raf) render();
    }
    requestAnimationFrame(drift);
  }
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) requestAnimationFrame(drift);

  measure();
  // Početni položaj: centriraj prvi logotip
  x = Math.round(innerWidth / 2 - tile / 2);
  y = Math.round(innerHeight / 2 - tile / 2);
  render();

  /* ---------------- Splash: logotipi se "printaju" ---------------- */

  const splash = document.getElementById("splash");
  const spBox = document.getElementById("spBox");
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function loadImg(src) {
    return new Promise(res => {
      const im = new Image();
      im.onload = im.onerror = () => res();
      im.src = src;
      setTimeout(res, 2500); // ne čekaj zauvijek
    });
  }

  // Pločice izranjaju u valu od središta prema rubovima (središnju preskačemo)
  function introTiles(except, baseDelay) {
    const cx = innerWidth / 2, cy = innerHeight / 2;
    plane.classList.remove("waiting");
    for (const el of tiles.values()) {
      if (el === except) continue;
      const r = el.getBoundingClientRect();
      const dist = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy);
      el.animate([
        { opacity: 0, scale: 0.85 },
        { opacity: 1, scale: 1 }
      ], { duration: 900, delay: baseDelay + dist * 0.45, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
    }
  }

  async function runSplash() {
    if (!splash) return;
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const n = DATA.length;
    const per = Math.min(340, Math.max(110, 2600 / n));

    // Zadnji isprintani znak je onaj koji na canvasu stoji u sredini,
    // pa se kocka iz splasha može pretvoriti točno u tu pločicu.
    const centerKey = "0,0";
    const centerIndex = itemAt(0, 0);
    const order = [...DATA.keys()].filter(i => i !== centerIndex).concat(centerIndex);

    for (const i of order) {
      const d = DATA[i];
      const loading = d.slika ? loadImg(d.slika) : Promise.resolve();

      const item = document.createElement("div");
      item.className = "sp-item";
      item.innerHTML = mark(d);

      await loading;
      spBox.append(item);

      if (motion) {
        const opts = { duration: per * 0.85, easing: "steps(16, end)", fill: "forwards" };
        item.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }], opts);
        await wait(per);
      }
      // zadrži samo zadnja dva sloja
      while (spBox.children.length > 2) spBox.firstElementChild.remove();
    }

    const finish = () => {
      splash.remove();
      document.body.classList.remove("intro");
    };

    const centerTile = tiles.get(centerKey);
    if (!motion || !centerTile) {
      plane.classList.remove("waiting");
      return finish();
    }

    await wait(450);

    // 1) kocka se poveća i sjedne na mjesto središnje pločice; 2) tek onda sve ostalo
    const a = spBox.getBoundingClientRect();
    const b = centerTile.getBoundingClientRect();
    const sc = b.width / a.width;
    const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    const DUR = 1000, EASE = "cubic-bezier(.75,0,.2,1)";

    centerTile.style.transition = "none"; // bez fade-a: zamjena kocke i pločice mora biti trenutna
    centerTile.style.opacity = "0";
    splash.style.background = "transparent"; // canvas ispod ima istu boju

    spBox.animate(
      [{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(${sc})` }],
      { duration: DUR, easing: EASE, fill: "forwards" }
    );
    const top = spBox.lastElementChild;
    if (top) top.animate(
      [{ backgroundColor: getComputedStyle(top).backgroundColor }, { backgroundColor: "#fff" }],
      { duration: DUR * 0.8, delay: DUR * 0.2, easing: "ease", fill: "forwards" }
    );

    await wait(DUR);
    // pločica se pojavi i kocka nestane u istom kadru, zatim izranja ostatak
    requestAnimationFrame(() => {
      centerTile.style.opacity = "";
      introTiles(centerTile, 120);
      finish();
      requestAnimationFrame(() => { centerTile.style.transition = ""; });
    });
  }

  plane.classList.add("waiting");
  runSplash();

  /* ---------------- Unutarnja stranica ---------------- */

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let fromTile = null; // pločica s koje je otvoren logo (za animaciju)
  let cur = -1;        // koji je logotip otvoren (-1: ništa, -2: O projektu)
  let seq = 0;         // svaka promjena rute dobije broj; stare animacije odustanu

  const EASE_IO = "cubic-bezier(.65,0,.15,1)";   // let slike
  const EASE_OUT = "cubic-bezier(.16,1,.3,1)";   // ulazak (brzo pa mekano)
  const EASE_IN = "cubic-bezier(.7,0,.84,0)";    // izlazak
  const anim = (el, kf, o) => el ? el.animate(kf, { fill: "both", ...o }) : null;
  const done = a => a ? a.finished.catch(() => {}) : Promise.resolve();
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

  plane.addEventListener("click", e => {
    const a = e.target.closest(".tile");
    if (a) fromTile = a;
  });

  // Tekst se diže red po red
  function riseIn(start = 0, step = 70) {
    detail.querySelectorAll(".rise").forEach((el, n) => anim(el,
      [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }],
      { duration: 650, delay: start + n * step, easing: EASE_OUT }));
  }

  // Kopija bijelog kvadrata s logotipom koja leti između pločice i unutarnje stranice
  function makeClone(d, rect) {
    const c = document.createElement("div");
    c.className = "clone";
    c.style.transformOrigin = "50% 50%";
    c.innerHTML = mark(d);
    Object.assign(c.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
    document.body.appendChild(c);
    return c;
  }
  // Pomak i mjerilo oko SREDIŠTA: kvadrat raste iz svoje sredine, a ne iz kuta
  const fromTo = (a, b) =>
    `translate(${(a.left + a.width / 2) - (b.left + b.width / 2)}px, ${(a.top + a.height / 2) - (b.top + b.height / 2)}px) scale(${a.width / b.width})`;

  // Vidljiva pločica s tim logotipom, najbliža sredini ekrana
  function tileFor(i) {
    const slug = "#/" + encodeURIComponent(DATA[i].slug);
    const W = innerWidth, H = innerHeight;
    let best = null, bd = Infinity;
    for (const el of tiles.values()) {
      if (el.getAttribute("href") !== slug) continue;
      const r = el.getBoundingClientRect();
      if (r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) continue;
      const dd = Math.hypot(r.left + r.width / 2 - W / 2, r.top + r.height / 2 - H / 2);
      if (dd < bd) { bd = dd; best = el; }
    }
    return best;
  }

  // Ostaci prekinute animacije
  function cleanup() {
    document.querySelectorAll(".clone").forEach(c => c.remove());
    detail.classList.remove("entering", "flying");
    plane.querySelectorAll(".tile.hold").forEach(t => { t.classList.remove("hold"); t.style.transition = ""; });
  }

  // Početna → unutarnja: 1) ostale pločice nestanu, logo leti na svoje mjesto;
  // 2) bijeli list s tekstom uklizne zdesna; 3) tekst se diže red po red
  async function enterFromTile(i, tile, my) {
    const target = detail.querySelector(".d-image");
    const right = detail.querySelector(".d-right");
    const chrome = detail.querySelectorAll(".d-nav, .g-count");
    const a = tile.getBoundingClientRect(), b = target && target.getBoundingClientRect();
    if (!target || !a.width || !b.width) { detail.hidden = false; riseIn(); return; }

    detail.classList.add("entering", "flying");
    tile.classList.add("hold");                 // original nestaje, umjesto njega leti kopija
    plane.classList.add("leaving");             // ostale pločice se gase
    const clone = makeClone(DATA[i], b);
    const fly = clone.animate([{ transform: fromTo(a, b) }, { transform: "none" }],
      { duration: 750, easing: EASE_IO, fill: "both" });
    const sheet = anim(right, [{ transform: "translateX(100%)" }, { transform: "none" }],
      { duration: 850, delay: 560, easing: EASE_OUT });
    chrome.forEach(el => anim(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 800 }));
    riseIn(780, 70);

    await done(fly);
    if (my !== seq) return;
    detail.classList.remove("flying");          // pravi logo i kopija zamijene se u istom kadru
    clone.remove();
    await done(sheet);
    if (my !== seq) return;
    detail.classList.remove("entering");
  }

  // Unutarnja → početna: list izlazi udesno, logo leti natrag u svoju pločicu, pločice se vraćaju
  async function leaveToCanvas(i, my) {
    const right = detail.querySelector(".d-right");
    const chrome = detail.querySelectorAll(".d-nav, .g-count");
    const target = detail.querySelector(".d-view .d-image");
    const tile = i >= 0 && target ? tileFor(i) : null;

    detail.classList.add("entering");
    chrome.forEach(el => anim(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 }));
    const sheet = anim(right, [{ transform: "none" }, { transform: "translateX(100%)" }],
      { duration: 520, easing: EASE_IN });

    let fly = null;
    if (tile) {
      const b = target.getBoundingClientRect();
      tile.classList.add("hold");
      tile.style.transition = "none";
      detail.classList.add("flying");
      const clone = makeClone(DATA[i], b);
      fly = clone.animate([{ transform: "none" }, { transform: fromTo(tile.getBoundingClientRect(), b) }],
        { duration: 750, delay: 220, easing: EASE_IO, fill: "both" });
      fly.finished.then(() => {
        if (my !== seq) return;
        tile.classList.remove("hold");          // pločica preuzme od kopije u istom kadru
        clone.remove();
        requestAnimationFrame(() => { tile.style.transition = ""; });
      }).catch(() => {});
    } else {
      anim(detail.querySelector(".d-view"), [{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: "ease" });
    }
    // pločice se vraćaju dok logo još leti
    setTimeout(() => { if (my === seq) plane.classList.remove("leaving"); }, 380);

    await Promise.all([done(sheet), done(fly)]);
    if (my !== seq) return;
    detail.hidden = true;
    detail.innerHTML = "";
    cleanup();
  }

  // ‹ › između logotipa: stari izlazi u smjeru kretanja, novi ulazi s druge strane
  async function swapDetail(i, dir, my) {
    const view = detail.querySelector(".d-view");
    const right = detail.querySelector(".d-right");
    await Promise.all([
      done(anim(view, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-dir * 48}px)` }],
        { duration: 280, easing: EASE_IN })),
      done(anim(right, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-10px)" }],
        { duration: 240, easing: "ease-in" }))
    ]);
    if (my !== seq) return;
    renderDetail(i);
    detail.scrollTop = 0;
    anim(detail.querySelector(".d-view"),
      [{ opacity: 0, transform: `translateX(${dir * 48}px)` }, { opacity: 1, transform: "none" }],
      { duration: 700, easing: EASE_OUT });
    riseIn(120, 60);
  }

  // Bilo koja stranica → bilo koja stranica bez posebne veze: kratki fade
  async function fadeSwap(render, my) {
    if (!detail.hidden) {
      await done(anim(detail, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-in" }));
      if (my !== seq) return;
    }
    detail.getAnimations().forEach(x => x.cancel());
    render();
    detail.hidden = false;
    detail.scrollTop = 0;
    const a = anim(detail, [{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: "ease" });
    riseIn(120, 70);
    await done(a);
    if (a) a.cancel();
  }

  function showDetail(i) {
    const my = ++seq;
    const prevCur = cur;
    const tile = fromTile; fromTile = null;
    cleanup();
    cur = i;

    if (reduceMotion) { renderDetail(i); detail.hidden = false; detail.scrollTop = 0; return; }

    if (prevCur >= 0 && !detail.hidden) {
      const dir = i === mod(prevCur - 1, DATA.length) ? -1 : 1;
      return swapDetail(i, dir, my);
    }
    if (tile && detail.hidden) {
      renderDetail(i);
      detail.getAnimations().forEach(a => a.cancel());
      detail.hidden = false;
      detail.scrollTop = 0;
      return enterFromTile(i, tile, my);
    }
    fadeSwap(() => renderDetail(i), my);
  }

  function renderDetail(i) {
    const d = DATA[i];
    const prev = DATA[mod(i - 1, DATA.length)];
    const next = DATA[mod(i + 1, DATA.length)];

    const meta = Object.keys(LABELS)
      .filter(k => !["godina", "dizajner"].includes(k) && d[k] != null && d[k] !== "")
      .map(k => [LABELS[k], d[k]]);
    if (d.ostalo && typeof d.ostalo === "object") {
      for (const [k, v] of Object.entries(d.ostalo)) meta.push([k, v]);
    }

    // Kartica za preuzimanje: pregled + naziv + vrsta datoteke
    const ext = f => (String(f).split("?")[0].match(/\.([a-z0-9]+)$/i) || [, ""])[1].toUpperCase();
    const dl = (href, preview, label, kind) => {
      const thumb = preview
        ? `<img${kind === "logo" ? ' class="logo"' : ""} src="${esc(preview)}" alt="" loading="lazy">`
        : (kind === "logo" ? mark(d) : `<span class="dl-empty">Uskoro</span>`);
      const body = `
        <span class="dl-thumb ${kind}">${thumb}</span>
        <span class="dl-row">
          <span>${label}${href ? `<small>${esc(ext(href))}</small>` : ""}</span>
          <span class="btn sm">${ICON.down}</span>
        </span>`;
      return href
        ? `<a class="dl-card" href="${esc(href)}" download aria-label="Preuzmi: ${label}">${body}</a>`
        : `<span class="dl-card off" aria-disabled="true">${body}</span>`;
    };

    // Galerija: logo pa dodatne slike (varijante, primjena, materijali)
    const slides = allImages(d);
    const many = slides.length > 1;

    const story = d.opis
      ? String(d.opis).split(/\n\s*\n/).map(p => `<p>${esc(p.trim())}</p>`).join("")
      : "";

    detail.innerHTML = `
      <nav class="d-nav" aria-label="Navigacija">
        <a class="btn" href="#/${encodeURIComponent(prev.slug)}" aria-label="Prethodni: ${esc(prev.naziv)}">${ICON.prev}</a>
        <a class="btn" href="#/${encodeURIComponent(next.slug)}" aria-label="Sljedeći: ${esc(next.naziv)}">${ICON.next}</a>
        <a class="btn" href="#/" aria-label="Natrag na arhiv">${ICON.close}</a>
      </nav>
      <div class="d-split">
        <aside class="d-left">
          <div class="d-media">
            <div class="d-view">${viewHTML(d, slides[0])}</div>
            ${many ? `<p class="g-count" aria-live="polite"></p>` : ""}
          </div>
        </aside>

        <div class="d-right">
          <header class="rise">
            <h1 class="d-title">${esc(d.naziv)}</h1>
          </header>
          ${story ? `<div class="d-story rise">${story}</div>` : ""}
          <div class="d-dl rise">
            ${dl(d.preuzmi || d.slika, d.slika, "Logotip", "logo")}
            ${dl(d.plakat, d.plakatPregled || (/\.(jpe?g|png|webp|svg|gif)$/i.test(d.plakat || "") ? d.plakat : ""), "Plakat", "poster")}
          </div>
          ${d.poduzece ? `<section class="d-company rise">
            <h2>O poduzeću</h2>
            ${String(d.poduzece).split(/\n\s*\n/).map(p => `<p>${esc(p.trim())}</p>`).join("")}
            ${d.poduzeceIzvor ? `<p class="d-src">Izvor: ${esc(d.poduzeceIzvor)}</p>` : ""}
          </section>` : ""}
          ${meta.map(([k, v]) => `<section class="d-company rise">
            <h2>${esc(k)}</h2>
            <p>${esc(v)}</p>
          </section>`).join("")}
        </div>
      </div>`;

    stopGallery();
    if (many) setupGallery(d);
    document.title = `${d.naziv} — SENJSKI GRAFIČKI ARHIV`;
  }

  // Galerija: velika slika u vlastitim proporcijama na sivoj plohi.
  // Klik na lijevu / desnu polovicu slike (strelica kao kursor), swipe ili ← →.
  // Ispod slike tanke crtice pokazuju gdje si; i one se mogu kliknuti.
  let galleryGo = null;
  let galleryTimer = 0;
  const AUTO_MS = 4000; // automatska izmjena slike
  function stopGallery() { galleryGo = null; clearInterval(galleryTimer); galleryTimer = 0; }

  // Logo stoji na bijelom kvadratu; fotografija u svojim proporcijama
  function viewHTML(d, src) {
    if (!src || src === d.slika) return `<figure class="d-image">${mark(d, d.naziv)}</figure>`;
    return `<img class="d-photo" src="${esc(src)}" alt="${esc(d.naziv)}" draggable="false">`;
  }

  function setupGallery(d) {
    const view = detail.querySelector(".d-view");
    const zone = detail.querySelector(".d-left");   // cijela siva ploha je površina za listanje
    const bar = detail.querySelector(".g-count");
    let list = allImages(d).filter(src => !missing.has(src));
    let k = 0;

    const drawBar = () => {
      if (list.length < 2) { bar.remove(); zone.classList.remove("browsable"); galleryGo = null; return; }
      bar.textContent = `${k + 1} / ${list.length}`;
    };
    const show = (j, dir = 1) => {
      if (list.length < 2) return;
      // stara slika: kopija na istom mjestu koja izlazi u stranu i nestaje
      const prevEl = view.firstElementChild;
      if (prevEl && !reduceMotion) {
        zone.querySelectorAll(".g-ghost").forEach(g => g.remove());
        const r = prevEl.getBoundingClientRect();
        const ghost = prevEl.cloneNode(true);
        ghost.classList.add("g-ghost");
        Object.assign(ghost.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
        zone.appendChild(ghost);
        ghost.animate(
          [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-dir * 40}px) scale(.98)` }],
          { duration: 420, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }
        ).onfinish = () => ghost.remove();
      }
      k = mod(j, list.length);
      view.innerHTML = viewHTML(d, list[k]);
      view.classList.toggle("is-photo", list[k] !== d.slika);
      bar.textContent = `${k + 1} / ${list.length}`;
      // nova slika ulazi s druge strane, preklapa se sa starom (bez praznog kadra)
      if (!reduceMotion) anim(view.firstElementChild,
        [{ opacity: 0, transform: `translateX(${dir * 40}px) scale(.98)` }, { opacity: 1, transform: "none" }],
        { duration: 760, delay: 200, easing: EASE_OUT });
    };
    // svake 4 s sljedeća slika; ručno listanje ponovno pokreće odbrojavanje
    const restart = () => {
      clearInterval(galleryTimer);
      galleryTimer = setInterval(() => { if (!document.hidden) show(k + 1); }, AUTO_MS);
    };
    galleryGo = step => { show(k + step, step < 0 ? -1 : 1); restart(); };
    restart();

    zone.classList.add("browsable");
    drawBar();

    // strana slike određuje smjer: kursor-strelica lijevo ili desno
    const side = e => {
      const r = zone.getBoundingClientRect();
      return e.clientX < r.left + r.width / 2 ? -1 : 1;
    };
    zone.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      const dir = side(e);
      zone.classList.toggle("to-prev", dir < 0);
      zone.classList.toggle("to-next", dir > 0);
    });

    // klik = korak; povlačenje prstom = swipe
    let sx = null;
    zone.addEventListener("pointerdown", e => { sx = e.clientX; });
    zone.addEventListener("pointerup", e => {
      if (sx === null || !galleryGo) return;
      const dx = e.clientX - sx;
      sx = null;
      galleryGo(Math.abs(dx) > 40 ? (dx < 0 ? 1 : -1) : side(e));
    });

    // fotografije koje ne postoje izbaci iz galerije
    list.forEach(src => {
      if (src === d.slika) return;
      const im = new Image();
      im.onerror = () => {
        missing.add(src);
        const cur = list[k];
        list = list.filter(x => x !== src);
        k = Math.max(0, list.indexOf(cur));
        if (cur === src) { view.innerHTML = viewHTML(d, list[0]); view.classList.remove("is-photo"); }
        drawBar();
      };
      im.src = src;
    });
  }

  function hideDetail() {
    stopGallery();
    const my = ++seq;
    const was = cur;
    cur = -1;
    fromTile = null;
    if (detail.hidden) { cleanup(); plane.classList.remove("leaving"); return; }
    document.title = "SENJSKI GRAFIČKI ARHIV";
    if (reduceMotion) { detail.hidden = true; detail.innerHTML = ""; cleanup(); plane.classList.remove("leaving"); return; }
    if (was >= 0) { leaveToCanvas(was, my); return; }
    // O projektu → početna
    done(anim(detail, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "ease" })).then(() => {
      if (my !== seq) return;
      detail.hidden = true;
      detail.innerHTML = "";
      detail.getAnimations().forEach(x => x.cancel());
      cleanup();
      plane.classList.remove("leaving");
    });
  }

  /* ---------------- O projektu ---------------- */

  function showAbout() {
    stopGallery();
    const my = ++seq;
    cleanup();
    cur = -2;
    const render = () => {
    detail.innerHTML = `
      <nav class="d-nav" aria-label="Navigacija">
        <a class="btn" href="#/" aria-label="Natrag na arhiv">${ICON.close}</a>
      </nav>
      <div class="about">
        <h1 class="a-title rise">O projektu</h1>
        <div class="a-text rise">
          <p>Senjski grafički arhiv prikuplja, digitalizira i predstavlja logotipe i znakove senjskih poduzeća, ustanova i manifestacija.</p>
          <p>Svaki znak prati priča o njegovom nastanku i oblikovanju, uz fotografije i materijale na kojima je pronađen.</p>
          <p>Zbirku uređuje Teo Peter, grafički dizajner.</p>
        </div>
        <p class="a-contribute rise">Želite doprinijeti? <a href="${esc(CONTRIBUTE_URL)}" target="_blank" rel="noopener">Pošaljite nam materijal.</a></p>
        <div class="a-credit rise">
          <p>Projekt Znakovi grada – Senjski grafički arhiv podržan je od Grada Senja putem Javnog natječaja za financiranje programa i projekata javnih potreba na području grada Senja za 2026.</p>
        </div>
      </div>`;
      document.title = "O projektu — SENJSKI GRAFIČKI ARHIV";
    };
    if (reduceMotion) { render(); detail.hidden = false; detail.scrollTop = 0; return; }
    fadeSwap(render, my);
  }

  function route() {
    const slug = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    document.body.classList.toggle("inner", !!slug && (slug === "o-projektu" || DATA.some(d => d.slug === slug)));
    if (slug === "o-projektu") return showAbout();
    const i = slug ? DATA.findIndex(d => d.slug === slug) : -1;
    if (i >= 0) showDetail(i);
    else hideDetail();
  }

  addEventListener("hashchange", route);
  route();
})();
