// ============================================================================
// PASOS LECTURA: DESACTIVAR ABREVIATURAS (8b-8c)
// ============================================================================

const PASOS_LECTURA_DICCIONARIO_EXT = [
    {
        id: "paso_8b_desactivar_abreviatura",
        getTargets: () => {
            if (subEtapaPaso8b === 0) {
                const esMinimalista = document.body.classList.contains('modo-minimalista');
                if (esMinimalista) {
                    if (subEtapaZenDicc === 0) {
                        const btnZenMenu = document.getElementById('btn-zen-menu');
                        return btnZenMenu ? [btnZenMenu] : [];
                    } else {
                        const btnZenDicc = document.getElementById('btn-zen-dicc') ||
                                           document.querySelector('#zen-panel-menu button[onclick*="abrirDiccionario"]');
                        return btnZenDicc ? [btnZenDicc] : [];
                    }
                }
                const btn = document.getElementById('btn-dicc');
                return btn ? [btn] : [];
            } else if (subEtapaPaso8b === 1) {
                const langIso = detectarIdiomaTutorialActivo();
                const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
                const filas = Array.from(document.querySelectorAll('#tabla-terminos .fila-termino'));
                const filaTarget = filas.find(f => {
                    const s = f.querySelector('.col-sigla')?.textContent?.trim() || '';
                    return s.toLowerCase() === cfg.siglaEjemplo.toLowerCase();
                }) || filas[0];
                const chk = filaTarget ? filaTarget.querySelector('.switch-individual') : null;
                if (chk && filaTarget) return [chk, filaTarget];
                return chk ? [chk] : (filaTarget ? [filaTarget] : []);
            } else {
                const btnCerrar = document.querySelector('#modal-diccionario .btn-cerrar-x');
                return btnCerrar ? [btnCerrar] : [];
            }
        },
        posicion: "right-panel",
        getTitulo: () => {
            if (subEtapaPaso8b === 0) {
                return getTourText("tour-paso5-4-titulo-a", "🔕 Paso 5.4: Abrir Diccionario para Desactivar");
            }
            if (subEtapaPaso8b === 1) {
                return getTourText("tour-paso5-4-titulo-b", "🔕 Paso 5.4: Desactivar Abreviatura sin Borrarla");
            }
            return getTourText("tour-paso5-4-titulo-c", "✅ ¡Abreviatura Pausada! Cierra el Panel");
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            if (subEtapaPaso8b === 0) {
                const esMinimalista = document.body.classList.contains('modo-minimalista');
                if (esMinimalista) {
                    if (subEtapaZenDicc === 0) {
                        return getTourText("tour-paso5-5-instruccion-zen0", `Si en algún documento prefieres que una sigla se lea tal como está escrita sin borrarla de tu lista, abre el <b>Menú (☰)</b>.`);
                    }
                    return getTourText("tour-paso5-5-instruccion-zen1", `Ahora pulsa en <b>'Abreviaturas'</b>.`);
                }
                return getTourText("tour-paso5-5-instruccion-a", `Si en algún documento prefieres que una sigla se lea tal como está escrita sin borrarla de tu lista, abre de nuevo <b>'Abreviaturas'</b>.`);
            }
            if (subEtapaPaso8b === 1) {
                return getTourText("tour-paso5-5-instruccion-b", `Desmarca la casilla que dice <code>${cfg.siglaEjemplo}</code>.`, cfg);
            }
            return getTourText("tour-paso5-5-instruccion-c", `¡Listo! Haz clic en la <b>'✕'</b> (iluminada en azul) para cerrar y comprobar el cambio.`);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            if (subEtapaPaso8b === 2) {
                const textoParcial = cfg.texto
                    .replace(new RegExp(`\\b${cfg.siglaExtra}\\b`, 'g'), cfg.significadoExtra);
                return `<div style="line-height:1.45;">
                    <b>🔄 Nuevo Estado de Conversión:</b><br>
                    ✅ <b>${cfg.siglaExtra}:</b> Activa (se leerá <i>"${cfg.significadoExtra}"</i>)<br>
                    ⏸️ <b>${cfg.siglaEjemplo}:</b> Desactivada (se leerá literal <i>"${cfg.siglaEjemplo}"</i>)<br>
                    🔊 <b>La voz leerá:</b> <span style="color:#38bdf8; font-weight:600;">"${textoParcial}"</span>
                </div>`;
            }
            return getTourText("tour-paso5-5-detalle", "💡 <i>Puedes activar o desactivar palabras individuales o bloques enteros con un clic según el libro que estés leyendo.</i>");
        },
        accionCondicional: (siguiente) => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            const modalDicc = document.getElementById('modal-diccionario');

            if (subEtapaPaso8b === 0) {
                if (modalDicc && modalDicc.style.display === 'flex') {
                    subEtapaPaso8b = 1;
                    renderizarPasoTour();
                    return;
                }
                const esMinimalista = document.body.classList.contains('modo-minimalista');
                if (esMinimalista) {
                    const panelMenu = document.getElementById('zen-panel-menu');
                    if (subEtapaZenDicc === 1 && panelMenu) {
                        panelMenu.classList.add('zen-active');
                        panelMenu.style.display = 'flex';
                        document.body.classList.add('tour-activo-zen-menu');
                    } else {
                        document.body.classList.remove('tour-activo-zen-menu');
                    }

                    if (subEtapaZenDicc === 0) {
                        const btnZenMenu = document.getElementById('btn-zen-menu');
                        if (btnZenMenu) {
                            targetCondicionalActivo = btnZenMenu;
                            listenerCondicionalActivo = () => {
                                setTimeout(() => {
                                    subEtapaZenDicc = 1;
                                    renderizarPasoTour();
                                }, 180);
                            };
                            btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                        }
                    } else {
                        const btnZenDicc = document.getElementById('btn-zen-dicc') ||
                                           document.querySelector('#zen-panel-menu button[onclick*="abrirDiccionario"]');
                        if (btnZenDicc) {
                            targetCondicionalActivo = btnZenDicc;
                            listenerCondicionalActivo = () => {
                                document.body.classList.remove('tour-activo-zen-menu');
                                setTimeout(() => {
                                    subEtapaPaso8b = 1;
                                    renderizarPasoTour();
                                }, 300);
                            };
                            btnZenDicc.addEventListener('click', listenerCondicionalActivo, { once: true });
                        }
                    }
                } else {
                    const btn = document.getElementById('btn-dicc');
                    if (btn) {
                        targetCondicionalActivo = btn;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaPaso8b = 1;
                                renderizarPasoTour();
                            }, 300);
                        };
                        btn.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                }
            } else if (subEtapaPaso8b === 1) {
                if (modalDicc && modalDicc.style.display !== 'flex') {
                    if (typeof abrirDiccionario === 'function') abrirDiccionario();
                    else modalDicc.style.display = 'flex';
                }
                // Asegurar que la abreviatura de prueba esté inicialmente presente y marcada para que el usuario la desactive
                asegurarEstadoDiccionarioTutorial(true, false);

                // Re-aplicar el resaltado azul (.tour-spotlight-active) a la checkbox y fila tras renderizarTerminos()
                const filas = Array.from(document.querySelectorAll('#tabla-terminos .fila-termino'));
                const filaTarget = filas.find(f => {
                    const s = f.querySelector('.col-sigla')?.textContent?.trim() || '';
                    return s.toLowerCase() === cfg.siglaEjemplo.toLowerCase();
                }) || filas[0];
                const chk = filaTarget ? filaTarget.querySelector('.switch-individual') : null;
                if (filaTarget) {
                    filaTarget.classList.add('tour-spotlight-active');
                    if (chk) chk.classList.add('tour-spotlight-active');
                }

                let completado = false;
                const confirmarDesactivacionYAvanzar = () => {
                    if (completado) return;
                    completado = true;
                    if (intervalPaso5) {
                        clearInterval(intervalPaso5);
                        intervalPaso5 = null;
                    }
                    // Forzar estado OFF exacto y quitar resaltado del switch inmediatamente para que se vea apagado (gris)
                    if (chk) {
                        chk.checked = false;
                        chk.classList.remove('tour-spotlight-active');
                    }
                    if (filaTarget) {
                        filaTarget.classList.remove('tour-spotlight-active');
                        filaTarget.style.opacity = '0.5';
                    }
                    asegurarEstadoDiccionarioTutorial(false, false);
                    setTimeout(() => {
                        subEtapaPaso8b = 2;
                        renderizarPasoTour();
                    }, 120);
                };

                if (chk) {
                    targetCondicionalActivo = chk;
                    listenerCondicionalActivo = () => {
                        confirmarDesactivacionYAvanzar();
                    };
                    chk.addEventListener('change', listenerCondicionalActivo, { once: true });
                }

                // Si el usuario cierra directamente el diccionario con la '✕' sin haber desmarcado la casilla, la máquina la desactiva automáticamente
                const btnCerrarDirecto = document.querySelector('#modal-diccionario .btn-cerrar-x');
                if (btnCerrarDirecto) {
                    btnCerrarDirecto.addEventListener('click', () => {
                        if (!completado && subEtapaPaso8b === 1 && window.tutorialActivo && PASOS_TOUR_GUI[window.tutorialPasoActual]?.id === 'paso_8b_desactivar_abreviatura') {
                            completado = true;
                            if (intervalPaso5) {
                                clearInterval(intervalPaso5);
                                intervalPaso5 = null;
                            }
                            asegurarEstadoDiccionarioTutorial(false, false);
                            setTimeout(() => siguiente(), 250);
                        }
                    }, { once: true });
                }

                if (intervalPaso5) clearInterval(intervalPaso5);
                intervalPaso5 = setInterval(() => {
                    if (!window.tutorialActivo || PASOS_TOUR_GUI[window.tutorialPasoActual]?.id !== 'paso_8b_desactivar_abreviatura' || subEtapaPaso8b !== 1) {
                        clearInterval(intervalPaso5);
                        intervalPaso5 = null;
                        return;
                    }
                    const chkActual = Array.from(document.querySelectorAll('#tabla-terminos .fila-termino')).find(f => {
                        const s = f.querySelector('.col-sigla')?.textContent?.trim() || '';
                        return s.toLowerCase() === cfg.siglaEjemplo.toLowerCase();
                    })?.querySelector('.switch-individual');
                    const termObj = dbDiccionario?.[seccionActual]?.terms?.[cfg.siglaEjemplo];
                    if (!completado && ((chkActual && !chkActual.checked) || (termObj && termObj.on === false))) {
                        confirmarDesactivacionYAvanzar();
                    }
                }, 100);
            } else {
                // La máquina asegura automáticamente que la abreviatura esté desactivada en esta etapa
                asegurarEstadoDiccionarioTutorial(false, false);
                const btnCerrar = document.querySelector('#modal-diccionario .btn-cerrar-x');
                let yaAvanzo = false;
                const avanzarPaso = () => {
                    if (yaAvanzo) return;
                    yaAvanzo = true;
                    asegurarEstadoDiccionarioTutorial(false, false);
                    const mDicc = document.getElementById('modal-diccionario');
                    if (mDicc) mDicc.style.display = 'none';
                    setTimeout(() => siguiente(), 100);
                };
                if (btnCerrar) {
                    targetCondicionalActivo = btnCerrar;
                    listenerCondicionalActivo = avanzarPaso;
                    btnCerrar.addEventListener('click', listenerCondicionalActivo, { once: true });
                }
                if (modalDicc && modalDicc.style.display === 'none') {
                    avanzarPaso();
                } else if (modalDicc) {
                    const onOverlayClick = (e) => {
                        if (e.target === modalDicc) {
                            setTimeout(avanzarPaso, 50);
                        }
                    };
                    modalDicc.addEventListener('click', onOverlayClick, { once: true });
                }
            }
        }
    },
    {
        id: "paso_8c_comprobar_desactivado",
        targetSelector: "#visor-container",
        posicion: "top-right",
        sinSpotlightAnim: true,
        getTitulo: () => getTourText("tour-paso5-5-titulo", "🔊 Paso 5.5: Comprobar Lectura con Abreviatura Desactivada"),
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            return getTourText("tour-paso5-5-instruccion", `Haz clic en el texto una vez más para comprobar que <code>${cfg.siglaEjemplo}</code> vuelve a leerse como sigla, mientras que <code>${cfg.siglaExtra}</code> sigue pronunciándose completa.`, cfg);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            const textoParcial = cfg.texto.replace(new RegExp(`\\b${cfg.siglaExtra}\\b`, 'g'), cfg.significadoExtra);
            return `<div style="line-height:1.45;">
                📄 <b>En PDF:</b> <i>"${cfg.texto}"</i><br>
                🔊 <b>Voz ahora:</b> <span style="color:#38bdf8; font-weight:600;">"${textoParcial}"</span>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            const modalDicc = document.getElementById('modal-diccionario');
            if (modalDicc) modalDicc.style.display = 'none';
            document.body.classList.add('tour-paso-lectura');

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;

            // La máquina asegura automáticamente en dbDiccionario que siglaExtra está ON y siglaEjemplo está OFF
            asegurarEstadoDiccionarioTutorial(false, false);

            cargarDemoAbreviaturas();
            configurarOracionDemoAbreviaturas(false);

            setTimeoutTutorial(() => {
                configurarOracionDemoAbreviaturas(false);

                // Posicionar ratón animado en la primera palabra del documento
                if (datosPagina && datosPagina.palabras && datosPagina.palabras[0]) {
                    const firstW = datosPagina.palabras[0];
                    const midX = (firstW.bbox[0] + firstW.bbox[2]) / 2;
                    const topY = firstW.bbox[1];
                    posicionarMouseHintEnCoordenadas(
                        midX,
                        topY,
                        getTourText("tour-paso5-6-badge-mouse", "🖱️ Clic aquí para comprobar sin la abreviatura"),
                        'izquierdo'
                    );
                }
            }, 60);

            let empezoLectura = false;
            let ticksLeyendo = 0;
            let ticksSilencio = 0;
            let completado = false;

            const isReproduciendo = () => {
                return (typeof leyendo !== 'undefined' && leyendo) ||
                       (typeof isPlayingPiper !== 'undefined' && isPlayingPiper) ||
                       (typeof window.palabraKaraoke !== 'undefined' && window.palabraKaraoke !== null);
            };

            if (intervalPaso5) clearInterval(intervalPaso5);
            intervalPaso5 = setInterval(() => {
                if (!window.tutorialActivo || PASOS_TOUR_GUI[window.tutorialPasoActual]?.id !== 'paso_8c_comprobar_desactivado') {
                    clearInterval(intervalPaso5);
                    intervalPaso5 = null;
                    return;
                }

                // Blindaje: si algo sobrescribió datosPagina.oraciones mientras esperábamos el clic, restaurar al instante
                if (!isReproduciendo() && (!datosPagina || !datosPagina.oraciones || !datosPagina.oraciones[0])) {
                    cargarDemoAbreviaturas();
                    configurarOracionDemoAbreviaturas(false);
                }

                if (isReproduciendo()) {
                    if (!empezoLectura) {
                        empezoLectura = true;
                        removerMouseHintPaso3();
                        const bodyEl = document.getElementById('tour-card-body');
                        if (bodyEl) {
                            const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                            if (speechBubble) {
                                speechBubble.innerHTML = `<span style="color:#38bdf8; font-weight:bold;">🎙️ ¡Comprobando lectura!</span><br>✅ <b>${cfg.siglaExtra}</b> ➔ <i>"${cfg.significadoExtra}"</i><br>⏸️ <b>${cfg.siglaEjemplo}</b> ➔ se lee tal cual: <i>"${cfg.siglaEjemplo}"</i>`;
                            }
                        }
                    }
                    ticksLeyendo++;
                    ticksSilencio = 0;
                } else if (empezoLectura && ticksLeyendo >= 3) {
                    ticksSilencio++;
                    if (ticksSilencio >= 3 && !completado) {
                        completado = true;
                        clearInterval(intervalPaso5);
                        intervalPaso5 = null;
                        removerMouseHintPaso3();
                        setTimeout(() => siguiente(), 500);
                    }
                }
            }, 200);
        }
    },
];
window.PASOS_LECTURA_DICCIONARIO_EXT = PASOS_LECTURA_DICCIONARIO_EXT;
