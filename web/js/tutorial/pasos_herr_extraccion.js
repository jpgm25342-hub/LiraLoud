// ============================================================================
// PASOS HERRAMIENTAS: RECORTES Y GESTOR (10n-10p)
// ============================================================================

const PASOS_HERR_EXTRACCION = [
    {
        id: "paso_10n_capturar_recorte",
        targetSelector: "#btn-crop-extract-zen, #btn-crop-extract, #btn-zen-summary-edicion",
        getTargets: () => {
            const targets = [];
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const edDetails = document.getElementById('zen-details-edicion-bar');
                const edSummary = document.getElementById('btn-zen-summary-edicion');
                if (subEtapaEdicionRecorte === 0 && !edDetails?.open) {
                    if (edSummary) targets.push(edSummary);
                } else if (subEtapaEdicionRecorte <= 1) {
                    const cropZen = document.getElementById('btn-crop-extract-zen');
                    if (cropZen) targets.push(cropZen);
                    else if (edSummary) targets.push(edSummary);
                }
            } else {
                if (subEtapaEdicionRecorte <= 1) {
                    const crop = document.getElementById('btn-crop-extract');
                    if (crop) targets.push(crop);
                }
            }
            return targets;
        },
        posicion: "adaptable-paso-1",
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return cfg.tituloRecorte;
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (langIso === 'es') {
                if (esMinimalista && subEtapaEdicionRecorte === 0) {
                    return "Además de texto, puedes guardar diagramas o imágenes. Abre las <b>'Herramientas de Edición'</b> iluminadas en azul.";
                }
                if (subEtapaEdicionRecorte <= 1) {
                    return esMinimalista
                        ? "Ahora haz clic en <b>'Capturar Recorte'</b> iluminado en azul."
                        : "Además de texto, puedes guardar diagramas o imágenes. Haz clic en <b>'Capturar Recorte'</b> iluminado en azul.";
                }
                return "Ahora arrastra un recuadro sobre el diagrama inferior para capturarlo.";
            }
            return cfg.instRecorte;
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="margin-bottom:8px;">${cfg.detalleRecorte}</div>
                <button id="btn-tour-hacer-recorte" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${cfg.btnRecortar}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-paso-lectura');
            cargarDemoExtraccion(true, true);
            if (window.modoSubrayadorActivo && typeof toggleModoSubrayador === 'function') {
                toggleModoSubrayador(false);
            }

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const detZen = document.getElementById('zen-details-edicion-bar');

            if (!esMinimalista && subEtapaEdicionRecorte === 0) {
                subEtapaEdicionRecorte = 1;
            } else if (esMinimalista && detZen?.open && subEtapaEdicionRecorte === 0) {
                subEtapaEdicionRecorte = 1;
            }

            if (subEtapaEdicionRecorte === 0 && esMinimalista) {
                const edSummary = document.getElementById('btn-zen-summary-edicion') || document.querySelector('#zen-details-edicion-bar summary');
                if (edSummary) {
                    posicionarMouseHintEnElemento(edSummary, "🖱️ Abre las Herramientas de Edición");
                }
                const avanzarEdicionRecorte = () => {
                    if (subEtapaEdicionRecorte !== 0) return;
                    if (detZen) detZen.removeEventListener('toggle', onToggle);
                    if (edSummary) edSummary.removeEventListener('click', onClickSummary);
                    setTimeout(() => {
                        if (subEtapaEdicionRecorte !== 0) return;
                        if (detZen) detZen.open = true;
                        subEtapaEdicionRecorte = 1;
                        renderizarPasoTour();
                    }, 80);
                };
                const onToggle = () => {
                    if (detZen && detZen.open) avanzarEdicionRecorte();
                };
                const onClickSummary = () => avanzarEdicionRecorte();
                if (detZen) detZen.addEventListener('toggle', onToggle);
                if (edSummary) edSummary.addEventListener('click', onClickSummary, { once: true });
            } else if (subEtapaEdicionRecorte === 1) {
                if (esMinimalista && detZen && !detZen.open) detZen.open = true;
                const btnTool = esMinimalista
                    ? document.getElementById('btn-crop-extract-zen')
                    : document.getElementById('btn-crop-extract');
                if (btnTool) {
                    btnTool.classList.add('tour-spotlight-active');
                    posicionarMouseHintEnElemento(btnTool, "🖱️ Haz clic en Capturar Recorte");
                    btnTool.onclick = (e) => {
                        e.stopPropagation();
                        if (typeof toggleModoRecorteExtraccion === 'function' && !window.modoRecorteActivo) {
                            toggleModoRecorteExtraccion();
                        }
                        if (detZen) detZen.open = false;
                        subEtapaEdicionRecorte = 2;
                        renderizarPasoTour();
                    };
                }
            } else {
                quitarResaltadoTour();
                if (!window.modoRecorteActivo && typeof toggleModoRecorteExtraccion === 'function') {
                    toggleModoRecorteExtraccion();
                }
                setTimeoutTutorial(() => {
                    cargarDemoExtraccion(true, true);
                    posicionarMouseHintEnCoordenadas(195, 310, "Mantén clic izquierdo aquí (izquierda)", 'izquierdo');
                    const canvasRecorte = document.getElementById('lienzo-pdf');
                    if (canvasRecorte) {
                        const onMouseDownRecorte = () => {
                            if (window.tutorialActivo && PASOS_TOUR_GUI[window.tutorialPasoActual]?.id === 'paso_10n_capturar_recorte' && subEtapaEdicionRecorte === 2) {
                                posicionarMouseHintEnCoordenadas(585, 430, "Arrastra y suelta aquí (derecha/abajo)", 'izquierdo');
                            }
                        };
                        canvasRecorte.addEventListener('mousedown', onMouseDownRecorte, { once: true });
                    }
                }, 80);
            }

            window.onRecorteVisualTutorial = (dataUrl) => {
                simularCapturaDemo(siguiente, dataUrl);
            };

            const btnRecortar = document.getElementById('btn-tour-hacer-recorte');
            if (btnRecortar) {
                btnRecortar.onclick = () => {
                    simularCapturaDemo(siguiente);
                };
            }
        }
    },
    {
        id: "paso_10o_abrir_gestor",
        targetSelector: "#btn-gestor-extraccion, #btn-gestor-extraccion-zen, #btn-zen-summary-edicion",
        getTargets: () => {
            const targets = [];
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const edDetails = document.getElementById('zen-details-edicion-bar');
                const edSummary = document.getElementById('btn-zen-summary-edicion');
                if (subEtapaEdicionGestor === 0 && !edDetails?.open) {
                    if (edSummary) targets.push(edSummary);
                } else {
                    const gestorZen = document.getElementById('btn-gestor-extraccion-zen');
                    if (gestorZen) targets.push(gestorZen);
                    else if (edSummary) targets.push(edSummary);
                }
            } else {
                const gestorNormal = document.getElementById('btn-gestor-extraccion');
                if (gestorNormal) targets.push(gestorNormal);
            }
            return targets;
        },
        posicion: "adaptable-paso-1",
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista && subEtapaEdicionGestor === 0 && langIso === 'es') {
                return "📂 Paso 9.4: Herramientas de Edición (Gestor)";
            }
            return cfg.tituloAbrirGestor;
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (langIso === 'es') {
                if (esMinimalista && subEtapaEdicionGestor === 0) {
                    return "Para ver todo lo que hemos recopilado, abre las <b>'Herramientas de Edición'</b> iluminadas en azul.";
                }
                return "Ahora haz clic en el <b>'Gestor de Extracción'</b> iluminado en azul para abrir tu panel de recopilación.";
            }
            return cfg.instAbrirGestor;
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="margin-bottom:8px;">${cfg.detalleAbrirGestor}</div>
                <button id="btn-tour-abrir-gestor" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${cfg.btnAbrirGestor}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            if (window.modoRecorteActivo && typeof toggleModoRecorteExtraccion === 'function') {
                toggleModoRecorteExtraccion();
            }
            removerMouseHintPaso3();

            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const detZen = document.getElementById('zen-details-edicion-bar');

            if (!esMinimalista && subEtapaEdicionGestor === 0) {
                subEtapaEdicionGestor = 1;
            } else if (esMinimalista && detZen?.open && subEtapaEdicionGestor === 0) {
                subEtapaEdicionGestor = 1;
            }

            if (esMinimalista && subEtapaEdicionGestor === 0) {
                const edSummary = document.getElementById('btn-zen-summary-edicion') || document.querySelector('#zen-details-edicion-bar summary');
                if (edSummary) {
                    posicionarMouseHintEnElemento(edSummary, "🖱️ Abre las Herramientas de Edición");
                    targetCondicionalActivo = edSummary;
                    listenerCondicionalActivo = () => {
                        setTimeout(() => {
                            if (detZen) detZen.open = true;
                            subEtapaEdicionGestor = 1;
                            renderizarPasoTour();
                        }, 120);
                    };
                    edSummary.addEventListener('click', listenerCondicionalActivo, { once: true });
                }
                if (detZen) {
                    const onToggle = () => {
                        if (detZen.open && subEtapaEdicionGestor === 0) {
                            detZen.removeEventListener('toggle', onToggle);
                            subEtapaEdicionGestor = 1;
                            renderizarPasoTour();
                        }
                    };
                    detZen.addEventListener('toggle', onToggle);
                }
            } else if (esMinimalista && subEtapaEdicionGestor === 1) {
                if (detZen && !detZen.open) {
                    detZen.open = true;
                }
                const gestorZen = document.getElementById('btn-gestor-extraccion-zen');
                if (gestorZen) {
                    gestorZen.classList.add('tour-spotlight-active');
                    posicionarMouseHintEnElemento(gestorZen, "🖱️ Haz clic en Gestor de Extracción");
                }
            } else if (!esMinimalista) {
                const gestorNormal = document.getElementById('btn-gestor-extraccion');
                if (gestorNormal) {
                    posicionarMouseHintEnElemento(gestorNormal, "🖱️ Haz clic en Gestor de Extracción");
                }
            }

            let avanzado = false;
            let intervalCheckGestor = null;
            const abrirYContinuar = () => {
                if (avanzado) return;
                avanzado = true;
                if (intervalCheckGestor) {
                    clearInterval(intervalCheckGestor);
                    intervalCheckGestor = null;
                }
                removerMouseHintPaso3();
                if (detZen) detZen.open = false;
                siguiente();
            };

            const btnTourAbrir = document.getElementById('btn-tour-abrir-gestor');
            if (btnTourAbrir) {
                btnTourAbrir.onclick = () => {
                    if (typeof mostrarPanelSubrayados === 'function') {
                        mostrarPanelSubrayados();
                    }
                    abrirYContinuar();
                };
            }

            // Escuchar clics en ambos botones del gestor (normal y Zen)
            ['btn-gestor-extraccion', 'btn-gestor-extraccion-zen'].forEach(btnId => {
                const b = document.getElementById(btnId);
                if (b) {
                    b.addEventListener('click', () => {
                        setTimeout(abrirYContinuar, 80);
                    }, { once: true });
                }
            });

            // Interceptar llamada directa a mostrarPanelSubrayados para detección garantizada
            const origMostrarPanel = window.mostrarPanelSubrayados;
            window.mostrarPanelSubrayados = function (...args) {
                if (typeof origMostrarPanel === 'function') {
                    origMostrarPanel.apply(this, args);
                }
                setTimeout(abrirYContinuar, 80);
            };

            // Detección reactiva continua en caso de que se abra manualmente por atajo o clic
            intervalCheckGestor = setInterval(() => {
                const modal = document.getElementById('modal-subrayados');
                const panel = document.getElementById('panel-subrayados');
                const estaAbierto = (modal && (modal.style.display === 'block' || window.getComputedStyle(modal).display === 'block')) ||
                    (panel && (panel.style.right === '0px' || parseInt(window.getComputedStyle(panel).right) >= 0));
                if (estaAbierto) {
                    abrirYContinuar();
                }
            }, 100);
        }
    },
    {
        id: "paso_10p_explorar_gestor",
        targetSelector: "#panel-subrayados",
        posicion: "right-panel",
        sinSpotlightAnim: true,
        autoAvanzarTrasLectura: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return cfg.tituloGestor;
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return cfg.instGestor;
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="margin-bottom:10px;">${cfg.detalleGestor}</div>
                <button id="btn-tour-gestor-siguiente" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${cfg.btnGestorSiguiente}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.remove('tour-paso-lectura');
            document.body.classList.add('tour-gestor-abierto');
            if (typeof mostrarPanelSubrayados === 'function') {
                mostrarPanelSubrayados();
            }

            const refrescarTarjetasDemo = () => {
                const cont = document.getElementById('extracted-texts');
                if (cont) {
                    cont.innerHTML = '';
                    if (window.demoCapturasTutorial && window.demoCapturasTutorial.length > 0 && typeof renderizarTarjetaCaptura === 'function') {
                        window.demoCapturasTutorial.forEach(c => renderizarTarjetaCaptura(c, cont));
                    }
                    if (window.demoSubrayadosTutorial && typeof appendExtractedText === 'function') {
                        [...window.demoSubrayadosTutorial].reverse().forEach(s => appendExtractedText(s.texto, s.color, s.id, s.pagina));
                    }
                }
                if (typeof actualizarContadoresExtraccion === 'function') {
                    actualizarContadoresExtraccion((window.demoSubrayadosTutorial || []).length, (window.demoCapturasTutorial || []).length);
                }
            };

            refrescarTarjetasDemo();
            setTimeoutTutorial(refrescarTarjetasDemo, 120);

            const btnSig = document.getElementById('btn-tour-gestor-siguiente');
            if (btnSig) {
                btnSig.onclick = () => {
                    detenerAudioTutorial();
                    siguiente();
                };
            }
        }
    },
];
window.PASOS_HERR_EXTRACCION = PASOS_HERR_EXTRACCION;
