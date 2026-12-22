"""EmotiData · motor emocional por reglas (sin servicios externos).

Mejoras frente a la búsqueda por subcadenas:
  - ignora acentos y mayúsculas, y compara palabras completas ("inspirado" ya no activa "ira");
  - entiende negaciones cercanas ("no me siento bien" no es alegría);
  - detecta lenguaje de riesgo y permite mostrar líneas de ayuda.
Es un apoyo heurístico: no diagnostica ni sustituye la valoración de una persona.
"""
import datetime
import json
import re
import unicodedata

import emoti_lexico as LX

NEGADORES = {"no", "nunca", "jamas", "ni", "nada", "tampoco", "sin"}
IGNORAR = ("vale la pena", "valio la pena", "por ejemplo", "de nada")
NO_NIEGAN = (("no paro de", "sigo"), ("no dejo de", "sigo"), ("no puedo dejar de", "sigo"), ("no puedo parar de", "sigo"))

RIESGO = re.compile(
    r"\bsuicid|quitarme la vida|quitarse la vida|\bquiero morir|me quiero morir|quiero morirme|"
    r"no quiero vivir|ya no quiero vivir|ya no quiero estar aqui|hacerme dano|lastimarme|matarme|"
    r"acabar con todo|acabar con mi vida|mejor muert|no vale la pena vivir|quiero desaparecer|quisiera desaparecer"
)

AYUDA = {
    "mensaje": "No tienes que cargar esto solo/a. Hay personas listas para escucharte ahora.",
    "lineas": [
        {"nombre": "Línea de la Vida", "telefono": "800 911 2000", "detalle": "Gratuita, 24 horas, todos los días"},
        {"nombre": "Emergencias", "telefono": "911", "detalle": "Si estás en peligro inmediato"},
    ],
}
RESPUESTA_RIESGO = (
    "Gracias por escribirlo: lo que sientes importa y no tienes que cargarlo solo/a. "
    "Busca ahora a alguien de confianza que esté cerca, o llama a la Línea de la Vida: 800 911 2000 "
    "(gratuita, 24 horas). Si estás en peligro inmediato, llama al 911."
)

RESP_NEGA_POSITIVO = ("Gracias por ser sincero/a con cómo te sientes. No tiene que ser un buen día "
                      "para que valga la pena registrarlo; si quieres, cuéntame un poco más.")
RESP_NEGA_NEGATIVO = "Qué bueno que no te sientas así. Gracias por registrar tu día."
RESP_YA_NO = "Qué alivio leer que eso ya no pesa como antes. Reconoce tu avance."


