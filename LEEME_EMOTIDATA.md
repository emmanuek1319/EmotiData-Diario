# EmotiData · actualización: panel de la psicóloga

## Cómo subirla (2 minutos)
Abre PowerShell (por ejemplo, la terminal de Antigravity) y pega las 3 líneas:
```
$o = "C:\Users\Emms\Documents\diario inteligente CHIDOTE"
Expand-Archive "$env:USERPROFILE\Downloads\EmotiData_panel_psicologia.zip" -DestinationPath $o -Force
powershell -ExecutionPolicy Bypass -File "$o\subir_a_github.ps1"
```
El script copia los archivos al proyecto `Diario-inteligente--main`, te enseña qué va a subir y te pregunta antes de subir. Netlify y Render se actualizan solos en 1 a 3 minutos (Ctrl + F5 en el sitio).

## Qué trae
- **Panel de la psicóloga**: resumen del grupo, pendientes de primera necesidad, tabla de alumnos con buscador y filtros, detalle por alumno con métricas y resumen automático, notas con tipo y seguimiento, mensajes al alumno (sin chat) y bitácora de notas.
- **Servidor**: archivo NUEVO `emoti_psico.py` (el script lo copia solo), y cambios en `diario.py` y `emoti_auth.py`.
- **Aviso de privacidad** limpio y actualizado (versión 2026-12). El responsable y el correo de contacto se completan en `web/aviso.json`.

## Completa `web/aviso.json` (una sola vez)
```
{ "responsable": "Nombre de la institución o del equipo", "correo": "correo@dominio.mx", "actualizado": "17 de diciembre de 2026" }
```
Sin esos datos el aviso usa frases neutras («tu psicóloga o tutor»). Antes de abrir el registro al público, que la psicóloga o asesoría legal revise el texto.

## Alumnos que «no aparecen»
La psicóloga solo ve a quien comparte con ella: la casilla «Compartir indicadores…» en Ajustes, o las cuentas marcadas como canalizadas. El panel ahora dice cuántos no comparten (sin nombrarlos). Para las cuentas antiguas existe `python gestionar_usuarios.py migrar`.

## Otros pendientes (siguen igual)
Cambiar claves de Atlas, JWT_SECRET y MAIL_WEBHOOK_KEY si aún no lo hiciste · Plantilla de conocimiento (`Plantilla_conocimiento_EmotiData.xlsx`) para la investigación · Sonidos reales en `web/audio/`.
