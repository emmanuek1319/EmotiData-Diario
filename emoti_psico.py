"""EmotiData · Panel de la psicóloga.

Todo lo que ve la psicóloga pasa por aquí y SIEMPRE se limita a los alumnos que comparten con ella
(emoti_auth.FILTRO_VISIBLES). Nunca se entrega el texto de un diario que el alumno no haya compartido entrada por entrada.

Incluye: resumen del grupo, pendientes de primera necesidad, métricas por alumno con resumen automático,
mensajes de la psicóloga al alumno (sin chat: el alumno responde con botones), notas con seguimiento y bitácora.
"""
import re
from collections import Counter
from datetime import timedelta

from bson.objectid import ObjectId
from flask import Blueprint, request, jsonify, g

import emoti_auth
from emoti_auth import requiere_rol, requiere_sesion, error_interno, limpiar, ahora_mx, FILTRO_VISIBLES

psico_bp = Blueprint("psico", __name__)
_db = None
_extras = {}

COL_NOTAS = "notas_psicológicas"
COL_NOTAS_VIEJA = "notas_psicologica"
TIPOS_NOTA = ("observacion", "intervencion", "seguimiento", "canalizacion")
TIPOS_MENSAJE = ("apoyo", "cita", "recordatorio")
RESPUESTAS = ("gracias", "cita", "hablar", "ahora_no")
ETIQUETAS = {"riesgo": "Señal de riesgo", "solicitud": "Pidió hablar o una cita", "seguimiento": "Seguimiento vencido",
             "caida": "Ánimo a la baja", "inactivo": "Dejó de registrar"}
PRIORIDAD = {"riesgo": 1, "solicitud": 1, "seguimiento": 2, "caida": 2, "inactivo": 3}
FMT = "%Y-%m-%d %H:%M:%S"


def init(app, db, **extras):
    global _db
    _db = db
    _extras.update(extras)
    app.register_blueprint(psico_bp)
    try:
        db.mensajes_psicologa.create_index([("usuario_id", 1), ("creado", -1)])
        db.psico_atendidos.create_index([("usuario_id", 1), ("tipo", 1)], unique=True)
    except Exception as e:  # los índices son una mejora: si fallan, todo sigue funcionando
        print("Aviso (índices del panel):", type(e).__name__)


# ------------------------------------------------------------------ utilidades
def _f(x, d=0.0):
    try:
        return float(x)
    except (TypeError, ValueError):
        return d


def _media(valores):
    valores = [v for v in valores if v is not None]
    return round(sum(valores) / len(valores), 2) if valores else None


def _detalles(u):
    d = u.get("detalles_estudiante") or u.get("detalles") or {}
    return d if isinstance(d, dict) else {}


def _hoy():
    return ahora_mx()


def _dias_entre(a, b):
    """Días entre dos fechas 'AAAA-MM-DD' (b - a)."""
    try:
        from datetime import date
        return (date.fromisoformat(b[:10]) - date.fromisoformat(a[:10])).days
    except Exception:
        return None


def _visibles():
    return list(_db.usuarios.find({"rol": "estudiante", **FILTRO_VISIBLES}))


def _logs_de(ids, desde):
    proy = {"usuario_id": 1, "fecha": 1, "emocion": 1, "puntuacion": 1, "senal_riesgo": 1, "compartido_psicologa": 1}
    por = {}
    for l in _db.diario_logs.find({"usuario_id": {"$in": ids}, "fecha": {"$gte": desde}}, proy):
        por.setdefault(l["usuario_id"], []).append({"fecha": str(l.get("fecha", "")), "emocion": str(l.get("emocion", "Neutral")),
                                                     "p": _f(l.get("puntuacion")), "riesgo": bool(l.get("senal_riesgo")),
                                                     "compartido": bool(l.get("compartido_psicologa"))})
    for v in por.values():
        v.sort(key=lambda x: x["fecha"])
    return por


