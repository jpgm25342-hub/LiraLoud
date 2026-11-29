// ============================================================================
// PASOS LECTURA: LANZADOR, IDIOMA Y VOZ (1-2)
// ============================================================================

const PASOS_LECTURA_INICIO = [
    // ------------------------------------------------------------------------
    // FASE 1: LANZADOR E IDIOMA
    // ------------------------------------------------------------------------
    {
        id: "paso_1_lanzador",
        getTargets: () => {
            const overlayLanzador = document.getElementById('lira-lanzador-overlay');
            const lanzadorAbierto = overlayLanzador && overlayLanzador.classList.contains('activo');
            if (lanzadorAbierto) {
                const cardModalPdf = document.getElementById('modal-lanzador-card-pdf') 
                    || document.querySelector('#lira-lanzador-overlay .lanzador-card:first-child');
                return cardModalPdf ? [cardModalPdf] : [];
            }

            const targets = [];
            const bienvenida = document.getElementById('lira-bienvenida');
            const bienvenidaVisible = bienvenida && bienvenida.style.display !== 'none' && document.body.contains(bienvenida);

            const cardPdf = document.getElementById('card-bienvenida-pdf') 
                || document.querySelector('#lira-bienvenida .lanzador-card:first-child');
            if (bienvenidaVisible && cardPdf) {
                targets.push(cardPdf);
            }

            const btnPdf = document.getElementById('btn-pdf');
            if (btnPdf) {
                targets.push(btnPdf);
            }
            return targets;
        },
        posicion: "adaptable-paso-1",
        getTitulo: () => getTourText("tour-paso1-titulo", "Paso 1: Abrir un Documento"),
        getInstruccion: () => getTourText("tour-paso1-instruccion", "¡Bienvenido al tutorial de LiraLoud! El primer paso es aprender a abrir un documento. Actualmente LiraLoud cuenta con soporte para archivos <b>PDF</b>, <b>DOC</b> y <b>DOCX</b>.<br><br>Para abrir tu documento, haz clic en la tarjeta resaltada <b>'Abrir PDF'</b> o en el botón <b>'PDF'</b> de tu barra."),
        getDetalleExtra: () => getTourText("tour-paso1-detalle", "La tarea se completará automáticamente en cuanto selecciones y cargues tu archivo."),
        botonDemoExtra: {
            getTexto: () => getTourText("tour-paso1-btn-demo", "¿No tienes un archivo ahora? Cargar libro de prueba"),
            accion: () => {
                if (typeof window.cargarDocumentoEjemploTutorial === 'function') {
                    window.cargarDocumentoEjemploTutorial();
                }
            }
        },
        accionCondicional: (siguiente) => {
            // Sincronizar de inmediato el foco actual
            sincronizarSpotlightPaso1();

            const rutaInicial = (typeof rutaPDFActual !== 'undefined') ? rutaPDFActual : null;
            let checkDocInterval = null;

            // Observador para alternar el brillo cuando el modal lanzador se abre o se cierra
            const overlayLanzador = document.getElementById('lira-lanzador-overlay');
            if (overlayLanzador && !observerLanzadorPaso1) {
                observerLanzadorPaso1 = new MutationObserver(() => {
                    sincronizarSpotlightPaso1();
                });
                observerLanzadorPaso1.observe(overlayLanzador, { attributes: true, attributeFilter: ['class', 'style'] });
            }

            // También reaccionar de inmediato al clic en el botón PDF de la barra
            const btnPdf = document.getElementById('btn-pdf');
            const onBtnPdfClick = () => setTimeout(sincronizarSpotlightPaso1, 40);
            if (btnPdf) btnPdf.addEventListener('click', onBtnPdfClick);

            const avanzar = () => {
                if (checkDocInterval) clearInterval(checkDocInterval);
                if (observerLanzadorPaso1) {
                    observerLanzadorPaso1.disconnect();
                    observerLanzadorPaso1 = null;
                }
                if (btnPdf) btnPdf.removeEventListener('click', onBtnPdfClick);
                window.removeEventListener('lira:documento-cargado', handlerDoc);
                quitarResaltadoTour();
                setTimeout(() => siguiente(), 300);
            };

            const handlerDoc = (e) => {
                console.log("📘 [TUTORIAL] Documento cargado detectado con éxito:", e?.detail?.ruta);
                avanzar();
            };

            window.addEventListener('lira:documento-cargado', handlerDoc);

            // Monitorear continuamente si rutaPDFActual se establece o cambia tras abrir el PDF
            checkDocInterval = setInterval(() => {
                if (typeof rutaPDFActual !== 'undefined' && rutaPDFActual && rutaPDFActual !== rutaInicial) {
                    console.log("📘 [TUTORIAL] rutaPDFActual actualizada a:", rutaPDFActual);
                    avanzar();
                }
            }, 300);

            window.cargarDocumentoEjemploTutorial = () => {
                if (checkDocInterval) clearInterval(checkDocInterval);
                if (observerLanzadorPaso1) {
                    observerLanzadorPaso1.disconnect();
                    observerLanzadorPaso1 = null;
                }
                if (btnPdf) btnPdf.removeEventListener('click', onBtnPdfClick);
                window.removeEventListener('lira:documento-cargado', handlerDoc);
                if (typeof _destruirBienvenida === 'function') _destruirBienvenida();
                if (typeof cerrarLanzador === 'function') cerrarLanzador();
                cargarTextoDemoEnVisor();
                quitarResaltadoTour();
                setTimeout(() => siguiente(), 300);
            };
        }
    },
    {
        id: "paso_2_idioma_y_voz",
        posicion: "adaptable-paso-2",
        getTitulo: () => getTourText("tour-paso2-titulo", "🌐 Paso 2: Idioma y Calibración de Voz"),
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaPaso2 === 0) {
                    const btnZenVoz = document.getElementById('btn-zen-voz');
                    return btnZenVoz ? [btnZenVoz] : [];
                } else if (subEtapaPaso2 === 1) {
                    const inpIdioma = document.getElementById('busqueda-idioma-live');
                    return inpIdioma ? [inpIdioma] : [];
                } else if (subEtapaPaso2 === 2) {
                    const inpVoz = document.getElementById('busqueda-voz-live');
                    return inpVoz ? [inpVoz] : [];
                } else {
                    const velCont = document.getElementById('zen-velocidad-container');
                    const pVoz = document.getElementById('zen-panel-voz');
                    return velCont ? [velCont] : (pVoz ? [pVoz] : []);
                }
            } else {
                if (subEtapaPaso2 <= 1) {
                    const inpIdioma = document.getElementById('busqueda-idioma-live');
                    return inpIdioma ? [inpIdioma] : [];
                } else if (subEtapaPaso2 === 2) {
                    const inpVoz = document.getElementById('busqueda-voz-live');
                    return inpVoz ? [inpVoz] : [];
                } else {
                    const velInput = document.getElementById('rng-velocidad');
                    const velCont = velInput ? velInput.closest('.box-columnas') : null;
                    return velCont ? [velCont] : (velInput ? [velInput] : []);
                }
            }
        },
        getInstruccion: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaPaso2 === 0) {
                    return getTourText("tour-paso2-zen-abrir", "¡Buen trabajo! Es momento de que escojas la voz que desees utilizar. Presiona el <b>botón de voz</b> en tu barra flotante para desplegar el panel de voz.");
                } else if (subEtapaPaso2 === 1) {
                    return getTourText("tour-paso2-idioma", "Lo que se encuentra señalado es el <b>filtro de idioma</b>; con él podrás filtrar las voces que correspondan al idioma que quieres escuchar. Haz clic en el botón y escoge el idioma de tu elección.");
                } else if (subEtapaPaso2 === 2) {
                    return getTourText("tour-paso2-voz", "En el apartado de selección de voz puedes escoger la voz que deseas escuchar en tu lectura. LiraLoud cuenta con modelos que requieren internet, identificados con el símbolo del globo terráqueo (🌐), y modelos locales con el símbolo de una computadora (💻). Como los modelos locales se ejecutan directamente en tu equipo, su velocidad para generar el audio dependerá de la potencia de tu computadora. Dentro de estos, los que tienen el símbolo de la flauta (🪈) son los más rápidos, aunque primero debes descargarlos desde el apartado de avanzados, en la opción de añadir más voces. Por otro lado, las voces con el símbolo de corazón (❤️) o de bolsillo (👝) ya vienen instaladas, pero al ser más pesadas pueden tardar varios segundos en generar cada oración según la capacidad de tu equipo.");
                } else {
                    return getTourText("tour-paso2-zen-avanzado", "A continuación puedes ajustar la <b>velocidad de lectura</b>, y en <b>'Avanzados'</b> puedes calibrar la duración de las pausas y el tono de la voz.");
                }
            } else {
                if (subEtapaPaso2 <= 1) {
                    return getTourText("tour-paso2-idioma", "¡Buen trabajo! Es momento de que escojas la voz que desees utilizar.<br><br>Lo que se encuentra señalado es el <b>filtro de idioma</b>; con él podrás filtrar las voces que correspondan al idioma que quieres escuchar. Haz clic en el botón y escoge el idioma de tu elección.");
                } else if (subEtapaPaso2 === 2) {
                    return getTourText("tour-paso2-voz", "En el apartado de selección de voz puedes escoger la voz que deseas escuchar en tu lectura. LiraLoud cuenta con modelos que requieren internet, identificados con el símbolo del globo terráqueo (🌐), y modelos locales con el símbolo de una computadora (💻). Como los modelos locales se ejecutan directamente en tu equipo, su velocidad para generar el audio dependerá de la potencia de tu computadora. Dentro de estos, los que tienen el símbolo de la flauta (🪈) son los más rápidos, aunque primero debes descargarlos desde el apartado de avanzados, en la opción de añadir más voces. Por otro lado, las voces con el símbolo de corazón (❤️) o de bolsillo (👝) ya vienen instaladas, pero al ser más pesadas pueden tardar varios segundos en generar cada oración según la capacidad de tu equipo.");
                } else {
                    return getTourText("tour-paso2-normal-velocidad", "A continuación puedes ajustar la <b>velocidad de lectura</b>, y en <b>'Avanzados'</b> puedes calibrar la duración de las pausas y el tono de la voz.");
                }
            }
        },
        getDetalleExtra: () => {
            if (subEtapaPaso2 >= 3) {
                const txtCont = getTourText("tour-paso2-contador-10s", "⏱️ Avanzando al Paso 3 en {s}s... (o pulsa 'Siguiente ➔')").replace("{s}", "10");
                return `<div id="tour-contador-10s" style="font-weight:bold; color:#38bdf8;">${txtCont}</div>`;
            }
            if (subEtapaPaso2 === 2) {
                return getTourText("tour-paso2-det-voces", "• 🌐 <b>Voces Online (Globo):</b> Requieren internet; gran entonación y variedad de acentos.<br>• 💻 <b>Voces Offline (Locales):</b> Sin internet (🪈 <b>Flauta:</b> ultra rápidas en Avanzados · ❤️ <b>Corazón</b> y 👝 <b>Bolsillo:</b> ya instaladas, más pesadas).");
            }
            if (subEtapaPaso2 === 1) {
                return getTourText("tour-paso2-det-idioma", "💡 El catálogo de voces se actualizará en tiempo real mostrando solo las opciones del idioma elegido.");
            }
            return getTourText("tour-paso2-det-inicial", "💡 Configura la voz perfecta para tu lectura antes de comenzar a escuchar.");
        },
        accionCondicional: (siguiente) => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');

            // En modo normal no hay panel que abrir, arrancar directamente en selección de idioma
            if (!esMinimalista && subEtapaPaso2 === 0) {
                subEtapaPaso2 = 1;
            }

            const transicionarSubEtapa = (nueva) => {
                if (window.tutorialPasoActual !== 1) return;
                subEtapaPaso2 = nueva;
                renderizarPasoTour();
            };

            if (esMinimalista && subEtapaPaso2 === 0) {
                const btnZenVoz = document.getElementById('btn-zen-voz');
                if (btnZenVoz) {
                    targetCondicionalActivo = btnZenVoz;
                    listenerCondicionalActivo = () => {
                        setTimeout(() => transicionarSubEtapa(1), 300);
                    };
                    btnZenVoz.addEventListener('click', listenerCondicionalActivo, { once: true });
                }
            } else if (subEtapaPaso2 === 1) {
                // ETAPA: FILTRO DE IDIOMA (aparece vacío para elegir en 1 solo clic sin recliquear)
                const selectIdioma = document.getElementById('filtro-idioma');
                const inputIdioma = document.getElementById('busqueda-idioma-live');

                if (selectIdioma && selectIdioma.value) {
                    window._tourPrevIdiomaVal = selectIdioma.value;
                }
                if (inputIdioma && inputIdioma.value) {
                    window._tourPrevIdiomaTxt = inputIdioma.value;
                }
                if (inputIdioma) {
                    inputIdioma.value = "";
                }
                if (selectIdioma) {
                    selectIdioma.selectedIndex = -1;
                }

                let yaAvanzoIdioma = false;
                const avanzarAVoz = () => {
                    if (yaAvanzoIdioma || window.tutorialPasoActual !== 1 || subEtapaPaso2 !== 1) return;
                    if (selectIdioma && selectIdioma.selectedIndex < 0 && (!inputIdioma || !inputIdioma.value.trim())) return;
                    yaAvanzoIdioma = true;
                    window.removeEventListener('lira:combo-live-seleccionado', onComboIdiomaSel);
                    if (selectIdioma && selectIdioma.selectedIndex >= 0 && inputIdioma) {
                        const opt = selectIdioma.options[selectIdioma.selectedIndex];
                        if (opt && !inputIdioma.value) inputIdioma.value = opt.text;
                    }
                    setTimeout(() => {
                        if (window.tutorialPasoActual === 1 && subEtapaPaso2 === 1) transicionarSubEtapa(2);
                    }, 220);
                };

                const onComboIdiomaSel = (ev) => {
                    if (ev?.detail?.tipo === 'idioma') avanzarAVoz();
                };
                window.addEventListener('lira:combo-live-seleccionado', onComboIdiomaSel);

                // Si selecciona un idioma por change o click en la lista
                if (selectIdioma) {
                    targetCondicionalActivo = selectIdioma;
                    listenerCondicionalActivo = avanzarAVoz;
                    selectIdioma.addEventListener('change', avanzarAVoz);
                    selectIdioma.addEventListener('click', avanzarAVoz);
                }

                if (inputIdioma) {
                    inputIdioma.addEventListener('click', () => {
                        if (typeof abrirComboLive === 'function') abrirComboLive('idioma');
                    });
                }

            } else if (subEtapaPaso2 === 2) {
                // ETAPA: SELECCIÓN DE VOZ (aparece vacío para elegir en 1 solo clic sin recliquear)
                const selectVoz = document.getElementById('selector-voz-live');
                const inputVoz = document.getElementById('busqueda-voz-live');

                if (selectVoz && selectVoz.value) {
                    window._tourPrevVozVal = selectVoz.value;
                }
                if (inputVoz && inputVoz.value) {
                    window._tourPrevVozTxt = inputVoz.value;
                }
                if (inputVoz) {
                    inputVoz.value = "";
                }
                if (selectVoz) {
                    selectVoz.selectedIndex = -1;
                }

                let yaAvanzoVoz = false;
                const avanzarAVelocidad = () => {
                    if (yaAvanzoVoz || window.tutorialPasoActual !== 1 || subEtapaPaso2 !== 2) return;
                    if (selectVoz && selectVoz.selectedIndex < 0 && (!inputVoz || !inputVoz.value.trim())) return;
                    yaAvanzoVoz = true;
                    window.removeEventListener('lira:combo-live-seleccionado', onComboVozSel);
                    if (selectVoz && selectVoz.selectedIndex >= 0 && inputVoz) {
                        const opt = selectVoz.options[selectVoz.selectedIndex];
                        if (opt && !inputVoz.value) inputVoz.value = opt.text;
                    }
                    setTimeout(() => {
                        if (window.tutorialPasoActual === 1 && subEtapaPaso2 === 2) transicionarSubEtapa(3);
                    }, 220);
                };

                const onComboVozSel = (ev) => {
                    if (ev?.detail?.tipo === 'voz') avanzarAVelocidad();
                };
                window.addEventListener('lira:combo-live-seleccionado', onComboVozSel);

                // Si selecciona una voz por change o click en la lista
                if (selectVoz) {
                    targetCondicionalActivo = selectVoz;
                    listenerCondicionalActivo = avanzarAVelocidad;
                    selectVoz.addEventListener('change', avanzarAVelocidad);
                    selectVoz.addEventListener('click', avanzarAVelocidad);
                }

                if (inputVoz) {
                    inputVoz.addEventListener('click', () => {
                        if (typeof abrirComboLive === 'function') abrirComboLive('voz');
                    });
                }
            } else if (subEtapaPaso2 === 3) {
                // Cuenta regresiva de 10 segundos
                let segundos = 10;
                if (intervalPaso2) clearInterval(intervalPaso2);

                intervalPaso2 = setInterval(() => {
                    if (!window.tutorialActivo || window.tutorialPasoActual !== 1) {
                        clearInterval(intervalPaso2);
                        intervalPaso2 = null;
                        return;
                    }
                    segundos--;
                    const el = document.getElementById('tour-contador-10s');
                    if (el) {
                        el.innerText = getTourText("tour-paso2-contador-10s", "⏱️ Avanzando al Paso 3 en {s}s... (o pulsa 'Siguiente ➔')").replace("{s}", segundos);
                    }
                    if (segundos <= 0) {
                        clearInterval(intervalPaso2);
                        intervalPaso2 = null;
                        const pVoz = document.getElementById('zen-panel-voz');
                        if (pVoz) {
                            pVoz.classList.remove('zen-active');
                            pVoz.style.display = 'none';
                        }
                        siguiente();
                    }
                }, 1000);
            }
        }
    },
];
window.PASOS_LECTURA_INICIO = PASOS_LECTURA_INICIO;
