#!/usr/bin/env bash
# Actualiza STUDY AI: descarga la última versión, reinstala dependencias, recompila y ejecuta las pruebas.
# Tus datos (carpeta data/) y tu .env no se tocan.
set -euo pipefail
cd "$(dirname "$0")"
git pull --ff-only
backend/.venv/bin/pip install -q -r backend/requirements-dev.txt
(cd frontend && npm ci && npm run build)
(cd backend && .venv/bin/python -m pytest -q)
echo "Actualizado. Arranca con ./start.sh"
