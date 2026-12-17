/* EmotiData · Logros: medallas por niveles (Bronce, Plata, Oro) calculadas con tu actividad real.
   Escribir, constancia, emociones, hábitos, enfoque y calma. Nada se guarda en el servidor: se calcula con tus propios datos. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), lget = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => (typeof session !== "undefined" && session && session.id) ? session.id : null;
  const dif = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
  const TIER = ["Sin empezar", "Bronce", "Plata", "Oro"], COL = ["var(--mut)", "#b87333", "#8f9aa6", "#d4a017"];

  /* Series con tres niveles. val(D) toma el valor real del usuario. */
  const SERIES = [
    { id: "escribir", g: "Escribir y constancia", ico: "✍️", t: "Mi diario", u: "entradas", n: [1, 10, 40], nom: ["Primera palabra", "Hábito de escribir", "Cronista"], val: D => D.entradas.length },
    { id: "constancia", g: "Escribir y constancia", ico: "🔥", t: "Constancia", u: "días seguidos", n: [3, 7, 21], nom: ["Tres días seguidos", "Una semana completa", "Tres semanas"], val: D => Math.max(D.racha, D.mejorRacha) },
    { id: "emociones", g: "Escribir y constancia", ico: "🎨", t: "Mapa de emociones", u: "emociones distintas", n: [3, 6, 10], nom: ["Explorador", "Mapa en marcha", "Paleta completa"], val: D => D.emociones },
    { id: "victorias", g: "Atrévete al cambio", ico: "🌱", t: "Victorias de hábitos", u: "victorias", n: [1, 10, 40], nom: ["Primera victoria", "Diez victorias", "Cuarenta victorias"], val: D => D.victorias },
    { id: "arboles", g: "Enfoque y calma", ico: "🌳", t: "Mi bosque", u: "árboles", n: [1, 5, 20], nom: ["Primer árbol", "Pequeño bosque", "Guardián del bosque"], val: D => D.arboles },
    { id: "minutos", g: "Enfoque y calma", ico: "🎯", t: "Concentración", u: "minutos de enfoque", n: [25, 120, 500], nom: ["Primer pomodoro", "Dos horas de foco", "Mente de acero"], val: D => D.minutos },
    { id: "calma", g: "Enfoque y calma", ico: "🌊", t: "Momentos de calma", u: "veces", n: [1, 5, 20], nom: ["Un respiro", "Rincón de calma", "Maestro de la calma"], val: D => D.calma }
  ];
  const INSIGNIAS = [
    { id: "rumbo", g: "Atrévete al cambio", ico: "🧭", t: "Rumbo claro", d: "Elige 3 o más metas en un mes.", ok: D => D.st.rumbo_claro },
    { id: "cumplida", g: "Atrévete al cambio", ico: "🏁", t: "Meta cumplida", d: "Completa los días de una de tus metas.", ok: D => D.st.alguna_cumplida },
    { id: "oro", g: "Atrévete al cambio", ico: "🥇", t: "Mes de oro", d: "Cumple al 100 % todas tus metas del mes.", ok: D => D.st.mes_oro }
  ];

  function calcular(raw) {
    const ent = raw.entradas || [], dias = [...new Set(ent.map(e => e.dia).filter(Boolean))].sort();
    let mejor = 0, act = 0, prev = null; dias.forEach(d => { act = prev && dif(prev, d) === 1 ? act + 1 : 1; mejor = Math.max(mejor, act); prev = d; });
    const bos = raw.bosque || [];
    return { entradas: ent, mejorRacha: mejor, racha: +raw.racha || 0, emociones: new Set(ent.map(e => e.emocion).filter(Boolean)).size, st: raw.st || {}, victorias: +((raw.st || {}).total_victorias) || 0,
      arboles: bos.filter(b => b && b.ok).length, minutos: bos.filter(b => b && b.ok).reduce((s, b) => s + (+b.m || 0), 0), calma: +raw.calma || 0 };
  }
  function evaluar(D) {
    const items = SERIES.map(s => { const v = s.val(D), nivel = s.n.filter(x => v >= x).length, sig = nivel < 3 ? s.n[nivel] : null, base = nivel ? s.n[nivel - 1] : 0;
      return { id: s.id, g: s.g, ico: s.ico, t: s.t, nivel, nombre: nivel ? s.nom[nivel - 1] : s.nom[0], v, sig, u: s.u, pct: sig ? Math.max(0, Math.min(1, (v - base) / (sig - base))) : 1, desc: sig ? `Próximo nivel: ${s.nom[nivel]} (${sig} ${s.u})` : "¡Nivel máximo alcanzado!" }; });
    INSIGNIAS.forEach(i => { const ok = !!i.ok(D); items.push({ id: i.id, g: i.g, ico: i.ico, t: i.t, nivel: ok ? 3 : 0, nombre: i.t, v: ok ? 1 : 0, sig: ok ? null : 1, u: "", pct: ok ? 1 : 0, desc: i.d, insignia: true }); });
    return items;
  }

  async function leer() {
    const id = encodeURIComponent(uid()), seguro = p => api(p).catch(() => null);
    const [h, hab, res] = await Promise.all([seguro("/api/diario/historial/" + id), seguro("/api/habitos/" + id), seguro("/api/usuario/resumen/" + id)]);
    let bos = []; try { bos = JSON.parse(lget("emoti_bosque_" + uid()) || "[]"); } catch (e) { }
    let uso = {}; try { uso = JSON.parse(lget("emoti_uso_" + uid()) || "{}"); } catch (e) { }
    return { ok: !!(h || hab || res), entradas: (h && h.entradas) || [], st: (hab && hab.stats_medallas) || {}, racha: res && res.racha_dias, bosque: bos, calma: uso.calma || 0 };
  }

  function celebrar(nuevos) {
    if (!nuevos.length) return; const n = nuevos[0];
    if (window.PIN && PIN._S && PIN._S.montado && PIN._S.modo !== "mudo" && PIN._S.modo !== "oculto" && PIN.evento) PIN.evento("logro");
    else if (window.EXTRAS && EXTRAS._toast) EXTRAS._toast(`¡Nuevo logro! ${n.t}: ${TIER[n.nivel]}${nuevos.length > 1 ? ` (y ${nuevos.length - 1} más)` : ""}.`, [["Verlo", () => { if (typeof show === "function") show("logros"); }, "btn"], ["Cerrar"]]);
  }
  function detectarNuevos(items) {
    const k = "emoti_logros_" + uid(); let vistos = null; try { vistos = JSON.parse(lget(k) || "null"); } catch (e) { }
    const actual = {}; items.forEach(i => { actual[i.id] = i.nivel; });
    const nuevos = vistos ? items.filter(i => i.nivel > (vistos[i.id] || 0)) : []; /* la primera vez no se celebra todo el pasado */
    lset(k, JSON.stringify(actual)); return nuevos;
  }

  function pintar(items, nuevos) {
    const cont = $("#logrosNuevo"); if (!cont) return; const ids = new Set(nuevos.map(n => n.id));
    const totalMax = items.length * 3, total = items.reduce((s, i) => s + i.nivel, 0), obt = items.filter(i => i.nivel > 0).length;
    const medalla = i => { const r = 30, C = 2 * Math.PI * r; return `<div class="lg${i.nivel ? "" : " bloq"}${ids.has(i.id) ? " nuevo" : ""}" data-lg="${esc(i.id)}">
        <div class="med"><svg viewBox="0 0 70 70" aria-hidden="true"><circle class="pista" cx="35" cy="35" r="${r}"/><circle class="prog" cx="35" cy="35" r="${r}" stroke="${COL[i.nivel || 1]}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - i.pct)).toFixed(1)}"/></svg><span class="ico">${i.ico}</span></div>
        <b>${esc(i.t)}</b><span class="nivel nv-${i.nivel}">${TIER[i.nivel]}</span>
        <small>${i.insignia ? esc(i.desc) : (i.sig ? `${i.v} de ${i.sig} ${esc(i.u)}` : `${i.v} ${esc(i.u)}`)}</small>${i.insignia ? "" : `<small>${esc(i.desc)}</small>`}</div>`; };
    const grupos = [...new Set(items.map(i => i.g))];
    cont.innerHTML = `<div class="lg-resumen"><div><b>${obt}</b> <span class="mut">de ${items.length} medallas iniciadas</span></div><div class="mut">Puntos de nivel: ${total} / ${totalMax}</div></div>`
      + grupos.map(g => `<div class="lg-grupo">${esc(g)}</div><div class="lg-grid">${items.filter(i => i.g === g).map(medalla).join("")}</div>`).join("")
      + '<p class="mut" style="margin-top:16px">Los logros se calculan con tu actividad. Un día sin escribir no te quita ninguno: lo que ganaste se queda contigo.</p>';
  }

  let ocupado = false, ultimo = 0;
  async function abrir() {
    const cont = $("#logrosNuevo"); if (!cont || !uid() || ocupado) return; ocupado = true; if (!cont.children.length) cont.innerHTML = '<p class="mut">Calculando tus logros…</p>';
    try { const raw = await leer(); if (!raw.ok) { cont.innerHTML = '<p class="mut">No se pudieron cargar tus logros. Revisa tu conexión e inténtalo de nuevo.</p>'; return; }
      const items = evaluar(calcular(raw)), nuevos = detectarNuevos(items); pintar(items, nuevos); celebrar(nuevos); ultimo = Date.now(); }
    finally { ocupado = false; }
  }
  async function revisar(forzar) { /* en segundo plano: celebra logros nuevos sin que tengas que abrir la pestaña */
    if (!uid() || ocupado || (!forzar && Date.now() - ultimo < 120000)) return; ocupado = true;
    try { const raw = await leer(); if (!raw.ok) return; const items = evaluar(calcular(raw)); celebrar(detectarNuevos(items)); ultimo = Date.now(); const c = $("#logrosNuevo"); if (c && c.offsetParent !== null) pintar(items, []); } finally { ocupado = false; }
  }
  document.addEventListener("enfoque:sonido", () => { const id = uid(); if (!id) return; const k = "emoti_uso_" + id; let u = {}; try { u = JSON.parse(lget(k) || "{}"); } catch (e) { } const t = Date.now(); if (t - (u.t || 0) < 600000) return; u.calma = (u.calma || 0) + 1; u.t = t; lset(k, JSON.stringify(u)); });
  window.LOGROS = { abrir, revisar, alEntrar() { setTimeout(() => revisar(true), 9000); }, _calcular: calcular, _evaluar: evaluar, _SERIES: SERIES };
})();
