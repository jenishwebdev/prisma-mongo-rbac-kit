#!/bin/bash
# Startup script for FastAPI backend

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# Check if dependencies are installed
if ! python3 -c "import fastapi" 2>/dev/null; then
    echo "Installing dependencies..."
    python3 -m pip install --user -r requirements.txt
fi

# Run the server
echo "Starting FastAPI server on http://localhost:8000"
echo "API Documentation: http://localhost:8000/docs"
python3 -m uvicorn main:app --reload --port 8000 --host 0.0.0.0

