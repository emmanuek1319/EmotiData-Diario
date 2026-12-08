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
  function sonar(tipo) {
    if (!SONIDOS[tipo] || !ac()) return false;
    parar(true);
    maestro = ctx.createGain(); maestro.gain.value = 0; maestro.connect(ctx.destination); nodos.push(maestro);
    if (tipo === "lluvia") { const s = fuente("rosa", 6), a = filtro("highpass", 600), b = filtro("lowpass", 9000); s.connect(a); a.connect(b); b.connect(maestro); }
    else if (tipo === "olas") { const s = fuente("marron", 8), a = filtro("lowpass", 1100), g = ctx.createGain(); g.gain.value = .55; nodos.push(g); s.connect(a); a.connect(g); g.connect(maestro); lfo(.11, .4, g.gain); }
    else if (tipo === "viento") { const s = fuente("blanco", 6), a = filtro("bandpass", 520, 1.1); s.connect(a); a.connect(maestro); lfo(.17, 260, a.frequency); }
    else { fuente(tipo, 6).connect(maestro); }
    maestro.gain.setTargetAtTime(vol, ctx.currentTime, .4); actual = tipo; pintarSonidos(); try { document.dispatchEvent(new CustomEvent("enfoque:sonido", { detail: tipo })); } catch (e) { } return true;
  }
  function parar(rapido) {
    clearTimeout(tSueno); const viejos = nodos, m = maestro; nodos = []; maestro = null; const antes = actual; actual = null;
    if (m && ctx) { try { m.gain.setTargetAtTime(0, ctx.currentTime, .12); } catch (e) { } }
    setTimeout(() => viejos.forEach(n => { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) { } }), rapido ? 40 : 600);
    if (antes) pintarSonidos();
  }
  function volumen(v) { vol = Math.min(.8, Math.max(0, v)); lset("emoti_vol", String(vol)); if (maestro && ctx) maestro.gain.setTargetAtTime(vol, ctx.currentTime, .05); }
  function dormir(min) { clearTimeout(tSueno); if (min > 0 && actual) tSueno = setTimeout(() => parar(), min * 60000); }
  function campana() { if (!ac()) return; const t = ctx.currentTime; [[880, 0], [660, .35]].forEach(([f, d]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.18, t + d + .03); g.gain.exponentialRampToValueAtTime(.001, t + d + 1.2); o.connect(g); g.connect(ctx.destination); o.start(t + d); o.stop(t + d + 1.3); }); }
  function pintarSonidos() {
    const b = $("#relaxSonidos"); if (b) { b.querySelectorAll("[data-s]").forEach(x => x.classList.toggle("on", x.dataset.s === actual)); const m = b.querySelector("[data-msg]"); if (m) m.textContent = actual ? "Sonando: " + SONIDOS[actual] : "Elige un sonido; se genera en tu dispositivo."; }
    const s = $("#enfSonido"); if (s) s.value = actual || "";
  }
  function armarSonidos() {
    const b = $("#relaxSonidos"); if (!b) return;
    b.innerHTML = `<h3 class="sec">Sonidos para calmarte o concentrarte</h3><div class="sn">${Object.keys(SONIDOS).map(k => `<button class="chip" type="button" data-s="${k}" aria-pressed="false">${SONIDOS[k]}</button>`).join("")}</div>
      <div class="sn2"><label>Volumen <input type="range" id="snVol" min="0" max="80" value="${Math.round(vol * 100)}" aria-label="Volumen"></label>
      <label>Apagar en <select id="snDormir"><option value="0">Sin temporizador</option><option value="15">15 min</option><option value="30">30 min</option><option value="60">1 hora</option></select></label>
      <button class="ghost" type="button" data-parar>Silencio</button></div><small class="mut" data-msg></small>`;
    b.onclick = e => { const x = e.target.closest("[data-s],[data-parar]"); if (!x) return; if (x.dataset.parar !== undefined) { parar(); return; } if (actual === x.dataset.s) parar(); else { sonar(x.dataset.s); dormir(+$("#snDormir").value); } };
    $("#snVol").oninput = e => volumen(+e.target.value / 100); $("#snDormir").onchange = e => dormir(+e.target.value); pintarSonidos();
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
  function pintarEnfoque() {
    const t = $("#enfTiempo"); if (!t) return; const ahora = Date.now(); let ms = 0, p = 0, txt = "Elige cuánto tiempo y planta tu árbol.";
    if (E.e === "foco") { ms = E.fin - ahora; p = 1 - ms / (E.fin - E.ini); txt = `Concentrándote: ${ETAPAS[Math.min(4, Math.floor(Math.max(0, p) * 5))]}. No salgas de la página o tu árbol se seca.`; }
    else if (E.e === "descanso") { ms = E.fin - ahora; p = 1; txt = "Descansa: estírate, toma agua y mira lejos."; }
    else if (E.e === "seco") { p = Math.min(1, E.p || .3); txt = "Tu árbol se secó. No pasa nada: puedes plantar otro cuando quieras."; }
    else if (E.e === "listo") { p = 1; txt = "¡Tu árbol creció! Puedes descansar o plantar otro."; }
    t.textContent = (E.e === "foco" || E.e === "descanso") ? fmt(ms) : (E.e === "idle" ? fmt((+$("#enfDur").value || 25) * 60000) : "");
    $("#enfArbol").innerHTML = arbol(E.e === "idle" ? 0 : p, E.e !== "seco", 150); $("#enfMsg").textContent = txt;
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
  function armar() {
    if (!$("#v-enfoque") || $("#v-enfoque").dataset.ok) return; $("#v-enfoque").dataset.ok = "1";
    $("#enfSonido").innerHTML = '<option value="">Sin sonido</option>' + Object.keys(SONIDOS).map(k => `<option value="${k}">${SONIDOS[k]}</option>`).join("");
    $("#enfSonido").onchange = e => e.target.value ? sonar(e.target.value) : parar();
    $("#enfIni").onclick = () => E.e === "listo" ? descanso() : iniciar(); $("#enfAban").onclick = rendirse; $("#enfDur").onchange = pintarEnfoque;
    $("#enfOtro").onclick = iniciar; $("#enfGra").onchange = e => { gracia = +e.target.value; lset("emoti_enf_gra", String(gracia)); };
    gracia = parseInt(lget("emoti_enf_gra") || "30000", 10); $("#enfGra").value = String(gracia);
  }
  function abrir() {
    armar(); E = cargarE();
    if (E.e === "foco" && gracia > 0 && E.ult && Date.now() - E.ult > Math.max(gracia, 8000) + 1500) { const p = (E.ult - E.ini) / (E.fin - E.ini); finalizar(false, p); }
    else if ((E.e === "foco" || E.e === "descanso") && Date.now() >= E.fin) { if (E.e === "foco") finalizar(true, 1); else E = { e: "idle" }; }
    if (E.e === "foco" || E.e === "descanso") reloj(); pintarEnfoque();
  }
  function salir() { parar(true); detenerReloj(); E = { e: "idle" }; ocultoDesde = 0; document.title = tituloBase; }

  window.ENFOQUE = { sonar, parar, volumen, dormir, abrir, salir, armarSonidos, arbol, _estado: () => E, _tick: tick, _iniciar: iniciar, _fin: finalizar, SONIDOS, ETAPAS, _gracia: g => { gracia = g; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", armarSonidos); else armarSonidos();
})();
