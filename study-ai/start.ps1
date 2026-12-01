# Arranca STUDY AI en Windows (PowerShell). Primera vez: instala dependencias automáticamente.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) { Copy-Item .env.example .env; Write-Host "Creado .env a partir de .env.example (edítalo para configurar la IA)." }
if (-not (Test-Path backend\.venv)) {
  Write-Host "Instalando dependencias de Python..."
  py -3 -m venv backend\.venv
  backend\.venv\Scripts\pip install -q -r backend\requirements.txt
}
if (-not (Test-Path frontend\dist)) {
  Write-Host "Compilando la interfaz..."
  Push-Location frontend; npm ci; npm run build; Pop-Location
}
if (-not (Get-Command tesseract -ErrorAction SilentlyContinue)) { Write-Host "Aviso: Tesseract no esta instalado; las fotos de apuntes no se podran leer (OCR)." }
Write-Host "STUDY AI en http://127.0.0.1:8000  (Ctrl+C para cerrar)"
Set-Location backend
.\.venv\Scripts\python run.py
