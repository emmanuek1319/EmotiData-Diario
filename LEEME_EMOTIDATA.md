# EmotiData · cómo subir esta versión

## Pasos (3 minutos)
1. Abre PowerShell dentro de tu proyecto (`Diario-inteligente--main`) y descomprime este ZIP encima:
   `Expand-Archive "$env:USERPROFILE\Downloads\EmotiData_para_subir.zip" -DestinationPath . -Force`
2. Ejecuta el script que lo sube a GitHub (te pregunta antes de subir):
   `powershell -ExecutionPolicy Bypass -File .\subir_a_github.ps1`
3. Espera 1 a 3 minutos (Netlify y Render se actualizan solos) y abre el sitio con Ctrl+F5.

## Antes de subir (una sola vez, si aún no lo hiciste)
Cambia las claves que quedaron visibles en una captura: contraseña de Atlas (`MONGO_URI`), `JWT_SECRET` y `MAIL_WEBHOOK_KEY` (esta última también como propiedad `CLAVE` en Apps Script). Genera claves con:
`python -c "import secrets; print(secrets.token_urlsafe(48))"`

## Variables de Render (no cambian)
`MONGO_URI` · `JWT_SECRET` · `FRONTEND_URL` · `CORS_ORIGINS` · `EMAIL_PROVIDER=appsscript` · `MAIL_WEBHOOK_URL` · `MAIL_WEBHOOK_KEY`. Comando de inicio: `gunicorn diario:app`.

## Después de subir
- `python gestionar_usuarios.py migrar` (marca a los alumnos antiguos como canalizados).
- Revisa `https://emotidata-backend.onrender.com/health` (verás un bloque «conocimiento»).
- Prueba: Ajustes (botones de cristal y recordatorio), Enfoque, Logros, Atrévete al cambio (Editar) y Relax.

## Alimentar el algoritmo con la investigación (Elibeth / DIF)
1. Llenar `Plantilla_conocimiento_EmotiData.xlsx` (hoja Instrucciones; la hoja Validación es obligatoria).
2. En tu PC: `pip install openpyxl` y luego `python importar_conocimiento.py Plantilla_conocimiento_EmotiData.xlsx --revisar`. Si no hay errores, repite sin `--revisar`.
3. Vuelve a ejecutar `subir_a_github.ps1`.

## Sonidos reales (opcional)
Los sonidos de Relax se generan en el navegador. Para ofrecer grabaciones, sigue `web/audio/LEEME.txt`. Cada persona también puede subir su propio audio (queda solo en su dispositivo).

## Pendientes tuyos
- Completar `[NOMBRE DEL RESPONSABLE]` y `[CORREO DE CONTACTO]` en el aviso de privacidad (`web/index.html`) y revisarlo con la psicóloga o asesoría legal.
- Que la psicóloga revise las respuestas de `web/charla.js`.