def _totales(ids):
    """Total de entradas, última fecha y última emoción de cada alumno (toda su historia)."""
    res = {}
    try:
        for r in _db.diario_logs.aggregate([
            {"$match": {"usuario_id": {"$in": ids}}}, {"$sort": {"fecha": 1}},
            {"$group": {"_id": "$usuario_id", "total": {"$sum": 1}, "ultima": {"$last": "$fecha"},
                        "emocion": {"$last": "$emocion"}, "p": {"$last": "$puntuacion"}}}]):
            res[r["_id"]] = {"total": r["total"], "ultima": str(r.get("ultima") or ""), "emocion": str(r.get("emocion") or ""), "p": _f(r.get("p"))}
    except Exception:  # por si el motor de la base no soporta algo: se calcula en Python
        for uid in ids:
            u = _db.diario_logs.find_one({"usuario_id": uid}, sort=[("fecha", -1)])
            if u:
                res[uid] = {"total": _db.diario_logs.count_documents({"usuario_id": uid}), "ultima": str(u.get("fecha", "")),
                            "emocion": str(u.get("emocion", "")), "p": _f(u.get("puntuacion"))}
    return res


# ------------------------------------------------------------------ métricas por alumno
def metricas(logs, hoy):
    """Indicadores de un alumno a partir de sus entradas de los últimos 60 días (ordenadas)."""
    hoy_d = hoy.date()

    def ven(a, b):  # días atrás: de a (más reciente) hasta b (más antiguo), ambos incluidos
        d1, d2 = (hoy_d - timedelta(days=b)).isoformat(), (hoy_d - timedelta(days=a)).isoformat()
        return [l for l in logs if d1 <= l["fecha"][:10] <= d2]
    u7, p7, u14, p14, u30, p30 = ven(0, 6), ven(7, 13), ven(0, 13), ven(14, 27), ven(0, 29), ven(30, 59)
    serie = []
    for i in range(13, -1, -1):
        dia = (hoy_d - timedelta(days=i)).isoformat()
        serie.append(_media([l["p"] for l in logs if l["fecha"][:10] == dia]))
    riesgos = [l for l in u14 if l["riesgo"]]
    neg14 = sum(1 for l in u14 if l["p"] < -0.5)
    a, b = _media([l["p"] for l in u14]), _media([l["p"] for l in p14])

    def tendencia(rec, prev, umbral):  # compara el periodo reciente con el anterior; pide al menos 2 entradas en cada uno
        if len(rec) >= 2 and len(prev) >= 2:
            x, y = _media([l["p"] for l in rec]), _media([l["p"] for l in prev])
            d_ = round(x - y, 2)
            return ("baja" if d_ <= -umbral else ("sube" if d_ >= umbral else "estable")), d_, x
        return None
    tt = tendencia(u7, p7, 0.2)
    ventana = 7
    if not tt:
        tt, ventana = tendencia(u14, p14, 0.15), 14
    tend, d, prom_rec = tt if tt else ("sin_datos", None, None)
    if not u30:
        nivel = "SIN DATOS"
    elif riesgos or neg14 >= 3:
        nivel = "ALTA"
    elif a is not None and a < -0.2:
        nivel = "MODERADA"
    else:
        nivel = "ESTABLE"
    punt30 = [l["p"] for l in u30]
    return {"entradas_7d": len(u7), "entradas_prev7": len(p7), "promedio_7d": _media([l["p"] for l in u7]), "promedio_prev7": _media([l["p"] for l in p7]),
            "promedio_14d": a, "promedio_prev14": b, "delta": d, "ventana": ventana, "prom_reciente": prom_rec, "tendencia": tend, "nivel": nivel,
            "entradas_30d": len(u30), "entradas_prev30": len(p30), "promedio_30d": _media(punt30), "promedio_prev30": _media([l["p"] for l in p30]),
            "rango_30d": [round(min(punt30), 2), round(max(punt30), 2)] if punt30 else None,
            "dias_activos_30d": len({l["fecha"][:10] for l in u30}), "serie_14d": serie,
            "riesgo_14d": len(riesgos), "ultimo_riesgo": riesgos[-1]["fecha"] if riesgos else None,
            "dist_30d": Counter(l["emocion"] for l in u30), "compartidas_30d": sum(1 for l in u30 if l["compartido"])}


