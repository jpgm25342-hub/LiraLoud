@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js no esta disponible en PATH.
    exit /b 1
)

echo === LiraLoud v3 SPA - Bateria de Pruebas Unitarias Frontend (node --test) ===
node --test tests\test_atajos_webreader_pure.mjs tests\test_audio_karaoke_pure.mjs tests\test_bootstrap_pure.mjs tests\test_buscador_pdf_pure.mjs tests\test_cableado_ui.mjs tests\test_captura_extraccion_pure.mjs tests\test_core_bridge_estado_pure.mjs tests\test_creditos_pure.mjs tests\test_dialogos_pure.mjs tests\test_editor_herramientas_pure.mjs tests\test_editor_texto_pure.mjs tests\test_exportador_mp3_pure.mjs tests\test_filtros_sololectura_pure.mjs tests\test_i18n_pure.mjs tests\test_mover_figuras_pure.mjs tests\test_ocr_pure.mjs tests\test_pdf_layout_pure.mjs tests\test_runtime_state_services_pure.mjs tests\test_subrayador_pure.mjs tests\test_tutorial_pure.mjs tests\test_ui_controles_pure.mjs tests\test_visor_canvas_pure.mjs tests\test_voces_combos_pure.mjs tests\test_zen_mode_pure.mjs
set "EC=%errorlevel%"
if "%~1"=="" pause
exit /b %EC%
