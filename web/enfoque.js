/* EmotiData · Enfoque (Pomodoro + bosque) y sonidos para calmar o concentrarse.
   Los sonidos se GENERAN en el navegador con Web Audio: no hay archivos de audio, no hay derechos de autor
   y no se guarda nada en la base de datos. El bosque se guarda solo en este dispositivo. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [].slice.call(document.querySelectorAll(s));
  const lget = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const lbor = k => { try { localStorage.removeItem(k); } catch (e) { } };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => (typeof session !== "undefined" && session && session.id) ? session.id : "anon";
  const pin = (n) => { try { if (window.PIN && PIN.evento) PIN.evento(n); } catch (e) { } };

  /* ================= SONIDOS ================= */
  const SONIDOS = { blanco: "Ruido blanco", rosa: "Ruido rosa", marron: "Ruido marrón", lluvia: "Lluvia", olas: "Olas", viento: "Viento" };
  let ctx = null, maestro = null, nodos = [], actual = null, vol = Math.min(.8, Math.max(0, parseFloat(lget("emoti_vol") || ".35"))), tSueno = null;
  function ac() { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); } if (ctx.state === "suspended" && ctx.resume) ctx.resume(); return ctx; }
  function ruido(tipo, seg) {
    const sr = ctx.sampleRate, n = Math.floor(sr * seg), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, ult = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1;
      if (tipo === "marron") { ult = (ult + .02 * w) / 1.02; d[i] = ult * 3.5; }
      else if (tipo === "blanco") d[i] = w * .5;
      else { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; } }
    const f = Math.floor(sr * .05); for (let i = 0; i < f; i++) { const k = i / f; d[n - 1 - i] = d[n - 1 - i] * (1 - k) + d[i] * k; } /* empalme suave del bucle */
    return b;
  }
  function filtro(tipo, f, q) { const x = ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; if (q) x.Q.value = q; nodos.push(x); return x; }
  function lfo(hz, prof, destino) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = prof; o.connect(g); g.connect(destino); o.start(); nodos.push(o, g); }
  function fuente(tipo, seg) { const s = ctx.createBufferSource(); s.buffer = ruido(tipo, seg); s.loop = true; s.start(); nodos.push(s); return s; }
  /* ---- sonidos: sintetizados, grabaciones del sitio (audio/sonidos.json) y el sonido personal de cada persona ---- */
  let reales = [], mioMeta = null, elAudio = null, urlMio = null;
  const nombreDe = id => SONIDOS[id] || (reales.find(x => x.id === id) || {}).nombre || (id === "mio" && mioMeta ? mioMeta.nombre : "Mi sonido");
  function reproducir(url) { elAudio = new Audio(url); elAudio.loop = true; elAudio.preload = "auto"; const m = ctx.createMediaElementSource(elAudio); m.connect(maestro); nodos.push(m); const p = elAudio.play(); if (p && p.catch) p.catch(() => { }); }
  function sonar(tipo) {
    const real = reales.find(x => x.id === tipo);
    if ((!SONIDOS[tipo] && !real && !(tipo === "mio" && mioMeta)) || !ac()) return false;
    parar(true);
    maestro = ctx.createGain(); maestro.gain.value = 0; maestro.connect(ctx.destination); nodos.push(maestro);
    if (tipo === "mio") { urlMio = URL.createObjectURL(mioMeta.blob); reproducir(urlMio); }
    else if (real) reproducir(new URL("audio/" + real.archivo, document.baseURI).href);
    else if (tipo === "lluvia") { const s = fuente("rosa", 6), a = filtro("highpass", 600), b = filtro("lowpass", 9000); s.connect(a); a.connect(b); b.connect(maestro); }
    else if (tipo === "olas") { const s = fuente("marron", 8), a = filtro("lowpass", 1100), g = ctx.createGain(); g.gain.value = .55; nodos.push(g); s.connect(a); a.connect(g); g.connect(maestro); lfo(.11, .4, g.gain); }
    else if (tipo === "viento") { const s = fuente("blanco", 6), a = filtro("bandpass", 520, 1.1); s.connect(a); a.connect(maestro); lfo(.17, 260, a.frequency); }
    else { fuente(tipo, 6).connect(maestro); }
    maestro.gain.setTargetAtTime(vol, ctx.currentTime, .4); actual = tipo; pintarSonidos(); try { document.dispatchEvent(new CustomEvent("enfoque:sonido", { detail: tipo })); } catch (e) { } return true;
  }
  function parar(rapido) {
    clearTimeout(tSueno); const viejos = nodos, m = maestro; nodos = []; maestro = null; const antes = actual; actual = null;
    if (m && ctx) { try { m.gain.setTargetAtTime(0, ctx.currentTime, .12); } catch (e) { } }
    if (elAudio) { const e = elAudio; elAudio = null; setTimeout(() => { try { e.pause(); e.removeAttribute("src"); e.load && e.load(); } catch (x) { } }, rapido ? 40 : 600); }
    if (urlMio) { const u = urlMio; urlMio = null; setTimeout(() => { try { URL.revokeObjectURL(u); } catch (x) { } }, 900); }
    setTimeout(() => viejos.forEach(n => { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) { } }), rapido ? 40 : 600);
    if (antes) pintarSonidos();
  }
  function volumen(v) { vol = Math.min(.8, Math.max(0, v)); lset("emoti_vol", String(vol)); if (maestro && ctx) maestro.gain.setTargetAtTime(vol, ctx.currentTime, .05); }
  function dormir(min) { clearTimeout(tSueno); if (min > 0 && actual) tSueno = setTimeout(() => parar(), min * 60000); }
  function campana() { if (!ac()) return; const t = ctx.currentTime; [[880, 0], [660, .35]].forEach(([f, d]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.18, t + d + .03); g.gain.exponentialRampToValueAtTime(.001, t + d + 1.2); o.connect(g); g.connect(ctx.destination); o.start(t + d); o.stop(t + d + 1.3); }); }
  /* ---- sonido personal: se guarda en el IndexedDB del dispositivo, nunca en el servidor ---- */
  const BD = () => new Promise((ok, mal) => { if (!window.indexedDB) return mal(new Error("Este navegador no puede guardar el archivo.")); const r = indexedDB.open("emoti_audio", 1); r.onupgradeneeded = () => r.result.createObjectStore("a"); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
  async function guardarMio(f) { if (f.size > 20 * 1048576) throw new Error("El archivo pesa más de 20 MB; elige uno más corto."); const db = await BD(); await new Promise((ok, mal) => { const t = db.transaction("a", "readwrite"); t.objectStore("a").put({ blob: f, nombre: f.name.replace(/\.[^.]+$/, "").slice(0, 40) || "Mi sonido" }, "mio"); t.oncomplete = ok; t.onerror = () => mal(t.error); }); }
  async function leerMio() { const db = await BD(); return new Promise((ok, mal) => { const r = db.transaction("a").objectStore("a").get("mio"); r.onsuccess = () => ok(r.result || null); r.onerror = () => mal(r.error); }); }
  async function borrarMio() { const db = await BD(); await new Promise(ok => { const t = db.transaction("a", "readwrite"); t.objectStore("a").delete("mio"); t.oncomplete = ok; t.onerror = ok; }); }
  async function cargarReales() { try { const r = await fetch("audio/sonidos.json", { cache: "no-cache" }); if (!r.ok) return; const j = await r.json(); reales = (j.sonidos || []).filter(x => x && /^[\w-]{1,24}$/.test(x.id || "") && /^[\w\-. ]+\.(mp3|ogg|m4a|wav|webm)$/i.test(x.archivo || "")).map(x => ({ id: String(x.id), nombre: String(x.nombre || x.id).slice(0, 40), archivo: x.archivo, autor: String(x.autor || "").slice(0, 80), licencia: String(x.licencia || "").slice(0, 60) })).slice(0, 24); } catch (e) { } }
  function pintarSonidos() {
    const b = $("#relaxSonidos"); if (b) { b.querySelectorAll("[data-s]").forEach(x => { const on = x.dataset.s === actual; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
      const m = b.querySelector("[data-msg]"); if (m) { const r = reales.find(x => x.id === actual); m.textContent = actual ? "Sonando: " + nombreDe(actual) + (r && (r.autor || r.licencia) ? " · " + [r.autor, r.licencia].filter(Boolean).join(", ") : "") : "Elige un sonido. Los de la primera fila se generan en tu dispositivo."; } }
    const s = $("#enfSonido"); if (s) s.value = actual || "";
  }
  function opcionesSelect() { const s = $("#enfSonido"); if (!s) return; const v = actual || ""; s.innerHTML = '<option value="">Sin sonido</option>' + [].concat(Object.keys(SONIDOS).map(k => [k, SONIDOS[k]]), reales.map(x => [x.id, x.nombre]), mioMeta ? [["mio", "Mi sonido: " + mioMeta.nombre]] : []).map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join(""); s.value = v; }
  function armarSonidos() {
    const b = $("#relaxSonidos"); if (!b) return; const chip = (k, n) => `<button class="chip" type="button" data-s="${esc(k)}" aria-pressed="false">${esc(n)}</button>`;
    b.innerHTML = `<h3 class="sec">Sonidos para calmarte o concentrarte</h3><div class="sn">${Object.keys(SONIDOS).map(k => chip(k, SONIDOS[k])).join("")}</div>
      ${reales.length ? `<div class="enf-etq" style="text-align:left">Grabaciones</div><div class="sn">${reales.map(x => chip(x.id, x.nombre)).join("")}</div>` : ""}
      <div class="enf-etq" style="text-align:left">Mi sonido (se queda solo en este dispositivo)</div>
      <div class="sn">${mioMeta ? chip("mio", mioMeta.nombre) + '<button class="ghost" type="button" data-quitar-mio>Quitar</button>' : ""}<label class="ghost" style="cursor:pointer;display:inline-flex;align-items:center;padding:8px 14px;border-radius:99px">Subir un archivo de audio<input type="file" id="snArchivo" accept="audio/*" hidden></label></div>
      <div class="sn2"><label>Volumen <input type="range" id="snVol" min="0" max="80" value="${Math.round(vol * 100)}" aria-label="Volumen"></label>
      <label>Apagar en <select id="snDormir"><option value="0">Sin temporizador</option><option value="15">15 min</option><option value="30">30 min</option><option value="60">1 hora</option></select></label>
      <button class="ghost" type="button" data-parar>Silencio</button></div><small class="mut" data-msg></small>`;
    b.onclick = async e => {
      if (e.target.closest("[data-quitar-mio]")) { if (actual === "mio") parar(); await borrarMio().catch(() => { }); mioMeta = null; armarSonidos(); opcionesSelect(); return; }
      const x = e.target.closest("[data-s],[data-parar]"); if (!x) return; if (x.dataset.parar !== undefined) { parar(); return; } if (actual === x.dataset.s) parar(); else { sonar(x.dataset.s); dormir(+$("#snDormir").value); } };
    $("#snArchivo").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { await guardarMio(f); mioMeta = await leerMio(); armarSonidos(); opcionesSelect(); } catch (x) { const m = b.querySelector("[data-msg]"); if (m) m.textContent = x.message || "No se pudo guardar el archivo."; } };
    $("#snVol").oninput = e => volumen(+e.target.value / 100); $("#snDormir").onchange = e => dormir(+e.target.value); pintarSonidos(); opcionesSelect();
  }
  /* ================= POMODORO + BOSQUE ================= */
  const ETAPAS = ["Semilla", "Brote", "Arbolito", "Árbol joven", "Árbol grande"];
  const kEst = () => "emoti_enf_" + uid(), kBos = () => "emoti_bosque_" + uid();
  let E = { e: "idle" }, timer = null, ocultoDesde = 0, gracia = 30000;
  const cargarE = () => { try { return JSON.parse(lget(kEst()) || '{"e":"idle"}'); } catch (x) { return { e: "idle" }; } };
  const guardarE = () => lset(kEst(), JSON.stringify(E));
  const bosque = () => { try { return JSON.parse(lget(kBos()) || "[]"); } catch (x) { return []; } };
  const hoyISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
  function arbol(p, vivo, w) {
    p = Math.max(0, Math.min(1, p)); const base = 118, cx = 70, ca = vivo ? ["#3f8a3f", "#4f9a4a", "#63b25c"] : ["#8d7d55", "#a39469"], tr = vivo ? "#7a5230" : "#6b5a4a";
    let s = `<svg viewBox="0 0 140 130" width="${w || 150}" role="img" aria-label="${vivo ? ETAPAS[Math.min(4, Math.floor(p * 5))] : "Árbol seco"}"><ellipse cx="${cx}" cy="${base + 4}" rx="${26 + 16 * p}" ry="5" fill="rgba(0,0,0,.16)"/>`;
    if (p < .08) return s + `<ellipse cx="${cx}" cy="${base - 2}" rx="7" ry="4.5" fill="#6b4a2c"/>${vivo ? `<path d="M${cx} ${base - 5} q-1 -7 4 -11" stroke="#5fb15a" stroke-width="2.5" fill="none" stroke-linecap="round"/>` : ""}</svg>`;
    const h = 10 + 64 * p, r = 6 + 32 * p, tw = 3 + 7 * p;
    s += `<rect x="${cx - tw / 2}" y="${base - h}" width="${tw}" height="${h}" rx="2" fill="${tr}"/>`;
    if (vivo) s += `<circle cx="${cx}" cy="${base - h - r * .35}" r="${r}" fill="${ca[0]}"/><circle cx="${cx - r * .7}" cy="${base - h + r * .15}" r="${r * .72}" fill="${ca[1]}"/><circle cx="${cx + r * .7}" cy="${base - h + r * .1}" r="${r * .72}" fill="${ca[2]}"/><circle cx="${cx - r * .2}" cy="${base - h - r * .55}" r="${r * .5}" fill="${ca[2]}" opacity=".7"/>`;
    else s += `<path d="M${cx} ${base - h * .6} l-${14 + 10 * p} -${12 + 10 * p} M${cx} ${base - h * .85} l${12 + 10 * p} -${10 + 8 * p}" stroke="${tr}" stroke-width="${2 + 2 * p}" stroke-linecap="round" fill="none"/><ellipse cx="${cx - 22}" cy="${base - 1}" rx="5" ry="2" fill="${ca[0]}"/><ellipse cx="${cx + 20}" cy="${base - 1}" rx="4" ry="1.6" fill="${ca[1]}"/>`;
    return s + "</svg>";
  }
  const CIRC = 2 * Math.PI * 46;
  function pintarEnfoque() {
    const t = $("#enfTiempo"); if (!t) return; const ahora = Date.now(); let ms = 0, p = 0, frac = 0, txt = "Elige cuánto tiempo y planta tu árbol.";
    if (E.e === "foco") { ms = E.fin - ahora; p = 1 - ms / (E.fin - E.ini); frac = p; txt = `Concentrándote: ${ETAPAS[Math.min(4, Math.floor(Math.max(0, p) * 5))]}. No salgas de la página o tu árbol se seca.`; }
    else if (E.e === "descanso") { ms = E.fin - ahora; p = 1; frac = 1 - ms / (E.fin - E.ini); txt = "Descansa: estírate, toma agua y mira lejos."; }
    else if (E.e === "seco") { p = Math.min(1, E.p || .3); frac = p; txt = "Tu árbol se secó. No pasa nada: puedes plantar otro cuando quieras."; }
    else if (E.e === "listo") { p = 1; frac = 1; txt = "¡Tu árbol creció! Puedes descansar o plantar otro."; }
    t.textContent = (E.e === "foco" || E.e === "descanso") ? fmt(ms) : (E.e === "idle" ? fmt((+$("#enfDur").value || 25) * 60000) : "");
    $("#enfArbol").innerHTML = arbol(E.e === "idle" ? 0 : p, E.e !== "seco", 150); $("#enfMsg").textContent = txt;
    const pr = $("#enfProg"); if (pr) pr.style.strokeDashoffset = String(CIRC * (1 - Math.max(0, Math.min(1, frac)))); const mc = $("#enfMarco"); if (mc) mc.className = "enf-marco" + (E.e === "foco" ? " foco" : E.e === "listo" ? " listo" : E.e === "seco" ? " seco" : "");
    $("#enfIni").hidden = !(E.e === "idle" || E.e === "seco" || E.e === "listo");
    $("#enfIni").textContent = E.e === "listo" ? "Descansar " + ($("#enfDes").value || 5) + " min" : (E.e === "seco" ? "Plantar otro árbol" : "Plantar mi árbol"); $("#enfOtro").hidden = E.e !== "listo"; $("#enfAban").hidden = !(E.e === "foco" || E.e === "descanso"); $("#enfAban").textContent = E.e === "foco" ? "Rendirme" : "Saltar descanso";
    pintarBosque();
  }
  function pintarBosque() {
    const b = bosque(), c = $("#enfBosque"); if (!c) return; const hoy = hoyISO(), semana = Date.now() - 7 * 864e5;
    const ok = b.filter(x => x.ok), min = (a) => a.reduce((s, x) => s + x.m, 0);
    const dias = new Set(ok.map(x => x.f)); let racha = 0; const d = new Date(); if (!dias.has(hoyISO())) d.setDate(d.getDate() - 1); while (dias.has(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"))) { racha++; d.setDate(d.getDate() - 1); }
    c.innerHTML = `<p class="mut">Hoy: <b>${min(ok.filter(x => x.f === hoy))}</b> min · Últimos 7 días: <b>${min(ok.filter(x => new Date(x.f + "T12:00:00") >= semana))}</b> min · Racha: <b>${racha}</b> ${racha === 1 ? "día" : "días"} · Árboles: <b>${ok.length}</b></p><div class="bosque">${b.slice(-40).map(x => `<span title="${esc(x.f)} · ${x.m} min">${arbol(x.ok ? 1 : .35, x.ok, 38)}</span>`).join("") || '<small class="mut">Tu bosque está vacío: planta tu primer árbol.</small>'}</div>`;
  }
  function finalizar(ok, p) {
    const b = bosque(); b.push({ f: hoyISO(), m: Math.max(1, Math.round((E.dur || 25) * (ok ? 1 : Math.max(.1, p || .1)))), ok }); lset(kBos(), JSON.stringify(b.slice(-200)));
    E = ok ? { e: "listo", p: 1 } : { e: "seco", p: p || .3 }; guardarE(); detenerReloj(); document.title = tituloBase; pintarEnfoque();
    if (ok) { campana(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { } pin("arbol"); } else pin("marchito");
  }
  function tick() {
    if (E.e !== "foco" && E.e !== "descanso") return; const ahora = Date.now();
    if (E.e === "foco") { if (!ocultoDesde && E.ult && ahora - E.ult > Math.max(gracia, 8000) + 1500 && gracia > 0) return finalizar(false, (E.ult - E.ini) / (E.fin - E.ini)); E.ult = ahora; guardarE(); }
    if (ahora >= E.fin) { if (E.e === "foco") return finalizar(true, 1); E = { e: "idle" }; guardarE(); detenerReloj(); campana(); pintarEnfoque(); return; }
    pintarEnfoque();
  }
  const tituloBase = typeof document !== "undefined" ? document.title : "EmotiData";
  function reloj() { if (!timer) timer = setInterval(tick, 500); } function detenerReloj() { clearInterval(timer); timer = null; }
  function iniciar() { const m = +$("#enfDur").value || 25; ac(); E = { e: "foco", ini: Date.now(), fin: Date.now() + m * 60000, dur: m, ult: Date.now() }; guardarE(); reloj(); pintarEnfoque(); }
  function rendirse() {
    if (E.e === "descanso") { E = { e: "idle" }; guardarE(); detenerReloj(); pintarEnfoque(); return; }
    if (E.e === "foco" && confirm("¿Seguro? Si te rindes, tu árbol se seca.")) finalizar(false, (Date.now() - E.ini) / (E.fin - E.ini));
  }
  function descanso() { const m = +$("#enfDes").value || 5; E = { e: "descanso", ini: Date.now(), fin: Date.now() + m * 60000, dur: m }; guardarE(); reloj(); pintarEnfoque(); }
  document.addEventListener("visibilitychange", () => {
    if (E.e !== "foco") return;
    if (document.hidden) { ocultoDesde = Date.now(); if (gracia > 0) document.title = "🌱 Vuelve pronto: tu árbol te espera"; return; }
    const fuera = Date.now() - ocultoDesde; ocultoDesde = 0; document.title = tituloBase;
    if (gracia > 0 && fuera > gracia) finalizar(false, (Date.now() - fuera - E.ini) / (E.fin - E.ini)); else tick();
  });
  function marcarChips(g) { const s = $("#" + g.dataset.para); g.querySelectorAll("[data-v]").forEach(b => { const on = b.dataset.v === s.value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); }); }
  function pantallaCompleta(on) { document.body.classList.toggle("enf-full", on); const b = $("#enfFull"); if (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); b.textContent = on ? "Salir de pantalla de enfoque" : "Pantalla de enfoque"; } }
  function armar() {
    if (!$("#v-enfoque") || $("#v-enfoque").dataset.ok) return; $("#v-enfoque").dataset.ok = "1"; opcionesSelect();
    $("#enfSonido").onchange = e => e.target.value ? sonar(e.target.value) : parar();
    $("#enfIni").onclick = () => E.e === "listo" ? descanso() : iniciar(); $("#enfAban").onclick = rendirse; $("#enfDur").onchange = pintarEnfoque;
    $("#enfOtro").onclick = iniciar; $("#enfGra").onchange = e => { gracia = +e.target.value; lset("emoti_enf_gra", String(gracia)); };
    gracia = parseInt(lget("emoti_enf_gra") || "30000", 10); $("#enfGra").value = String(gracia);
    $$(".enf-chips").forEach(g => { marcarChips(g); g.onclick = e => { const b = e.target.closest("[data-v]"); if (!b) return; const s = $("#" + g.dataset.para); s.value = b.dataset.v; s.dispatchEvent(new Event("change")); marcarChips(g); }; });
    $("#enfFull").onclick = () => pantallaCompleta(!document.body.classList.contains("enf-full"));
    document.addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("enf-full")) pantallaCompleta(false); });
  }
  function abrir() {
    armar(); E = cargarE();
    if (E.e === "foco" && gracia > 0 && E.ult && Date.now() - E.ult > Math.max(gracia, 8000) + 1500) { const p = (E.ult - E.ini) / (E.fin - E.ini); finalizar(false, p); }
    else if ((E.e === "foco" || E.e === "descanso") && Date.now() >= E.fin) { if (E.e === "foco") finalizar(true, 1); else E = { e: "idle" }; }
    if (E.e === "foco" || E.e === "descanso") reloj(); pintarEnfoque();
  }
  function salir() { parar(true); detenerReloj(); pantallaCompleta(false); E = { e: "idle" }; ocultoDesde = 0; document.title = tituloBase; }

  window.ENFOQUE = { sonar, parar, volumen, dormir, abrir, salir, armarSonidos, arbol, _estado: () => E, _tick: tick, _iniciar: iniciar, _fin: finalizar, SONIDOS, ETAPAS, _gracia: g => { gracia = g; } };
  const iniciarSonidos = () => { armarSonidos(); Promise.all([cargarReales(), leerMio().catch(() => null)]).then(r => { mioMeta = r[1]; armarSonidos(); opcionesSelect(); }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciarSonidos); else iniciarSonidos();
})();
