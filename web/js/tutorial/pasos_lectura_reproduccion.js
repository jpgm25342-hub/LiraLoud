// ============================================================================
// PASOS LECTURA: LEER Y PAUSAR (3)
// ============================================================================

const PASOS_LECTURA_REPRODUCCION = [
    {
        id: "paso_3_leer_y_pausar",
        targetSelector: "#visor-container",
        getTargets: () => {
            if (subEtapaPaso3 === 2) {
                const esMinimalista = document.body.classList.contains('modo-minimalista');
                if (esMinimalista) {
                    const pMenu = document.getElementById('zen-panel-menu');
                    const menuAbierto = pMenu && (pMenu.classList.contains('zen-active') || pMenu.style.display === 'block');
                    if (!menuAbierto) {
                        const btnZenMenu = document.getElementById('btn-zen-menu');
                        return btnZenMenu ? [btnZenMenu] : [];
                    }
                    const detFiltros = document.getElementById('zen-details-filtros');
                    if (detFiltros && !detFiltros.open) {
                        const sumFiltros = detFiltros.querySelector('summary');
                        return sumFiltros ? [sumFiltros] : [detFiltros];
                    }
                    const popup = detFiltros ? detFiltros.querySelector('.zen-dropdown-popup') : null;
                    const cont = document.getElementById('zen-filtros-container');
                    return (popup || cont) ? [popup || cont] : [];
                }
                const filaFiltros = document.querySelector('.fila-filtros');
                return filaFiltros ? [filaFiltros] : [];
            }
            const visor = document.getElementById('visor-container');
            return visor ? [visor] : [];
        },
        posicion: "adaptable-paso-1",
        sinSpotlightAnim: () => subEtapaPaso3 < 2,
        autoAvanzarTrasLectura: () => {
            if (subEtapaPaso3 !== 2) return false;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (!esMinimalista) return true;
            return Boolean(document.getElementById('zen-details-filtros')?.open);
        },
        getTitulo: () => {
            if (subEtapaPaso3 === 2) {
                return getTourText("tour-paso3-sub3-titulo", "🔎 Paso 3.3: Filtros y Comportamiento de Lectura");
            }
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = CALIBRACION_POR_IDIOMA[langIso] || CALIBRACION_POR_IDIOMA.es;
            return subEtapaPaso3 === 1
                ? getTourText("tour-paso3-sub2-titulo", "🎯 Paso 3.2: Leer desde un Punto Fijo")
                : getTourText("tour-paso3-titulo", "📖 Paso 3.1: Lectura Punto a Punto");
        },
        getInstruccion: () => {
            if (subEtapaPaso3 === 2) {
                const esMinimalista = document.body.classList.contains('modo-minimalista');
                if (esMinimalista) {
                    const pMenu = document.getElementById('zen-panel-menu');
                    const menuAbierto = pMenu && (pMenu.classList.contains('zen-active') || pMenu.style.display === 'block');
                    if (!menuAbierto) {
                        return getTourText("tour-paso3-filtros-zen-menu", "Antes de continuar, veamos los <b>Filtros de Lectura</b> (enlaces, paréntesis y superíndices). Haz clic en el <b>Menú (☰)</b> iluminado en azul.");
                    }
                    const detFiltros = document.getElementById('zen-details-filtros');
                    if (detFiltros && !detFiltros.open) {
                        return getTourText("tour-paso3-filtros-zen-abrir", "Ahora haz clic en el icono de <b>Filtros</b> iluminado en azul.");
                    }
                }
                return getTourText("tour-paso3-filtros-inst", "Las primeras casillas marcadas arriba (<b>No Links</b>, <b>No paréntesis (...)</b>, <b>No corchetes [...]</b>, etc.) sirven para omitir esos elementos durante la lectura.<br><br>Las dos casillas inferiores controlan cómo avanza la lectura: <b>Auto-avance</b> (pasa de página automáticamente al terminar) y <b>Seguir texto</b> (desplaza la vista siguiendo las palabras).");
            }
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = CALIBRACION_POR_IDIOMA[langIso] || CALIBRACION_POR_IDIOMA.es;
            return subEtapaPaso3 === 1
                ? cfg.instruccionSalto
                : getTourText("tour-paso3-sub1-instruccion", "Para comprobar la lectura, puedes leer de punto a punto utilizando el <b>clic izquierdo</b> de tu ratón. Haz clic izquierdo sobre el texto para probar la función.");
        },
        getDetalleExtra: () => {
            if (subEtapaPaso3 === 2) {
                return getTourText("tour-paso3-filtros-det", "💡 <i>Marca lo que quieras que la voz omita (por ejemplo, citas entre paréntesis o notas al pie) y pulsa <b>'Siguiente ➔'</b> cuando estés listo.</i>");
            }
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = CALIBRACION_POR_IDIOMA[langIso] || CALIBRACION_POR_IDIOMA.es;
            return subEtapaPaso3 === 1
                ? cfg.saltoExito
                : getTourText("tour-paso3-sub1-detalle", "💡 <i>Al hacer clic izquierdo en cualquier palabra, LiraLoud activa la guía de lectura punto a punto y sincroniza el karaoke en tiempo real.</i>");
        },
        accionCondicional: (siguiente) => {
            if (subEtapaPaso3 === 2) {
                removerMouseHintPaso3();
                document.body.classList.remove('tour-paso-lectura');
                const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                if (btnSig) {
                    btnSig.style.opacity = '1';
                    btnSig.style.pointerEvents = 'auto';
                }
                const esMinimalista = document.body.classList.contains('modo-minimalista');
                if (esMinimalista) {
                    document.body.classList.add('tour-activo-zen-menu');
                    const pMenu = document.getElementById('zen-panel-menu');
                    const menuAbierto = pMenu && (pMenu.classList.contains('zen-active') || pMenu.style.display === 'block');
                    if (!menuAbierto) {
                        const btnZenMenu = document.getElementById('btn-zen-menu');
                        if (btnZenMenu) {
                            targetCondicionalActivo = btnZenMenu;
                            listenerCondicionalActivo = () => setTimeout(() => renderizarPasoTour(), 180);
                            btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                        }
                    } else {
                        const detFiltros = document.getElementById('zen-details-filtros');
                        if (detFiltros && !detFiltros.open) {
                            const onToggleFiltros = () => {
                                if (detFiltros.open) {
                                    detFiltros.removeEventListener('toggle', onToggleFiltros);
                                    setTimeout(() => renderizarPasoTour(), 100);
                                }
                            };
                            detFiltros.addEventListener('toggle', onToggleFiltros);
                        }
                    }
                }
                return;
            }
            // Siempre cargamos la hoja de calibración en el idioma activo
            cargarTextoDemoEnVisor();

            // Despejar oscurecimiento sobre el visor
            document.body.classList.add('tour-paso-lectura');

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = CALIBRACION_POR_IDIOMA[langIso] || CALIBRACION_POR_IDIOMA.es;

            // NO reiniciar subEtapaPaso3 si ya estábamos en 1 o 2 (garantizar que se mantiene en 3.2)
            if (subEtapaPaso3 !== 1 && subEtapaPaso3 !== 2) {
                subEtapaPaso3 = 0;
            }
            let lecturaActivaDetectada = false;
            let yaAvanzado = false;
            let tiempoLecturaSub0 = 0;
            let tiempoLecturaSub1 = 0;
            let saltoClickLeerPulsado = false;
            let saltoLecturaIniciada = false;

            window.tutorialBloquearEspacio = false;

            const onResizeMouseHint = () => {
                if (!window.tutorialActivo || !PASOS_TOUR_GUI[window.tutorialPasoActual] || PASOS_TOUR_GUI[window.tutorialPasoActual].id !== 'paso_3_leer_y_pausar') {
                    removerMouseHintPaso3();
                    return;
                }
                const isReading = (typeof leyendo !== 'undefined' && leyendo) ||
                                  (typeof isPlayingPiper !== 'undefined' && isPlayingPiper) ||
                                  (typeof window.palabraKaraoke !== 'undefined' && window.palabraKaraoke !== null);
                if (isReading) {
                    removerMouseHintPaso3();
                    return;
                }
                if (subEtapaPaso3 === 0 && !lecturaActivaDetectada) {
                    posicionarMouseHintPaso3(cfg.palabraInicio, cfg.badgeInicio, 'izquierdo');
                } else if (subEtapaPaso3 === 1 && !saltoClickLeerPulsado) {
                    const menuCtx = document.getElementById('menu-contextual');
                    const menuAbierto = menuCtx && menuCtx.style.display === 'block';
                    if (!menuAbierto) {
                        posicionarMouseHintPaso3(cfg.palabraSalto, cfg.badgeSalto, 'derecho');
                    }
                }
            };

            listenerResizePaso3 = onResizeMouseHint;
            window.addEventListener('resize', listenerResizePaso3);

            if (timeoutMouseHintPaso3) clearTimeout(timeoutMouseHintPaso3);
            timeoutMouseHintPaso3 = setTimeoutTutorial(() => {
                if (subEtapaPaso3 === 1) {
                    const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                    if (btnSig) {
                        btnSig.style.opacity = '0.35';
                        btnSig.style.pointerEvents = 'none';
                    }
                    const menuCtx = document.getElementById('menu-contextual');
                    const menuAbierto = menuCtx && menuCtx.style.display === 'block';
                    if (!menuAbierto && !saltoClickLeerPulsado) {
                        posicionarMouseHintPaso3(cfg.palabraSalto, cfg.badgeSalto, 'derecho');
                    }
                } else {
                    onResizeMouseHint();
                }
            }, 180);

            const removerSpotlightLeer = () => {
                const btnLeer = document.getElementById('opcion-leer');
                if (btnLeer) btnLeer.classList.remove('tour-spotlight-active');
            };

            const onUserInteractionWhileReading = () => {
                const isReading = (typeof leyendo !== 'undefined' && leyendo) ||
                                  (typeof isPlayingPiper !== 'undefined' && isPlayingPiper) ||
                                  (typeof window.palabraKaraoke !== 'undefined' && window.palabraKaraoke !== null);
                if (isReading) {
                    removerMouseHintPaso3();
                }
            };
            listenerMouseMovePaso3 = onUserInteractionWhileReading;
            document.addEventListener('mousemove', listenerMouseMovePaso3, { passive: true });

            const avanzarPasoSeguro = () => {
                if (yaAvanzado) return;
                yaAvanzado = true;
                window.tutorialBloquearEspacio = false;
                if (intervalPaso3) { clearInterval(intervalPaso3); intervalPaso3 = null; }
                if (timer5sPaso3) { clearInterval(timer5sPaso3); timer5sPaso3 = null; }
                removerMouseHintPaso3();
                removerSpotlightLeer();
                document.body.classList.remove('tour-paso-lectura');
                window.removeEventListener('resize', onResizeMouseHint);
                document.removeEventListener('contextmenu', onContextMenuPaso3);
                document.removeEventListener('click', onDocClickPaso3, true);
                document.removeEventListener('mousemove', onUserInteractionWhileReading);
                const canvasEl = document.getElementById('lienzo-pdf');
                if (canvasEl) canvasEl.removeEventListener('click', onCanvasClickSub0);

                if (typeof window.currentReadingSession === 'undefined') window.currentReadingSession = 0;
                window.currentReadingSession++;
                if (typeof detenerLectura === 'function') detenerLectura(true);
                if (typeof leyendo !== 'undefined') leyendo = false;
                if (typeof isPlayingPiper !== 'undefined') isPlayingPiper = false;
                if (window.speechSynthesis) window.speechSynthesis.cancel();
                window.palabraKaraoke = null;

                const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                if (btnSig) {
                    btnSig.style.opacity = '1';
                    btnSig.style.pointerEvents = 'auto';
                }

                siguiente();
            };

            const activarSaltoExitoso = () => {
                saltoClickLeerPulsado = true;
                window.tutorialBloquearEspacio = false;
                removerMouseHintPaso3();
                removerSpotlightLeer();

                // Desbloquear botón Siguiente por si el usuario desea avanzar
                const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                if (btnSig) {
                    btnSig.style.opacity = '1';
                    btnSig.style.pointerEvents = 'auto';
                }

                const bodyEl = document.getElementById('tour-card-body');
                if (bodyEl) {
                    const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                    if (speechBubble) {
                        speechBubble.innerHTML = cfg.saltoExito;
                    }
                }
            };

            const pasarASubEtapaSalto = () => {
                if (subEtapaPaso3 !== 0) return;
                subEtapaPaso3 = 1;
                saltoClickLeerPulsado = false;
                saltoLecturaIniciada = false;

                // Reset de tokens de sesión para invalidar cualquier cola vieja
                if (typeof window.currentReadingSession === 'undefined') window.currentReadingSession = 0;
                window.currentReadingSession++;
                window.tutorialBloquearEspacio = true; // Bloquea reanudaciones espurias por teclado

                // DETENCIÓN TOTAL Y DEFINITIVA DE LA LECTURA PREVIA
                if (typeof detenerLectura === 'function') detenerLectura(true);
                if (typeof leyendo !== 'undefined') leyendo = false;
                if (typeof isPlayingPiper !== 'undefined') isPlayingPiper = false;
                if (window.speechSynthesis) window.speechSynthesis.cancel();
                window.palabraKaraoke = null;

                // Bloquear el avance con "Siguiente" para obligar a realizar el clic derecho en el punto fijo
                const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                if (btnSig) {
                    btnSig.style.opacity = '0.35';
                    btnSig.style.pointerEvents = 'none';
                }

                // Actualizar la tarjeta al Paso 3.2
                const titleEl = document.getElementById('tour-card-title');
                if (titleEl) {
                    const titSub2 = getTourText("tour-paso3-sub2-titulo", "Paso 3.2: Leer desde un Punto Fijo");
                    if (typeof window._renderizarTituloTour === 'function') {
                        window._renderizarTituloTour(titleEl, titSub2, 'objetivo');
                    } else {
                        titleEl.innerText = titSub2;
                    }
                }

                const bodyEl = document.getElementById('tour-card-body');
                if (bodyEl) {
                    const instDiv = bodyEl.children[0];
                    if (instDiv) {
                        instDiv.innerHTML = cfg.instruccionSalto;
                    }
                    const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                    if (speechBubble) {
                        speechBubble.innerHTML = cfg.saltoExito;
                    }
                }

                // Posicionar el ratón apuntando a la palabra objetivo con CLIC DERECHO
                if (timeoutMouseHintPaso3) clearTimeout(timeoutMouseHintPaso3);
                timeoutMouseHintPaso3 = setTimeoutTutorial(() => {
                    posicionarMouseHintPaso3(cfg.palabraSalto, cfg.badgeSalto, 'derecho');
                }, 120);

                // Narrar por voz las instrucciones del Paso 3.2
                narrarPasoTutorial(cfg.instruccionSalto);
            };

            const finalizarLecturaPaso3YAvanzar = () => {
                if (yaAvanzado) return;
                yaAvanzado = true;
                subEtapaPaso3 = 2;
                if (intervalPaso3) { clearInterval(intervalPaso3); intervalPaso3 = null; }
                window.tutorialBloquearEspacio = false;
                removerMouseHintPaso3();
                removerSpotlightLeer();

                // Asegurar detención total del audio
                if (typeof window.currentReadingSession === 'undefined') window.currentReadingSession = 0;
                window.currentReadingSession++;
                if (typeof detenerLectura === 'function') detenerLectura(true);
                if (typeof leyendo !== 'undefined') leyendo = false;
                if (typeof isPlayingPiper !== 'undefined') isPlayingPiper = false;
                if (window.speechSynthesis) window.speechSynthesis.cancel();
                window.palabraKaraoke = null;

                // Restaurar y habilitar botón siguiente
                const btnSig = (document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente'));
                if (btnSig) {
                    btnSig.style.opacity = '1';
                    btnSig.style.pointerEvents = 'auto';
                }

                const bodyEl = document.getElementById('tour-card-body');
                if (bodyEl) {
                    const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                    if (speechBubble) {
                        speechBubble.innerHTML = getTourText(
                            "tour-paso3-fin-lectura",
                            "🎉 <b>¡Lectura completada!</b> Ahora revisemos los Filtros de lectura..."
                        );
                    }
                }

                // Pasar a subEtapa 2 (Filtros) en lugar de saltar directo al Paso 4
                setTimeout(() => {
                    if (window.tutorialActivo && window.tutorialPasoActual === 2) {
                        yaAvanzado = false;
                        document.removeEventListener('contextmenu', onContextMenuPaso3);
                        document.removeEventListener('click', onDocClickPaso3, true);
                        document.removeEventListener('mousemove', onUserInteractionWhileReading);
                        window.removeEventListener('resize', onResizeMouseHint);
                        renderizarPasoTour();
                    }
                }, 700);
            };

            // Escuchar clic en canvas para ocultar ratón solo si hizo clic sobre una palabra válida en Paso 3.1
            const onCanvasClickSub0 = (e) => {
                if (subEtapaPaso3 !== 0) return;
                const canvas = document.getElementById('lienzo-pdf');
                if (!canvas || !datosPagina || !datosPagina.palabras) return;
                const r = canvas.getBoundingClientRect();
                const pdfX = (e.clientX - r.left) * ((datosPagina.ancho_pagina_pdf || 800) / r.width);
                const pdfY = (e.clientY - r.top) * ((datosPagina.alto_pagina_pdf || 1100) / r.height);
                const sobrePalabra = datosPagina.palabras.some(p => p.bbox && pdfX >= (p.bbox[0] - 8) && pdfX <= (p.bbox[2] + 8) && pdfY >= (p.bbox[1] - 8) && pdfY <= (p.bbox[3] + 8));
                if (!sobrePalabra) return;

                removerMouseHintPaso3();
                if (!lecturaActivaDetectada) {
                    lecturaActivaDetectada = true;
                    const bodyEl = document.getElementById('tour-card-body');
                    if (bodyEl) {
                        const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                        if (speechBubble) {
                            speechBubble.innerHTML = `<span style="color:#38bdf8; font-weight:bold;">🎙️ ¡Excelente!</span> ${getTourText("tour-paso3-escuchando", "Escuchando la lectura punto a punto con karaoke sincronizado...")}`;
                        }
                    }
                }
            };
            const canvasEl = document.getElementById('lienzo-pdf');
            if (canvasEl) {
                canvasEl.addEventListener('click', onCanvasClickSub0);
            }

            const isReproduciendoActual = () => {
                return (typeof leyendo !== 'undefined' && leyendo) ||
                       (typeof isPlayingPiper !== 'undefined' && isPlayingPiper) ||
                       (typeof window.palabraKaraoke !== 'undefined' && window.palabraKaraoke !== null);
            };

            // Escuchar clic derecho para abrir menú y resaltar 'Leer' con recuadro azul
            const onContextMenuPaso3 = () => {
                if (subEtapaPaso3 === 1 && !saltoClickLeerPulsado) {
                    setTimeoutTutorial(() => {
                        const menuCtx = document.getElementById('menu-contextual');
                        const menuAbierto = menuCtx && menuCtx.style.display === 'block';
                        if (menuAbierto) {
                            removerMouseHintPaso3(); // Solo se quita si el menú realmente abrió sobre una palabra
                            const btnLeer = document.getElementById('opcion-leer');
                            if (btnLeer) {
                                btnLeer.classList.add('tour-spotlight-active');
                            }
                        } else {
                            // Si dio clic derecho fuera de texto, NO retroceder a 3.1 jamás: se mantiene en 3.2
                            removerSpotlightLeer();
                            posicionarMouseHintPaso3(cfg.palabraSalto, cfg.badgeSalto, 'derecho');
                        }
                    }, 40);
                }
            };
            listenerContextMenuPaso3 = onContextMenuPaso3;
            document.addEventListener('contextmenu', listenerContextMenuPaso3);

            // Escuchar clics en el documento durante el Paso 3
            const onDocClickPaso3 = (e) => {
                if (subEtapaPaso3 === 1) {
                    if (saltoClickLeerPulsado) {
                        // Ya se pulsó "Leer", no volver a mostrar el ratón jamás
                        return;
                    }

                    const targetLeer = e.target.closest('#opcion-leer');
                    if (targetLeer) {
                        // ¡CLIC VÁLIDO EN 'LEER'!
                        activarSaltoExitoso();
                        return;
                    }

                    // Si el usuario hace clic fuera del menú contextual:
                    const menuCtx = document.getElementById('menu-contextual');
                    const menuEstabaAbierto = menuCtx && menuCtx.style.display === 'block';
                    if (menuEstabaAbierto && !menuCtx.contains(e.target)) {
                        menuCtx.style.display = 'none';
                    }

                    // Evitar que el clic en el lienzo dispare la lectura punto a punto de 3.1
                    const canvasEl = document.getElementById('lienzo-pdf');
                    if (canvasEl && (canvasEl === e.target || canvasEl.contains(e.target))) {
                        e.stopPropagation();
                        e.stopImmediatePropagation();
                    }

                    // Mantenernos firmemente en 3.2 sin regresar jamás a 3.1
                    removerSpotlightLeer();
                    setTimeoutTutorial(() => {
                        const menuCtxNow = document.getElementById('menu-contextual');
                        const ahoraAbierto = menuCtxNow && menuCtxNow.style.display === 'block';
                        if (!ahoraAbierto && !saltoClickLeerPulsado) {
                            posicionarMouseHintPaso3(cfg.palabraSalto, cfg.badgeSalto, 'derecho');
                        }
                    }, 50);
                }
            };
            listenerDocClickPaso3 = onDocClickPaso3;
            document.addEventListener('click', listenerDocClickPaso3, true);

            // Sensor de reproducción
            if (intervalPaso3) clearInterval(intervalPaso3);
            const thisIntervalPaso3 = setInterval(() => {
                if (!window.tutorialActivo || !PASOS_TOUR_GUI[window.tutorialPasoActual] || PASOS_TOUR_GUI[window.tutorialPasoActual].id !== 'paso_3_leer_y_pausar') {
                    clearInterval(thisIntervalPaso3);
                    if (intervalPaso3 === thisIntervalPaso3) intervalPaso3 = null;
                    removerMouseHintPaso3();
                    return;
                }
                const isReproduciendo = isReproduciendoActual();

                if (isReproduciendo) {
                    removerMouseHintPaso3();
                }

                if (subEtapaPaso3 === 0) {
                    // Sub-etapa 0: Primera lectura (Punto a punto con clic izquierdo)
                    if (isReproduciendo) {
                        if (!lecturaActivaDetectada) {
                            lecturaActivaDetectada = true;
                            removerMouseHintPaso3();
                            const bodyEl = document.getElementById('tour-card-body');
                            if (bodyEl) {
                                const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                                if (speechBubble) {
                                    speechBubble.innerHTML = `<span style="color:#38bdf8; font-weight:bold;">🎙️ ¡Excelente!</span> ${getTourText("tour-paso3-escuchando", "Escuchando la lectura punto a punto con karaoke sincronizado...")}`;
                                }
                            }
                        }
                        tiempoLecturaSub0 += 100;
                        // Límite de seguridad generoso (25s) por si no se detectara el fin natural
                        if (tiempoLecturaSub0 >= 25000) {
                            pasarASubEtapaSalto();
                        }
                    } else if (lecturaActivaDetectada) {
                        // ¡La lectura terminó completamente de reproducirse hasta el final y quedó en silencio!
                        pasarASubEtapaSalto();
                    }
                } else if (subEtapaPaso3 === 1) {
                    // Sub-etapa 1: "Leer desde aquí" OBLIGATORIO (Clic derecho + Leer)
                    // En 3.2 la única forma de que suene audio es 'Leer aquí': si hay audio, el clic ya ocurrió
                    if (isReproduciendo && !saltoClickLeerPulsado) {
                        activarSaltoExitoso();
                    }
                    if (saltoClickLeerPulsado) {
                        if (isReproduciendo) {
                            saltoLecturaIniciada = true;
                            tiempoLecturaSub1 += 100;
                            if (tiempoLecturaSub1 >= 25000) {
                                finalizarLecturaPaso3YAvanzar();
                            }
                        } else if (saltoLecturaIniciada) {
                            // ¡La lectura desde el punto fijo terminó completamente y quedó en silencio!
                            finalizarLecturaPaso3YAvanzar();
                        }
                    } else if (!isReproduciendo) {
                        // Control dinámico de estabilidad: Menú contextual vs Ratón indicador
                        const menuCtx = document.getElementById('menu-contextual');
                        const menuAbierto = menuCtx && menuCtx.style.display === 'block';
                        if (menuAbierto) {
                            removerMouseHintPaso3();
                            const btnLeer = document.getElementById('opcion-leer');
                            if (btnLeer && !btnLeer.classList.contains('tour-spotlight-active')) {
                                btnLeer.classList.add('tour-spotlight-active');
                            }
                        } else {
                            removerSpotlightLeer();
                            if (!document.getElementById('tour-mouse-hint')) {
                                posicionarMouseHintPaso3(cfg.palabraSalto, cfg.badgeSalto, 'derecho');
                            }
                        }
                    }
                }
            }, 100);
            intervalPaso3 = thisIntervalPaso3;

            const visor = document.getElementById('visor-container') || document.getElementById('lienzo-pdf');
            if (visor) {
                targetCondicionalActivo = visor;
            }
        }
    },
];
window.PASOS_LECTURA_REPRODUCCION = PASOS_LECTURA_REPRODUCCION;