def frases_resumen(m, dias_sin, metas=None):
    """Resumen automático en lenguaje sencillo. Describe indicadores; no diagnostica."""
    out = []
    if m["riesgo_14d"]:
        out.append(f"Hubo {m['riesgo_14d']} entrada{'s' if m['riesgo_14d'] != 1 else ''} con palabras de riesgo en los últimos 14 días (la última: {m['ultimo_riesgo'][:10]}).")
    if not m["entradas_30d"]:
        out.append("No tiene registros en los últimos 30 días." if dias_sin is None or dias_sin >= 30 else f"Lleva {dias_sin} días sin escribir.")
    else:
        out.append(f"Escribió {m['entradas_30d']} {'vez' if m['entradas_30d'] == 1 else 'veces'} en 30 días, en {m['dias_activos_30d']} días distintos.")
        emo, c = m["dist_30d"].most_common(1)[0]
        if c / m["entradas_30d"] >= 0.3 and emo != "Neutral":
            out.append(f"Predomina {emo} ({round(100 * c / m['entradas_30d'])} %).")
        if m["tendencia"] == "baja":
            out.append(f"Su ánimo va a la baja frente a {'la semana anterior' if m['ventana'] == 7 else 'las dos semanas anteriores'} ({m['delta']:+.2f}).")
        elif m["tendencia"] == "sube":
            out.append(f"Su ánimo mejora frente a {'la semana anterior' if m['ventana'] == 7 else 'las dos semanas anteriores'} ({m['delta']:+.2f}).")
        elif m["tendencia"] == "estable":
            out.append("Su ánimo se mantiene estable frente al periodo anterior.")
        if dias_sin is not None and dias_sin >= 7:
            out.append(f"Lleva {dias_sin} días sin escribir.")
    if metas and metas.get("activas"):
        out.append(f"Tiene {metas['activas']} meta{'s' if metas['activas'] != 1 else ''} activa{'s' if metas['activas'] != 1 else ''} con {metas['avance']} % de avance promedio.")
    return out[:5]


def resumen_corto(m, dias_sin):
    partes = []
    if m["riesgo_14d"]:
        partes.append("señal de riesgo reciente")
    if m["entradas_30d"]:
        emo, c = m["dist_30d"].most_common(1)[0]
        if emo != "Neutral" and c / m["entradas_30d"] >= 0.3:
            partes.append(f"predomina {emo.lower()}")
    if m["tendencia"] == "baja":
        partes.append("ánimo a la baja")
    elif m["tendencia"] == "sube":
        partes.append("ánimo al alza")
    if dias_sin is not None and dias_sin >= 7:
        partes.append(f"{dias_sin} días sin escribir")
    return (partes[0].capitalize() + (" · " + " · ".join(partes[1:]) if len(partes) > 1 else "")) if partes else ("Sin movimientos destacados" if m["entradas_30d"] else "Sin registros recientes")


def _metas(ids, mes):
    out = {}
    for mt in _db.metas_habitos.find({"usuario_id": {"$in": ids}, "estado": "activo", "mes": mes}, {"usuario_id": 1, "dias_cumplidos": 1, "meta_dias": 1}):
        meta = max(1, int(_f(mt.get("meta_dias"), 20)))
        cum = len(mt.get("dias_cumplidos") or [])
        o = out.setdefault(mt["usuario_id"], {"activas": 0, "suma": 0})
        o["activas"] += 1
        o["suma"] += min(100, round(100 * cum / meta))
    return {k: {"activas": v["activas"], "avance": round(v["suma"] / v["activas"])} for k, v in out.items()}


def _notas_de(ids):
    res = []
    for col in (COL_NOTAS, COL_NOTAS_VIEJA):
        res += list(_db[col].find({"$or": [{"estudiante_id": {"$in": ids}}, {"usuario_id": {"$in": ids}}]}))
    return res


def _id_nota_est(n):
    return str(n.get("estudiante_id") or n.get("usuario_id") or "")


def _texto_nota(n):
    return str(n.get("notas") or n.get("observaciones") or "")


