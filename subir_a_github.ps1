# EmotiData · copia el paquete al proyecto y lo sube a GitHub (Netlify y Render se actualizan solos)
$aqui = $PSScriptRoot
$proy = $null
foreach ($c in @($aqui, (Join-Path $aqui "Diario-inteligente--main"), (Join-Path (Split-Path $aqui) "Diario-inteligente--main"))) { if (Test-Path (Join-Path $c ".git")) { $proy = $c; break } }
if (-not $proy) { $proy = Read-Host "Escribe la ruta de tu proyecto (la carpeta que tiene .git)" }
if (-not (Test-Path (Join-Path $proy ".git"))) { Write-Host "Esa carpeta no es el proyecto de Git. No se cambio nada." -ForegroundColor Red; exit 1 }
if ($proy -ne $aqui) {
  Write-Host "1/6 Copiando archivos nuevos a $proy ..." -ForegroundColor Cyan
  $archivos = "diario.py","emoti_auth.py","emoti_motor.py","emoti_lexico.py","emoti_psico.py","exportar_lexico.py","gestionar_usuarios.py","gunicorn.conf.py","requirements.txt","netlify.toml","conocimiento.json","importar_conocimiento.py","Plantilla_conocimiento_EmotiData.xlsx","LEEME_EMOTIDATA.md","subir_a_github.ps1","verificar_despliegue.ps1"
  foreach ($a in $archivos) { if (Test-Path (Join-Path $aqui $a)) { Copy-Item (Join-Path $aqui $a) $proy -Force } }
  if (-not (Test-Path (Join-Path $proy "web"))) { New-Item (Join-Path $proy "web") -ItemType Directory | Out-Null }
  if (Test-Path (Join-Path $aqui "web")) { Copy-Item (Join-Path $aqui "web\*") (Join-Path $proy "web") -Recurse -Force }
}
Set-Location $proy
Write-Host "2/6 Creando una etiqueta de respaldo (por si quieres volver atras)..." -ForegroundColor Cyan
$etiqueta = "respaldo-" + (Get-Date -Format "yyyyMMdd-HHmm")
git tag $etiqueta
Write-Host "    Etiqueta: $etiqueta" -ForegroundColor DarkGray
Write-Host "3/6 Quitando archivos viejos..." -ForegroundColor Cyan
Remove-Item pinguinos.js, vista_previa_pinguinos.png, web\pinguinos.js -ErrorAction SilentlyContinue
$ignorar = @(".venv/", "venv/", "nltk_data/", "VirtualBox VMs/", "datos_diario.json", "*.save", "__pycache__/", ".env")
if (-not (Test-Path ".gitignore")) { New-Item .gitignore -ItemType File | Out-Null }
$actual = Get-Content .gitignore -ErrorAction SilentlyContinue
foreach ($l in $ignorar) { if ($actual -notcontains $l) { Add-Content .gitignore $l } }
Write-Host "4/6 Dejando de seguir archivos privados o pesados (siguen en tu PC)..." -ForegroundColor Cyan
git rm -r --cached --ignore-unmatch -q .env "VirtualBox VMs" datos_diario.json diario.py.save
git add -A
Write-Host "5/6 Esto es lo que se va a subir:" -ForegroundColor Cyan
git status --short
$ok = Read-Host "¿Subir ahora? (S/N)"
if ($ok -notmatch '^[sS]') { Write-Host "Cancelado. No se subio nada." -ForegroundColor Yellow; exit 0 }
git commit -m "Actualizacion completa: panel de la psicologa, logros, enfoque, lenguaje mexicano y sarcasmo, y arreglo de conexion"
git push origin main
if ($LASTEXITCODE -eq 0) { Write-Host "6/6 Listo. En 1 a 3 minutos revisa Render y ejecuta verificar_despliegue.ps1." -ForegroundColor Green; Write-Host "    Para deshacer: git revert --no-edit HEAD ; git push origin main  (etiqueta de respaldo: $etiqueta)" -ForegroundColor DarkGray } else { Write-Host "El push fallo. Copia el mensaje de arriba y pegamelo para ayudarte." -ForegroundColor Red }
