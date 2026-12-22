# EmotiData · comprueba que el servidor y el sitio estan bien publicados
$api = "https://emotidata-backend.onrender.com"
$sitio = "https://emmoti-data.netlify.app"
function Probar($nombre, [scriptblock]$bloque) {
  try { $r = & $bloque; Write-Host ("OK     " + $nombre + "  " + $r) -ForegroundColor Green }
  catch { Write-Host ("FALLA  " + $nombre + "  " + $_.Exception.Message) -ForegroundColor Red }
}
Write-Host "Si el servidor estaba dormido, la primera prueba puede tardar hasta 1 minuto..." -ForegroundColor DarkGray
Probar "Servidor responde" { $h = Invoke-RestMethod "$api/health" -TimeoutSec 100; "estado=" + $h.estado + " emociones=" + $h.emociones_soportadas + " conocimiento=" + $h.conocimiento.estado }
Probar "Permiso del sitio (CORS)" {
  $r = Invoke-WebRequest "$api/api/relax/frases" -Headers @{ Origin = $sitio } -UseBasicParsing -TimeoutSec 100
  $v = $r.Headers["Access-Control-Allow-Origin"]
  if ($v -ne $sitio) { throw ("falta access-control-allow-origin (vale: '" + $v + "'). Revisa CORS_ORIGINS en Render.") }
  "permitido para " + $v
}
foreach ($a in "index.html","estilo2.css","psico.js","logros.js","extras.js","enfoque.js","charla.js","mascotas.js","lexico_mx.json","conocimiento.json","aviso.json") {
  $archivo = $a
  Probar ("Sitio: " + $archivo) { $r = Invoke-WebRequest ($sitio + "/" + $archivo + "?v=" + (Get-Random)) -UseBasicParsing -TimeoutSec 60; [string]$r.StatusCode + " " + $r.Content.Length + " caracteres" }
}
Probar "El sitio ya usa el panel nuevo" { $r = Invoke-WebRequest ($sitio + "/index.html?v=" + (Get-Random)) -UseBasicParsing -TimeoutSec 60; if ($r.Content -notmatch "psico.js") { throw "index.html es una version vieja: espera el deploy de Netlify y vuelve a probar" }; "versión nueva" }
Write-Host "Listo. Si todo esta en verde, abre el sitio con Ctrl+F5." -ForegroundColor Cyan
