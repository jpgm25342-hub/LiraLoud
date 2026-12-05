@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js no esta disponible en PATH.
    exit /b 1
)

echo === LiraLoud - Bateria de Pruebas Unitarias Frontend (node --test) ===
node --test tests\js\webview_bridge_bootstrap.test.mjs tests\js\editor_texto.test.mjs tests\js\subrayador.test.mjs tests\js\filtros_karaoke_teatro.test.mjs tests\js\arranque_visor_edicion.test.mjs tests\js\audio_karaoke_relojeria.test.mjs tests\js\traduccion_voces_buscador_notas.test.mjs tests\js\ia_ollama_zen_privacidad_i18n_tutorial.test.mjs tests\js\navegacion_herramientas.test.mjs tests\js\voces_traduccion_dialogos.test.mjs tests\js\zen_tutorial_tokens.test.mjs
set "EC=%errorlevel%"
if "%~1"=="" pause
exit /b %EC%
