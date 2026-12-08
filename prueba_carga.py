"""Prueba de carga sencilla para EmotiData (se ejecuta en TU computadora).

Simula N personas usando la plataforma a la vez y mide qué tan rápido responde el servidor.
  python prueba_carga.py --url https://emotidata-backend.onrender.com --correo tu@correo.mx --password "tu_clave" --usuarios 20 --segundos 60

Recomendaciones: usa una cuenta tuya de prueba, empieza con 10 personas y sube de poco en poco,
y no la ejecutes mientras haya alumnos usando la plataforma. Todas las personas simuladas comparten tu cuenta.
"""
import argparse, json, random, statistics, threading, time, urllib.request, urllib.error

ap = argparse.ArgumentParser()
ap.add_argument("--url", required=True); ap.add_argument("--correo", required=True); ap.add_argument("--password", required=True)
ap.add_argument("--usuarios", type=int, default=10); ap.add_argument("--segundos", type=int, default=60)
a = ap.parse_args(); base = a.url.rstrip("/")

def pedir(ruta, cuerpo=None, token=None):
    cab = {"Content-Type": "application/json"}; 
    if token: cab["Authorization"] = "Bearer " + token
    req = urllib.request.Request(base + ruta, json.dumps(cuerpo).encode() if cuerpo is not None else None, cab, method="POST" if cuerpo is not None else "GET")
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=60) as r: datos = json.loads(r.read().decode() or "{}"); return r.status, time.time() - t0, datos
    except urllib.error.HTTPError as e: return e.code, time.time() - t0, {}
    except Exception: return 0, time.time() - t0, {}

print("Despertando el servidor (la primera vez puede tardar ~1 minuto)…")
st, _, d = pedir("/api/login", {"usuario": a.correo, "password": a.password})
if st != 200: raise SystemExit(f"No se pudo iniciar sesión (HTTP {st}). Revisa el correo y la contraseña.")
token, uid = d["token"], d["id"]
lat, errores, lock = [], [], threading.Lock(); fin = time.time() + a.segundos
rutas = [f"/api/usuario/resumen/{uid}", f"/api/habitos/{uid}", f"/api/diario/historial/{uid}", "/api/relax/frases"]

def persona():
    while time.time() < fin:
        for r in random.sample(rutas, k=random.randint(1, 3)):
            st, t, _ = pedir(r, token=token)
            with lock: lat.append(t); (errores.append(st) if st != 200 else None)
        time.sleep(random.uniform(5, 15))

hilos = [threading.Thread(target=persona) for _ in range(a.usuarios)]
t0 = time.time(); [h.start() for h in hilos]; [h.join() for h in hilos]; dur = time.time() - t0
lat.sort(); q = lambda p: lat[min(len(lat) - 1, int(len(lat) * p))] if lat else 0
print(f"\n{a.usuarios} personas simuladas durante {dur:.0f} s")
print(f"Peticiones: {len(lat)}  ·  Errores: {len(errores)} ({100 * len(errores) / max(1, len(lat)):.1f} %)  ·  {len(lat) / dur:.1f} peticiones/s")
print(f"Tiempo de respuesta: mediana {q(.5) * 1000:.0f} ms · 95 % {q(.95) * 1000:.0f} ms · peor {max(lat or [0]) * 1000:.0f} ms")
print("Lectura: mediana < 400 ms y errores = 0 → va holgado. 95 % > 2 s o errores → es el límite para ese número de personas.")
