#!/bin/bash

echo "Starting Zenny ML Service..."
echo ""

# Check if Python is available
if ! command -v python3 &> /dev/null; then
    echo "ERROR: Python 3 is not installed"
    exit 1
fi

# Check if models directory exists
if [ ! -d "../../zennydrive/zenny/models" ]; then
    echo "WARNING: Models directory not found at expected location"
    echo "Expected: ../../zennydrive/zenny/models"
    echo ""
    echo "The service will start but models may not load correctly."
    echo ""
fi

# Create virtual environment if needed
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
    echo "Installing dependencies..."
    source venv/bin/activate
    pip install -r requirements.txt
else
    source venv/bin/activate
fi

echo ""
echo "Starting ML Service on http://localhost:5001"
echo "Press Ctrl+C to stop"
echo ""

python app.py

