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


def detectar_riesgo(texto):
    return bool(RIESGO.search(norm(texto)))


def _buscar(tokens, frase):
    n = len(frase)
    for i in range(len(tokens) - n + 1):
        if tokens[i:i + n] == frase:
            return i
    return -1


def analizar(texto, catalogo):
    """catalogo: lista de (emocion, puntuacion, palabras_clave, respuesta); la última es Neutral."""
    t = norm(texto)
    for frase in IGNORAR:
        t = t.replace(frase, " ")
    for viejo, nuevo in NO_NIEGAN:
        t = t.replace(viejo, nuevo)
    tokens = t.split()
    for emocion, punt, kws, resp in catalogo:
        for kw in kws:
            frase = norm(kw).split()
            if not frase:
                continue
            i = _buscar(tokens, frase)
            if i < 0:
                continue
            ventana = tokens[max(0, i - 3):i]
            if any(x in NEGADORES for x in ventana):
                if punt >= 0.3:
                    return "Tristeza", -0.5, RESP_NEGA_POSITIVO
                if punt <= -0.3:
                    if "ya" in ventana:
                        return "Alivio", 0.5, RESP_YA_NO
                    return "Neutral", 0.1, RESP_NEGA_NEGATIVO
            return emocion, punt, resp
    return catalogo[-1][0], catalogo[-1][1], catalogo[-1][3]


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
