@echo off
echo Starting Zenny ML Service...
echo.

REM Check if Python is available
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python is not installed or not in PATH
    pause
    exit /b 1
)

REM Check if models directory exists
if not exist "..\..\zennydrive\zenny\models" (
    echo WARNING: Models directory not found at expected location
    echo Expected: ..\..\zennydrive\zenny\models
    echo.
    echo The service will start but models may not load correctly.
    echo.
)

REM Install dependencies if needed
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
    echo Installing dependencies...
    call venv\Scripts\activate.bat
    pip install -r requirements.txt
) else (
    call venv\Scripts\activate.bat
)

echo.
echo Starting ML Service on http://localhost:5001
echo Press Ctrl+C to stop
echo.

python app.py

pause

