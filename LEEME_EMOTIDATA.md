# EmotiData · paquete completo (21 de diciembre de 2026)

Todo el proyecto en una sola carpeta, listo para subir **paso a paso**. Cada paso dice qué debes ver antes de seguir.

## Qué incluye (todo lo que hemos hecho)
Panel de la psicóloga (resumen, pendientes, alumnos, notas, bitácora, mensajes) · Logros por niveles · Enfoque con árbol · Sonidos · Atrévete al cambio pulido · Recordatorios de racha discretos · Mascotas 3D · Aviso de privacidad actualizado · **Motor emocional con español mexicano, sarcasmo y 29 emociones** · Arreglo de conexión (CORS).

## Antes de empezar
- Ten abierta la terminal de Antigravity en la carpeta `Diario-inteligente--main`.
- Cambia las claves que quedaron visibles en una captura (contraseña de Atlas, `JWT_SECRET`, `MAIL_WEBHOOK_KEY`) si aún no lo hiciste. Con una nueva de Atlas, actualiza `MONGO_URI` en Render.

## Pasos
| # | Qué haces | Qué debes ver |
|---|---|---|
| **1** | Descarga el ZIP y déjalo en **Descargas** como `EmotiData_completo.zip`. | El archivo en la carpeta Descargas. |
| **2** | Pega en PowerShell:<br>`$o = "C:\Users\Emms\Documents\diario inteligente CHIDOTE"`<br>`Expand-Archive "$env:USERPROFILE\Downloads\EmotiData_completo.zip" -DestinationPath $o -Force` | En esa carpeta aparecen `subir_a_github.ps1`, `verificar_despliegue.ps1` y la carpeta `web`. |
| **3** | Lee la lista de cambios sin subir nada:<br>`powershell -ExecutionPolicy Bypass -File "$o\subir_a_github.ps1"`<br>El script copia los archivos al proyecto, crea una **etiqueta de respaldo** y te enseña la lista. Cuando pregunte «¿Subir ahora? (S/N)», responde **N** si solo quieres revisar. | Una lista como `M diario.py`, `A emoti_lexico.py`, `A web/psico.js`… y el mensaje «Cancelado. No se subió nada». |
| **4** | Repite el comando del paso 3 y ahora responde **S**. | `git push` termina sin errores y dice «Listo». |
| **5** | **Render** (tarda 1 a 3 min): entra a tu servicio → *Logs*. | Líneas: `Sitios con permiso para usar la API: https://emmoti-data.netlify.app`, `Conocimiento externo: no_validado` y `Your service is live`. |
| **6** | Comprueba todo con el verificador:<br>`powershell -ExecutionPolicy Bypass -File "$o\verificar_despliegue.ps1"` | Todas las líneas en verde (OK). Si el servidor dormía, la primera puede tardar hasta 1 minuto. |
| **7** | Abre https://emmoti-data.netlify.app con **Ctrl + F5** e inicia sesión. | El indicador de abajo dice «Servidor listo» y desaparece. |
| **8** | Prueba en el sitio: Ajustes (estilo de botones y recordatorio), Enfoque, Logros, Atrévete al cambio y escribe en el diario «Estoy hasta la madre de mi equipo». | La entrada sale como **Enojo**, no como Neutral. |
| **9** | Como psicóloga: Panel, Pendientes y Bitácora de notas. | Aparecen solo alumnos que comparten. |
| **10** | Actualiza entradas viejas:<br>`$env:MONGO_URI = "tu-uri"`<br>`python gestionar_usuarios.py reanalizar` (solo muestra)<br>`python gestionar_usuarios.py reanalizar --aplicar` (pide escribir SI) | Una tabla «Neutral → Enojo …» y luego «Actualizadas: N». |

## Pendientes tuyos (no bloquean)
- Completar `web/aviso.json` (responsable, correo, fecha) y que la psicóloga revise el aviso.
- `python gestionar_usuarios.py migrar` solo si la psicóloga ya acompaña a los alumnos antiguos.
- Que la psicóloga revise `emoti_lexico.py` (el vocabulario es una recopilación mía, no validada) y llene la plantilla `Plantilla_conocimiento_EmotiData.xlsx`.
- Variables de Render: `MONGO_URI`, `JWT_SECRET`, `FRONTEND_URL`, `CORS_ORIGINS` (`https://emmoti-data.netlify.app`, sin «/»), `EMAIL_PROVIDER=appsscript`, `MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_KEY`.

## Si algo falla
| Síntoma | Qué hacer |
|---|---|
| «Sin conexión» o «No se pudo conectar» | Ejecuta `verificar_despliegue.ps1`. Si falla «Permiso del sitio (CORS)», revisa `CORS_ORIGINS` en Render → Environment. Si el servidor dormía, espera 1 minuto. |
| «La ejecución de scripts está deshabilitada» | Usa siempre `powershell -ExecutionPolicy Bypass -File ...`, como en los pasos. |
| `git push` rechazado (non-fast-forward) | `git pull --rebase origin main` y repite el paso 4. |
| El sitio no cambió | Netlify → *Deploys* (último «Published»); Render → *Manual Deploy → Deploy latest commit*. Luego Ctrl + F5. |
| Quiero deshacerlo | El script creó una etiqueta `respaldo-AAAAMMDD-HHMM`. Para volver: `git revert --no-edit HEAD` y `git push origin main`. |

## Carpeta `extras/` (no se sube al proyecto)
`prueba_carga.py` (mide cuántas personas aguanta tu servidor), `correo_appsscript.gs` (el código que se pega en Google Apps Script) y las vistas previas de las mascotas.
