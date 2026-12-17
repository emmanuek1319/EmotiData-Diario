"""Convierte la plantilla de Excel (investigación validada) en conocimiento.json para el servidor y la charla.

Uso:   python importar_conocimiento.py Plantilla_conocimiento_EmotiData.xlsx
       python importar_conocimiento.py archivo.xlsx --revisar     (solo revisa, no escribe nada)
Resultado: conocimiento.json (raíz, lo lee el servidor) y web/conocimiento.json (lo lee la charla).
Después: git add, commit y push. Nada entra al algoritmo si falta la hoja Validación completa.
"""
import argparse, datetime, json, os, re, sys
from openpyxl import load_workbook

ap = argparse.ArgumentParser(); ap.add_argument("xlsx"); ap.add_argument("--revisar", action="store_true"); a = ap.parse_args()
AQUI = os.path.dirname(os.path.abspath(__file__)); errores, avisos = [], []
wb = load_workbook(a.xlsx, data_only=True)

def filas(nombre, n):
    if nombre not in wb.sheetnames:
        errores.append(f"Falta la hoja «{nombre}»."); return
    for i, fila in enumerate(wb[nombre].iter_rows(min_row=4, max_col=n, values_only=True), 4):
        v = [("" if c is None else str(c).strip()) for c in fila]
        if not any(v) or v[0].upper().startswith("EJEMPLO"): continue
        yield i, v

def lista(texto, donde, largo=80):
    out = []
    for x in (texto or "").split("|"):
        x = " ".join(x.split())
        if not x: continue
        if not 2 <= len(x) <= largo: avisos.append(f"{donde}: «{x[:40]}…» se ignora (debe medir entre 2 y {largo} letras)."); continue
        out.append(x)
    return out

fuentes = {}
for i, v in filas("Fuentes", 5):
    if not v[1]: errores.append(f"Fuentes fila {i}: falta la cita completa."); continue
    fuentes[v[0]] = {"id": v[0], "cita": v[1], "institucion": v[2], "anio": v[3], "enlace": v[4]}
def fuente_ok(f, donde):
    if f and f not in fuentes: avisos.append(f"{donde}: la fuente «{f}» no está en la hoja Fuentes.")
    if not f: avisos.append(f"{donde}: sin ID de fuente (se recomienda indicarla).")

emociones = []
for i, v in filas("Emociones", 5):
    d = f"Emociones fila {i}"; pal = lista(v[2], d, 60)
    try: p = float(v[1].replace(",", ".")) if v[1] else 0.0
    except ValueError: errores.append(f"{d}: la puntuación «{v[1]}» no es un número."); continue
    if not -1 <= p <= 1: errores.append(f"{d}: la puntuación debe estar entre -1 y 1."); continue
    if not v[0] or not pal: errores.append(f"{d}: falta la emoción o sus palabras."); continue
    for w in pal:
        if len(w) < 4 and " " not in w: avisos.append(f"{d}: «{w}» es muy corta y podría activarse sin querer.")
    fuente_ok(v[4], d); emociones.append({"emocion": v[0][:40], "puntuacion": p, "palabras": pal, "respuesta": v[3][:300], "fuente": v[4]})

temas = []
for i, v in filas("Temas", 7):
    d = f"Temas fila {i}"; sen, val, pre, acc = lista(v[1], d), lista(v[2], d, 240), lista(v[3], d, 200), lista(v[4], d, 300)
    if not v[0] or not sen: errores.append(f"{d}: falta el tema o sus señales."); continue
    if not (val or acc): avisos.append(f"{d}: sin respuestas de validación ni acciones; solo ampliará las señales de un tema que ya exista.")
    fuente_ok(v[6], d); temas.append({"tema": v[0][:30], "senales": sen, "validar": val, "preguntar": pre, "accion": acc, "grave": v[5].lower() in ("sí", "si", "s", "yes", "1"), "fuente": v[6]})

riesgo = []
for i, v in filas("Riesgo", 4):
    d = f"Riesgo fila {i}"; fr = lista(v[1], d); nivel = (v[2] or "alto").lower()
    if nivel not in ("alto", "medio"): errores.append(f"{d}: el nivel debe ser alto o medio."); continue
    if not fr: errores.append(f"{d}: faltan frases."); continue
    fuente_ok(v[3], d); riesgo.append({"indicador": v[0][:60], "frases": fr, "nivel": nivel, "fuente": v[3]})

recursos, hoy = [], datetime.date.today().isoformat()
for i, v in filas("Recursos", 7):
    d = f"Recursos fila {i}"
    if not v[0] or not re.fullmatch(r"[0-9 +()\-]{3,20}", v[1]): errores.append(f"{d}: nombre o teléfono inválido (solo números, espacios, + ( ) -)."); continue
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v[5]) or v[5] > hoy: avisos.append(f"{d}: «{v[0]}» no se publicará: falta una fecha de verificación válida (AAAA-MM-DD, no futura)."); continue
    fuente_ok(v[6], d); recursos.append({"nombre": v[0][:60], "telefono": v[1], "horario": v[2][:40], "ambito": v[3][:60], "url": v[4], "verificado_el": v[5], "fuente": v[6]})

val = list(filas("Validación", 5))
if not val or not val[0][1][0]: errores.append("Hoja Validación: falta quién revisó el contenido. Sin esto el algoritmo lo ignora.")
else:
    v = val[0][1]
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v[3]): avisos.append("Validación: la fecha debe tener el formato AAAA-MM-DD.")
if not (emociones or temas or riesgo or recursos): errores.append("No hay contenido que importar (solo filas de ejemplo o vacías).")

print(f"Emociones: {len(emociones)} · Temas: {len(temas)} · Riesgo: {len(riesgo)} · Recursos publicables: {len(recursos)} · Fuentes: {len(fuentes)}")
for x in avisos: print("  ⚠", x)
for x in errores: print("  ✗", x)
if errores: print("\nNo se escribió nada. Corrige los errores marcados con ✗ y vuelve a ejecutar."); sys.exit(1)
salida = {"estado": "validado", "version": 1, "actualizado": hoy, "validado_por": f"{val[0][1][0]}, {val[0][1][1]} ({val[0][1][2]})".strip(" ,()"), "fuentes": list(fuentes.values()), "emociones": emociones, "temas": temas, "riesgo": riesgo, "recursos": recursos}
anterior = os.path.join(AQUI, "conocimiento.json")
try:
    with open(anterior, encoding="utf-8") as f: salida["version"] = int(json.load(f).get("version", 0)) + 1
except Exception: pass
if a.revisar: print("\nRevisión terminada: todo en orden (no se escribió nada)."); sys.exit(0)
for ruta in (anterior, os.path.join(AQUI, "web", "conocimiento.json")):
    if os.path.isdir(os.path.dirname(ruta)):
        with open(ruta, "w", encoding="utf-8") as f: json.dump(salida, f, ensure_ascii=False, indent=1)
        print("Escrito:", ruta)
print(f"\nListo (versión {salida['version']}). Sube los cambios con git add / commit / push.")
