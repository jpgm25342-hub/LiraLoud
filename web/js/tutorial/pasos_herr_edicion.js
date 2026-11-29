// ============================================================================
// PASOS HERRAMIENTAS: TRADUCTOR Y SUBRAYADOR (10k-10m)
// ============================================================================

const PASOS_HERR_EDICION = [
    {
        id: "paso_10k_probar_traductor",
        targetSelector: "#visor-container",
        posicion: "top-right",
        sinSpotlightAnim: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-demo-titulo", cfg.tituloPaso2);
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-demo-instruccion", cfg.instPaso2);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="margin-bottom:8px;">${cfg.detallePaso2}</div>
                <button id="btn-tour-probar-traduccion" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${cfg.btnDemo}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.remove('tour-traductor-abierto');
            const detMain = document.getElementById('details-traduccion-main');
            if (detMain) detMain.open = false;
            const detZen = document.getElementById('zen-details-traduccion');
            if (detZen) detZen.open = false;
            const pMenu = document.getElementById('zen-panel-menu');
            if (pMenu && !window.tutorialActivo) {
                pMenu.classList.remove('zen-active');
                pMenu.style.display = 'none';
            }
            document.body.classList.remove('tour-ia-abierto');
            document.body.classList.add('tour-paso-lectura');

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;

            cargarDemoTraduccion();

            setTimeoutTutorial(() => {
                cargarDemoTraduccion();
                if (datosPagina && datosPagina.palabras && datosPagina.palabras[0]) {
                    const firstW = datosPagina.palabras[0];
                    const midX = (firstW.bbox[0] + firstW.bbox[2]) / 2;
                    const topY = firstW.bbox[1];
                    posicionarMouseHintEnCoordenadas(
                        midX,
                        topY,
                        cfg.badgeMouse,
                        'izquierdo'
                    );
                }
            }, 60);

            const btnProbar = document.getElementById('btn-tour-probar-traduccion');
            if (btnProbar) {
                btnProbar.onclick = () => {
                    detenerAudioTutorial();
                    removerMouseHintPaso3();
                    if (typeof reproducirSecuencia === 'function') {
                        reproducirSecuencia(0);
                    }
                };
            }

            let empezoLectura = false;
            let ticksLeyendo = 0;
            let ticksSilencio = 0;
            let completado = false;

            const isReproduciendo = () => {
                return (typeof leyendo !== 'undefined' && leyendo) ||
                    (typeof isPlayingPiper !== 'undefined' && isPlayingPiper) ||
                    (typeof window.palabraKaraoke !== 'undefined' && window.palabraKaraoke !== null);
            };

            const avanzarATrabajo9 = () => {
                configurarTraduccionTutorial(false);
                if (typeof window.limpiarSubtitulosTraduccion === 'function') {
                    window.limpiarSubtitulosTraduccion();
                }
                siguiente();
            };

            const finalizarDemoTraduccion = () => {
                if (completado) return;
                completado = true;
                if (intervalPasoTraductor) {
                    clearInterval(intervalPasoTraductor);
                    intervalPasoTraductor = null;
                }
                removerMouseHintPaso3();
                const bodyEl = document.getElementById('tour-card-body');
                if (bodyEl) {
                    const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                    if (speechBubble) {
                        speechBubble.innerHTML = `<div>${cfg.exito}</div>
                        <button id="btn-tour-trad-continuar" class="btn-tour-accion" style="margin-top:10px; width:100%; background:linear-gradient(135deg, #10b981, #059669); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer;">
                            Continuar a Extracción y Apuntes ➔
                        </button>`;
                        const btnCont = document.getElementById('btn-tour-trad-continuar');
                        if (btnCont) {
                            btnCont.onclick = avanzarATrabajo9;
                        }
                    }
                }
                const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                if (btnSig) {
                    btnSig.style.opacity = '1';
                    btnSig.style.pointerEvents = 'auto';
                }
                setTimeoutTutorial(() => {
                    if (window.tutorialActivo && PASOS_TOUR_GUI[window.tutorialPasoActual]?.id === 'paso_10k_probar_traductor') {
                        avanzarATrabajo9();
                    }
                }, 700);
            };

            if (intervalPasoTraductor) clearInterval(intervalPasoTraductor);
            intervalPasoTraductor = setInterval(() => {
                if (!window.tutorialActivo || PASOS_TOUR_GUI[window.tutorialPasoActual]?.id !== 'paso_10k_probar_traductor') {
                    clearInterval(intervalPasoTraductor);
                    intervalPasoTraductor = null;
                    return;
                }

                if (!isReproduciendo() && (!datosPagina || !datosPagina.oraciones || !datosPagina.oraciones[0])) {
                    cargarDemoTraduccion();
                }

                if (isReproduciendo()) {
                    if (!empezoLectura) {
                        empezoLectura = true;
                        detenerAudioTutorial();
                        removerMouseHintPaso3();
                    }
                    const bodyEl = document.getElementById('tour-card-body');
                    if (bodyEl) {
                        const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                        if (speechBubble) {
                            speechBubble.innerHTML = `<span style="color:#38bdf8; font-weight:bold;">🌐 ¡Traduciendo y Leyendo en Vivo!</span><br>📄 <b>Original:</b> <i>"${cfg.textoDoc}"</i><br>🔊 <b>Traducción:</b> <span style="color:#22c55e; font-weight:bold;">"${cfg.textoTraducido}"</span>`;
                        }
                    }
                    ticksLeyendo++;
                    ticksSilencio = 0;
                } else if (empezoLectura && ticksLeyendo >= 4) {
                    ticksSilencio++;
                    if (ticksSilencio >= 4 && !completado) {
                        finalizarDemoTraduccion();
                    }
                }
            }, 200);
        }
    },

    // ------------------------------------------------------------------------
    // FASE 5.5: EXTRACCIÓN (SUBRAYADOS Y RECORTES), GESTOR Y CUADERNO DE NOTAS
    // ------------------------------------------------------------------------
    {
        id: "paso_10l_subrayar_azul",
        targetSelector: "#btn-zen-summary-edicion, #group-highlight, #btn-highlight",
        getTargets: () => {
            const targets = [];
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const edDetails = document.getElementById('zen-details-edicion-bar');
                const edSummary = document.getElementById('btn-zen-summary-edicion');
                if (subEtapaEdicionAzul === 0 && !edDetails?.open) {
                    if (edSummary) targets.push(edSummary);
                } else if (subEtapaEdicionAzul <= 1) {
                    const cianSwatch = document.querySelector('.zen-color-swatch[data-color="#00FFFF"]');
                    if (cianSwatch) targets.push(cianSwatch);
                    else if (edSummary) targets.push(edSummary);
                }
            } else {
                const gh = document.getElementById('group-highlight');
                const bh = document.getElementById('btn-highlight');
                const cBtn = document.getElementById('color-dropdown-btn');
                if (subEtapaEdicionAzul === 0) {
                    if (cBtn) targets.push(cBtn);
                    else if (gh) targets.push(gh);
                } else if (subEtapaEdicionAzul === 1) {
                    const cianSwatch = document.querySelector('.color-option[data-color="#00FFFF"]');
                    if (cianSwatch) targets.push(cianSwatch);
                    else if (bh) targets.push(bh);
                }
            }
            return targets;
        },
        posicion: "adaptable-paso-1",
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return cfg.tituloSubrayadoAzul;
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            if (langIso === 'es') {
                if (subEtapaEdicionAzul === 0) {
                    return "¡Muy bien! Ahora veamos las herramientas de estudio. La primera función que probaremos es el marcatextos; empezaremos marcando primero la oración de color azul. Para eso, abre el botón de <b>'Herramientas de Edición'</b> iluminado en azul.";
                }
                if (subEtapaEdicionAzul === 1) {
                    return "Ahora selecciona el color <b>Azul</b> en la paleta.";
                }
                return "Ahora arrastra el cursor sobre la primera oración para subrayarla.";
            }
            return cfg.instSubrayadoAzul;
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="margin-bottom:8px;">${cfg.detalleSubrayadoAzul}</div>
                <button id="btn-tour-subrayar-azul" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #0284c7, #06b6d4); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${cfg.btnSubrayarAzul}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.remove('tour-traductor-abierto');
            document.body.classList.remove('tour-ia-abierto');
            document.body.classList.add('tour-paso-lectura');

            activarMocksTutorialExtraccion();
            demoSubrayadoAzulHecho = false;
            demoSubrayadoRosaHecho = false;
            window.demoSubrayadosTutorial = [];
            window.demoCapturasTutorial = [];

            cargarDemoExtraccion(false, false);

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const detZen = document.getElementById('zen-details-edicion-bar');

            if (esMinimalista && detZen?.open && subEtapaEdicionAzul === 0) {
                subEtapaEdicionAzul = 1;
            }

            if (subEtapaEdicionAzul === 0) {
                const paletteBtn = esMinimalista
                    ? (document.getElementById('btn-zen-summary-edicion') || document.querySelector('#zen-details-edicion-bar summary'))
                    : (document.getElementById('color-dropdown-btn') || document.getElementById('group-highlight'));
                if (paletteBtn) {
                    posicionarMouseHintEnElemento(paletteBtn, "🖱️ Abre las Herramientas de Edición");
                }
                if (esMinimalista) {
                    const avanzarEdicionAzul = () => {
                        if (subEtapaEdicionAzul !== 0) return;
                        if (detZen) detZen.removeEventListener('toggle', onToggle);
                        if (paletteBtn) paletteBtn.removeEventListener('click', onClickSummary);
                        setTimeout(() => {
                            if (subEtapaEdicionAzul !== 0) return;
                            if (detZen) detZen.open = true;
                            subEtapaEdicionAzul = 1;
                            renderizarPasoTour();
                        }, 80);
                    };
                    const onToggle = () => {
                        if (detZen && detZen.open) avanzarEdicionAzul();
                    };
                    const onClickSummary = () => avanzarEdicionAzul();
                    if (detZen) detZen.addEventListener('toggle', onToggle);
                    if (paletteBtn) paletteBtn.addEventListener('click', onClickSummary, { once: true });
                } else {
                    const cBtn = document.getElementById('color-dropdown-btn') || document.getElementById('group-highlight');
                    if (cBtn) {
                        targetCondicionalActivo = cBtn;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaEdicionAzul = 1;
                                renderizarPasoTour();
                            }, 120);
                        };
                        cBtn.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                }
            } else if (subEtapaEdicionAzul === 1) {
                if (esMinimalista && detZen && !detZen.open) detZen.open = true;
                const cianSwatch = esMinimalista
                    ? document.querySelector('.zen-color-swatch[data-color="#00FFFF"]')
                    : document.querySelector('.color-option[data-color="#00FFFF"]');
                if (cianSwatch) {
                    cianSwatch.classList.add('tour-spotlight-active');
                    posicionarMouseHintEnElemento(cianSwatch, "🖱️ Selecciona el color Azul");
                    cianSwatch.addEventListener('click', () => {
                        if (subEtapaEdicionAzul < 2) {
                            subEtapaEdicionAzul = 2;
                            renderizarPasoTour();
                        }
                    }, { once: true });
                }
            } else {
                quitarResaltadoTour();
                if (datosPagina && datosPagina.oraciones && datosPagina.oraciones[0]) {
                    const or1 = datosPagina.oraciones[0];
                    const midX = (or1.rects[0][0] + or1.rects[0][2]) / 2;
                    const topY = or1.rects[0][1];
                    posicionarMouseHintEnCoordenadas(midX, topY, cfg.badgeMouseAzul, 'izquierdo');
                }
            }

            // Escuchar cuando el usuario elija el color azul en la paleta
            window.onColorSubrayadorCambiado = (colorHex) => {
                if (colorHex === '#00FFFF' && subEtapaEdicionAzul < 2) {
                    subEtapaEdicionAzul = 2;
                    renderizarPasoTour();
                }
            };

            // Escuchar el arrastre real completado con mouseup sobre la oración
            window.onTrazoSubrayadoTutorial = (fullText, colorHex, coordList) => {
                removerMouseHintPaso3();
                simularSubrayadoDemo('azul', siguiente);
            };

            const btnAzul = document.getElementById('btn-tour-subrayar-azul');
            if (btnAzul) {
                btnAzul.onclick = () => {
                    removerMouseHintPaso3();
                    simularSubrayadoDemo('azul', siguiente);
                };
            }
        }
    },
    {
        id: "paso_10m_subrayar_rosa",
        targetSelector: "#btn-zen-summary-edicion, #color-dropdown-btn, #group-highlight",
        getTargets: () => {
            const targets = [];
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const edDetails = document.getElementById('zen-details-edicion-bar');
                const edSummary = document.getElementById('btn-zen-summary-edicion');
                if (subEtapaEdicionRosa === 0 && !edDetails?.open) {
                    if (edSummary) targets.push(edSummary);
                } else if (subEtapaEdicionRosa <= 1) {
                    const rosaSwatch = document.querySelector('.zen-color-swatch[data-color="#FF00FF"]');
                    if (rosaSwatch) targets.push(rosaSwatch);
                    else if (edSummary) targets.push(edSummary);
                }
            } else {
                const cBtn = document.getElementById('color-dropdown-btn');
                const gh = document.getElementById('group-highlight');
                if (subEtapaEdicionRosa === 0) {
                    if (cBtn) targets.push(cBtn);
                    else if (gh) targets.push(gh);
                } else if (subEtapaEdicionRosa === 1) {
                    const rosaSwatch = document.querySelector('.color-option[data-color="#FF00FF"]');
                    if (rosaSwatch) targets.push(rosaSwatch);
                    else if (cBtn) targets.push(cBtn);
                }
            }
            return targets;
        },
        posicion: "adaptable-paso-1",
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return cfg.tituloSubrayadoRosa;
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            if (langIso === 'es') {
                if (subEtapaEdicionRosa === 0) {
                    return "Ahora marquemos con el color rosa. Abre de nuevo las <b>'Herramientas de Edición'</b> iluminadas en azul.";
                }
                if (subEtapaEdicionRosa === 1) {
                    return "Selecciona el color <b>Rosa</b> en la paleta.";
                }
                return "Ahora subraya la segunda oración del documento.";
            }
            return cfg.instSubrayadoRosa;
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="margin-bottom:8px;">${cfg.detalleSubrayadoRosa}</div>
                <button id="btn-tour-subrayar-rosa" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #ec4899, #d946ef); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${cfg.btnSubrayarRosa}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-paso-lectura');
            cargarDemoExtraccion(true, false);

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const detZen = document.getElementById('zen-details-edicion-bar');

            if (esMinimalista && detZen?.open && subEtapaEdicionRosa === 0) {
                subEtapaEdicionRosa = 1;
            }

            if (subEtapaEdicionRosa === 0) {
                const paletteBtn = esMinimalista
                    ? (document.getElementById('btn-zen-summary-edicion') || document.querySelector('#zen-details-edicion-bar summary'))
                    : (document.getElementById('color-dropdown-btn') || document.getElementById('group-highlight'));
                if (paletteBtn) {
                    posicionarMouseHintEnElemento(paletteBtn, "🖱️ Abre las Herramientas de Edición");
                }
                if (esMinimalista) {
                    const avanzarEdicionRosa = () => {
                        if (subEtapaEdicionRosa !== 0) return;
                        if (detZen) detZen.removeEventListener('toggle', onToggle);
                        if (paletteBtn) paletteBtn.removeEventListener('click', onClickSummary);
                        setTimeout(() => {
                            if (subEtapaEdicionRosa !== 0) return;
                            if (detZen) detZen.open = true;
                            subEtapaEdicionRosa = 1;
                            renderizarPasoTour();
                        }, 80);
                    };
                    const onToggle = () => {
                        if (detZen && detZen.open) avanzarEdicionRosa();
                    };
                    const onClickSummary = () => avanzarEdicionRosa();
                    if (detZen) detZen.addEventListener('toggle', onToggle);
                    if (paletteBtn) paletteBtn.addEventListener('click', onClickSummary, { once: true });
                } else {
                    const cBtn = document.getElementById('color-dropdown-btn') || document.getElementById('group-highlight');
                    if (cBtn) {
                        targetCondicionalActivo = cBtn;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaEdicionRosa = 1;
                                renderizarPasoTour();
                            }, 120);
                        };
                        cBtn.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                }
            } else if (subEtapaEdicionRosa === 1) {
                if (esMinimalista && detZen && !detZen.open) detZen.open = true;
                const rosaSwatch = esMinimalista
                    ? document.querySelector('.zen-color-swatch[data-color="#FF00FF"]')
                    : document.querySelector('.color-option[data-color="#FF00FF"]');
                if (rosaSwatch) {
                    rosaSwatch.classList.add('tour-spotlight-active');
                    posicionarMouseHintEnElemento(rosaSwatch, "🖱️ Selecciona el color Rosa");
                    rosaSwatch.addEventListener('click', () => {
                        if (subEtapaEdicionRosa < 2) {
                            subEtapaEdicionRosa = 2;
                            renderizarPasoTour();
                        }
                    }, { once: true });
                }
            } else {
                quitarResaltadoTour();
                if (datosPagina && datosPagina.oraciones && datosPagina.oraciones[1]) {
                    const or2 = datosPagina.oraciones[1];
                    const midX = (or2.rects[0][0] + or2.rects[0][2]) / 2;
                    const topY = or2.rects[0][1];
                    posicionarMouseHintEnCoordenadas(midX, topY, cfg.badgeMouseRosa, 'izquierdo');
                }
            }

            // Escuchar cuando el usuario elija Rosa en la paleta
            window.onColorSubrayadorCambiado = (colorHex) => {
                if (colorHex === '#FF00FF' && subEtapaEdicionRosa < 2) {
                    subEtapaEdicionRosa = 2;
                    renderizarPasoTour();
                }
            };

            // Escuchar el arrastre real completado con mouseup sobre la oración 2
            window.onTrazoSubrayadoTutorial = (fullText, colorHex, coordList) => {
                removerMouseHintPaso3();
                simularSubrayadoDemo('rosa', siguiente);
            };

            const btnRosa = document.getElementById('btn-tour-subrayar-rosa');
            if (btnRosa) {
                btnRosa.onclick = () => {
                    removerMouseHintPaso3();
                    simularSubrayadoDemo('rosa', siguiente);
                };
            }
        }
    },
];
window.PASOS_HERR_EDICION = PASOS_HERR_EDICION;
