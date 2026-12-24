@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul

cd /d "%~dp0"

set "VENV_DIR=.venv"
set "REQ_FILE=requirements.txt"
set "NO_PAUSE=0"
if /i "%~1"=="--no-pause" set "NO_PAUSE=1"

echo ============================================================
echo   LiraLoud - Configuracion de entorno virtual (%VENV_DIR%)
echo ============================================================
echo.

if not exist "%REQ_FILE%" (
    echo [ERROR] No se encontro el archivo "%REQ_FILE%" en:
    echo         "%~dp0"
    goto :fail
)

REM 1. Detectar una version compatible de Python (3.10 - 3.12; preferido 3.11)
set "PYTHON_CMD="

where py >nul 2>&1
if not errorlevel 1 (
    py -3.11 --version >nul 2>&1
    if not errorlevel 1 (
        set "PYTHON_CMD=py -3.11"
    ) else (
        py -3.12 --version >nul 2>&1
        if not errorlevel 1 (
            set "PYTHON_CMD=py -3.12"
        ) else (
            py -3.10 --version >nul 2>&1
            if not errorlevel 1 (
                set "PYTHON_CMD=py -3.10"
            )
        )
    )
)

if not defined PYTHON_CMD (
    where python >nul 2>&1
    if not errorlevel 1 (
        python -c "import sys; raise SystemExit(0 if (3, 10) <= sys.version_info[:2] <= (3, 12) else 1)" >nul 2>&1
        if not errorlevel 1 (
            set "PYTHON_CMD=python"
        )
    )
)

if not defined PYTHON_CMD (
    echo [ERROR] Se requiere Python 3.10, 3.11 o 3.12 ^(recomendado: Python 3.11^).
    echo         Algunas librerias ^(inno-kokoro, rapidocr-onnxruntime^) no soportan Python 3.13+.
    echo.
    echo         Descarga Python 3.11 desde: https://www.python.org/downloads/
    echo         Marca la casilla "Add python.exe to PATH" durante la instalacion.
    goto :fail
)

for /f "delims=" %%V in ('%PYTHON_CMD% --version 2^>^&1') do set "PY_VER=%%V"
echo [OK] Python detectado: !PY_VER! ^(%PYTHON_CMD%^)
echo.

REM 2. Crear el entorno virtual .venv si no existe
if exist "%VENV_DIR%\Scripts\python.exe" (
    echo [INFO] Ya existe el entorno virtual "%VENV_DIR%". Se actualizaran las dependencias.
) else (
    echo [1/6] Creando entorno virtual en "%VENV_DIR%"...
    %PYTHON_CMD% -m venv "%VENV_DIR%"
    if errorlevel 1 (
        echo [ERROR] No se pudo crear el entorno virtual "%VENV_DIR%".
        goto :fail
    )
    echo [OK] Entorno virtual creado correctamente.
)
echo.

set "VENV_PYTHON=%~dp0%VENV_DIR%\Scripts\python.exe"

REM 3. Actualizar pip
echo [2/6] Actualizando pip dentro de "%VENV_DIR%"...
"%VENV_PYTHON%" -m pip install --upgrade pip
if errorlevel 1 (
    echo [AVISO] No se pudo actualizar pip, continuando con la version actual...
)
echo.

REM 4. Instalar dependencias desde requirements.txt
echo [3/6] Instalando dependencias desde %REQ_FILE%...
echo       ^(Esto puede tardar varios minutos la primera vez^)
"%VENV_PYTHON%" -m pip install -r "%REQ_FILE%"
if errorlevel 1 (
    echo [ERROR] Fallo la instalacion de dependencias desde %REQ_FILE%.
    goto :fail
)
echo.

REM 5. Instalar navegador Chromium para Playwright (lector web)
echo [4/6] Configurando Chromium para Playwright ^(lector web^)...
"%VENV_PYTHON%" -m playwright install chromium
if errorlevel 1 (
    echo [AVISO] No se pudo instalar Chromium para Playwright.
    echo         La app funcionara, pero el lector web puede requerir ejecutar:
    echo         %VENV_DIR%\Scripts\python.exe -m playwright install chromium
)
echo.