def _atendidos(ids):
    return {(a["usuario_id"], a["tipo"]): str(a.get("en", "")) for a in _db.psico_atendidos.find({"usuario_id": {"$in": ids}})}


def _hace(en, dias, ahora):
    """True si la marca 'en' (AAAA-MM-DD HH:MM:SS) es de hace menos de N días."""
    return bool(en) and en >= (ahora - timedelta(days=dias)).strftime(FMT)


# ------------------------------------------------------------------ panel general
@psico_bp.route("/api/psicologa/panel", methods=["GET"], strict_slashes=False)
@requiere_rol("psicologa")
def panel():
    try:
        ahora = _hoy()
        hoy_s = ahora.strftime("%Y-%m-%d")
        mes = ahora.strftime("%Y-%m")
        registrados = _db.usuarios.count_documents({"rol": "estudiante"})
        vis = _visibles()
        ids = [str(u["_id"]) for u in vis]
        logs = _logs_de(ids, (ahora - timedelta(days=60)).strftime("%Y-%m-%d"))
        tot = _totales(ids)
        metas = _metas(ids, mes)
        notas = _notas_de(ids)
        atend = _atendidos(ids)
        msgs = list(_db.mensajes_psicologa.find({"usuario_id": {"$in": ids}}))
        ult_nota, seguim = {}, {}
        for n in notas:
            e = _id_nota_est(n)
            f = str(n.get("fecha", ""))
            if f > ult_nota.get(e, ""):
                ult_nota[e] = f
            s = str(n.get("seguimiento") or "")
            if s and s <= hoy_s and not n.get("hecho"):
                seguim.setdefault(e, []).append(s)
        sin_leer, solicitudes = Counter(), {}
        for m in msgs:
            if not m.get("leido"):
                sin_leer[m["usuario_id"]] += 1
            if m.get("respuesta") in ("cita", "hablar") and not m.get("atendido"):
                solicitudes.setdefault(m["usuario_id"], str(m.get("respondido", "")))
        alumnos, pendientes = [], []
        g_serie = [{"fecha": (ahora.date() - timedelta(days=i)).isoformat(), "p": [], "n": 0} for i in range(13, -1, -1)]
        idx_serie = {s["fecha"]: s for s in g_serie}
        dist_grupo = Counter()
        e7 = e7p = 0
        p7, p7p = [], []
        for u in vis:
            uid = str(u["_id"])
            det = _detalles(u)
            lg = logs.get(uid, [])
            m = metricas(lg, ahora)
            t = tot.get(uid)
            dias_sin = _dias_entre(t["ultima"], hoy_s) if t and t["ultima"] else None
            nombre = str(u.get("nombre_completo", "Sin nombre")).strip()
            mt = metas.get(uid)
            for l in lg:
                s = idx_serie.get(l["fecha"][:10])
                if s:
                    s["p"].append(l["p"]); s["n"] += 1
            dist_grupo.update(m["dist_30d"])
            e7 += m["entradas_7d"]; e7p += m["entradas_prev7"]
            if m["promedio_7d"] is not None:
                p7.append(m["promedio_7d"])
            if m["promedio_prev7"] is not None:
                p7p.append(m["promedio_prev7"])
            tipos = []

            def pend(tipo, detalle, fecha=""):
                tipos.append(tipo)
                pendientes.append({"id": f"{tipo}:{uid}", "tipo": tipo, "etiqueta": ETIQUETAS[tipo], "prioridad": PRIORIDAD[tipo], "usuario_id": uid,
                                   "nombre": nombre, "detalle": detalle, "fecha": fecha})
            if m["ultimo_riesgo"] and atend.get((uid, "riesgo"), "") < m["ultimo_riesgo"]:
                pend("riesgo", f"Entrada con palabras de riesgo el {m['ultimo_riesgo'][:10]}.", m["ultimo_riesgo"])
            if uid in solicitudes:
                pend("solicitud", "Respondió que quiere hablar o agendar una cita.", solicitudes[uid])
            if uid in seguim:
                pend("seguimiento", f"Seguimiento programado para el {min(seguim[uid])}.", min(seguim[uid]))
            if m["tendencia"] == "baja" and m["prom_reciente"] is not None and m["prom_reciente"] <= -0.3 and not _hace(atend.get((uid, "caida"), ""), 7, ahora):
                pend("caida", f"Ánimo promedio de {m['prom_reciente']:+.2f} en los últimos {m['ventana']} días ({m['delta']:+.2f} frente al periodo previo).")
            if t and t["total"] >= 3 and dias_sin is not None and 7 <= dias_sin <= 60 and not _hace(atend.get((uid, "inactivo"), ""), 14, ahora):
                pend("inactivo", f"Escribía con regularidad y lleva {dias_sin} días sin registrar.", t["ultima"])
            alumnos.append({
                "id": uid, "nombre": nombre, "correo": str(u.get("correo", "")).strip(), "matricula": str(det.get("matricula", "")).strip(),
                "carrera": str(det.get("carrera", "")).strip(), "cuatrimestre": str(det.get("cuatrimestre", "")).strip(),
                "ultima_emocion": (t["emocion"] if t and t["emocion"] else "Sin registros"), "fecha_ultima": (t["ultima"][:10] if t and t["ultima"] else "--"),
                "total_registros": t["total"] if t else 0, "metas_activas": mt["activas"] if mt else 0, "avance_metas": mt["avance"] if mt else None,
                "alerta": bool((t and t["p"] < -0.5) or m["riesgo_14d"]), "nivel": m["nivel"], "dias_sin_registro": dias_sin, "entradas_30d": m["entradas_30d"],
                "promedio_7d": m["promedio_7d"], "promedio_14d": m["promedio_14d"], "tendencia": m["tendencia"], "rango_30d": m["rango_30d"],
                "serie_14d": m["serie_14d"], "riesgo_14d": m["riesgo_14d"], "ultima_nota": (ult_nota.get(uid, "")[:10] or None),
                "pendientes": len(tipos), "pendientes_tipos": tipos, "mensajes_sin_leer": sin_leer.get(uid, 0), "resumen": resumen_corto(m, dias_sin)})
        pendientes.sort(key=lambda x: str(x["fecha"] or ""), reverse=True)  # lo más reciente primero...
        pendientes.sort(key=lambda x: x["prioridad"])  # ...y lo más urgente arriba (el orden anterior se conserva dentro de cada nivel)
        sin7 = sum(1 for a in alumnos if a["total_registros"] and a["dias_sin_registro"] is not None and a["dias_sin_registro"] >= 7)
        nuevos = sum(1 for a in alumnos if not a["total_registros"])
        aten = sum(1 for a in alumnos if a["nivel"] in ("ALTA", "MODERADA"))
        top = dist_grupo.most_common(6)
        tot_e = sum(dist_grupo.values()) or 1
        resp = {
            "resumen": {"registrados": registrados, "comparten": len(vis), "no_comparten": max(0, registrados - len(vis)), "con_atencion": aten,
                        "sin_registro_7d": sin7, "sin_registros": nuevos, "entradas_7d": e7, "entradas_prev7": e7p, "promedio_7d": _media(p7), "promedio_prev7": _media(p7p),
                        "pendientes": len(pendientes)},
            "serie_grupo": [{"fecha": s["fecha"], "entradas": s["n"], "promedio": _media(s["p"])} for s in g_serie],
            "distribucion": [{"emocion": e, "conteo": c, "porcentaje": round(100 * c / tot_e)} for e, c in top],
            "pendientes": pendientes, "alumnos": alumnos}
        fn = _extras.get("precision")
        resp["precision_global"] = fn() if callable(fn) else {}
        return jsonify(resp), 200
    except Exception as e:
        return error_interno(e)