def norm(texto):
    t = unicodedata.normalize("NFD", str(texto).lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return " ".join(re.findall(r"[a-z0-9]+", t))


RIESGO_X = re.compile("|".join(r"\b" + re.escape(LX.norm(f)) for f in LX.RIESGO_EXTRA))


def detectar_riesgo(texto):
    """Señales de riesgo. Las exageraciones como «me quiero morir de la pena» o «me muero de risa» NO cuentan."""
    t = LX.HIPERBOLE.sub(" ", norm(texto))
    return bool(RIESGO.search(t) or RIESGO_X.search(t))


# ---------------------------------------------------------------------------------------------
# Análisis emocional con español mexicano: varias señales ponderadas, negaciones, intensidad y sarcasmo.
# ---------------------------------------------------------------------------------------------
_DEBILES = {"bien": 0.6, "gracias": 0.6, "cita": 0.6, "pareja": 0.6, "arte": 0.6, "musica": 0.6, "duda": 0.7, "recuerdos": 0.7, "aprender": 0.7, "deseo": 0.7, "perdido": 0.7, "pena": 0.7, "dolor": 0.8, "torpe": 0.7, "querer": 0.7}
_cache = {"clave": None, "idx": None, "raices": None, "info": None}


def _indices(catalogo):
    clave = (id(catalogo), tuple((c[0], len(c[2])) for c in catalogo))
    if _cache["clave"] == clave:
        return _cache["idx"], _cache["raices"], _cache["info"]
    nombres = {c[0] for c in catalogo}
    idx, raices = LX.compilar(nombres)
    info = {}
    for orden, (emo, punt, kws, resp) in enumerate(catalogo):
        info[emo] = (punt, resp, orden)
        for kw in kws:
            toks = tuple(norm(kw).split())
            if toks:
                idx.setdefault(toks[0], []).append((toks, emo, _DEBILES.get(toks[0], 1.0) if len(toks) == 1 else 1.0))
    _cache.update(clave=clave, idx=idx, raices=raices, info=info)
    return idx, raices, info


def _pistas(crudo):
    bajo = crudo.lower()
    hints = []
    for patron, emo in LX.EMOTICONOS:
        if re.search(patron, bajo):
            hints.append(emo)
    for emo, rx in LX.RE_EMOJI_LISTA.items():
        k = len(rx.findall(crudo))
        hints += [emo] * min(k, 2)
    letras = [c for c in crudo if c.isalpha()]
    return {"hints": hints[:3], "ironia_emoji": any(c in crudo for c in LX.EMOJI_IRONIA), "slash_s": bool(re.search(r"(?:^|\s)/s(?:\s|$)", crudo)),
            "mayus": len(letras) >= 8 and sum(c.isupper() for c in letras) / len(letras) >= 0.6, "excl": crudo.count("!"),
            "elong": bool(re.search(r"([^\W\d_])\1{2,}", crudo))}


def _limpiar(crudo):
    t = norm(re.sub(r"([^\W\d_])\1{2,}", r"\1", crudo))   # «noooo» → «no»
    t = " ".join(LX.ABREV.get(w, w) for w in t.split())
    for viejo in sorted(LX.INTERJECCIONES, key=len, reverse=True):
        t = re.sub(r"\b" + re.escape(viejo) + r"\b", " " + LX.INTERJECCIONES[viejo] + " ", t)
    for viejo, nuevo in LX.FRASES_A_TOKEN.items():
        t = t.replace(viejo, nuevo)
    for frase in IGNORAR + LX.IGNORAR:
        t = t.replace(frase, " ")
    for viejo, nuevo in NO_NIEGAN + LX.NO_NIEGAN:
        t = t.replace(viejo, nuevo)
    toks = ["jaja" if LX.RISA.match(w) else w for w in t.split()]
    return toks


def _coincide(tokens, i, toks):
    """¿La frase toks empieza en la posición i? Tolera hasta 2 palabras de relleno («me siento un poco ausente»).
    Devuelve (palabras_consumidas, rellenos_saltados) o None."""
    j, k, saltados = i, 0, []
    while k < len(toks):
        if j >= len(tokens):
            return None
        if tokens[j] == toks[k]:
            j += 1
            k += 1
        elif k > 0 and len(toks) >= 2 and len(saltados) < 2 and tokens[j] in LX.FILLERS:
            saltados.append(tokens[j])
            j += 1
        else:
            return None
    return j - i, saltados


def _sarcasmo(tokens, pistas, hay_guarda):
    """Devuelve (hay_sarcasmo, categoría). Conservador: pide una frase «alegre» + una situación mala, o una marca explícita."""
    t = " " + " ".join(tokens) + " "
    pos = [f for f in LX.POSITIVAS_IRONICAS if " " + f + " " in t and not re.search(r"\b(?:no|nunca|ni|tampoco)\s+(?:\w+\s+)?" + re.escape(f) + r"\b", t)]
    cues, cats = 0.0, {}
    for frase, peso, cat in LX.CLAVES_NEGATIVAS:
        if frase.endswith("-"):   # raíz: «reprob-» = reprobé, reprobaron, reprobada…
            hit = any(w.startswith(LX.norm(frase[:-1])) for w in tokens)
        else:
            hit = " " + LX.norm(frase) + " " in t
        if hit:
            cues += peso
            cats[cat] = cats.get(cat, 0) + peso
    cat = max(cats, key=cats.get) if cats else "molestia"
    marca = pistas["slash_s"] or pistas["ironia_emoji"] or any(" " + LX.norm(mk) + " " in t for mk in LX.MARCAS_SARCASMO)
    if " que suerte la mia " in t or " gracias por nada " in t:
        return True, ("fracaso" if " que suerte la mia " in t else "molestia")
    if pos and marca:
        return True, cat
    if pos and cues >= 1.0 and not hay_guarda:
        return True, cat
    return False, cat


def analizar_detalle(texto, catalogo):
    """catalogo: lista de (emocion, puntuacion, palabras_clave, respuesta); la última es Neutral.
    Devuelve un diccionario: emocion, puntuacion, respuesta, intensidad (0-3), sarcasmo (bool) y señales (para depurar)."""
    crudo = str(texto)[:2000]
    pistas = _pistas(crudo)
    tokens = _limpiar(crudo)
    idx, raices, info = _indices(catalogo)
    neutral = catalogo[-1]
    # 1) todas las coincidencias posibles (léxico mexicano + palabras clave del catálogo)
    cand = []
    for i, tok in enumerate(tokens):
        for toks, emo, peso in idx.get(tok, ()):
            n = len(toks)
            if emo not in info:
                continue
            c = _coincide(tokens, i, toks)
            if not c:
                continue
            consumidas, saltados = c
            if toks[-1] == "bien" and toks[0] != "que" and i + consumidas < len(tokens) and tokens[i + consumidas] not in LX.FUNCIONALES:
                continue  # «bien cansado», «me siento bien mal»: aquí «bien» solo intensifica
            cand.append((peso * n, n, i, emo, peso, toks, consumidas, saltados))
        for stem, emo, peso in raices.get(tok[:3], ()):   # raíces: «enoj-» reconoce enojé, enojado, enojada…
            if emo in info and len(tok) > len(stem) and tok.startswith(stem):
                cand.append((peso, 1, i, emo, peso, (tok,), 1, []))
    cand.sort(key=lambda c: (-c[0], -c[1], c[2]))
    ocupados, aceptadas = set(), []
    for _, n, i, emo, peso, toks, consumidas, saltados in cand:   # la frase más larga y fuerte «reclama» sus palabras
        pos = range(i, i + consumidas)
        if any(p in ocupados for p in pos):
            continue
        ocupados.update(pos)
        aceptadas.append((i, n, emo, peso, toks, saltados))
    aceptadas.sort()
    # 2) sarcasmo: una frase «alegre» ante una situación mala no es alegría
    hay_guarda = any(" " + g + " " in " " + " ".join(tokens) + " " for g in ("termine", "aprobe", "pase", "acabe", "entregue", "logre", "gane", "ganamos", "por fin", "al fin", "me fue bien", "salio bien", "lo logramos", "aprobamos", "me felicitaron"))
    sarc, cat = _sarcasmo(tokens, pistas, hay_guarda)
    adv = next((k for k, w in enumerate(tokens) if w in ("pero", "aunque")), None)
    # 3) puntuar cada señal (con negaciones, atenuadores, intensificadores y el peso de lo que viene después de «pero»)
    score, resp_extra, notas = {}, {}, []
    for i, n, emo, peso, toks, saltados in aceptadas:
        punt = info[emo][0]
        if sarc and punt > 0.3:
            continue   # ironía: se descarta la parte «alegre»
        ventana = [w for k, w in enumerate(tokens[max(0, i - 3):i], start=max(0, i - 3)) if k not in ocupados]
        w = peso
        if any(x in NEGADORES for x in ventana):
            if punt >= 0.3:
                emo, w = "Tristeza", 1.0
                resp_extra["Tristeza"] = RESP_NEGA_POSITIVO
            elif punt <= -0.3:
                if "ya" in ventana:
                    emo, w = "Alivio", 1.0
                    resp_extra["Alivio"] = RESP_YA_NO
                else:
                    emo, w = "Neutral", 0.5
                    resp_extra["Neutral"] = RESP_NEGA_NEGATIVO
        previas = tokens[max(0, i - 2):i] + saltados
        if any(x in LX.ATENUADORES for x in previas):
            w *= 0.7
        elif any(x in LX.INTENSIFICADORES for x in previas):
            w *= 1.25
        if adv is not None:
            w *= 1.4 if i > adv else 0.8
        score[emo] = score.get(emo, 0.0) + w
        notas.append(f"{' '.join(toks)}→{emo}({w:.1f})")
    # 4) emoticonos y emojis: apoyo, no mando
    neg_fuerte = any(e != "Neutral" and info.get(e, (0,))[0] <= -0.3 and s >= 1.0 for e, s in score.items())
    for h in pistas["hints"]:
        if h in info and not (h in ("Diversión", "Alegría") and (neg_fuerte or sarc)):
            score[h] = score.get(h, 0.0) + 0.7
            notas.append(f"emoji→{h}")
    if sarc and not any(info.get(e, (0,))[0] <= -0.3 and e != "Neutral" for e in score):
        destino = LX.NEGATIVA_A_EMOCION.get(cat, "Enojo")
        if destino in info:
            score[destino] = score.get(destino, 0.0) + 2.0
            notas.append(f"sarcasmo({cat})→{destino}")
    unido = " ".join(tokens)
    for patron, emo, peso in LX.REGLAS:
        if emo in info and not sarc and re.search(patron, unido):
            score[emo] = score.get(emo, 0.0) + peso
            notas.append(f"regla→{emo}({peso:.1f})")
    if "jaja" in tokens and not score:
        score["Diversión"] = 0.6
    # 5) emoción ganadora: más puntos; si empatan, la de más prioridad en el catálogo
    util = {e: s for e, s in score.items() if e in info and s >= 0.5}
    if not util:
        emo, punt, resp = neutral[0], neutral[1], neutral[3]
    else:
        emo = max(util, key=lambda e: (round(util[e], 3), -info[e][2]))
        punt = info[emo][0] if emo != "Neutral" else (0.1 if "Neutral" in resp_extra else neutral[1])
        if emo == "Neutral":
            punt = 0.1
        if emo == "Alivio" and "Alivio" in resp_extra:
            punt = 0.5
        if emo == "Tristeza" and "Tristeza" in resp_extra:
            punt = -0.5
        resp = resp_extra.get(emo) or info[emo][1]
    if sarc and emo != neutral[0] and punt < 0:
        resp = LX.RESP_SARCASMO
    inten = min(3, int(any(w in LX.INTENSIFICADORES for w in tokens)) + int(pistas["mayus"]) + int(pistas["excl"] >= 2) + int(pistas["elong"]))
    if punt:
        punt = max(-1.0, min(1.0, round(punt * (1 + 0.08 * inten), 2)))
    return {"emocion": emo, "puntuacion": punt, "respuesta": resp, "intensidad": inten, "sarcasmo": bool(sarc), "senales": notas}


def analizar(texto, catalogo):
    """Interfaz de siempre: devuelve (emocion, puntuacion, respuesta)."""
    d = analizar_detalle(texto, catalogo)
    return d["emocion"], d["puntuacion"], d["respuesta"]


# ---------------------------------------------------------------------------------------------
# Conocimiento externo validado (por ejemplo, la investigación de la psicóloga / DIF).
# Se carga desde conocimiento.json, que genera importar_conocimiento.py a partir de la plantilla de Excel.
# Regla de oro: NADA entra al algoritmo si el archivo no está marcado como "validado" y con la persona que lo validó.
# ---------------------------------------------------------------------------------------------
CONOCIMIENTO = {"estado": "sin_cargar", "version": 0, "actualizado": "", "aportes": {}}


def _lista(valor, maximo=400, largo=80):
    salida = []
    for v in (valor if isinstance(valor, list) else []):
        if isinstance(v, str):
            v = " ".join(v.split())
            if 2 <= len(v) <= largo:
                salida.append(v)
        if len(salida) >= maximo:
            break
    return salida


def cargar_conocimiento(ruta, catalogo):
    """Suma palabras/emociones, frases de riesgo y líneas de ayuda verificadas al motor, sin tocar el código."""
    global RIESGO, CONOCIMIENTO
    info = {"estado": "sin_archivo", "version": 0, "actualizado": "", "aportes": {}}
    try:
        with open(ruta, encoding="utf-8") as f:
            datos = json.load(f)
    except FileNotFoundError:
        CONOCIMIENTO = info
        return info
    except Exception:
        info["estado"] = "ilegible"
        CONOCIMIENTO = info
        return info
    if not isinstance(datos, dict) or datos.get("estado") != "validado" or not str(datos.get("validado_por", "")).strip():
        info["estado"] = "no_validado"
        CONOCIMIENTO = info
        return info
    aportes = {"emociones_nuevas": 0, "palabras": 0, "frases_riesgo": 0, "lineas_ayuda": 0}
    for e in datos.get("emociones", []) if isinstance(datos.get("emociones"), list) else []:
        if not isinstance(e, dict):
            continue
        nombre = str(e.get("emocion", "")).strip()[:40]
        palabras = _lista(e.get("palabras"))
        if not nombre or not palabras:
            continue
        try:
            punt = max(-1.0, min(1.0, float(e.get("puntuacion", 0))))
        except (TypeError, ValueError):
            punt = 0.0
        resp = str(e.get("respuesta", "")).strip()[:300]
        indice = {norm(c[0]): i for i, c in enumerate(catalogo)}
        k = indice.get(norm(nombre))
        if k is not None:
            emo, p0, kws, r0 = catalogo[k]
            ya = {norm(x) for x in kws}
            nuevas = [w for w in palabras if norm(w) not in ya]
            catalogo[k] = (emo, p0, list(kws) + nuevas, resp or r0)
            aportes["palabras"] += len(nuevas)
        elif resp:
            catalogo.insert(len(catalogo) - 1, (nombre, punt, palabras, resp))  # antes de Neutral, que debe quedar al final
            aportes["emociones_nuevas"] += 1
            aportes["palabras"] += len(palabras)
    altas = []
    for r in datos.get("riesgo", []) if isinstance(datos.get("riesgo"), list) else []:
        if isinstance(r, dict) and str(r.get("nivel", "alto")).lower() == "alto":
            altas += [norm(x) for x in _lista(r.get("frases"))]
    altas = [x for x in altas if x]
    if altas:
        RIESGO = re.compile(RIESGO.pattern + "|" + "|".join(r"\b" + re.escape(x) for x in altas))
        aportes["frases_riesgo"] = len(altas)
    hoy = datetime.date.today().isoformat()
    for r in datos.get("recursos", []) if isinstance(datos.get("recursos"), list) else []:
        if not isinstance(r, dict):
            continue
        nombre, tel, ver = str(r.get("nombre", "")).strip(), str(r.get("telefono", "")).strip(), str(r.get("verificado_el", "")).strip()
        if (nombre and re.fullmatch(r"[0-9 +()\-]{3,20}", tel) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", ver) and ver <= hoy
                and len(AYUDA["lineas"]) < 6 and all(x["telefono"] != tel for x in AYUDA["lineas"])):
            detalle = " · ".join(x for x in (str(r.get("horario", "")).strip(), str(r.get("ambito", "")).strip()) if x)
            AYUDA["lineas"].append({"nombre": nombre[:60], "telefono": tel, "detalle": detalle[:90]})
            aportes["lineas_ayuda"] += 1
    try:
        version = int(datos.get("version", 1))
    except (TypeError, ValueError):
        version = 1
    info = {"estado": "validado", "version": version, "actualizado": str(datos.get("actualizado", ""))[:10], "aportes": aportes}
    CONOCIMIENTO = info
    return info