REM 6. Descargar modelo DocLayout-YOLO ONNX para analisis de layout de PDFs
set "LAYOUT_MODEL=layout_models\doclayout_yolo_docstructbench_imgsz1024.onnx"
echo [5/6] Verificando modelo de layout ^(DocLayout-YOLO^)...
if exist "%LAYOUT_MODEL%" (
    echo [OK] Modelo ya presente en "%LAYOUT_MODEL%".
) else (
    echo       Descargando doclayout_yolo_docstructbench_imgsz1024.onnx ^(~75 MB^)...
    set "HF_HUB_DISABLE_SYMLINKS_WARNING=1"
    "%VENV_PYTHON%" -c "import os, shutil; from huggingface_hub import hf_hub_download; os.makedirs('layout_models', exist_ok=True); src = hf_hub_download(repo_id='wybxc/DocLayout-YOLO-DocStructBench-onnx', filename='doclayout_yolo_docstructbench_imgsz1024.onnx'); shutil.copy2(src, r'layout_models\doclayout_yolo_docstructbench_imgsz1024.onnx'); print('[OK] Modelo descargado en layout_models\\doclayout_yolo_docstructbench_imgsz1024.onnx')"
    if errorlevel 1 (
        echo [AVISO] No se pudo descargar el modelo DocLayout-YOLO.
        echo         Puedes descargarlo manualmente en "%LAYOUT_MODEL%".
    )
)
echo.

REM 7. Descargar modelo base de embeddings ONNX (intfloat/multilingual-e5-small)
set "EMBED_MODEL=embed_models\multilingual-e5-small\onnx\model.onnx"
set "EMBED_TOK=embed_models\multilingual-e5-small\onnx\tokenizer.json"
echo [6/6] Verificando modelo base de embeddings ^(multilingual-e5-small ONNX^)...
if exist "%EMBED_MODEL%" if exist "%EMBED_TOK%" (
    echo [OK] Modelo de embeddings ya presente en "embed_models\multilingual-e5-small\onnx\".
) else (
    echo       Descargando intfloat/multilingual-e5-small ONNX ^(~465 MB^)...
    set "HF_HUB_DISABLE_SYMLINKS_WARNING=1"
    "%VENV_PYTHON%" -c "import os, shutil; from huggingface_hub import hf_hub_download; dst = os.path.join('embed_models', 'multilingual-e5-small', 'onnx'); os.makedirs(dst, exist_ok=True); [shutil.copy2(hf_hub_download(repo_id='intfloat/multilingual-e5-small', filename=f), os.path.join(dst, os.path.basename(f))) for f in ('onnx/model.onnx', 'onnx/tokenizer.json')]; print('[OK] Modelo multilingual-e5-small listo en ' + dst)"
    if errorlevel 1 (
        echo [AVISO] No se pudo descargar multilingual-e5-small.
        echo         El RAG funcionara en modo BM25 o descargara el modelo al usarlo.
    )
)
echo.

REM 8. Verificacion rapida de modulos criticos y modelo de layout
echo [VERIFICACION] Comprobando modulos principales...
"%VENV_PYTHON%" -c "import webview, pymupdf, piper, edge_tts, onnxruntime, rapidocr_onnxruntime, chromadb, tokenizers, fastembed, playwright, winsdk, pycaw, inno_kokoro, pocket_tts, faster_whisper, argostranslate; from backend.documento.layout_engine import get_session; s, n, st = get_session(); assert s is not None and len(n) > 0, 'Modelo DocLayout-YOLO no cargado'; print(f'[OK] Modulos criticos y DocLayout-YOLO ({len(n)} clases) verificados correctamente.')"
if errorlevel 1 (
    echo [AVISO] Algunos modulos no pasaron la verificacion automatica. Revisa los mensajes anteriores.
    goto :fail
)

echo.
echo ============================================================
echo   Entorno virtual "%VENV_DIR%" listo para usar!
echo   Ahora puedes ejecutar "abrir_liraloud.bat" para abrir la app.
echo ============================================================
echo.
if "%NO_PAUSE%"=="0" pause
exit /b 0

:fail
echo.
echo ============================================================
echo   La instalacion termino con errores.
echo ============================================================
echo.
if "%NO_PAUSE%"=="0" pause
exit /b 1
