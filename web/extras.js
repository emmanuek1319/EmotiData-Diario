/* EmotiData · Extras: estilo de botones (cristal) y recordatorios discretos de racha.
   Principios: nunca interrumpir (sin ventanas modales ni sonido), una sola vez al día, tono amable sin culpa,
   texto genérico en las notificaciones (nadie sabe, viéndolas, qué es la app) y todo se puede apagar en Ajustes. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const lget = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const uid = () => (typeof session !== "undefined" && session && session.id) ? session.id : null;
  const mx = () => new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10); /* fecha en México (UTC-6), igual que el servidor */
  const dias = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
  const modo = () => lget("emoti_rec_modo") || "pagina";
  let temporizador = null, ultimo = 0;

  function cristal() { const on = (lget("emoti_cristal") || "1") === "1"; document.body.classList.toggle("cristal", on); const s = $("#estiloBtn"); if (s) s.value = on ? "1" : "0"; }

  function quitarToast() { const t = $("#toastRacha"); if (t) t.remove(); }
  function toast(texto, botones) {
    quitarToast(); const t = document.createElement("div"); t.id = "toastRacha"; t.className = "toast"; t.setAttribute("role", "status");
    const p = document.createElement("p"); p.textContent = texto; const b = document.createElement("div"); b.className = "tb"; t.append(p, b);
    botones.forEach(([txt, fn, clase]) => { const x = document.createElement("button"); x.type = "button"; x.className = clase || "ghost"; x.textContent = txt; x.onclick = () => { quitarToast(); fn && fn(); }; b.appendChild(x); });
    document.body.appendChild(t); setTimeout(quitarToast, 12000);
  }
  const irAEscribir = () => { if (typeof show === "function") show("registrar"); };
  function mascotasActivas() { const P = window.PIN; return !!(P && P._S && P._S.montado && P._S.modo !== "mudo" && P._S.modo !== "oculto"); }

  async function estado() {
    const d = await api("/api/usuario/resumen/" + encodeURIComponent(uid()));
    const ult = String(d.fecha_ultima || "").slice(0, 10), ok = /^\d{4}-\d{2}-\d{2}$/.test(ult);
    return { escribioHoy: ok && ult === mx(), racha: +d.racha_dias || 0, ult: ok ? ult : "" };
  }
  async function revisar(forzar) {
    const id = uid(); if (!id || modo() === "off" || typeof api !== "function") return;
    if (!forzar && Date.now() - ultimo < 20 * 60000) return; ultimo = Date.now();
    let e; try { e = await estado(); } catch (x) { return; }
    const k = "emoti_racha_" + id; let prev = null; try { prev = JSON.parse(lget(k) || "null"); } catch (x) { }
    lset(k, JSON.stringify({ r: Math.max(e.racha, prev && prev.f === e.ult ? prev.r : (prev && prev.r) || 0), f: e.ult || (prev && prev.f) || "" }));
    const hoy = mx(), flag = "emoti_rec_dia_" + id; if (lget(flag) === hoy) return;
    if (prev && prev.r >= 3 && e.racha === 0 && prev.f && dias(prev.f, hoy) >= 2 && lget("emoti_perdida_" + id) !== prev.f) { /* la racha se interrumpió: mensaje amable, una sola vez */
      lset("emoti_perdida_" + id, prev.f); lset(flag, hoy); lset(k, JSON.stringify({ r: 0, f: e.ult }));
      toast(`Tu racha de ${prev.r} días se tomó un descanso. No pasa nada: empezar de nuevo también cuenta, y hoy puede ser el día 1.`, [["Escribir hoy", irAEscribir, "btn"], ["Ahora no"]]); return;
    }
    if (!e.escribioHoy && e.racha >= 2) { /* la racha está en juego: un susurro, no una alarma */
      lset(flag, hoy);
      if (mascotasActivas() && window.PIN.evento) window.PIN.evento("racha");
      else toast(`Tu racha de ${e.racha} días sigue viva. Con un minuto de hoy basta.`, [["Escribir", irAEscribir, "btn"], ["Más tarde"], ["No recordármelo", () => { lset("emoti_rec_modo", "off"); const s = $("#recMod"); if (s) s.value = "off"; }]]);
    }
  }

  function programar() {
    clearTimeout(temporizador); if (modo() !== "notif" || !window.Notification || Notification.permission !== "granted" || !uid()) return;
    const [h, m] = (lget("emoti_rec_hora") || "20:00").split(":").map(Number), t = new Date(); t.setHours(h || 20, m || 0, 0, 0); if (t <= new Date()) t.setDate(t.getDate() + 1);
    temporizador = setTimeout(async () => { try { const e = await estado(); if (!e.escribioHoy) notificar(); } catch (x) { } programar(); }, Math.min(t - Date.now(), 2147483000));
  }
  function notificar() { /* texto genérico a propósito: en una pantalla bloqueada nadie debe poder deducir de qué trata la app */
    const n = new Notification("EmotiData", { body: "Un momento tranquilo para ti, cuando quieras.", tag: "emoti-racha", silent: true });
    n.onclick = () => { window.focus(); irAEscribir(); n.close(); };
  }

  function armar() {
    const e = $("#estiloBtn"), m = $("#recMod"), h = $("#recHora"); if (e) { e.onchange = () => { lset("emoti_cristal", e.value); cristal(); }; }
    if (m) {
      if (!window.Notification) [...m.options].forEach(o => { if (o.value === "notif") o.remove(); });
      m.value = modo(); m.onchange = async () => {
        if (m.value === "notif") { let p = Notification.permission; if (p !== "granted") p = await Notification.requestPermission(); if (p !== "granted") { m.value = "pagina"; toast("Tu navegador no permitió los avisos. Seguiremos con recordatorios discretos dentro de la página.", [["Entendido"]]); } }
        lset("emoti_rec_modo", m.value); programar();
      };
    }
    if (h) { h.value = lget("emoti_rec_hora") || "20:00"; h.onchange = () => { lset("emoti_rec_hora", h.value || "20:00"); programar(); }; }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) revisar(false); });
  window.EXTRAS = {
    cristal, revisar, programar, _mx: mx, _toast: toast,
    alEntrar() { setTimeout(() => revisar(true), 6000); programar(); }, evento(n) { if (n === "escribio") quitarToast(); },
    salir() { clearTimeout(temporizador); quitarToast(); ultimo = 0; }
  };
  /* Aviso de privacidad: responsable y contacto salen de aviso.json (sin tocar el código) */
  async function cargarAviso() {
    try {
      const r = await fetch("aviso.json", { cache: "no-cache" }); if (!r.ok) return; const j = await r.json(), q = s => document.querySelectorAll(s);
      const resp = String(j.responsable || "").trim().slice(0, 120), correo = String(j.correo || "").trim().slice(0, 120), fecha = String(j.actualizado || "").trim().slice(0, 40);
      if (resp) q(".av-resp").forEach(x => { x.textContent = resp; });
      if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { q(".av-contacto").forEach(x => { x.textContent = "Contacto: " + correo + "."; }); q(".av-via").forEach(x => { x.textContent = "escribiendo a " + correo; }); }
      if (fecha) q(".av-fecha").forEach(x => { x.textContent = fecha; });
    } catch (x) { }
  }
  const iniciar = () => { cristal(); armar(); cargarAviso(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
