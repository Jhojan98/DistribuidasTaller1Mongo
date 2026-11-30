#!/bin/bash
# ==============================================================================
# Script para iniciar el servidor de documentación y abrirlo en el navegador
# ==============================================================================

PORT=3000
DOCS_DIR="./docs"

echo "=========================================================="
echo " 🚀 Iniciando Servidor de Documentación: SQL vs NoSQL"
echo "=========================================================="

# Comprobar si docsify-cli está disponible con npx
if command -v npx >/dev/null 2>&1; then
    echo "⚡ Usando Docsify CLI (recarga automática activada)..."
    echo "🌐 Abriendo navegador en http://localhost:$PORT..."
    (sleep 1.5 && open "http://localhost:$PORT") &
    npx docsify-cli serve "$DOCS_DIR" --port "$PORT"
else
    echo "⚡ npx no detectado, usando servidor HTTP de Python 3..."
    echo "🌐 Abriendo navegador en http://localhost:$PORT..."
    (sleep 1.5 && open "http://localhost:$PORT") &
    python3 -m http.server "$PORT" --directory "$DOCS_DIR"
fi