@psico_bp.route("/api/psicologa/pendientes/atender", methods=["POST"], strict_slashes=False)
@requiere_rol("psicologa")
def atender_pendiente():
    d = request.get_json(silent=True) or {}
    uid, tipo = str(d.get("usuario_id", "")).strip(), str(d.get("tipo", "")).strip()
    if tipo not in ETIQUETAS or not uid:
        return jsonify({"error": "Pendiente no válido."}), 400
    if not emoti_auth.estudiante_visible(uid):
        return jsonify({"error": "Este estudiante no ha compartido su información contigo."}), 403
    try:
        ahora = _hoy()
        if tipo == "solicitud":
            _db.mensajes_psicologa.update_many({"usuario_id": uid, "respuesta": {"$in": ["cita", "hablar"]}}, {"$set": {"atendido": True}})
        elif tipo == "seguimiento":
            hoy_s = ahora.strftime("%Y-%m-%d")
            for col in (COL_NOTAS,):
                _db[col].update_many({"$or": [{"estudiante_id": uid}, {"usuario_id": uid}], "seguimiento": {"$lte": hoy_s, "$ne": None}, "hecho": {"$ne": True}}, {"$set": {"hecho": True}})
        else:
            _db.psico_atendidos.update_one({"usuario_id": uid, "tipo": tipo}, {"$set": {"en": ahora.strftime(FMT), "psicologa_id": g.uid}}, upsert=True)
        return jsonify({"mensaje": "Marcado como atendido."}), 200
    except Exception as e:
        return error_interno(e)


