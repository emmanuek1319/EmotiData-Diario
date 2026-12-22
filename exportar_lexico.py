"""Genera web/lexico_mx.json (el vocabulario que usa la charla de apoyo) a partir de emoti_lexico.py.
Se ejecuta cuando cambies el léxico:   python exportar_lexico.py
Así el motor del servidor y la charla comparten la misma fuente."""
import json, os
import emoti_lexico as LX

TEMA_DE = {"Enojo": "enojo", "Tristeza": "tristeza", "Decepción": "tristeza", "Miedo": "miedo", "Ansiedad": "ansiedad", "Agotamiento": "agotamiento", "Aburrimiento": "aburrimiento",
           "Incomodidad": "culpa", "Confusión": "decisiones", "Envidia": "autoestima", "Nostalgia": "soledad",
           "Alegría": "positivo", "Satisfacción": "positivo", "Entusiasmo": "positivo", "Diversión": "positivo", "Motivación": "positivo", "Afecto": "positivo", "Gratitud": "positivo", "Calma": "positivo", "Alivio": "positivo"}
EMO_PALABRA = {"Tristeza": "triste", "Enojo": "enojado", "Miedo": "miedo", "Ansiedad": "ansiedad", "Agotamiento": "cansado", "Alegría": "feliz", "Diversión": "feliz"}


def construir():
    temas = {}
    for emo, frases in LX.LEXICO.items():
        k = TEMA_DE.get(emo)
        if not k:
            continue
        d = temas.setdefault(k, {"frases": [], "raices": []})
        for f in frases:
            base = f.rstrip("*~^")
            if base.endswith("-"):
                d["raices"].append(LX.norm(base[:-1]))
            elif len(LX.norm(base)) >= 4:
                d["frases"].append(LX.norm(base))
    for d in temas.values():
        d["frases"] = sorted(set(d["frases"])); d["raices"] = sorted(set(d["raices"]))
    reglas = [[p, TEMA_DE[e], w] for p, e, w in LX.REGLAS if e in TEMA_DE]
    return {
        "version": 1, "abreviaturas": {k: v for k, v in LX.ABREV.items() if k != v}, "temas": temas, "reglas": reglas,
        "emoticonos": [[p, EMO_PALABRA.get(e, "")] for p, e in LX.EMOTICONOS if EMO_PALABRA.get(e)],
        "emojis": {EMO_PALABRA[e]: chars for e, chars in LX.EMOJI.items() if e in EMO_PALABRA},
        "emoji_ironia": LX.EMOJI_IRONIA, "riesgo_alto": [LX.norm(f) for f in LX.RIESGO_EXTRA], "hiperbole": LX.HIPERBOLE.pattern,
        "sarcasmo": {"positivas": [LX.norm(f) for f in LX.POSITIVAS_IRONICAS], "marcas": sorted({LX.norm(m) for m in LX.MARCAS_SARCASMO}),
                     "cues": [[LX.norm(f.rstrip("-")) if not f.endswith("-") else LX.norm(f[:-1]) + "-", p, c] for f, p, c in LX.CLAVES_NEGATIVAS], "categoria_a_palabra": {"fracaso": "triste decepcionado", "social": "triste solo", "molestia": "enojado molesto"},
                     "guardas": ["termine", "aprobe", "pase", "acabe", "entregue", "logre", "gane", "ganamos", "por fin", "al fin", "me fue bien", "salio bien", "lo logramos", "aprobamos", "me felicitaron"]},
    }


if __name__ == "__main__":
    ruta = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web", "lexico_mx.json")
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(construir(), f, ensure_ascii=False, separators=(",", ":"))
    print("Escrito:", ruta, round(os.path.getsize(ruta) / 1024), "KB")
