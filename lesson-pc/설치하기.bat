@echo off
setlocal
cd /d "%~dp0"
set "PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not exist "%PY%" (
  echo Installing Python 3.12 ...
  winget install -e --id Python.Python.3.12 --scope user --silent --accept-package-agreements --accept-source-agreements
)
if not exist "%PY%" (
  echo.
  echo Python was not installed. Please send a photo of this window.
  pause
  exit /b 1
)
echo Checking Microsoft Visual C++ runtime ...
winget install -e --id "Microsoft.VCRedist.2015+.x64" --silent --accept-package-agreements --accept-source-agreements >nul 2>&1
"%PY%" setup.py
echo.
pause
