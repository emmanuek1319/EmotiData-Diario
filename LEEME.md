# EmotiData · paquete completo

Restaurante: GitHub = libro de recetas · Netlify = comedor (`web/`) · Render = cocina (`diario.py`) · Atlas = bodega (datos) · Apps Script = mensajero (correos).

## Qué trae
| Carpeta / archivo | Para qué sirve | Dónde va en tu proyecto |
|---|---|---|
| `diario.py`, `emoti_auth.py`, `emoti_motor.py` | Servidor: login con sesión, registro con correo, permisos, entradas sin duplicados, notas de la psicóloga, hábitos | **raíz** |
| `gestionar_usuarios.py` | Crear la cuenta de la psicóloga, asignar contraseñas, revisar duplicados (solo en tu PC) | raíz |
| `gunicorn.conf.py` | 8 hilos para atender más personas a la vez (Render lo lee solo) | raíz |
| `requirements.txt` | Dependencias del servidor (incluye PyJWT) | raíz |
| `netlify.toml` | Publica solo `web/`, cabeceras de seguridad y caché | raíz |
| `web/` | La página: `index.html`, `mascotas.js`, `charla.js`, `enfoque.js`, `three.min.js` y `fonts/` | **`web/`** |
| `correo_appsscript.gs` | Se pega en script.google.com (cuenta de EmotiData). NO va al repositorio | — |
| `prueba_carga.py` | Mide cuántas personas aguanta tu servidor (opcional) | — |
| `vistas_previas/` | Imágenes de referencia de las mascotas | — |

## 1. Cambia primero las claves (si aún no lo hiciste)
- Atlas → Database Access → Edit Password → generar segura (solo letras y números) → actualiza `MONGO_URI` en Render.
- `python -c "import secrets; print(secrets.token_urlsafe(48))"` → `JWT_SECRET` en Render.
- `python -c "import secrets; print(secrets.token_urlsafe(32))"` → `MAIL_WEBHOOK_KEY` en Render **y** la propiedad `CLAVE` en Apps Script.
- No compartas capturas con esas variables visibles.

## 2. Variables en Render (Environment)
`MONGO_URI` · `JWT_SECRET` · `FRONTEND_URL` (= https://emmoti-data.netlify.app) · `CORS_ORIGINS` (tu URL de Netlify, sin "/" final) · `EMAIL_PROVIDER=appsscript` · `MAIL_WEBHOOK_URL` · `MAIL_WEBHOOK_KEY`.
El comando de inicio sigue siendo `gunicorn diario:app`.

## 3. Copiar y subir (PowerShell)
```powershell
cd "C:\Users\EMMS _)\Documents\diario inteligente pruebas\Diario-inteligente--main"
Expand-Archive "$env:USERPROFILE\Downloads\EmotiData_completo.zip" -DestinationPath "$env:TEMP\emotidata" -Force
$o = "$env:TEMP\emotidata\EmotiData"
Copy-Item "$o\diario.py","$o\emoti_auth.py","$o\emoti_motor.py","$o\gestionar_usuarios.py","$o\gunicorn.conf.py","$o\requirements.txt","$o\netlify.toml" . -Force
Copy-Item "$o\web\*" .\web\ -Recurse -Force
Remove-Item pinguinos.js, vista_previa_pinguinos.png -ErrorAction SilentlyContinue   # archivos viejos de la raíz
Get-Content "$o\gitignore_sugerido.txt" | Add-Content .gitignore
git rm -r --cached --ignore-unmatch .env "VirtualBox VMs" datos_diario.json diario.py.save netlify/functions
git add -A
git status          # revisa que no aparezcan .venv ni nltk_data
git commit -m "Charla, Enfoque, mascotas, tipografías y mejoras del servidor"
git push origin main
```
`netlify/functions` es de otro proyecto; si prefieres conservarlo, quita ese nombre de la línea `git rm`.

## 4. Después de subir
1. `python gestionar_usuarios.py migrar`  (marca a los alumnos antiguos como canalizados)
2. `python gestionar_usuarios.py psicologa --correo ... --nombre "..."`  (si aún no existe su cuenta)
3. Prueba: `https://emotidata-backend.onrender.com/health`, el sitio con Ctrl+F5, registro con tu correo, escribir "estoy triste", pestañas Enfoque y Charla, y Ajustes → Mascota.
4. Si algo no aparece: Ajustes muestra una línea con el motivo; F12 → Consola da más detalle.

## 5. Pendientes a completar tú
- Aviso de privacidad (en `web/index.html`, busca `[NOMBRE DEL RESPONSABLE]` y `[CORREO DE CONTACTO]`): complétalo y que lo revise la psicóloga o asesoría legal.
- Que la psicóloga revise las respuestas de `web/charla.js` y los retos del catálogo.
- Mascotas: delfín, mariposa, lombriz y serpiente son solo pixeladas por ahora.
