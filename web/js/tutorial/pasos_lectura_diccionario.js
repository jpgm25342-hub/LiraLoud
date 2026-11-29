// ============================================================================
// PASOS LECTURA: DICCIONARIO Y ABREVIATURAS (6-8)
// ============================================================================

const PASOS_LECTURA_DICCIONARIO = [
    // ------------------------------------------------------------------------
    // FASE 3: DICCIONARIO Y ABREVIATURAS (PASO 5)
    // ------------------------------------------------------------------------
    {
        id: "paso_6_abrir_abreviaturas",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenDicc === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    return btnZenMenu ? [btnZenMenu] : [];
                } else {
                    const pMenu = document.getElementById('zen-panel-menu');
                    if (pMenu && pMenu.style.display !== 'block') {
                        pMenu.style.display = 'block';
                        pMenu.classList.add('zen-active');
                    }
                    const btnZenDicc = document.getElementById('btn-zen-dicc') ||
                                       document.querySelector('#zen-panel-menu button[onclick*="abrirDiccionario"]');
                    return btnZenDicc ? [btnZenDicc] : [];
                }
            }
            const btn = document.getElementById('btn-dicc');
            return btn ? [btn] : [];
        },
        posicion: "adaptable-paso-1",
        getTitulo: () => getTourText("tour-paso5-titulo", "📖 Paso 5: Abrir Gestor de Abreviaturas"),
        getInstruccion: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenDicc === 0) {
                    return getTourText("tour-paso5-zen-menu", "¡Bien hecho! Ahora pasemos al Gestor de Abreviaturas. Esta herramienta nos permite hacer que la voz pronuncie el significado completo de cualquier sigla sin modificar tu archivo original.<br><br>👉 Haz clic en el <b>Menú Principal (☰)</b> iluminado en azul.");
                } else {
                    return getTourText("tour-paso5-zen-dicc", "Haz clic en el botón de <b>'Abreviaturas'</b> iluminado en azul.");
                }
            }
            return getTourText("tour-paso5-instruccion", "¡Bien hecho! Ahora pasemos al Gestor de Abreviaturas. Esta herramienta nos permite hacer que la voz pronuncie el significado completo de cualquier sigla sin modificar tu archivo original.<br><br>👉 Haz clic en el botón de <b>'Abreviaturas'</b> iluminado en azul para abrirlo.");
        },
        getDetalleExtra: () => getTourText("tour-paso5-detalle", "Enseña a la voz cómo pronunciar siglas y abreviaturas sin alterar tu archivo PDF original. 💡 <i>Nota: la pestaña <b>'Este Libro'</b> con el icono del <b>reloj (⏱️)</b> guarda reglas exclusivas para el PDF actual.</i>"),
        accionCondicional: (siguiente) => {
            cargarDemoAbreviaturas();
            // Preparar el diccionario y limpiar los inputs desde este paso (antes de que se abra el modal)
            asegurarEstadoDiccionarioTutorial(false, true);
            const inpSigla = document.getElementById('input-sigla');
            const inpSignificado = document.getElementById('input-significado');
            if (inpSigla) inpSigla.value = "";
            if (inpSignificado) inpSignificado.value = "";

            const esMinimalista = document.body.classList.contains('modo-minimalista');

            if (esMinimalista) {
                document.body.classList.add('tour-activo-zen-menu');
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
                            setTimeout(() => siguiente(), 60);
                        };
                        btnZenDicc.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                }
            } else {
                const btn = document.getElementById('btn-dicc');
                if (btn) {
                    targetCondicionalActivo = btn;
                    listenerCondicionalActivo = () => {
                        setTimeout(() => siguiente(), 60);
                    };
                    btn.addEventListener('click', listenerCondicionalActivo, { once: true });
                }
            }
        }
    },
    {
        id: "paso_7a_campo_sigla",
        getTargets: () => {
            const inp = document.getElementById('input-sigla');
            const panel = document.getElementById('panel-diccionario');
            return inp ? [inp] : (panel ? [panel] : []);
        },
        posicion: "right-panel",
        getTitulo: () => getTourText("tour-paso5-1-titulo", "📝 Paso 5.1: Capturar o Escribir la Sigla"),
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            return getTourText("tour-paso5-1-instruccion", `Con el diccionario abierto se activa el <b>Modo Captura</b>: haz clic directamente sobre la sigla <code>${cfg.siglaEjemplo}</code> en el documento para capturarla automáticamente, o escríbela en el campo <b>'Sigla'</b>.`, cfg);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            return getTourText("tour-paso5-1-detalle", `💡 <i>Nota cómo <b>${cfg.siglaExtra}</b> (${cfg.significadoExtra}) ya está registrada en tu lista. Captura o escribe <b>${cfg.siglaEjemplo}</b> para pasar automáticamente al siguiente paso.</i>`, cfg);
        },
        botonDemoExtra: {
            getTexto: () => {
                const langIso = detectarIdiomaTutorialActivo();
                const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
                return getTourText("tour-paso5-1-btn-auto", `⚡ Capturar "${cfg.siglaEjemplo}" automáticamente`, cfg);
            },
            accion: () => {
                const langIso = detectarIdiomaTutorialActivo();
                const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
                const inp = document.getElementById('input-sigla');
                if (inp) {
                    inp.value = cfg.siglaEjemplo;
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        },
        accionCondicional: (siguiente) => {
            cargarDemoAbreviaturas();
            document.body.classList.add('tour-paso-lectura');
            const modalDicc = document.getElementById('modal-diccionario');
            if (modalDicc && modalDicc.style.display !== 'flex') {
                if (typeof abrirDiccionario === 'function') abrirDiccionario();
                else modalDicc.style.display = 'flex';
            }

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;

            // Pre-registrar la primera sigla (ej. OMS / WHO) como ejemplo activo y eliminar la sigla de prueba (ej. ONU / UN) si existía previamente
            asegurarEstadoDiccionarioTutorial(false, true);

            const inpSigla = document.getElementById('input-sigla');
            const inpSignificado = document.getElementById('input-significado');
            const valPrevio = (inpSigla?.value || '').trim().replace(/[.,;:]/g, '').toLowerCase();
            const yaTieneSigla = (valPrevio === cfg.siglaEjemplo.toLowerCase()) ||
                                 (cfg.siglaExtra && valPrevio === cfg.siglaExtra.toLowerCase());
            if (!yaTieneSigla) {
                if (inpSigla) inpSigla.value = "";
                if (inpSignificado) inpSignificado.value = "";
            }

            // Posicionar ratón animado sobre la palabra objetivo (ej. ONU / UN) en el lienzo
            const posicionarHintSigla = () => {
                if (!datosPagina || !datosPagina.palabras) return;
                const targetW = datosPagina.palabras.find(p =>
                    p.texto.replace(/[.,;:]/g, '').toLowerCase() === cfg.siglaEjemplo.toLowerCase()
                ) || datosPagina.palabras[3] || datosPagina.palabras[0];
                if (targetW && targetW.bbox) {
                    const midX = (targetW.bbox[0] + targetW.bbox[2]) / 2;
                    const topY = targetW.bbox[1];
                    posicionarMouseHintEnCoordenadas(
                        midX,
                        topY,
                        getTourText("tour-paso5-1-badge-mouse", `🖱️ Clic en '${cfg.siglaEjemplo}' para capturar`, cfg),
                        'izquierdo'
                    );
                }
            };
            setTimeoutTutorial(posicionarHintSigla, 100);

            let completado = false;
            if (intervalPaso5) clearInterval(intervalPaso5);
            intervalPaso5 = setInterval(() => {
                if (!window.tutorialActivo || PASOS_TOUR_GUI[window.tutorialPasoActual]?.id !== 'paso_7a_campo_sigla') {
                    clearInterval(intervalPaso5);
                    intervalPaso5 = null;
                    return;
                }
                const val = (document.getElementById('input-sigla')?.value || '').trim();
                const limpia = val.replace(/[.,;:]/g, '').toLowerCase();
                if (!completado && (limpia === cfg.siglaEjemplo.toLowerCase() || (cfg.siglaExtra && limpia === cfg.siglaExtra.toLowerCase()))) {
                    completado = true;
                    clearInterval(intervalPaso5);
                    intervalPaso5 = null;
                    removerMouseHintPaso3();
                    setTimeout(() => siguiente(), 120);
                }
            }, 80);
        }
    },
    {
        id: "paso_7b_campo_significado",
        getTargets: () => {
            if (subEtapaPaso7c === 0) {
                const inp = document.getElementById('input-significado');
                const btnGuardar = document.querySelector('.btn-guardar-termino');
                if (inp && btnGuardar) return [inp, btnGuardar];
                return btnGuardar ? [btnGuardar] : (inp ? [inp] : []);
            } else {
                const btnCerrar = document.querySelector('#modal-diccionario .btn-cerrar-x');
                return btnCerrar ? [btnCerrar] : [];
            }
        },
        posicion: "right-panel",
        getTitulo: () => {
            if (subEtapaPaso7c === 0) {
                return getTourText("tour-paso5-2-titulo", "🗣️ Paso 5.2: Significado Completo y Guardar");
            }
            return getTourText("tour-paso5-3-titulo-b", "✅ ¡Abreviatura Registrada! Ahora Cierra el Panel");
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            if (subEtapaPaso7c === 0) {
                return getTourText("tour-paso5-2-instruccion", `Ahora escribe su significado completo, <code>'${cfg.significadoEjemplo}'</code>, en el campo resaltado y pulsa el botón <b>'Agregar'</b> (<b>'Guardar'</b>) para guardarla.`, cfg);
            }
            return getTourText("tour-paso5-3-instruccion-b", `¡Listo! <code>${cfg.siglaEjemplo}</code> ha quedado registrada.<br><br>👉 Ahora haz clic en la <b>'✕'</b> (iluminada en azul) para cerrar el panel y escuchar la conversión.`, cfg);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            if (subEtapaPaso7c === 0) {
                return getTourText("tour-paso5-2-detalle", "💡 <i>Puedes editar el texto si quieres, o darle directamente a <b>Guardar</b>. Al guardar, se registrará con su ortografía exacta.</i>");
            }
            return `<div style="line-height:1.45;">
                <b>🔄 Vista Previa de Conversión en Vivo:</b><br>
                📄 <b>En PDF:</b> <i>"${cfg.texto}"</i><br>
                🔊 <b>La voz leerá:</b> <span style="color:#38bdf8; font-weight:600;">"${cfg.textoExpandido}"</span>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            removerMouseHintPaso3();
            document.body.classList.add('tour-paso-lectura');
            const modalDicc = document.getElementById('modal-diccionario');
            if (subEtapaPaso7c === 0 && modalDicc && modalDicc.style.display !== 'flex') {
                if (typeof abrirDiccionario === 'function') abrirDiccionario();
                else modalDicc.style.display = 'flex';
            }

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;

            if (subEtapaPaso7c === 0) {
                // Antes de comenzar el paso 5.2, asegurar que la abreviatura no esté ya en la lista para evitar errores al guardar
                asegurarEstadoDiccionarioTutorial(false, true);

                // Pre-llenar automáticamente la sigla y el significado exacto con acentos sin borrar si ya coincide
                const inpSigla = document.getElementById('input-sigla');
                const inpSignificado = document.getElementById('input-significado');
                if (inpSigla && inpSigla.value !== cfg.siglaEjemplo) {
                    inpSigla.value = cfg.siglaEjemplo;
                }
                if (inpSignificado && inpSignificado.value !== cfg.significadoEjemplo) {
                    inpSignificado.value = cfg.significadoEjemplo;
                }

                const btnGuardar = document.querySelector('.btn-guardar-termino');
                if (btnGuardar) {
                    targetCondicionalActivo = btnGuardar;
                    listenerCondicionalActivo = () => {
                        // Normalizar inputs justo antes de que agregarTermino() los lea, evitando doble renderizado
                        if (inpSigla) inpSigla.value = cfg.siglaEjemplo;
                        if (inpSignificado) inpSignificado.value = cfg.significadoEjemplo;
                        setTimeout(() => {
                            asegurarEstadoDiccionarioTutorial(true, false);
                            subEtapaPaso7c = 1;
                            renderizarPasoTour();
                        }, 150);
                    };
                    btnGuardar.addEventListener('click', listenerCondicionalActivo, { once: true });
                }
            } else {
                // Garantizar que si estamos en la subetapa de cierre, la abreviatura esté registrada y activa
                asegurarEstadoDiccionarioTutorial(true, false);
                const btnCerrar = document.querySelector('#modal-diccionario .btn-cerrar-x');
                let yaAvanzo = false;
                const avanzarPaso = () => {
                    if (yaAvanzo) return;
                    yaAvanzo = true;
                    asegurarEstadoDiccionarioTutorial(true, false);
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
        id: "paso_8_leer_abreviatura",
        targetSelector: "#visor-container",
        posicion: "top-right",
        sinSpotlightAnim: true,
        getTitulo: () => getTourText("tour-paso5-3-titulo", "🔊 Paso 5.3: Comprobar Conversión en la Lectura"),
        getInstruccion: () => {
            return getTourText("tour-paso5-3-instruccion", "¡Listo! Haz clic izquierdo sobre el documento para escuchar cómo LiraLoud pronuncia el significado completo de las siglas registradas.");
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                📄 <b>Texto en PDF:</b> <i>"${cfg.texto}"</i><br>
                🔊 <b>Voz expandida:</b> <span style="color:#38bdf8; font-weight:600;">"${cfg.textoExpandido}"</span>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            const modalDicc = document.getElementById('modal-diccionario');
            if (modalDicc) modalDicc.style.display = 'none';
            document.body.classList.add('tour-paso-lectura');

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;

            // Asegurar que ambas siglas del ejemplo estén exactamente activas en dbDiccionario y guardadas en Python
            asegurarEstadoDiccionarioTutorial(true, false);

            // Cargar la página demo de abreviaturas y mapear de inmediato las palabras para Karaoke
            cargarDemoAbreviaturas();
            configurarOracionDemoAbreviaturas(true);

            setTimeoutTutorial(() => {
                configurarOracionDemoAbreviaturas(true);

                // Posicionar ratón animado en la primera palabra del documento
                if (datosPagina && datosPagina.palabras && datosPagina.palabras[0]) {
                    const firstW = datosPagina.palabras[0];
                    const midX = (firstW.bbox[0] + firstW.bbox[2]) / 2;
                    const topY = firstW.bbox[1];
                    posicionarMouseHintEnCoordenadas(
                        midX,
                        topY,
                        getTourText("tour-paso5-4-badge-mouse", "🖱️ Clic aquí para escuchar la conversión"),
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
                if (!window.tutorialActivo || PASOS_TOUR_GUI[window.tutorialPasoActual]?.id !== 'paso_8_leer_abreviatura') {
                    clearInterval(intervalPaso5);
                    intervalPaso5 = null;
                    return;
                }

                // Blindaje: si algo sobrescribió datosPagina.oraciones mientras esperábamos el clic, restaurar al instante
                if (!isReproduciendo() && (!datosPagina || !datosPagina.oraciones || !datosPagina.oraciones[0])) {
                    cargarDemoAbreviaturas();
                    configurarOracionDemoAbreviaturas(true);
                }

                if (isReproduciendo()) {
                    if (!empezoLectura) {
                        empezoLectura = true;
                        removerMouseHintPaso3();
                        const bodyEl = document.getElementById('tour-card-body');
                        if (bodyEl) {
                            const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                            if (speechBubble) {
                                speechBubble.innerHTML = `<span style="color:#38bdf8; font-weight:bold;">🎙️ ¡Escuchando conversión en vivo!</span><br>📄 <b>En PDF:</b> <i>"${cfg.texto}"</i><br>🔊 <b>Voz:</b> <i>"${cfg.textoExpandido}"</i>`;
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
window.PASOS_LECTURA_DICCIONARIO = PASOS_LECTURA_DICCIONARIO;
