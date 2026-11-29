// ============================================================================
// PASOS LECTURA: MODO TEATRO (9a-9d)
// ============================================================================

const PASOS_LECTURA_TEATRO = [
    // ------------------------------------------------------------------------
    // FASE 4: MODO TEATRO (PASO 6)
    // ------------------------------------------------------------------------
    {
        id: "paso_9a_abrir_teatro",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenTeatro === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    return btnZenMenu ? [btnZenMenu] : [];
                } else {
                    const pMenu = document.getElementById('zen-panel-menu');
                    if (pMenu && pMenu.style.display !== 'block') {
                        pMenu.style.display = 'block';
                        pMenu.classList.add('zen-active');
                    }
                    const btnZenTeatro = document.getElementById('btn-zen-teatro') ||
                                         document.querySelector('#zen-panel-menu button[onclick*="abrirTeatro"]');
                    return btnZenTeatro ? [btnZenTeatro] : [];
                }
            }
            const btn = document.getElementById('btn-teatro');
            return btn ? [btn] : [];
        },
        posicion: "adaptable-paso-1",
        getTitulo: () => getTourText("tour-paso6-titulo", "🎭 Paso 6: Abrir Modo Teatro"),
        getInstruccion: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenTeatro === 0) {
                    return getTourText("tour-paso6-zen-menu", "¡Excelente! Ahora conozcamos el Modo Teatro, ideal para asignar distintas voces a los personajes de una obra o novela.<br><br>👉 Haz clic en el <b>Menú Principal (☰)</b>.");
                } else {
                    return getTourText("tour-paso6-zen-teatro", "Haz clic en el botón <b>'Teatro'</b> iluminado en azul.");
                }
            }
            return getTourText("tour-paso6-instruccion", "¡Excelente! Ahora conozcamos el Modo Teatro, ideal para asignar distintas voces a los personajes de una obra o novela.<br><br>👉 Haz clic en el botón <b>'Teatro'</b> iluminado en azul.");
        },
        getDetalleExtra: () => getTourText("tour-paso6-detalle", "Permite asignar una voz diferente a cada personaje de un cuento, novela o guión teatral para que LiraLoud alterne las voces automáticamente."),
        accionCondicional: (siguiente) => {
            // Pantalla oscura durante el paso de abrir el menú y el botón de Modo Teatro
            document.body.classList.remove('tour-paso-lectura');
            document.body.classList.remove('tour-teatro-abierto');

            cargarDemoTeatro();
            asegurarEstadoTeatroTutorial(false, true);
            const inpPersonaje = document.getElementById('input-personaje');
            if (inpPersonaje) inpPersonaje.value = "";

            const esMinimalista = document.body.classList.contains('modo-minimalista');

            if (esMinimalista) {
                document.body.classList.add('tour-activo-zen-menu');
                if (subEtapaZenTeatro === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    if (btnZenMenu) {
                        targetCondicionalActivo = btnZenMenu;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaZenTeatro = 1;
                                renderizarPasoTour();
                            }, 180);
                        };
                        btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                } else {
                    const btnZenTeatro = document.getElementById('btn-zen-teatro') ||
                                         document.querySelector('#zen-panel-menu button[onclick*="abrirTeatro"]');
                    if (btnZenTeatro) {
                        targetCondicionalActivo = btnZenTeatro;
                        listenerCondicionalActivo = () => {
                            document.body.classList.remove('tour-activo-zen-menu');
                            setTimeout(() => siguiente(), 60);
                        };
                        btnZenTeatro.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                }
            } else {
                const btn = document.getElementById('btn-teatro');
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
        id: "paso_9b_explicar_dos_puntos",
        getTargets: () => {
            const inp = document.getElementById('input-personaje');
            const panel = document.getElementById('panel-teatro');
            return inp ? [inp] : (panel ? [panel] : []);
        },
        posicion: "right-panel",
        getTitulo: () => getTourText("tour-paso6-1-titulo", "🎯 Paso 6.1: Capturar Personaje en Pantalla"),
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
            return getTourText("tour-paso6-1-instruccion", `El Modo Teatro te permite cambiar la voz conforme lees para que LiraLoud detecte automáticamente un cambio de voz cuando un nombre va seguido de dos puntos (<code>:</code>). Para escoger el cambio de voces, haz clic sobre <code>${cfg.actorEjemplo}</code> en el documento para capturarlo.`, cfg);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
            return getTourText("tour-paso6-1-detalle", `💡 <i>Nota cómo <b>${cfg.actorPreRegistrado}</b> ya está registrado en tu elenco. LiraLoud usa los dos puntos (<code>:</code>) como disparador para cambiar de voz automáticamente.</i>`, cfg);
        },
        botonDemoExtra: {
            getTexto: () => {
                const langIso = detectarIdiomaTutorialActivo();
                const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
                return getTourText("tour-paso6-1-btn-auto", `⚡ Capturar "${cfg.actorEjemplo}" automáticamente`, cfg);
            },
            accion: () => {
                const langIso = detectarIdiomaTutorialActivo();
                const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
                const inp = document.getElementById('input-personaje');
                if (inp) {
                    inp.value = cfg.actorEjemplo;
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        },
        accionCondicional: (siguiente) => {
            cargarDemoTeatro();
            // Al pedirle al usuario que pique en la pantalla al personaje, el texto se vuelve claro y el panel de teatro permanece nítido sin opacarse
            document.body.classList.add('tour-paso-lectura');
            document.body.classList.add('tour-teatro-abierto');

            const modalTeatro = document.getElementById('modal-teatro');
            if (modalTeatro && modalTeatro.style.display !== 'flex') {
                if (typeof abrirTeatro === 'function') abrirTeatro();
                else modalTeatro.style.display = 'flex';
            }

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;

            // Pre-registrar al Narrador y eliminar a Elena si existía de una prueba previa
            asegurarEstadoTeatroTutorial(false, true);

            const inpPersonaje = document.getElementById('input-personaje');
            const valPrevio = (inpPersonaje?.value || '').trim().replace(/[:.,;]/g, '').toLowerCase();
            const yaTienePersonaje = (valPrevio === cfg.actorEjemploSinDosPuntos.toLowerCase());
            if (!yaTienePersonaje && inpPersonaje) {
                inpPersonaje.value = "";
            }

            // Posicionar el ratón animado apuntando al personaje en el lienzo PDF
            const posicionarHintPersonaje = () => {
                if (!datosPagina || !datosPagina.palabras) return;
                const targetW = datosPagina.palabras.find(p =>
                    p.texto.replace(/[:.,;]/g, '').toLowerCase() === cfg.actorEjemploSinDosPuntos.toLowerCase()
                ) || datosPagina.palabras[0];
                if (targetW && targetW.bbox) {
                    const midX = (targetW.bbox[0] + targetW.bbox[2]) / 2;
                    const topY = targetW.bbox[1];
                    posicionarMouseHintEnCoordenadas(
                        midX,
                        topY,
                        getTourText("tour-paso6-1-badge-mouse", `🖱️ Clic en '${cfg.actorEjemplo}' para capturar`, cfg),
                        'izquierdo'
                    );
                }
            };
            setTimeoutTutorial(posicionarHintPersonaje, 100);

            let completado = false;
            if (intervalPaso6) clearInterval(intervalPaso6);
            intervalPaso6 = setInterval(() => {
                if (!window.tutorialActivo || PASOS_TOUR_GUI[window.tutorialPasoActual]?.id !== 'paso_9b_explicar_dos_puntos') {
                    clearInterval(intervalPaso6);
                    intervalPaso6 = null;
                    return;
                }
                const val = (document.getElementById('input-personaje')?.value || '').trim();
                const limpio = val.replace(/[:.,;]/g, '').toLowerCase();
                if (!completado && limpio === cfg.actorEjemploSinDosPuntos.toLowerCase()) {
                    completado = true;
                    clearInterval(intervalPaso6);
                    intervalPaso6 = null;
                    removerMouseHintPaso3();
                    setTimeout(() => siguiente(), 120);
                }
            }, 80);
        }
    },
    {
        id: "paso_9c_asignar_voz_teatro",
        getTargets: () => {
            if (subEtapaPaso9c === 0) {
                const selVoz = document.getElementById('select-voz-teatro');
                const btnGuardar = document.querySelector('.btn-guardar-actor');
                if (selVoz && btnGuardar) return [selVoz, btnGuardar];
                return btnGuardar ? [btnGuardar] : (selVoz ? [selVoz] : []);
            } else {
                const chkGlobal = document.getElementById('chk-teatro-global');
                const btnCerrar = document.querySelector('#modal-teatro .btn-cerrar-x');
                const btnListo = document.querySelector('.btn-listo-teatro');
                const targets = [];
                if (chkGlobal) targets.push(chkGlobal);
                if (btnListo) targets.push(btnListo);
                if (btnCerrar) targets.push(btnCerrar);
                return targets;
            }
        },
        posicion: "right-panel",
        getTitulo: () => {
            if (subEtapaPaso9c === 0) {
                return getTourText("tour-paso6-2-titulo", "🎙️ Paso 6.2: Elegir Voz y Guardar Personaje");
            }
            return getTourText("tour-paso6-2-titulo-b", "✅ ¡Personaje Guardado! Cierra el Panel");
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
            if (subEtapaPaso9c === 0) {
                return getTourText("tour-paso6-2-instruccion", `Elige una voz diferente para <code>${cfg.actorEjemploSinDosPuntos}</code> en el selector y pulsa <b>'Agregar'</b> (<b>'Guardar Personaje'</b>) para integrarlo al elenco.`, cfg);
            }
            return getTourText("tour-paso6-2-instruccion-b", `¡Listo! Ahora haz clic en <b>'Listo'</b> o en la <b>'✕'</b> para ir a la prueba final.`);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
            if (subEtapaPaso9c === 0) {
                return getTourText("tour-paso6-2-detalle", "💡 <i>Al pulsar 'Guardar Personaje', LiraLoud vincula ese nombre terminado en dos puntos (:) con la voz elegida.</i>");
            }
            return `<div style="line-height:1.45;">
                <b>🎭 Elenco Activo Listo:</b><br>
                🗣️ <b>${cfg.actorPreRegistrado}</b> ➔ Voz 1 (Narración)<br>
                🗣️ <b>${cfg.actorEjemplo}</b> ➔ Voz 2 (Personaje)<br>
                ✨ <i>LiraLoud ocultará el nombre en el audio y cambiará de actor automáticamente.</i>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            removerMouseHintPaso3();
            document.body.classList.add('tour-paso-lectura');
            document.body.classList.add('tour-teatro-abierto');

            const modalTeatro = document.getElementById('modal-teatro');
            if (subEtapaPaso9c === 0 && modalTeatro && modalTeatro.style.display !== 'flex') {
                if (typeof abrirTeatro === 'function') abrirTeatro();
                else modalTeatro.style.display = 'flex';
            }

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
            const { vozNarrador, vozPersonaje } = obtenerParVocesTeatroTutorial(langIso);

            if (subEtapaPaso9c === 0) {
                asegurarEstadoTeatroTutorial(false, true);

                const inpPersonaje = document.getElementById('input-personaje');
                if (inpPersonaje && inpPersonaje.value !== cfg.actorEjemplo) {
                    inpPersonaje.value = cfg.actorEjemplo;
                }

                const selVoz = document.getElementById('select-voz-teatro');
                if (selVoz && vozPersonaje) {
                    selVoz.value = vozPersonaje;
                }

                const btnGuardar = document.querySelector('.btn-guardar-actor');
                if (btnGuardar) {
                    targetCondicionalActivo = btnGuardar;
                    listenerCondicionalActivo = () => {
                        if (inpPersonaje) inpPersonaje.value = cfg.actorEjemplo;
                        setTimeout(() => {
                            asegurarEstadoTeatroTutorial(true, false);
                            subEtapaPaso9c = 1;
                            renderizarPasoTour();
                        }, 150);
                    };
                    btnGuardar.addEventListener('click', listenerCondicionalActivo, { once: true });
                }

                // Si el usuario cierra directamente el modal en subEtapa 0, la máquina guarda el personaje automáticamente
                const btnCerrarDirecto = document.querySelector('#modal-teatro .btn-cerrar-x');
                const btnListoDirecto = document.querySelector('.btn-listo-teatro');
                const onCerrarDirecto = () => {
                    if (subEtapaPaso9c === 0 && window.tutorialActivo && PASOS_TOUR_GUI[window.tutorialPasoActual]?.id === 'paso_9c_asignar_voz_teatro') {
                        asegurarEstadoTeatroTutorial(true, false);
                        const mTeatro = document.getElementById('modal-teatro');
                        if (mTeatro) mTeatro.style.display = 'none';
                        setTimeout(() => siguiente(), 150);
                    }
                };
                if (btnCerrarDirecto) btnCerrarDirecto.addEventListener('click', onCerrarDirecto, { once: true });
                if (btnListoDirecto) btnListoDirecto.addEventListener('click', onCerrarDirecto, { once: true });
            } else {
                asegurarEstadoTeatroTutorial(true, false);
                const btnListo = document.querySelector('.btn-listo-teatro');
                const btnCerrar = document.querySelector('#modal-teatro .btn-cerrar-x');
                let yaCerrado = false;
                const avanzar = () => {
                    if (yaCerrado) return;
                    yaCerrado = true;
                    asegurarEstadoTeatroTutorial(true, false);
                    const mTeatro = document.getElementById('modal-teatro');
                    if (mTeatro) mTeatro.style.display = 'none';
                    setTimeout(() => siguiente(), 100);
                };
                if (btnListo) {
                    targetCondicionalActivo = btnListo;
                    listenerCondicionalActivo = avanzar;
                    btnListo.addEventListener('click', listenerCondicionalActivo, { once: true });
                }
                if (btnCerrar) {
                    btnCerrar.addEventListener('click', avanzar, { once: true });
                }
                if (modalTeatro && modalTeatro.style.display === 'none') {
                    avanzar();
                } else if (modalTeatro) {
                    const onOverlayClick = (e) => {
                        if (e.target === modalTeatro) {
                            setTimeout(avanzar, 50);
                        }
                    };
                    modalTeatro.addEventListener('click', onOverlayClick, { once: true });
                }
            }
        }
    },
    {
        id: "paso_9d_probar_teatro",
        targetSelector: "#visor-container",
        posicion: "top-right",
        sinSpotlightAnim: true,
        getTitulo: () => getTourText("tour-paso6-3-titulo", "🔊 Paso 6.3: Prueba Final en Modo Teatro"),
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
            return getTourText("tour-paso6-3-instruccion", `Ahora haz clic en el primer diálogo del documento y escucha cómo LiraLoud alterna automáticamente las voces entre el Narrador y <code>${cfg.actorEjemploSinDosPuntos}</code>.`, cfg);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                🎬 <b>Línea 1 (${cfg.actorPreRegistrado}):</b> <i>"${cfg.lineas[0].replace(/^[^:]+:\s*/, '')}"</i><br>
                🎭 <b>Línea 2 (${cfg.actorEjemplo}):</b> <span style="color:#38bdf8; font-weight:600;">"${cfg.lineas[1].replace(/^[^:]+:\s*/, '')}"</span>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            const modalTeatro = document.getElementById('modal-teatro');
            if (modalTeatro) modalTeatro.style.display = 'none';
            document.body.classList.remove('tour-teatro-abierto');
            document.body.classList.add('tour-paso-lectura');

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;

            // La máquina garantiza que los dos actores y chk-teatro-global estén activos
            asegurarEstadoTeatroTutorial(true, false);
            cargarDemoTeatro();

            setTimeoutTutorial(() => {
                cargarDemoTeatro();
                if (datosPagina && datosPagina.palabras && datosPagina.palabras[0]) {
                    // Apuntar a la primera palabra hablada después de "Narrador:" o al inicio de la primera línea
                    const firstW = datosPagina.palabras[1] || datosPagina.palabras[0];
                    const midX = (firstW.bbox[0] + firstW.bbox[2]) / 2;
                    const topY = firstW.bbox[1];
                    posicionarMouseHintEnCoordenadas(
                        midX,
                        topY,
                        getTourText("tour-paso6-3-badge-mouse", "🖱️ Clic aquí para probar las voces del elenco"),
                        'izquierdo'
                    );
                }
            }, 60);

            let empezoLectura = false;
            let vioSegundaOracion = false;
            let ticksLeyendo = 0;
            let ticksSilencio = 0;
            let completado = false;

            const isReproduciendo = () => {
                return (typeof leyendo !== 'undefined' && leyendo) ||
                       (typeof isPlayingPiper !== 'undefined' && isPlayingPiper) ||
                       (typeof window.palabraKaraoke !== 'undefined' && window.palabraKaraoke !== null);
            };

            if (intervalPaso6) clearInterval(intervalPaso6);
            intervalPaso6 = setInterval(() => {
                if (!window.tutorialActivo || PASOS_TOUR_GUI[window.tutorialPasoActual]?.id !== 'paso_9d_probar_teatro') {
                    clearInterval(intervalPaso6);
                    intervalPaso6 = null;
                    return;
                }

                if (!isReproduciendo() && (!datosPagina || !datosPagina.oraciones || !datosPagina.oraciones[0])) {
                    cargarDemoTeatro();
                }

                if (isReproduciendo()) {
                    if (!empezoLectura) {
                        empezoLectura = true;
                        removerMouseHintPaso3();
                    }
                    if (typeof indiceOracion !== 'undefined' && indiceOracion >= 1) {
                        vioSegundaOracion = true;
                    }
                    const bodyEl = document.getElementById('tour-card-body');
                    if (bodyEl) {
                        const speechBubble = bodyEl.querySelector('.tutorial-speech-bubble');
                        if (speechBubble) {
                            const actorActual = (typeof indiceOracion !== 'undefined' && indiceOracion >= 1) ? cfg.actorEjemplo : cfg.actorPreRegistrado;
                            speechBubble.innerHTML = `<span style="color:#38bdf8; font-weight:bold;">🎭 ¡Modo Teatro en acción!</span><br>🎙️ <b>Hablando ahora:</b> <code>${actorActual}</code><br>✨ <i>Nota cómo el cambio de voz ocurre automáticamente al detectar los dos puntos (:).</i>`;
                        }
                    }
                    ticksLeyendo++;
                    ticksSilencio = 0;
                } else if (empezoLectura && ticksLeyendo >= 4) {
                    ticksSilencio++;
                    // Esperamos un margen cómodo por si está en la transición entre la oración 0 y la oración 1
                    const umbralSilencio = vioSegundaOracion ? 3 : 6;
                    if (ticksSilencio >= umbralSilencio && !completado) {
                        completado = true;
                        clearInterval(intervalPaso6);
                        intervalPaso6 = null;
                        removerMouseHintPaso3();
                        setTimeout(() => siguiente(), 500);
                    }
                }
            }, 200);
        }
    }
];
window.PASOS_LECTURA_TEATRO = PASOS_LECTURA_TEATRO;