# ------------------------------------------------------------------ detalle por alumno (se suma al estudio mensual)
def analitica_alumno(uid):
    ahora = _hoy()
    hoy_s = ahora.strftime("%Y-%m-%d")
    lg = _logs_de([uid], (ahora - timedelta(days=60)).strftime("%Y-%m-%d")).get(uid, [])
    m = metricas(lg, ahora)
    t = _totales([uid]).get(uid)
    dias_sin = _dias_entre(t["ultima"], hoy_s) if t and t["ultima"] else None
    metas = _metas([uid], ahora.strftime("%Y-%m")).get(uid)
    sem = []
    for i in range(7, -1, -1):
        fin = ahora.date() - timedelta(days=7 * i)
        ini = fin - timedelta(days=6)
        sem.append({"semana": ini.isoformat(), "entradas": sum(1 for l in lg if ini.isoformat() <= l["fecha"][:10] <= fin.isoformat())})
    compartidas = []
    for l in _db.diario_logs.find({"usuario_id": uid, "compartido_psicologa": True}).sort("fecha", -1).limit(5):
        compartidas.append({"id": str(l["_id"]), "fecha": str(l.get("fecha", "")), "emocion": str(l.get("emocion", "")), "puntuacion": _f(l.get("puntuacion")),
                            "texto": str(l.get("texto_original", ""))[:700]})
    est = _db.usuarios.find_one({"_id": uid}) or {}
    return {"kpis": {"promedio_30d": m["promedio_30d"], "promedio_prev30": m["promedio_prev30"], "rango_30d": m["rango_30d"], "entradas_30d": m["entradas_30d"],
                     "entradas_prev30": m["entradas_prev30"], "dias_activos_30d": m["dias_activos_30d"], "tendencia": m["tendencia"], "delta": m["delta"], "ventana": m["ventana"],
                     "nivel": m["nivel"], "racha": emoti_auth.calcular_racha(uid), "riesgo_14d": m["riesgo_14d"], "dias_sin_registro": dias_sin,
                     "total_registros": t["total"] if t else 0, "compartidas_30d": m["compartidas_30d"]},
            "serie_14d": m["serie_14d"], "semanas": sem, "resumen_auto": frases_resumen(m, dias_sin, metas), "metas": metas or {"activas": 0, "avance": None},
            "ultimas_compartidas": compartidas, "alta": str(est.get("fecha_registro", ""))[:10]}


def mensajes_de(uid):
    out = []
    for m in _db.mensajes_psicologa.find({"usuario_id": uid}).sort("creado", -1).limit(30):
        out.append({"id": str(m["_id"]), "tipo": m.get("tipo", "apoyo"), "texto": str(m.get("texto", "")), "creado": str(m.get("creado", "")), "autor": str(m.get("autor", "")),
                    "leido": bool(m.get("leido")), "respuesta": m.get("respuesta"), "respondido": str(m.get("respondido", "") or ""), "atendido": bool(m.get("atendido"))})
    return out


