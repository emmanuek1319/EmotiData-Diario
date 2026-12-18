/* EmotiData · Panel de la psicóloga y mensajes para el alumno.
   Muestra solo lo que el alumno decidió compartir. Los textos del diario nunca aparecen aquí salvo
   las entradas que la persona marcó como compartidas una por una. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const color = e => (typeof col === "function" ? col(e) : "#8a8a8a");
  const num = (x, d) => x === null || x === undefined ? "—" : (+x).toFixed(d === undefined ? 2 : d);
  const signo = x => x === null || x === undefined ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(2);
  const flecha = t => ({ baja: "↘", sube: "↗", estable: "→" }[t] || "·");
  const NIVEL = { "ALTA": ["Atención alta", "alta"], "MODERADA": ["Atención moderada", "mod"], "ESTABLE": ["Estable", "est"], "SIN DATOS": ["Sin datos", "sd"] };
  const TIPO_NOTA = { observacion: "Observación", intervencion: "Intervención", seguimiento: "Seguimiento", canalizacion: "Canalización" };
  const TIPO_MSG = { apoyo: "Apoyo", cita: "Invitación a cita", recordatorio: "Recordatorio" };
  const RESP = { gracias: "Dio las gracias", cita: "Quiere una cita", hablar: "Quiere hablar", ahora_no: "Ahora no" };
  const PLANTILLAS = [["apoyo", "Hola, aquí estoy si quieres platicar. Cuando gustes, podemos agendar una cita."], ["apoyo", "Quería saber cómo vas. Responde con el botón que prefieras; estoy para apoyarte."], ["cita", "Me gustaría invitarte a una plática breve esta semana. ¿Te late agendar una cita?"], ["recordatorio", "Te recuerdo que tenemos una cita pendiente. Si necesitas cambiarla, avísame con confianza."]];
  const diasTxt = n => n === null || n === undefined ? "" : n === 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`;
  const dias = e => { if (e.dias_sin_registro !== null && e.dias_sin_registro !== undefined) return e.dias_sin_registro; const m = String(e.fecha_ultima || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Math.floor((Date.now() - new Date(+m[1], +m[2] - 1, +m[3]).getTime()) / 864e5) : Infinity; };
  const atencion = e => !!(e.alerta || e.nivel === "ALTA" || e.nivel === "MODERADA");

  /* ---------- gráficas pequeñas ---------- */
  function spark(vals, o) {
    o = Object.assign({ w: 96, h: 28, min: -1, max: 1, color: "currentColor", cero: true }, o || {}); const n = (vals || []).length; if (!n) return "";
    const x = i => n === 1 ? o.w / 2 : 2 + (i / (n - 1)) * (o.w - 4), y = v => o.h - 2 - ((v - o.min) / ((o.max - o.min) || 1)) * (o.h - 4); let d = "", pen = false, pts = "";
    vals.forEach((v, i) => { if (v === null || v === undefined) { pen = false; return; } d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); pen = true; pts += `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="1.7" fill="${o.color}"/>`; });
    const z = y(0).toFixed(1);
    return `<svg class="spark" viewBox="0 0 ${o.w} ${o.h}" width="${o.w}" height="${o.h}" aria-hidden="true">${o.cero ? `<line x1="0" x2="${o.w}" y1="${z}" y2="${z}" stroke="currentColor" stroke-opacity=".2" stroke-dasharray="2 3"/>` : ""}<path d="${d}" fill="none" stroke="${o.color}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>${pts}</svg>`;
  }
  function barras(vals, o) {
    o = Object.assign({ w: 96, h: 28 }, o || {}); const max = Math.max(1, ...vals), bw = o.w / vals.length;
    return `<svg class="spark" viewBox="0 0 ${o.w} ${o.h}" width="${o.w}" height="${o.h}" aria-hidden="true">${vals.map((v, i) => { const h = Math.max(v ? 2 : 0, (v / max) * (o.h - 3)); return `<rect x="${(i * bw + 1).toFixed(1)}" y="${(o.h - h).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="var(--acc)" opacity=".75"/>`; }).join("")}</svg>`;
  }
  function graficaGrupo(serie) {
    const W = 520, H = 150, px = 24, pt = 12, pb = 24, n = serie.length, bw = (W - px * 2) / n, hh = H - pt - pb, maxE = Math.max(1, ...serie.map(s => s.entradas));
    const rect = serie.map((s, i) => { const h = (s.entradas / maxE) * hh; return `<rect x="${(px + i * bw + 3).toFixed(1)}" y="${(pt + hh - h).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="var(--acc)" opacity=".3"><title>${esc(s.fecha)}: ${s.entradas} entradas</title></rect>`; }).join("");
    let d = "", pen = false, pts = ""; const yv = v => pt + (1 - (v + 1) / 2) * hh;
    serie.forEach((s, i) => { if (s.promedio === null || s.promedio === undefined) { pen = false; return; } const x = px + i * bw + bw / 2; d += (pen ? "L" : "M") + x.toFixed(1) + " " + yv(s.promedio).toFixed(1); pen = true; pts += `<circle cx="${x.toFixed(1)}" cy="${yv(s.promedio).toFixed(1)}" r="3.2" fill="var(--ink)"><title>${esc(s.fecha)}: ánimo promedio ${s.promedio}</title></circle>`; });
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="Entradas por día y ánimo promedio del grupo en 14 días"><line x1="${px}" x2="${W - px}" y1="${yv(0).toFixed(1)}" y2="${yv(0).toFixed(1)}" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="4 4"/>${rect}<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${pts}<text x="${px}" y="${H - 6}" font-size="10" fill="currentColor" opacity=".6">${esc(serie[0].fecha.slice(5))}</text><text x="${W - px}" y="${H - 6}" font-size="10" text-anchor="end" fill="currentColor" opacity=".6">${esc(serie[n - 1].fecha.slice(5))}</text><text x="2" y="${pt + 4}" font-size="9" fill="currentColor" opacity=".55">+1</text><text x="2" y="${(pt + hh).toFixed(0)}" font-size="9" fill="currentColor" opacity=".55">−1</text></svg>`;
  }

  /* ---------- panel general ---------- */
  const kpi = (t, v, sub, graf, acento) => `<div class="pk${acento ? " " + acento : ""}"><span class="pkt">${t}</span><b>${v}</b><small class="mut">${sub || ""}</small>${graf || ""}</div>`;
  function panel(d) {
    const r = d.resumen || {}, sg = d.serie_grupo || [], pg = d.precision_global || {};
    const dEnt = (r.entradas_7d || 0) - (r.entradas_prev7 || 0), dAn = r.promedio_7d !== null && r.promedio_7d !== undefined && r.promedio_prev7 !== null && r.promedio_prev7 !== undefined ? +(r.promedio_7d - r.promedio_prev7).toFixed(2) : null;
    const pct = r.registrados ? Math.round(100 * r.comparten / r.registrados) : 0;
    $("#pKpis").innerHTML =
      kpi("Comparten contigo", `${r.comparten || 0}<small> de ${r.registrados || 0}</small>`, `${pct} % de los registrados`, `<div class="barra"><i style="width:${pct}%"></i></div>`) +
      kpi("Pendientes", r.pendientes || 0, r.pendientes ? "requieren tu atención" : "todo al día", "", r.pendientes ? "urge" : "") +
      kpi("Con atención", r.con_atencion || 0, "ánimo bajo o señales recientes", "", r.con_atencion ? "aten" : "") +
      kpi("Entradas (7 días)", r.entradas_7d || 0, `${dEnt === 0 ? "igual que" : (dEnt > 0 ? "+" : "−") + Math.abs(dEnt) + " frente a"} la semana previa`, barras(sg.map(s => s.entradas), { w: 120 })) +
      kpi("Ánimo del grupo (7 días)", num(r.promedio_7d), dAn === null ? "sin comparación aún" : `${signo(dAn)} frente a la semana previa`, spark(sg.map(s => s.promedio), { w: 120, color: "var(--acc)" })) +
      kpi("Sin escribir 7+ días", r.sin_registro_7d || 0, r.sin_registros ? `${r.sin_registros} aún sin registros` : "con historial previo") +
      kpi("Precisión del sistema", pg.porcentaje !== null && pg.porcentaje !== undefined ? pg.porcentaje + " %" : "Sin evaluar", `${pg.evaluadas || 0} evaluaciones tuyas`);
    pendientes(d.pendientes || []);
    $("#pGrupo").innerHTML = `<h3 class="sec" style="margin-top:0">Evolución del grupo · 14 días</h3>${sg.length ? graficaGrupo(sg) : ""}<small class="mut">Barras: entradas por día · línea: ánimo promedio (−1 a +1)</small>` +
      ((d.distribucion || []).length ? `<h3 class="sec">Emociones del grupo · 30 días</h3>${d.distribucion.map(x => `<div class="barRow"><span><i class="dot" style="background:${color(x.emocion)}"></i>${esc(x.emocion)}</span><div class="barra"><i style="width:${x.porcentaje}%;background:${color(x.emocion)}"></i></div><small>${x.porcentaje}%</small></div>`).join("")}` : "");
    const nc = r.no_comparten || 0;
    $("#pAviso").innerHTML = `<div class="paviso"><div>${nc ? `<b>${nc}</b> ${nc === 1 ? "alumno registrado no comparte" : "alumnos registrados no comparten"} información contigo, por eso no aparecen. No se muestran sus nombres. Pueden activarlo en <i>Ajustes</i> con la casilla «Compartir indicadores generales de mi ánimo con la psicóloga».` : "Todos los alumnos registrados comparten información contigo."}</div>
      <details><summary>¿Qué puedo ver y qué no?</summary><div class="mut" style="padding-top:8px"><b>Sí ves</b> (de quien comparte): ánimo y emociones detectadas, rango y tendencia, actividad, hábitos (nombre de las metas y avance), señales de riesgo detectadas por palabras clave y las entradas que el alumno comparta una por una.<br><b>No ves</b>: lo que escribe en su diario si no lo comparte, sus contraseñas, su charla de apoyo ni su bosque de enfoque. Si el alumno deja de compartir, desaparece de tu panel; tus notas se conservan.</div></details></div>`;
  }
  function pendientes(lista) {
    const c = $("#pPendientes"); if (!c) return;
    c.innerHTML = `<h3 class="sec" style="margin-top:0">Pendientes de primera necesidad <span class="pcount${lista.length ? " on" : ""}">${lista.length}</span></h3>` + (lista.length ? lista.slice(0, 12).map(p => `<div class="ppend p${p.prioridad}" data-pend="${esc(p.id)}"><div><button type="button" class="plink" data-ver="${esc(p.usuario_id)}">${esc(p.nombre)}</button> <span class="ptag">${esc(p.etiqueta)}</span><small class="mut">${esc(p.detalle)}</small></div><div class="pacc"><button type="button" class="ghost q" data-ver="${esc(p.usuario_id)}">Abrir</button><button type="button" class="ghost q" data-atender="${esc(p.tipo)}" data-uid="${esc(p.usuario_id)}">Atendido</button></div></div>`).join("") + (lista.length > 12 ? `<small class="mut">Y ${lista.length - 12} más. Usa el filtro «Con pendientes» de la lista.</small>` : "") : '<p class="mut">Sin pendientes. Todo al día.</p>');
  }

  /* ---------- lista de alumnos (filtros, orden y filas) ---------- */
  function filtrar(l, f) { if (f === "atencion") return l.filter(atencion); if (f === "inactivos") return l.filter(e => dias(e) >= 7); if (f === "pendientes") return l.filter(e => (e.pendientes || 0) > 0); if (f === "nuevos") return l.filter(e => !e.total_registros); return l.slice(); }
  const peso = e => (e.pendientes || 0) * 100 + ({ "ALTA": 50, "MODERADA": 20 }[e.nivel] || 0) + (e.alerta ? 10 : 0);
  function ordenar(l, o) { return l.sort((a, b) => o === "nombre" ? String(a.nombre).localeCompare(String(b.nombre), "es") : o === "reciente" ? dias(a) - dias(b) : o === "animo" ? (a.promedio_14d === null || a.promedio_14d === undefined ? 9 : a.promedio_14d) - (b.promedio_14d === null || b.promedio_14d === undefined ? 9 : b.promedio_14d) : peso(b) - peso(a) || dias(b) - dias(a)); }
  function fila(e, sel) {
    const nv = NIVEL[e.nivel] || (e.alerta ? NIVEL["ALTA"] : NIVEL["ESTABLE"]), d = dias(e), ult = e.fecha_ultima && e.fecha_ultima !== "--" ? (isFinite(d) ? diasTxt(d) : e.fecha_ultima) : "sin registros";
    return `<div class="prow${sel ? " sel" : ""}" data-est="${esc(e.id)}" tabindex="0" role="button" aria-label="Abrir a ${esc(e.nombre)}">
      <div class="pnom"><b>${esc(e.nombre)}</b><small class="mut">${esc(e.correo)}${e.matricula ? " · Mat. " + esc(e.matricula) : ""}${e.carrera ? " · " + esc(e.carrera) : ""}</small>${e.resumen ? `<small class="pres">${esc(e.resumen)}</small>` : `<small class="mut">${e.total_registros || 0} registros · ${e.metas_activas || 0} hábitos</small>`}</div>
      <div class="panimo">${e.serie_14d ? spark(e.serie_14d, { color: "var(--acc)" }) : ""}<small class="mut">${e.rango_30d ? `${flecha(e.tendencia)} rango ${num(e.rango_30d[0], 1)} a ${num(e.rango_30d[1], 1)}` : (e.tendencia ? flecha(e.tendencia) : "")}</small></div>
      <div class="pult"><small><i class="dot" style="background:${color(e.ultima_emocion)};margin:0 6px 1px 0"></i>${esc(e.ultima_emocion)}</small><small class="mut">${esc(ult)}</small></div>
      <div class="pest"><span class="pb ${nv[1]}">${nv[0]}</span>${e.pendientes ? `<span class="pb pend" title="${esc((e.pendientes_tipos || []).join(", "))}">${e.pendientes} pendiente${e.pendientes === 1 ? "" : "s"}</span>` : ""}${e.mensajes_sin_leer ? `<span class="pb msg">${e.mensajes_sin_leer} sin leer</span>` : ""}</div></div>`;
  }
  function lista(todos, filtro, orden, q, sel) {
    q = String(q || "").toLowerCase().trim();
    const base = todos.filter(e => !q || [e.nombre, e.correo, e.matricula, e.carrera].some(x => String(x || "").toLowerCase().includes(q)));
    const l = ordenar(filtrar(base, filtro), orden);
    return { html: l.length ? l.map(e => fila(e, sel === e.id)).join("") : '<p class="mut">No se encontraron estudiantes con ese criterio.</p>', total: l.length };
  }

  /* ---------- detalle de un alumno ---------- */
  const kp = (t, v, sub, ex) => `<div class="pk sm${ex ? " " + ex : ""}"><span class="pkt">${t}</span><b>${v}</b><small class="mut">${sub || ""}</small></div>`;
  function detalle(d) {
    const a = d.analitica; if (!a) return; const k = a.kpis || {}, dm = k.promedio_30d !== null && k.promedio_30d !== undefined && k.promedio_prev30 !== null && k.promedio_prev30 !== undefined ? +(k.promedio_30d - k.promedio_prev30).toFixed(2) : null;
    const nv = NIVEL[k.nivel] || NIVEL["SIN DATOS"], maxS = Math.max(1, ...(a.semanas || []).map(s => s.entradas));
    $("#pAnalitica").innerHTML = `
      <div class="pkrow">
        ${kp("Estado", `<span class="pb ${nv[1]}">${nv[0]}</span>`, k.tendencia && k.tendencia !== "sin_datos" ? `${flecha(k.tendencia)} ánimo ${k.tendencia === "baja" ? "a la baja" : k.tendencia === "sube" ? "al alza" : "estable"}` : "sin tendencia aún")}
        ${kp("Ánimo (30 días)", num(k.promedio_30d), dm === null ? "sin periodo previo" : `${signo(dm)} vs. 30 días previos`)}
        ${kp("Rango", k.rango_30d ? `${num(k.rango_30d[0], 1)} a ${num(k.rango_30d[1], 1)}` : "—", "mínimo y máximo del mes")}
        ${kp("Entradas (30 días)", k.entradas_30d || 0, `${k.dias_activos_30d || 0} días distintos`)}
        ${kp("Racha", k.racha || 0, k.dias_sin_registro === null || k.dias_sin_registro === undefined ? "sin registros" : "última: " + diasTxt(k.dias_sin_registro))}
        ${kp("Señales de riesgo", k.riesgo_14d || 0, "últimos 14 días", k.riesgo_14d ? "urge" : "")}
      </div>
      <div class="pcols">
        <div class="pcard"><h3 class="sec" style="margin-top:0">Resumen automático</h3><ul class="presu">${(a.resumen_auto || []).map(x => `<li>${esc(x)}</li>`).join("") || "<li>Sin información suficiente todavía.</li>"}</ul><small class="mut">Generado con reglas a partir de indicadores. Orienta, pero no es un diagnóstico.</small></div>
        <div class="pcard"><h3 class="sec" style="margin-top:0">Actividad y ánimo</h3><div class="pgraf"><div><small class="mut">Ánimo, 14 días</small>${spark(a.serie_14d || [], { w: 220, h: 48, color: "var(--acc)" })}</div><div><small class="mut">Entradas por semana (8 sem.)</small>${barras((a.semanas || []).map(s => s.entradas), { w: 220, h: 48 })}</div></div>
          <small class="mut">Metas activas este mes: ${(a.metas || {}).activas || 0}${(a.metas || {}).avance !== null && (a.metas || {}).avance !== undefined ? ` · avance promedio ${(a.metas || {}).avance} %` : ""}${a.alta ? ` · en la plataforma desde ${esc(a.alta)}` : ""}</small></div>
      </div>
      <h3 class="sec">Últimas entradas que compartió</h3>
      ${(a.ultimas_compartidas || []).length ? a.ultimas_compartidas.map(x => `<div class="item"><i class="dot" style="background:${color(x.emocion)}"></i><div style="flex:1"><small>${esc(x.fecha)} · ${esc(x.emocion)} (${num(x.puntuacion)})</small><p>${esc(x.texto)}</p></div></div>`).join("") : '<p class="mut">Todavía no ha compartido entradas completas. Solo ves sus indicadores.</p>'}`;
    mensajes(d.mensajes || []);
    if ($("#bImprimir")) $("#bImprimir").hidden = false;
  }

  /* ---------- notas ---------- */
  function notas(lista) {
    const hoy = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10), q = ($("#nBuscar") ? $("#nBuscar").value : "").toLowerCase().trim();
    const l = (lista || []).filter(n => !q || String(n.nota).toLowerCase().includes(q) || String(TIPO_NOTA[n.tipo] || "").toLowerCase().includes(q));
    if (!l.length) return `<p class="mut">${(lista || []).length ? "Ninguna nota coincide con la búsqueda." : "Aún no hay notas clínicas registradas para este estudiante."}</p>`;
    let mes = "";
    return l.map(n => {
      const m = String(n.fecha).slice(0, 7), cab = m !== mes ? `<div class="nmes">${esc(m)}</div>` : ""; mes = m;
      const venc = n.seguimiento && !n.hecho && n.seguimiento <= hoy;
      const seg = n.seguimiento ? `<span class="pb ${n.hecho ? "est" : venc ? "alta" : "sd"}">Seguimiento ${esc(n.seguimiento)}${n.hecho ? " · hecho" : venc ? " · vencido" : ""}</span>` : "";
      return cab + `<div class="item"><div style="flex:1"><small>${esc(n.fecha)} · ${esc(n.autor)} <span class="ptag">${esc(TIPO_NOTA[n.tipo] || "Observación")}</span> ${seg}${n.editada ? ` <span class="mut">(editada)</span>` : ""}</small><p>${esc(n.nota)}</p>${n.mia ? `<div class="nacc">${n.seguimiento && !n.hecho ? `<button class="ghost q" type="button" data-nacc="hecho" data-id="${esc(n.id)}">Marcar seguimiento hecho</button>` : ""}<button class="ghost q" type="button" data-nacc="editar" data-id="${esc(n.id)}">Editar</button><button class="ghost q" type="button" data-nacc="borrar" data-id="${esc(n.id)}">Eliminar</button></div>` : ""}</div></div>`;
    }).join("");
  }

  /* ---------- mensajes de la psicóloga al alumno ---------- */
  function mensajes(lista) {
    const c = $("#pMensajes"); if (!c) return;
    c.innerHTML = `<h3 class="sec">6. Mensajes al alumno (no es un chat)</h3>
      <p class="mut">Un mensaje breve aparece en la pantalla de inicio del alumno y él responde con un botón: «Gracias», «Me gustaría una cita», «Quiero hablar» o «Ahora no». No verás nada de lo que escriba, solo su elección. Máximo 3 mensajes sin leer.</p>
      <div class="pplant">${PLANTILLAS.map((p, i) => `<button type="button" class="chip" data-plant="${i}">${esc(p[1].slice(0, 34))}…</button>`).join("")}</div>
      <form id="fMsgPsico"><select id="mTipo" aria-label="Tipo de mensaje">${Object.keys(TIPO_MSG).map(k => `<option value="${k}">${TIPO_MSG[k]}</option>`).join("")}</select><textarea id="mTexto" maxlength="600" required placeholder="Escribe un mensaje cálido y breve…" style="min-height:80px"></textarea>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn" id="bMsgPsico">Enviar mensaje</button><small id="mMsg" role="status"></small></div></form>
      <div id="mHist">${lista.length ? lista.map(m => `<div class="item"><div style="flex:1"><small>${esc(m.creado)} · ${esc(TIPO_MSG[m.tipo] || "")}</small><p>${esc(m.texto)}</p><small class="${m.respuesta === "cita" || m.respuesta === "hablar" ? "okmsg" : "mut"}">${m.respuesta ? "Respuesta: " + esc(RESP[m.respuesta] || m.respuesta) : m.leido ? "Leído, sin respuesta" : "Aún sin leer"}</small>${(m.respuesta === "cita" || m.respuesta === "hablar") && !m.atendido ? ` <button class="ghost q" type="button" data-msgatender="${esc(m.id)}">Marcar atendida</button>` : ""}</div></div>`).join("") : '<p class="mut">Aún no le has enviado mensajes.</p>'}</div>`;
    if (window._pMsgOk && $("#mMsg")) { $("#mMsg").className = "okmsg"; $("#mMsg").textContent = window._pMsgOk; window._pMsgOk = null; }
  }

  /* ---------- bitácora (todas las notas) ---------- */
  async function bitacora() {
    const c = $("#bLista"); if (!c) return; c.innerHTML = '<div class="skel"></div>';
    const p = new URLSearchParams(); [["q", "#bQ"], ["tipo", "#bTipo"], ["desde", "#bDesde"], ["hasta", "#bHasta"]].forEach(([k, s]) => { const v = $(s) && $(s).value; if (v) p.set(k, v); }); if ($("#bPend") && $("#bPend").checked) p.set("pendientes", "1");
    try {
      const d = await api("/api/psicologa/bitacora" + (p.toString() ? "?" + p : "")); let mes = "";
      c.innerHTML = `<small class="mut">${d.total} nota${d.total === 1 ? "" : "s"}${d.total > d.notas.length ? ` (se muestran las ${d.notas.length} más recientes)` : ""}</small>` + (d.notas.length ? d.notas.map(n => { const m = n.fecha.slice(0, 7), cab = m !== mes ? `<div class="nmes">${esc(m)}</div>` : ""; mes = m;
        return cab + `<div class="item"><div style="flex:1"><small><button type="button" class="plink" data-ver="${esc(n.estudiante_id)}">${esc(n.estudiante)}</button> · ${esc(n.fecha)} <span class="ptag">${esc(TIPO_NOTA[n.tipo] || "Observación")}</span> ${n.seguimiento ? `<span class="pb ${n.hecho ? "est" : n.vencida ? "alta" : "sd"}">Seguimiento ${esc(n.seguimiento)}${n.hecho ? " · hecho" : n.vencida ? " · vencido" : ""}</span>` : ""}</small><p>${esc(n.nota)}</p></div></div>`; }).join("") : '<p class="mut">No hay notas con esos filtros.</p>');
    } catch (e) { c.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  }

  /* ---------- tarjeta de mensajes para el alumno (pantalla de inicio) ---------- */
  async function mensajesAlumno() {
    const c = $("#msgPsico"); if (!c || typeof session === "undefined" || !session || session.rol === "psicologa") return;
    try {
      const d = await api("/api/usuario/mensajes"), pend = (d.mensajes || []).filter(m => !m.respuesta).slice(0, 2);
      c.innerHTML = pend.map(m => `<div class="msgcard" data-m="${esc(m.id)}"><small class="mut">Mensaje de Psicología${m.autor ? " · " + esc(m.autor) : ""}</small><p>${esc(m.texto)}</p>
        <div class="tb"><button type="button" class="chip" data-resp="gracias">Gracias</button><button type="button" class="chip" data-resp="cita">Me gustaría una cita</button><button type="button" class="chip" data-resp="hablar">Quiero hablar con alguien</button><button type="button" class="chip" data-resp="ahora_no">Ahora no</button></div></div>`).join("");
      pend.filter(m => !m.leido).forEach(m => api("/api/usuario/mensajes/" + encodeURIComponent(m.id) + "/leido", {}).catch(() => { }));
    } catch (e) { c.innerHTML = ""; }
  }

  /* ---------- eventos ---------- */
  document.addEventListener("click", async e => {
    const t = e.target;
    const ver = t.closest("[data-ver]"); if (ver && $("#appPsico") && !$("#appPsico").hidden) { if (typeof showPsico === "function") showPsico("estudio"); if (typeof cargarEstudioEstudiante === "function") cargarEstudioEstudiante(ver.dataset.ver); return; }
    const at = t.closest("[data-atender]"); if (at) { at.disabled = true; try { await api("/api/psicologa/pendientes/atender", { usuario_id: at.dataset.uid, tipo: at.dataset.atender }); if (typeof cargarPanelPsicologa === "function") await cargarPanelPsicologa(); } catch (x) { alert(x.message); at.disabled = false; } return; }
    const pl = t.closest("[data-plant]"); if (pl) { const p = PLANTILLAS[+pl.dataset.plant]; $("#mTexto").value = p[1]; $("#mTipo").value = p[0]; $("#mTexto").focus(); return; }
    const ma = t.closest("[data-msgatender]"); if (ma) { ma.disabled = true; try { await api("/api/psicologa/mensajes/" + encodeURIComponent(ma.dataset.msgatender) + "/atender", {}); if (typeof cargarPanelPsicologa === "function") cargarPanelPsicologa(); if (typeof cargarEstudioEstudiante === "function") cargarEstudioEstudiante(estSelId, $("#pMesSel").value); } catch (x) { alert(x.message); ma.disabled = false; } return; }
    const rs = t.closest("[data-resp]"); if (rs) { const card = rs.closest(".msgcard"); card.querySelectorAll("button").forEach(b => b.disabled = true); try { const d = await api("/api/usuario/mensajes/" + encodeURIComponent(card.dataset.m) + "/responder", { respuesta: rs.dataset.resp }); card.innerHTML = `<p class="mut">${esc(d.mensaje || "Listo.")}</p>`; setTimeout(() => { if (card.parentNode) card.remove(); }, 2600); } catch (x) { card.querySelectorAll("button").forEach(b => b.disabled = false); } return; }
    if (t.closest("#bImprimir")) { document.body.classList.add("imp-alumno"); window.addEventListener("afterprint", () => document.body.classList.remove("imp-alumno"), { once: true }); window.print(); }
  });
  document.addEventListener("keydown", e => { const r = e.target.closest && e.target.closest(".prow"); if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); r.click(); } });
  document.addEventListener("submit", async e => {
    if (e.target.id !== "fMsgPsico") return; e.preventDefault(); const m = $("#mMsg"), b = $("#bMsgPsico"); b.disabled = true;
    try { const d = await api("/api/psicologa/mensajes", { usuario_id: estSelId, texto: $("#mTexto").value.trim(), tipo: $("#mTipo").value }); window._pMsgOk = d.mensaje; if (typeof cargarEstudioEstudiante === "function") await cargarEstudioEstudiante(estSelId, $("#pMesSel").value); }
    catch (x) { m.className = "err"; m.textContent = x.message; } b.disabled = false;
  });
  document.addEventListener("input", e => { if (e.target.id === "nBuscar" && window._pNotas) $("#pNotasLista").innerHTML = notas(window._pNotas); if (["bQ"].includes(e.target.id)) { clearTimeout(window._bT); window._bT = setTimeout(bitacora, 300); } });
  document.addEventListener("change", e => { if (["bTipo", "bDesde", "bHasta", "bPend"].includes(e.target.id)) bitacora(); });
  window.PSICO = { panel, lista, filtrar, ordenar, fila, detalle, notas, mensajes, bitacora, mensajesAlumno, spark, _atencion: atencion };
})();
