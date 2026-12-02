@echo off
setlocal
chcp 65001 >nul

cd /d "%~dp0"

set "VENV_PYTHONW=%~dp0.venv\Scripts\pythonw.exe"
set "APP_SCRIPT=%~dp0app_principal.pyw"

if not exist "%VENV_PYTHONW%" (
    echo [ERROR] No se encontro el entorno virtual ".venv".
    echo         Ejecuta primero "crear_entorno.bat" para instalar las dependencias.
    echo.
    pause
    exit /b 1
)

if not exist "%APP_SCRIPT%" (
    echo [ERROR] No se encontro "%APP_SCRIPT%".
    echo.
    pause
    exit /b 1
)

start "" "%VENV_PYTHONW%" "%APP_SCRIPT%" %*
exit /b 0
