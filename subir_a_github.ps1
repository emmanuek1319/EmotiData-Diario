# EmotiData · sube los cambios a GitHub (Netlify y Render se actualizan solos)
Set-Location $PSScriptRoot
if (-not (Test-Path ".git")) { Write-Host "Esta carpeta no es el proyecto de Git. Ejecuta el script dentro de Diario-inteligente--main." -ForegroundColor Red; exit 1 }
Write-Host "1/4 Quitando archivos viejos..." -ForegroundColor Cyan
Remove-Item pinguinos.js, vista_previa_pinguinos.png, web\pinguinos.js -ErrorAction SilentlyContinue
$ignorar = @(".venv/", "venv/", "nltk_data/", "VirtualBox VMs/", "datos_diario.json", "*.save", "__pycache__/", ".env")
if (-not (Test-Path ".gitignore")) { New-Item .gitignore -ItemType File | Out-Null }
$actual = Get-Content .gitignore -ErrorAction SilentlyContinue
foreach ($l in $ignorar) { if ($actual -notcontains $l) { Add-Content .gitignore $l } }
Write-Host "2/4 Dejando de seguir archivos privados o pesados (siguen en tu PC)..." -ForegroundColor Cyan
git rm -r --cached --ignore-unmatch -q .env "VirtualBox VMs" datos_diario.json diario.py.save
$r = Read-Host "¿Quitar tambien la carpeta netlify/functions del repositorio? (es de otro proyecto) (S/N)"
if ($r -match '^[sS]') { git rm -r --cached --ignore-unmatch -q netlify/functions }
git add -A
Write-Host "3/4 Esto es lo que se va a subir:" -ForegroundColor Cyan
git status --short
$ok = Read-Host "¿Subir ahora? (S/N)"
if ($ok -notmatch '^[sS]') { Write-Host "Cancelado. No se subio nada." -ForegroundColor Yellow; exit 0 }
git commit -m "Logros, Enfoque, sonidos, recordatorios, mascotas 3D y conocimiento validado"
git push origin main
if ($LASTEXITCODE -eq 0) { Write-Host "4/4 Listo. En 1 a 3 minutos abre el sitio con Ctrl+F5." -ForegroundColor Green } else { Write-Host "El push fallo. Copia el mensaje de arriba y pegamelo para ayudarte." -ForegroundColor Red }