# ------------------------------------------------------------------ notas: tipo, seguimiento y hecho
def campos_nota(data, parcial=False):
    """Valida tipo, fecha de seguimiento y 'hecho'. Devuelve (campos, error)."""
    c = {}
    if "tipo" in data or not parcial:
        t = str(data.get("tipo") or "observacion").strip().lower()
        if t not in TIPOS_NOTA:
            return None, "Tipo de nota no válido."
        c["tipo"] = t
    if "seguimiento" in data:
        s = str(data.get("seguimiento") or "").strip()
        if s:
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
                return None, "La fecha de seguimiento no es válida."
            hoy = _hoy().date()
            try:
                from datetime import date
                d = date.fromisoformat(s)
            except ValueError:
                return None, "La fecha de seguimiento no es válida."
            if d < hoy - timedelta(days=1) or d > hoy + timedelta(days=366):
                return None, "Elige una fecha de seguimiento entre hoy y el próximo año."
            c["seguimiento"], c["hecho"] = s, False
        else:
            c["seguimiento"], c["hecho"] = None, False
    if "hecho" in data:
        c["hecho"] = bool(data.get("hecho"))
    return c, None


def _fila_nota(n, nombres, uid_psico):
    est = _id_nota_est(n)
    return {"id": str(n.get("_id", "")), "estudiante_id": est, "estudiante": nombres.get(est, est), "fecha": str(n.get("fecha", "")), "autor": str(n.get("autor", "Psicología / Tutoría")),
            "nota": _texto_nota(n), "tipo": n.get("tipo") or "observacion", "seguimiento": n.get("seguimiento"), "hecho": bool(n.get("hecho")),
            "mia": n.get("psicologa_id") in (None, uid_psico), "editada": str(n.get("editada", "") or "")}


@psico_bp.route("/api/psicologa/bitacora", methods=["GET"], strict_slashes=False)
@requiere_rol("psicologa")
def bitacora():
    """Todas las notas de los alumnos que comparten contigo: para revisarlas día a día o meses después."""
    try:
        q = limpiar(request.args.get("q"), 80).lower()
        tipo = str(request.args.get("tipo", "")).strip().lower()
        desde, hasta = str(request.args.get("desde", ""))[:10], str(request.args.get("hasta", ""))[:10]
        solo_pend = request.args.get("pendientes") == "1"
        alumno = str(request.args.get("alumno", "")).strip()
        vis = _visibles()
        nombres = {str(u["_id"]): str(u.get("nombre_completo", "")).strip() for u in vis}
        ids = [alumno] if alumno in nombres else list(nombres)
        hoy_s = _hoy().strftime("%Y-%m-%d")
        filas = []
        for n in _notas_de(ids):
            f = _fila_nota(n, nombres, g.uid)
            if tipo in TIPOS_NOTA and f["tipo"] != tipo:
                continue
            if desde and f["fecha"][:10] < desde or hasta and f["fecha"][:10] > hasta:
                continue
            if solo_pend and not (f["seguimiento"] and not f["hecho"]):
                continue
            if q and q not in (f["nota"] + " " + f["estudiante"]).lower():
                continue
            f["vencida"] = bool(f["seguimiento"] and not f["hecho"] and f["seguimiento"] <= hoy_s)
            filas.append(f)
        filas.sort(key=lambda x: x["fecha"], reverse=True)
        return jsonify({"notas": filas[:300], "total": len(filas)}), 200
    except Exception as e:
        return error_interno(e)


