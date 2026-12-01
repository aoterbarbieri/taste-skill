#!/usr/bin/env bash
# Arranca STUDY AI en macOS o Linux. Primera vez: instala dependencias automáticamente.
set -euo pipefail
cd "$(dirname "$0")"
[ -f .env ] || { cp .env.example .env; echo "Creado .env a partir de .env.example (edítalo para configurar la IA)."; }
if [ ! -d backend/.venv ]; then
  echo "Instalando dependencias de Python…"
  python3 -m venv backend/.venv
  backend/.venv/bin/pip install -q -r backend/requirements.txt
fi
if [ ! -d frontend/dist ]; then
  echo "Compilando la interfaz…"
  (cd frontend && npm ci && npm run build)
fi
command -v tesseract >/dev/null || echo "Aviso: Tesseract no está instalado; las fotos de apuntes no se podrán leer (OCR)."
echo "STUDY AI en http://127.0.0.1:${STUDYAI_PORT:-8000}  (Ctrl+C para cerrar)"
cd backend && exec .venv/bin/python run.py
