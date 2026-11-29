// ============================================================================
// PASOS HERRAMIENTAS: NOTA RÁPIDA (10q)
// ============================================================================

const PASOS_HERR_NOTAS = [
    {
        id: "paso_10q_nota_rapida",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenNotaRapida === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    return btnZenMenu ? [btnZenMenu] : [];
                } else {
                    const btnZenNota = document.getElementById('btn-zen-crear-nota');
                    return btnZenNota ? [btnZenNota] : [];
                }
            } else {
                const btn = document.getElementById('btn-crear-nota');
                return btn ? [btn] : [];
            }
        },
        posicion: "top-left",
        sinSpotlightAnim: () => {
            const panelRapido = document.getElementById('panel-nota-rapida');
            return Boolean(panelRapido && (panelRapido.style.display === 'flex' || window.getComputedStyle(panelRapido).display === 'flex'));
        },
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista && subEtapaZenNotaRapida === 0) {
                return (langIso === 'es') ? "📝 Paso 9.6: Menú Principal o Alt + N" : cfg.tituloNotaRapida;
            }
            return cfg.tituloNotaRapida;
        },
        getInstruccion: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenNotaRapida === 0) {
                    return "Para tomar apuntes al vuelo, tus notas quedarán vinculadas a la página actual. Abre el <b>Menú Principal (☰)</b> (iluminado en azul) o pulsa directamente <kbd style='background:#1e293b; padding:2px 6px; border-radius:4px; border:1px solid #0284c7; color:#38bdf8; font-weight:bold;'>Alt + N</kbd>.";
                } else {
                    return "Ahora haz clic en <b>'Nota Rápida'</b> iluminado en azul.";
                }
            }
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return cfg.instNotaRapida;
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="margin-bottom:8px;">${cfg.detalleNotaRapida}</div>
                <div style="background:rgba(2, 132, 199, 0.12); border:1px solid #0284c7; border-radius:6px; padding:7px 10px; font-size:12px; margin-bottom:10px; display:flex; align-items:center; gap:8px;">
                    <span style="font-size:16px;">⌨️</span>
                    <span>${getTourText("tour-paso9-6-atajo", "Atajo global: <b style=\"color:#38bdf8;\">Alt + N</b> abre o cierra tu Nota Rápida estés donde estés.")}</span>
                </div>
                <button id="btn-tour-abrir-nota-rapida" class="btn-tour-accion" style="margin-top:4px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${cfg.btnAbrirNotaRapida}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.remove('tour-gestor-abierto');
            if (typeof cerrarPanelSubrayados === 'function') {
                cerrarPanelSubrayados();
            }

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const panel = document.getElementById('panel-nota-rapida');

            let panelEstuvoAbierto = false;
            let yaAvanzo = false;
            let intervalCheck = null;
            let observer = null;

            const origAbrir = window.abrirPanelNotaRapida;
            const origToggle = window.togglePanelNotaRapida;
            const origCerrar = window.cerrarPanelNotaRapida;

            const limpiar = () => {
                if (intervalCheck) {
                    clearInterval(intervalCheck);
                    intervalCheck = null;
                }
                if (observer) {
                    observer.disconnect();
                    observer = null;
                }
                window.removeEventListener('keydown', onKey);
                window.abrirPanelNotaRapida = origAbrir;
                window.togglePanelNotaRapida = origToggle;
                window.cerrarPanelNotaRapida = origCerrar;
            };

            const avanzarAlSiguiente = () => {
                if (yaAvanzo) return;
                yaAvanzo = true;
                limpiar();
                detenerAudioTutorial();
                document.body.classList.remove('tour-nota-rapida-abierta');
                document.body.classList.remove('tour-activo-zen-menu');
                siguiente();
            };

            const onPanelAbierto = () => {
                if (panelEstuvoAbierto) return;
                panelEstuvoAbierto = true;

                document.body.classList.remove('tour-activo-zen-menu');
                const pMenu = document.getElementById('zen-panel-menu');
                if (pMenu) {
                    pMenu.classList.remove('zen-active');
                    pMenu.style.display = 'none';
                }
                document.body.classList.add('tour-nota-rapida-abierta');

                // Asegurar que el editor tenga el contenido demo explicativo
                const editor = document.getElementById('nota-rapida-editor-content');
                if (editor) {
                    editor.innerHTML = cfg.demoNotaContenido;
                }

                // Quitar spotlight a botones del menú y enfocar la X de cerrar del panel
                quitarResaltadoTour();
                const btnCerrarPanel = panel?.querySelector('.notas-btn-close');
                if (btnCerrarPanel) {
                    btnCerrarPanel.classList.add('tour-spotlight-active');
                }

                // Actualizar la tarjeta del tour para instruir el cierre o continuación
                const titleEl = document.getElementById('tour-card-title');
                if (titleEl) {
                    const tit96 = getTourText("tour-paso9-6-abierta-titulo", "Paso 9.6: Nota Rápida (Abierta)");
                    if (typeof window._renderizarTituloTour === 'function') {
                        window._renderizarTituloTour(titleEl, tit96, 'archivo');
                    } else {
                        titleEl.textContent = tit96;
                    }
                }
                const bodyEl = document.getElementById('tour-card-body');
                if (bodyEl) {
                    const instDiv = bodyEl.children[0];
                    if (instDiv) {
                        instDiv.innerHTML = getTourText("tour-paso9-6-abierta-inst", "<b>¡Nota Rápida abierta!</b> Observa cómo queda vinculada automáticamente a la <b>Página 1</b> de tu documento.<br><br>Ahora <b>ciérrala</b> (pulsando <kbd style='background:#1e293b; padding:2px 6px; border-radius:4px; border:1px solid #0284c7; color:#38bdf8; font-weight:bold;'>Alt + N</kbd> o en la <b>X</b>) para continuar hacia el Cuaderno.");
                    }
                    const bubble = bodyEl.querySelector('.tutorial-speech-bubble');
                    if (bubble) {
                        bubble.innerHTML = `<div style="line-height:1.45;">
                            <div style="margin-bottom:8px;">${getTourText("tour-paso9-6-abierta-tip", "<i>Las notas rápidas te permiten escribir ideas al instante sin interrumpir tu lectura ni tapar el texto.</i>")}</div>
                            <button id="btn-tour-continuar-rapida" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #10b981, #059669); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                                ${getTourText("tour-paso9-6-btn-continuar", "Siguiente: Cuaderno de Notas")}
                            </button>
                        </div>`;
                        const btnCont = document.getElementById('btn-tour-continuar-rapida');
                        if (btnCont) {
                            btnCont.onclick = () => {
                                if (typeof cerrarPanelNotaRapida === 'function') cerrarPanelNotaRapida();
                                avanzarAlSiguiente();
                            };
                        }
                    }

                    // Narrar por voz la explicación y la indicación de cierre
                    const textoLocucion = `${instDiv?.innerText || ''}. ${bubble?.innerText || ''}`;
                    narrarPasoTutorial(textoLocucion, false);
                }
            };

            const estaAbierto = () => {
                if (!panel) return false;
                return panel.style.display === 'flex' || window.getComputedStyle(panel).display === 'flex';
            };

            // 1. Observer de mutaciones en el panel
            if (panel && window.MutationObserver) {
                observer = new MutationObserver(() => {
                    const ab = estaAbierto();
                    if (ab && !panelEstuvoAbierto) {
                        onPanelAbierto();
                    } else if (!ab && panelEstuvoAbierto) {
                        avanzarAlSiguiente();
                    }
                });
                observer.observe(panel, { attributes: true, attributeFilter: ['style', 'class'] });
            }

            // 2. Interceptar llamadas a funciones de apertura y cierre
            window.abrirPanelNotaRapida = function (...args) {
                if (typeof origAbrir === 'function') origAbrir.apply(this, args);
                onPanelAbierto();
            };
            window.togglePanelNotaRapida = function (...args) {
                if (typeof origToggle === 'function') origToggle.apply(this, args);
                if (estaAbierto()) onPanelAbierto();
                else if (panelEstuvoAbierto) avanzarAlSiguiente();
            };
            window.cerrarPanelNotaRapida = function (...args) {
                if (typeof origCerrar === 'function') origCerrar.apply(this, args);
                if (panelEstuvoAbierto) avanzarAlSiguiente();
            };

            // 3. Atajos de teclado: Alt+N o Esc
            const onKey = (e) => {
                if (e.altKey && (e.key === 'n' || e.key === 'N')) {
                    setTimeout(() => {
                        if (estaAbierto()) onPanelAbierto();
                        else if (panelEstuvoAbierto) avanzarAlSiguiente();
                    }, 50);
                } else if (e.key === 'Escape' && panelEstuvoAbierto) {
                    setTimeout(avanzarAlSiguiente, 50);
                }
            };
            window.addEventListener('keydown', onKey);

            // 4. Clic en botón "Abrir" del tour
            const btnTourAbrir = document.getElementById('btn-tour-abrir-nota-rapida');
            if (btnTourAbrir) {
                btnTourAbrir.onclick = () => {
                    if (typeof abrirPanelNotaRapida === 'function') abrirPanelNotaRapida();
                    onPanelAbierto();
                };
            }

            // 5. Clics en la UI (Modo Zen y Modo Normal)
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const panelMenu = document.getElementById('zen-panel-menu');
                if (subEtapaZenNotaRapida === 1 && panelMenu) {
                    panelMenu.classList.add('zen-active');
                    panelMenu.style.display = 'flex';
                    document.body.classList.add('tour-activo-zen-menu');
                } else if (subEtapaZenNotaRapida === 0) {
                    document.body.classList.remove('tour-activo-zen-menu');
                }

                if (subEtapaZenNotaRapida === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    if (btnZenMenu) {
                        targetCondicionalActivo = btnZenMenu;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaZenNotaRapida = 1;
                                renderizarPasoTour();
                            }, 180);
                        };
                        btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                } else {
                    const btnZenNota = document.getElementById('btn-zen-crear-nota');
                    if (btnZenNota) {
                        targetCondicionalActivo = btnZenNota;
                        listenerCondicionalActivo = () => {
                            setTimeout(onPanelAbierto, 60);
                        };
                        btnZenNota.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                }
            } else {
                const b = document.getElementById('btn-crear-nota');
                if (b) {
                    b.addEventListener('click', () => {
                        setTimeout(onPanelAbierto, 60);
                    }, { once: true });
                }
            }

            // 6. Clic en el botón "✕" del panel de nota rápida o "📖 Cuaderno"
            if (panel) {
                const btnCerrar = panel.querySelector('.notas-btn-close');
                if (btnCerrar) {
                    btnCerrar.addEventListener('click', () => {
                        if (panelEstuvoAbierto) setTimeout(avanzarAlSiguiente, 50);
                    });
                }
                const btnCuaderno = panel.querySelector('#btn-nota-rapida-cuaderno') || panel.querySelector('button[onclick*="toggleModalNotas"]');
                if (btnCuaderno) {
                    btnCuaderno.addEventListener('click', () => {
                        avanzarAlSiguiente();
                    });
                }
            }

            // 7. Polling de respaldo continuo (cada 60ms)
            intervalCheck = setInterval(() => {
                const ab = estaAbierto();
                if (ab && !panelEstuvoAbierto) {
                    onPanelAbierto();
                } else if (!ab && panelEstuvoAbierto) {
                    avanzarAlSiguiente();
                }
            }, 60);

            // 8. Comprobación inicial si ya estaba abierto
            if (estaAbierto()) {
                onPanelAbierto();
            }
        }
    },
];
window.PASOS_HERR_NOTAS = PASOS_HERR_NOTAS;