# ------------------------------------------------------------------ mensajes de la psicóloga (sin chat)
@psico_bp.route("/api/psicologa/mensajes", methods=["POST"], strict_slashes=False)
@requiere_rol("psicologa")
def enviar_mensaje():
    d = request.get_json(silent=True) or {}
    uid, texto, tipo = str(d.get("usuario_id", "")).strip(), limpiar(d.get("texto"), 600), str(d.get("tipo") or "apoyo").strip().lower()
    if not uid or not texto:
        return jsonify({"error": "Escribe el mensaje antes de enviarlo."}), 400
    if tipo not in TIPOS_MENSAJE:
        return jsonify({"error": "Tipo de mensaje no válido."}), 400
    if not emoti_auth.estudiante_visible(uid):
        return jsonify({"error": "Este estudiante no ha compartido su información contigo."}), 403
    try:
        if _db.mensajes_psicologa.count_documents({"usuario_id": uid, "leido": False}) >= 3:
            return jsonify({"error": "Esta persona ya tiene 3 mensajes sin leer. Espera a que los vea para no saturarla."}), 429
        ahora = _hoy().strftime(FMT)
        r = _db.mensajes_psicologa.insert_one({"usuario_id": uid, "psicologa_id": g.uid, "autor": emoti_auth.nombre_de(g.uid), "tipo": tipo, "texto": texto,
                                                "creado": ahora, "leido": False, "respuesta": None, "atendido": False})
        return jsonify({"mensaje": "Mensaje enviado. Lo verá en su pantalla de inicio.", "id": str(r.inserted_id)}), 201
    except Exception as e:
        return error_interno(e)


@psico_bp.route("/api/psicologa/mensajes/<mid>/atender", methods=["POST"], strict_slashes=False)
@requiere_rol("psicologa")
def atender_mensaje(mid):
    try:
        m = _db.mensajes_psicologa.find_one({"_id": ObjectId(mid)})
        if not m or not emoti_auth.estudiante_visible(m["usuario_id"]):
            return jsonify({"error": "Mensaje no encontrado."}), 404
        _db.mensajes_psicologa.update_one({"_id": m["_id"]}, {"$set": {"atendido": True}})
        return jsonify({"mensaje": "Listo."}), 200
    except Exception as e:
        return error_interno(e)


@psico_bp.route("/api/usuario/mensajes", methods=["GET"], strict_slashes=False)
@requiere_sesion
def mis_mensajes():
    """Mensajes que la psicóloga le envió a la persona que tiene la sesión abierta (nunca los de otra)."""
    try:
        sal = []
        for m in _db.mensajes_psicologa.find({"usuario_id": g.uid}).sort("creado", -1).limit(5):
            sal.append({"id": str(m["_id"]), "autor": str(m.get("autor", "")), "tipo": m.get("tipo", "apoyo"), "texto": str(m.get("texto", "")),
                        "creado": str(m.get("creado", "")), "leido": bool(m.get("leido")), "respuesta": m.get("respuesta")})
        return jsonify({"mensajes": sal}), 200
    except Exception as e:
        return error_interno(e)


def _mio(mid):
    try:
        return _db.mensajes_psicologa.find_one({"_id": ObjectId(mid), "usuario_id": g.uid})
    except Exception:
        return None


@psico_bp.route("/api/usuario/mensajes/<mid>/leido", methods=["POST"], strict_slashes=False)
@requiere_sesion
def marcar_leido(mid):
    m = _mio(mid)
    if not m:
        return jsonify({"error": "Mensaje no encontrado."}), 404
    _db.mensajes_psicologa.update_one({"_id": m["_id"]}, {"$set": {"leido": True}})
    return jsonify({"mensaje": "Listo."}), 200


@psico_bp.route("/api/usuario/mensajes/<mid>/responder", methods=["POST"], strict_slashes=False)
@requiere_sesion
def responder_mensaje(mid):
    r = str((request.get_json(silent=True) or {}).get("respuesta", "")).strip()
    if r not in RESPUESTAS:
        return jsonify({"error": "Respuesta no válida."}), 400
    m = _mio(mid)
    if not m:
        return jsonify({"error": "Mensaje no encontrado."}), 404
    if m.get("respuesta"):
        return jsonify({"error": "Ya respondiste este mensaje."}), 400
    _db.mensajes_psicologa.update_one({"_id": m["_id"]}, {"$set": {"respuesta": r, "respondido": _hoy().strftime(FMT), "leido": True}})
    return jsonify({"mensaje": "Gracias, se lo hicimos saber." if r in ("cita", "hablar") else "Listo."}), 200
