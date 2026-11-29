// ============================================================================
// PASOS LECTURA: LÍMITES Y EXCLUSIÓN (4a-4c)
// ============================================================================

const PASOS_LECTURA_LIMITES = [
    // ------------------------------------------------------------------------
    // FASE 2: LÍMITES Y EXCLUSIÓN DE TEXTO (PASO 4)
    // ------------------------------------------------------------------------
    {
        id: "paso_4a_limites_columnas",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (subEtapaPaso4a === 0) {
                if (esMinimalista) {
                    if (subEtapaZenLimites === 0) {
                        const btnZenMenu = document.getElementById('btn-zen-menu');
                        return btnZenMenu ? [btnZenMenu] : [];
                    } else if (subEtapaZenLimites === 1) {
                        const pMenu = document.getElementById('zen-panel-menu');
                        if (pMenu && pMenu.style.display !== 'block') {
                            pMenu.style.display = 'block';
                            pMenu.classList.add('zen-active');
                        }
                        const summaryLimites = document.getElementById('btn-zen-summary-limites') ||
                                               document.querySelector('#zen-details-limites summary') ||
                                               document.getElementById('zen-details-limites');
                        return summaryLimites ? [summaryLimites] : [];
                    } else {
                        const dLim = document.getElementById('zen-details-limites');
                        if (dLim) dLim.open = true;
                        const btnZenPlus = document.getElementById('btn-agregar-corte-v') ||
                                           document.querySelector('#zen-limites-container button:first-of-type') ||
                                           document.querySelector('#box-limites-toolbar button:first-of-type');
                        return btnZenPlus ? [btnZenPlus] : [];
                    }
                }
                const btn = document.getElementById('btn-agregar-corte-v') ||
                            document.querySelector('#box-limites-toolbar button:first-of-type') ||
                            document.getElementById('box-limites-toolbar');
                return btn ? [btn] : [];
            }
            const visor = document.getElementById('visor-container') || document.getElementById('lienzo-pdf');
            return visor ? [visor] : [];
        },
        posicion: "adaptable-paso-1",
        sinSpotlightAnim: () => subEtapaPaso4a > 0,
        getTitulo: () => {
            if (subEtapaPaso4a === 1) return getTourText("tour-paso4a-sub2-titulo", "↔️ Paso 4.1: Ajustar Corte entre Columna 1 y 2");
            if (subEtapaPaso4a === 2) return aplicarAtajoEnTexto(getTourText("tour-paso4a-sub3-titulo", "⌨️ Paso 4.1: Atajo de Teclado (Ctrl + Espacio)"));
            if (subEtapaPaso4a === 3) return getTourText("tour-paso4a-sub4-titulo", "↔️ Paso 4.1: Ajustar Corte entre Columna 2 y 3");
            if (subEtapaPaso4a === 4) return getTourText("tour-paso4a-sub5-titulo", "🔎 Paso 4.1: Comprueba el Orden de Lectura");
            return getTourText("tour-paso4a-titulo", "📐 Paso 4.1: Límites en Columnas (Cortes Verticales)");
        },
        getInstruccion: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (subEtapaPaso4a === 0) {
                if (esMinimalista) {
                    if (subEtapaZenLimites === 0) {
                        return getTourText("tour-paso4a-zen-menu", "Cuando un PDF tiene <b>varias columnas</b>, LiraLoud intenta detectarlas automáticamente; sin embargo, si necesitas ajustar o modificar esos límites manualmente para evitar que se mezclen los renglones, puedes usar los <b>Límites de Columnas</b>.<br><br>👉 Haz clic en el botón de <b>Menú</b> (☰) en tu barra flotante para desplegar las herramientas.");
                    } else if (subEtapaZenLimites === 1) {
                        return getTourText("tour-paso4a-zen-details", "👉 Ahora haz clic en el icono de <b>Límites</b> para abrir las opciones de columnas.");
                    } else {
                        return getTourText("tour-paso4a-zen-plus", "👉 Por último, haz clic en el botón <b>'+'</b> de Límites para añadir tu primer corte vertical.");
                    }
                }
                return getTourText("tour-paso4a-sub1", "Cuando un PDF tiene <b>varias columnas</b>, LiraLoud intenta detectarlas automáticamente; pero si necesitas ajustar o modificar esos límites manualmente para evitar que se mezclen los renglones, puedes usar los <b>Límites de Columnas</b>.<br><br>👉 Haz clic en el botón <b>'+'</b> de Límites para añadir tu primer corte vertical.");
            }
            if (subEtapaPaso4a === 1) return getTourText("tour-paso4a-sub2", "Para acomodar los cortes verticales, mantén presionado el clic sobre la línea roja y <b>arrástrala hacia la izquierda</b>, entre la <b>Columna 1</b> y la <b>Columna 2</b>.");
            if (subEtapaPaso4a === 2) return aplicarAtajoEnTexto(getTourText("tour-paso4a-sub3", "Ahora aprovecha los comandos para establecer los límites: pulsa <b>Ctrl + Espacio</b> en tu teclado para añadir el corte para la <b>tercera columna</b>."));
            if (subEtapaPaso4a === 3) return getTourText("tour-paso4a-sub4", "Arrastra la nueva línea roja para colocarla entre la <b>Columna 2</b> y la <b>Columna 3</b>.");
            if (subEtapaPaso4a === 4) return getTourText("tour-paso4a-sub5", "¡Bien! Es hora de corroborar que realizaste correctamente los cortes. Haz clic en cualquier palabra de la <b>Columna 1</b> y comprueba que la lectura avanza <b>columna por columna</b> y no salta al siguiente párrafo de la fila contigua.");
            return getTourText("tour-paso4a-sub1", "Hemos completado la sección de lectura. Ahora veamos cómo interactuar con documentos que cuentan con varias columnas. Para evitar que se solape la lectura, es necesario establecer los límites de cada columna.<br><br>👉 Haz clic en el botón <b>'+'</b> de Límites para añadir tu primer corte vertical.");
        },
        getDetalleExtra: () => {
            if (subEtapaPaso4a === 1) return getTourText("tour-paso4a-sub2-det", "💡 <i>Coloca la línea en el espacio divisorio blanco entre ambas columnas (alrededor de 275px).</i>");
            if (subEtapaPaso4a === 2) return getTourText("tour-paso4a-sub3-det", "💡 <i>¡Los atajos te permiten añadir límites de inmediato sin mover el cursor a la barra!</i>");
            if (subEtapaPaso4a === 3) return getTourText("tour-paso4a-sub4-det", "💡 <i>Colócala en el espacio blanco divisorio (alrededor de 525px).</i>");
            if (subEtapaPaso4a === 4) return getTourText("tour-paso4a-sub5-det", "💡 <i>Al terminar la Columna 1, la voz debe continuar arriba en la Columna 2 y luego en la 3, sin mezclar renglones contiguos.</i>");
            return getTourText("tour-paso4a-detalle", "• <b>Líneas Rojas (Cortes Verticales):</b> Permiten leer cada columna de arriba a abajo en orden natural.<br>💡 <i>Puedes mover cualquier línea manteniendo el clic presionado y arrastrando.</i>");
        },
        accionCondicional: (siguiente) => {
            // Solo reiniciar demo y cortes al entrar al paso; en re-renders de sub-etapas se conservan las líneas rojas
            if (subEtapaPaso4a === 0) {
                cargarDemoPaso4Limites('columnas');
            }

            // Zona objetivo visible sobre el lienzo (banda verde) según la sub-etapa
            if (subEtapaPaso4a === 1) {
                window.tutorialGuiaCorteV = { min: 245, max: 305, centro: 275, texto: '⬇ Suelta la línea aquí' };
            } else if (subEtapaPaso4a === 3) {
                window.tutorialGuiaCorteV = { min: 490, max: 560, centro: 525, texto: '⬇ Suelta la línea aquí' };
            } else {
                window.tutorialGuiaCorteV = null;
            }
            if (typeof dibujar === 'function') dibujar();
            window.scrollTo({ top: 0, behavior: 'smooth' });

            const esMinimalista = document.body.classList.contains('modo-minimalista');

            if (subEtapaPaso4a === 0) {
                document.body.classList.remove('tour-paso-lectura');
            } else {
                document.body.classList.add('tour-paso-lectura');
            }

            const onPrimerCorte = () => {
                if (subEtapaPaso4a === 0) {
                    if (esMinimalista) {
                        const dLim = document.getElementById('zen-details-limites');
                        if (dLim) dLim.open = false;
                        if (typeof toggleZenMenu === 'function') toggleZenMenu(true);
                        document.body.classList.remove('tour-activo-zen-menu');
                    }
                    cortesV = [390];
                    inicializarLimitesH();
                    dibujar();
                    document.body.classList.add('tour-paso-lectura');
                    subEtapaPaso4a = 1;
                    renderizarPasoTour();
                    setTimeout(() => {
                        posicionarMouseHintEnCoordenadas(390, 220, getTourText("tour-paso4a-badge-arrastrar-izq", "↔️ Arrastra hacia la izquierda"), "izquierdo");
                    }, 120);
                }
            };

            const getCorteVX = (c) => (typeof c === 'object' && c !== null ? Number(c.x) : Number(c));

            const onSegundoCorte = () => {
                if (subEtapaPaso4a === 2) {
                    removerKeyboardHint();
                    const x0Val = cortesV.length > 0 ? getCorteVX(cortesV[0]) : NaN;
                    const primerX = (!isNaN(x0Val) && x0Val < 380) ? cortesV[0] : 275;
                    cortesV = [primerX, 420];
                    inicializarLimitesH();
                    dibujar();
                    document.body.classList.add('tour-paso-lectura');
                    subEtapaPaso4a = 3;
                    renderizarPasoTour();
                    setTimeout(() => {
                        posicionarMouseHintEnCoordenadas(420, 220, getTourText("tour-paso4a-badge-arrastrar-der", "↔️ Arrastra hacia la derecha"), "izquierdo");
                    }, 120);
                }
            };

            if (esMinimalista && subEtapaPaso4a === 0) {
                document.body.classList.add('tour-activo-zen-menu');
                if (subEtapaZenLimites === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    if (btnZenMenu) {
                        targetCondicionalActivo = btnZenMenu;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaZenLimites = 1;
                                renderizarPasoTour();
                            }, 180);
                        };
                        btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                } else if (subEtapaZenLimites === 1) {
                    const summaryLim = document.getElementById('btn-zen-summary-limites') || document.querySelector('#zen-details-limites summary');
                    const detailsLim = document.getElementById('zen-details-limites');
                    if (summaryLim) {
                        targetCondicionalActivo = summaryLim;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaZenLimites = 2;
                                renderizarPasoTour();
                            }, 180);
                        };
                        summaryLim.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                    if (detailsLim) {
                        detailsLim.addEventListener('toggle', () => {
                            if (detailsLim.open && subEtapaZenLimites === 1) {
                                subEtapaZenLimites = 2;
                                renderizarPasoTour();
                            }
                        }, { once: true });
                    }
                } else if (subEtapaZenLimites === 2) {
                    const btnZenPlus = document.getElementById('btn-agregar-corte-v') || document.querySelector('#zen-limites-container button:first-of-type');
                    if (btnZenPlus) {
                        targetCondicionalActivo = btnZenPlus;
                        listenerCondicionalActivo = () => {
                            onPrimerCorte();
                        };
                        btnZenPlus.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                }
            } else if (!esMinimalista && subEtapaPaso4a === 0) {
                const btnMas = document.getElementById('btn-agregar-corte-v') || document.querySelector('#box-limites-toolbar button:first-of-type');
                if (btnMas) {
                    targetCondicionalActivo = btnMas;
                    listenerCondicionalActivo = () => {
                        onPrimerCorte();
                    };
                    btnMas.addEventListener('click', listenerCondicionalActivo, { once: true });
                }
            }

            listenerKeydownPaso4 = (e) => {
                // Usa EXACTAMENTE el atajo configurado por el usuario para "Añadir límite"
                const isAtajoCorte = comboDesdeEvento(e) === obtenerAtajoAgregarLimite();
                if (isAtajoCorte) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (subEtapaPaso4a === 0) onPrimerCorte();
                    else if (subEtapaPaso4a === 2) onSegundoCorte();
                }
            };
            document.addEventListener('keydown', listenerKeydownPaso4, true);

            if (subEtapaPaso4a === 1) {
                setTimeout(() => {
                    const x0 = cortesV.length > 0 ? getCorteVX(cortesV[0]) : 390;
                    posicionarMouseHintEnCoordenadas(!isNaN(x0) ? x0 : 390, 220, getTourText("tour-paso4a-badge-arrastrar-izq", "↔️ Arrastra hacia la izquierda"), "izquierdo");
                }, 120);
            } else if (subEtapaPaso4a === 2) {
                setTimeout(() => {
                    posicionarKeyboardHint(390, 220, getTourText("tour-paso4a-badge-teclado", "⌨️ Pulsa el atajo (o clic aquí)"), () => onSegundoCorte());
                }, 120);
            } else if (subEtapaPaso4a === 3) {
                setTimeout(() => {
                    const x1 = cortesV.length > 1 ? getCorteVX(cortesV[1]) : 420;
                    posicionarMouseHintEnCoordenadas(!isNaN(x1) ? x1 : 420, 220, getTourText("tour-paso4a-badge-arrastrar-der", "↔️ Arrastra hacia la derecha"), "izquierdo");
                }, 120);
            } else if (subEtapaPaso4a === 4) {
                const primeraPalCol1 = (datosPagina && datosPagina.oraciones && datosPagina.oraciones[0] && datosPagina.oraciones[0].palabras && datosPagina.oraciones[0].palabras[0])
                    ? datosPagina.oraciones[0].palabras[0]
                    : null;
                const hintX = primeraPalCol1 ? Math.round((primeraPalCol1.bbox[0] + primeraPalCol1.bbox[2]) / 2) : 65;
                const hintY = primeraPalCol1 ? primeraPalCol1.bbox[1] : 114;
                setTimeout(() => {
                    posicionarMouseHintEnCoordenadas(hintX, hintY, getTourText("tour-paso4a-badge-leer-col1", "🖱️ Clic aquí para leer"), "izquierdo");
                }, 120);
            }

            let exitoAvanzado4a = false;
            let lecturaIniciada4a = false;
            let verificacionTerminada4a = false;
            if (intervalPaso4) clearInterval(intervalPaso4);
            intervalPaso4 = setInterval(() => {
                if (window.tutorialPasoActual !== 3) {
                    if (intervalPaso4) { clearInterval(intervalPaso4); intervalPaso4 = null; }
                    removerMouseHintPaso3();
                    removerKeyboardHint();
                    return;
                }

                if (subEtapaPaso4a === 4) {
                    const leyendoAhora = (typeof leyendo !== 'undefined' && leyendo) ||
                                         (typeof isPlayingPiper !== 'undefined' && isPlayingPiper) ||
                                         (typeof window.palabraKaraoke !== 'undefined' && window.palabraKaraoke !== null);
                    if (leyendoAhora) {
                        if (!lecturaIniciada4a) {
                            lecturaIniciada4a = true;
                            removerMouseHintPaso3();
                        }
                    } else if (lecturaIniciada4a && !verificacionTerminada4a) {
                        verificacionTerminada4a = true;
                        if (intervalPaso4) { clearInterval(intervalPaso4); intervalPaso4 = null; }
                        const bodyEl = document.getElementById('tour-card-body');
                        if (bodyEl) {
                            const bubble = bodyEl.querySelector('.tutorial-speech-bubble');
                            if (bubble) bubble.innerHTML = getTourText("tour-paso4a-verificado", "✅ <b>¡Comprobado!</b> La lectura fue de columna en columna. Avanzando a los límites horizontales...");
                        }
                        setTimeout(() => {
                            if (window.tutorialActivo && window.tutorialPasoActual === 3) {
                                siguiente();
                            }
                        }, 1200);
                    }
                    return;
                }

                if (subEtapaPaso4a === 1) {
                    const x0 = cortesV.length > 0 ? getCorteVX(cortesV[0]) : NaN;
                    if (!isNaN(x0) && x0 >= 240 && x0 <= 310) {
                        removerMouseHintPaso3();
                        subEtapaPaso4a = 2;
                        renderizarPasoTour();
                        posicionarKeyboardHint(390, 220, getTourText("tour-paso4a-badge-teclado", "⌨️ Pulsa el atajo (o clic aquí)"), () => onSegundoCorte());
                        const bodyEl = document.getElementById('tour-card-body');
                        if (bodyEl) {
                            const bubble = bodyEl.querySelector('.tutorial-speech-bubble');
                            if (bubble) bubble.innerHTML = `🎉 <b>¡Columna 1 delimitada!</b> Ahora pulsa <b>${atajoLegibleAgregarLimite()}</b> para añadir la tercera columna.`;
                        }
                    }
                } else if (subEtapaPaso4a === 3) {
                    const tieneSegundoEnPosicion = cortesV.some(c => {
                        const cx = getCorteVX(c);
                        return !isNaN(cx) && cx >= 490 && cx <= 560;
                    });
                    if (tieneSegundoEnPosicion && !exitoAvanzado4a) {
                        exitoAvanzado4a = true;
                        removerMouseHintPaso3();
                        removerKeyboardHint();
                        // Quitar la guía verde para no confundir con las siguientes instrucciones
                        window.tutorialGuiaCorteV = null;
                        if (typeof dibujar === 'function') dibujar();
                        if (intervalPaso4) { clearInterval(intervalPaso4); intervalPaso4 = null; }
                        const bodyEl = document.getElementById('tour-card-body');
                        if (bodyEl) {
                            const bubble = bodyEl.querySelector('.tutorial-speech-bubble');
                            if (bubble) bubble.innerHTML = getTourText("tour-paso4a-exito2", "🎉 <b>¡Excelente maquetación de 3 columnas!</b><br><br><i>Ahora comprobemos que la lectura va de columna en columna...</i>");
                        }
                        const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                        if (btnSig) {
                            btnSig.style.opacity = '1';
                            btnSig.style.pointerEvents = 'auto';
                        }
                        setTimeout(() => {
                            if (window.tutorialActivo && window.tutorialPasoActual === 3) {
                                subEtapaPaso4a = 4;
                                renderizarPasoTour();
                            }
                        }, 1400);
                    }
                }
            }, 180);
        }
    },
    {
        id: "paso_4b_limites_horizontales",
        getTargets: () => {
            const visor = document.getElementById('visor-container') || document.getElementById('lienzo-pdf');
            return visor ? [visor] : [];
        },
        posicion: "adaptable-paso-1",
        sinSpotlightAnim: true,
        getTitulo: () => getTourText("tour-paso4b-titulo", "↕️ Paso 4.2: Límites Horizontales (Omitir Encabezados)"),
        getInstruccion: () => getTourText("tour-paso4b-instruccion", "Ahora pasemos a los cortes horizontales, muy útiles cuando tenemos encabezados o pies de página repetitivos que no queremos leer.<br><br>👉 Mantén presionado <b>Shift + Clic izquierdo</b> mientras desplazas la línea azul superior debajo del encabezado, y luego sube la línea azul inferior por encima del pie de página."),
        getDetalleExtra: () => getTourText("tour-paso4b-detalle", "💡 <i>Con <b>Shift + arrastrar</b> desplazas toda la fila de límites horizontales al mismo tiempo.</i>"),
        accionCondicional: (siguiente) => {
            cargarDemoPaso4Limites('horizontales');
            window.tutorialGuiaCorteV = null;
            window.tutorialGuiaLimiteH = { min: 58, max: 82, centro: 70, texto: '⬇ Baja las líneas azules hasta aquí (Shift + arrastrar)' };
            if (typeof dibujar === 'function') dibujar();
            document.body.classList.add('tour-paso-lectura');

            setTimeout(() => {
                posicionarMouseHintEnCoordenadas(390, 12, getTourText("tour-paso4b-badge-arrastrar-abajo", "↕️ Shift + Arrastra hacia abajo"), "izquierdo");
            }, 120);

            let yaCompletado4b = false;
            if (intervalPaso4) clearInterval(intervalPaso4);
            intervalPaso4 = setInterval(() => {
                if (window.tutorialPasoActual !== 4) {
                    if (intervalPaso4) { clearInterval(intervalPaso4); intervalPaso4 = null; }
                    window.tutorialGuiaLimiteH = null;
                    removerMouseHintPaso3();
                    return;
                }
                if (yaCompletado4b) return;

                const topLimit0 = limitesH && limitesH["0"] ? limitesH["0"][0] : 0;
                const topLimit1 = limitesH && limitesH["1"] ? limitesH["1"][0] : 0;
                const topLimit2 = limitesH && limitesH["2"] ? limitesH["2"][0] : 0;

                if (topLimit0 >= 58 && topLimit1 >= 58 && topLimit2 >= 58) {
                    yaCompletado4b = true;
                    window.tutorialGuiaLimiteH = null;
                    if (typeof dibujar === 'function') dibujar();
                    removerMouseHintPaso3();
                    if (intervalPaso4) { clearInterval(intervalPaso4); intervalPaso4 = null; }
                    const bodyEl = document.getElementById('tour-card-body');
                    if (bodyEl) {
                        const bubble = bodyEl.querySelector('.tutorial-speech-bubble');
                        if (bubble) bubble.innerHTML = getTourText("tour-paso4b-exito", "🎉 <b>¡Límites horizontales colocados con éxito!</b> El encabezado ya no se leerá. Avanzando al paso de exclusión con Alt + Clic...");
                    }
                    const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                    if (btnSig) {
                        btnSig.style.opacity = '1';
                        btnSig.style.pointerEvents = 'auto';
                    }
                    setTimeout(() => {
                        if (window.tutorialActivo && window.tutorialPasoActual === 4) {
                            siguiente();
                        }
                    }, 1200);
                }
            }, 180);
        }
    },
    {
        id: "paso_4c_excluir_texto",
        targetSelector: "#visor-container",
        posicion: "adaptable-paso-1",
        sinSpotlightAnim: true,
        getTitulo: () => getTourText("tour-paso4c-titulo", "🚫 Paso 4.3: Excluir Texto con Alt + Clic (Censura)"),
        getInstruccion: () => getTourText("tour-paso4c-instruccion", "¡Buen trabajo! Ahora excluyamos texto que no queramos que pase por el lector.<br><br>👉 Mantén presionada la tecla <b>Alt</b> y arrastra el clic izquierdo sobre ese anuncio para crear una zona de exclusión."),
        getDetalleExtra: () => getTourText("tour-paso4c-detalle", "💡 <i>Aparecerá un recuadro rayado que la voz omitirá por completo durante la lectura.</i>"),
        accionCondicional: (siguiente) => {
            cargarDemoPaso4Limites('excluir');
            window.tutorialGuiaCorteV = null;
            window.tutorialGuiaLimiteH = null;
            window.tutorialGuiaZonaExcluida = { x0: 536, y0: 428, x1: 762, y1: 527, texto: '⬇ Alt + Clic y arrastra aquí' };
            if (typeof dibujar === 'function') dibujar();
            document.body.classList.add('tour-paso-lectura');

            setTimeout(() => {
                posicionarMouseHintEnCoordenadas(545, 435, getTourText("tour-paso4c-badge-excluir", "Alt + Clic y arrastra"), "izquierdo");
            }, 120);

            let yaCompletado4c = false;
            if (intervalPaso4) clearInterval(intervalPaso4);
            intervalPaso4 = setInterval(() => {
                if (window.tutorialPasoActual !== 5) {
                    if (intervalPaso4) { clearInterval(intervalPaso4); intervalPaso4 = null; }
                    window.tutorialGuiaZonaExcluida = null;
                    removerMouseHintPaso3();
                    return;
                }
                if (yaCompletado4c) return;

                if (Array.isArray(zonasExcluidas) && zonasExcluidas.length > 0) {
                    // Verificar que el recuadro creado cubra razonablemente la zona del anuncio (538, 430, 760, 525)
                    const cubreAnuncio = zonasExcluidas.some(z => {
                        if (!z || z.length < 4) return false;
                        const zx0 = Math.min(z[0], z[2]), zx1 = Math.max(z[0], z[2]);
                        const zy0 = Math.min(z[1], z[3]), zy1 = Math.max(z[1], z[3]);
                        // Intersección con el centro del anuncio (x: 560..730, y: 445..510)
                        const overlapX = Math.max(0, Math.min(zx1, 760) - Math.max(zx0, 538));
                        const overlapY = Math.max(0, Math.min(zy1, 525) - Math.max(zy0, 430));
                        return overlapX >= 90 && overlapY >= 40;
                    });
                    if (cubreAnuncio) {
                        yaCompletado4c = true;
                        window.tutorialGuiaZonaExcluida = null;
                        if (typeof dibujar === 'function') dibujar();
                        removerMouseHintPaso3();
                        if (intervalPaso4) { clearInterval(intervalPaso4); intervalPaso4 = null; }
                        const bodyEl = document.getElementById('tour-card-body');
                        if (bodyEl) {
                            const bubble = bodyEl.querySelector('.tutorial-speech-bubble');
                            if (bubble) bubble.innerHTML = getTourText("tour-paso4c-exito", "🎉 <b>¡Excelente! Has creado una zona de exclusión sobre el anuncio.</b> Avanzando al Paso 5 (Abreviaturas)...");
                        }
                        const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                        if (btnSig) {
                            btnSig.style.opacity = '1';
                            btnSig.style.pointerEvents = 'auto';
                        }
                        setTimeout(() => {
                            if (window.tutorialActivo && window.tutorialPasoActual === 5) {
                                siguiente();
                            }
                        }, 1200);
                    }
                }
            }, 200);
        }
    },
];
window.PASOS_LECTURA_LIMITES = PASOS_LECTURA_LIMITES;
