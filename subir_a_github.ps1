# EmotiData · copia la actualizacion al proyecto y la sube a GitHub (Netlify y Render se actualizan solos)
$aqui = $PSScriptRoot
if (Test-Path (Join-Path $aqui ".git")) { $proy = $aqui }
else {
  $proy = Join-Path $aqui "Diario-inteligente--main"
  if (-not (Test-Path (Join-Path $proy ".git"))) { $proy = Read-Host "Escribe la ruta de tu proyecto (la carpeta que tiene .git)" }
  if (-not (Test-Path (Join-Path $proy ".git"))) { Write-Host "Esa carpeta no es el proyecto de Git. No se cambio nada." -ForegroundColor Red; exit 1 }
  Write-Host "1/5 Copiando archivos nuevos a $proy ..." -ForegroundColor Cyan
  $archivos = "diario.py","emoti_auth.py","emoti_motor.py","emoti_psico.py","gestionar_usuarios.py","gunicorn.conf.py","requirements.txt","netlify.toml","conocimiento.json","importar_conocimiento.py","Plantilla_conocimiento_EmotiData.xlsx","LEEME_EMOTIDATA.md","subir_a_github.ps1"
  foreach ($a in $archivos) { if (Test-Path (Join-Path $aqui $a)) { Copy-Item (Join-Path $aqui $a) $proy -Force } }
  if (-not (Test-Path (Join-Path $proy "web"))) { New-Item (Join-Path $proy "web") -ItemType Directory | Out-Null }
  Copy-Item (Join-Path $aqui "web\*") (Join-Path $proy "web") -Recurse -Force
  if (Test-Path (Join-Path $proy "web\aviso.json")) { }
}
Set-Location $proy
Write-Host "2/5 Quitando archivos viejos..." -ForegroundColor Cyan
Remove-Item pinguinos.js, vista_previa_pinguinos.png, web\pinguinos.js -ErrorAction SilentlyContinue
$ignorar = @(".venv/", "venv/", "nltk_data/", "VirtualBox VMs/", "datos_diario.json", "*.save", "__pycache__/", ".env")
if (-not (Test-Path ".gitignore")) { New-Item .gitignore -ItemType File | Out-Null }
$actual = Get-Content .gitignore -ErrorAction SilentlyContinue
foreach ($l in $ignorar) { if ($actual -notcontains $l) { Add-Content .gitignore $l } }
Write-Host "3/5 Dejando de seguir archivos privados o pesados (siguen en tu PC)..." -ForegroundColor Cyan
git rm -r --cached --ignore-unmatch -q .env "VirtualBox VMs" datos_diario.json diario.py.save
git add -A
Write-Host "4/5 Esto es lo que se va a subir:" -ForegroundColor Cyan
git status --short
$ok = Read-Host "¿Subir ahora? (S/N)"
if ($ok -notmatch '^[sS]') { Write-Host "Cancelado. No se subio nada." -ForegroundColor Yellow; exit 0 }
git commit -m "Panel de la psicologa, mensajes, bitacora y aviso de privacidad actualizado"
git push origin main
if ($LASTEXITCODE -eq 0) { Write-Host "5/5 Listo. En 1 a 3 minutos abre el sitio con Ctrl+F5." -ForegroundColor Green } else { Write-Host "El push fallo. Copia el mensaje de arriba y pegamelo para ayudarte." -ForegroundColor Red }
