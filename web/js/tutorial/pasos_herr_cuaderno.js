// ============================================================================
// PASOS HERRAMIENTAS: CUADERNO DE APUNTES (10r)
// ============================================================================

const PASOS_HERR_CUADERNO = [
    {
        id: "paso_10r_cuaderno_apuntes",
        getTargets: () => {
            const modalNotas = document.getElementById('modal-notas');
            const modalAbierto = modalNotas && (modalNotas.style.display === 'flex' || modalNotas.style.display === 'block');
            if (modalAbierto) {
                const btnCerrar = modalNotas.querySelector('.notas-btn-close');
                return btnCerrar ? [btnCerrar] : [modalNotas];
            }

            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenCuaderno === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    return btnZenMenu ? [btnZenMenu] : [];
                } else {
                    const btnZenCuaderno = document.getElementById('btn-zen-gestor-notas');
                    return btnZenCuaderno ? [btnZenCuaderno] : [];
                }
            } else {
                const btn = document.getElementById('btn-gestor-notas');
                return btn ? [btn] : [];
            }
        },
        posicion: () => {
            const modalNotas = document.getElementById('modal-notas');
            const modalAbierto = modalNotas && (modalNotas.style.display === 'flex' || modalNotas.style.display === 'block');
            return modalAbierto ? "bottom-center" : "top-left";
        },
        sinSpotlightAnim: () => {
            const modalNotas = document.getElementById('modal-notas');
            return Boolean(modalNotas && (modalNotas.style.display === 'flex' || modalNotas.style.display === 'block'));
        },
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const modalNotas = document.getElementById('modal-notas');
            const modalAbierto = modalNotas && (modalNotas.style.display === 'flex' || modalNotas.style.display === 'block');
            if (modalAbierto) {
                return cfg.tituloCuaderno;
            }
            if (esMinimalista && subEtapaZenCuaderno === 0) {
                return (langIso === 'es') ? "📖 Paso 9.7: Menú Principal o Tecla N" : cfg.tituloCuaderno;
            }
            return cfg.tituloCuaderno;
        },
        getInstruccion: () => {
            const modalNotas = document.getElementById('modal-notas');
            const modalAbierto = modalNotas && (modalNotas.style.display === 'flex' || modalNotas.style.display === 'block');
            if (modalAbierto) {
                return "✨ <b>¡Cuaderno de Notas abierto!</b> Aquí puedes ver y organizar <b>todos los apuntes globales</b> que has hecho en tu documento PDF.<br><br>👉 Ahora <b>ciérralo</b> (pulsando la tecla <kbd style='background:#1e293b; padding:2px 6px; border-radius:4px; border:1px solid #0284c7; color:#38bdf8; font-weight:bold;'>N</kbd> o en la <b>✕</b>) para continuar hacia el Reconocimiento OCR.";
            }
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenCuaderno === 0) {
                    return "Y para revisar todos los apuntes que has hecho en el PDF, abre el <b>Menú Principal (☰)</b> (iluminado en azul) o pulsa directamente la tecla <kbd style='background:#1e293b; padding:2px 6px; border-radius:4px; border:1px solid #0284c7; color:#38bdf8; font-weight:bold;'>N</kbd>.";
                } else {
                    return "Ahora haz clic en <b>'Cuaderno de Notas'</b> iluminado en azul.";
                }
            }
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return cfg.instCuaderno;
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="margin-bottom:8px;">${cfg.detalleCuaderno}</div>
                <div style="background:rgba(2, 132, 199, 0.12); border:1px solid #0284c7; border-radius:6px; padding:7px 10px; font-size:12px; margin-bottom:10px; display:flex; align-items:center; gap:8px;">
                    <span style="font-size:16px;">⌨️</span>
                    <span>${getTourText("tour-paso9-7-atajo", "Atajo global: La tecla <b style=\"color:#38bdf8;\">N</b> abre o cierra tu Cuaderno con todos los apuntes del libro.")}</span>
                </div>
                <button id="btn-tour-abrir-cuaderno" class="btn-tour-accion" style="margin-top:4px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${getTourText("tour-paso9-7-btn-abrir", "📖 Abrir Cuaderno (N)")}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.remove('tour-nota-rapida-abierta');
            if (typeof cerrarPanelNotaRapida === 'function') {
                cerrarPanelNotaRapida();
            }

            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const modal = document.getElementById('modal-notas');

            let modalEstuvoAbierto = false;
            let yaAvanzo = false;
            let intervalCheck = null;
            let observer = null;

            const origAbrir = window.abrirModalNotas;
            const origToggle = window.toggleModalNotas;
            const origCerrar = window.cerrarModalNotas;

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
                window.abrirModalNotas = origAbrir;
                window.toggleModalNotas = origToggle;
                window.cerrarModalNotas = origCerrar;
            };

            const avanzarAlSiguiente = () => {
                if (yaAvanzo) return;
                yaAvanzo = true;
                limpiar();
                detenerAudioTutorial();
                document.body.classList.remove('tour-notas-abierto');
                document.body.classList.remove('tour-activo-zen-menu');
                if (typeof cerrarModalNotas === 'function') {
                    cerrarModalNotas();
                }
                siguiente();
            };

            const onModalAbierto = () => {
                if (modalEstuvoAbierto) return;
                modalEstuvoAbierto = true;

                document.body.classList.remove('tour-activo-zen-menu');
                const pMenu = document.getElementById('zen-panel-menu');
                if (pMenu) {
                    pMenu.classList.remove('zen-active');
                    pMenu.style.display = 'none';
                }
                document.body.classList.add('tour-notas-abierto');

                // Asegurar inyección de nota demostrativa
                const demoNota = {
                    id: "demo_nota_tutorial_1",
                    titulo: cfg.demoNotaTitulo,
                    contenido: cfg.demoNotaContenido,
                    clasificacion: "Estudio & IA",
                    pagina: 1,
                    fecha_modificacion: new Date().toISOString().replace('T', ' ').substring(0, 19),
                    ruta_absoluta: "demo_nota_tutorial_1.md"
                };
                window.notasLista = [demoNota];
                if (typeof renderizarListaNotas === 'function') renderizarListaNotas();
                if (typeof seleccionarNota === 'function') seleccionarNota(demoNota);

                // Quitar spotlight a botones del menú y enfocar la X de cerrar del modal
                quitarResaltadoTour();
                const btnCerrarModal = modal?.querySelector('.notas-btn-close');
                if (btnCerrarModal) {
                    btnCerrarModal.classList.add('tour-spotlight-active');
                }

                // Posicionar la tarjeta del tour abajo centrada sobre el modal
                const card = document.getElementById('tour-guia-card');
                if (card) {
                    card.style.top = 'auto';
                    card.style.bottom = '28px';
                    card.style.left = '50%';
                    card.style.right = 'auto';
                    card.style.transform = 'translateX(-50%)';
                }

                // Actualizar la tarjeta del tour
                const titleEl = document.getElementById('tour-card-title');
                if (titleEl) {
                    const tit97 = getTourText("tour-paso9-7-abierto-titulo", "Paso 9.7: Cuaderno de Notas y Apuntes (Abierto)");
                    if (typeof window._renderizarTituloTour === 'function') {
                        window._renderizarTituloTour(titleEl, tit97, 'archivo');
                    } else {
                        titleEl.textContent = tit97;
                    }
                }
                const bodyEl = document.getElementById('tour-card-body');
                if (bodyEl) {
                    const instDiv = bodyEl.children[0];
                    if (instDiv) {
                        instDiv.innerHTML = getTourText("tour-paso9-7-abierto-inst", "<b>¡Cuaderno de Notas abierto!</b> Aquí puedes ver y organizar <b>todos los apuntes globales</b> que has hecho en tu documento PDF.<br><br>Ahora <b>ciérralo</b> (pulsando la tecla <kbd style='background:#1e293b; padding:2px 6px; border-radius:4px; border:1px solid #0284c7; color:#38bdf8; font-weight:bold;'>N</kbd> o en la <b>X</b>) para continuar hacia el Reconocimiento OCR.");
                    }
                    const bubble = bodyEl.querySelector('.tutorial-speech-bubble');
                    if (bubble) {
                        bubble.innerHTML = `<div style="line-height:1.45;">
                            <div style="margin-bottom:8px;">${getTourText("tour-paso9-7-abierto-tip", "<b>Diferencia clave:</b> Mientras la <i>Nota Rápida</i> guarda anotaciones por página, el <i>Cuaderno</i> reúne todos los apuntes del libro en formato Markdown, con búsqueda y soporte IA.")}</div>
                            <button id="btn-tour-continuar-cuaderno" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #10b981, #059669); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                                ${getTourText("tour-paso9-7-btn-continuar", "Siguiente: Reconocimiento OCR")}
                            </button>
                        </div>`;
                        const btnCont = document.getElementById('btn-tour-continuar-cuaderno');
                        if (btnCont) {
                            btnCont.onclick = () => {
                                if (typeof cerrarModalNotas === 'function') cerrarModalNotas();
                                avanzarAlSiguiente();
                            };
                        }
                    }

                    // Narrar por voz la explicación y la indicación de cierre del Cuaderno
                    const textoLocucion = `${instDiv?.innerText || ''}. ${bubble?.innerText || ''}`;
                    narrarPasoTutorial(textoLocucion, false);
                }
            };

            const estaAbierto = () => {
                if (!modal) return false;
                return modal.style.display === 'flex' || modal.style.display === 'block' || window.getComputedStyle(modal).display === 'flex';
            };

            // 1. Observer de mutaciones en el modal
            if (modal && window.MutationObserver) {
                observer = new MutationObserver(() => {
                    const ab = estaAbierto();
                    if (ab && !modalEstuvoAbierto) {
                        onModalAbierto();
                    } else if (!ab && modalEstuvoAbierto) {
                        avanzarAlSiguiente();
                    }
                });
                observer.observe(modal, { attributes: true, attributeFilter: ['style', 'class'] });
            }

            // 2. Interceptar llamadas a funciones de apertura y cierre
            window.abrirModalNotas = function (...args) {
                if (typeof origAbrir === 'function') origAbrir.apply(this, args);
                onModalAbierto();
            };
            window.toggleModalNotas = function (...args) {
                if (typeof origToggle === 'function') origToggle.apply(this, args);
                if (estaAbierto()) onModalAbierto();
                else if (modalEstuvoAbierto) avanzarAlSiguiente();
            };
            window.cerrarModalNotas = function (...args) {
                if (typeof origCerrar === 'function') origCerrar.apply(this, args);
                if (modalEstuvoAbierto) avanzarAlSiguiente();
            };

            // 3. Atajos de teclado: tecla N o Esc
            const onKey = (e) => {
                const tag = (e.target?.tagName || '').toLowerCase();
                if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
                if (!e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'n' || e.key === 'N')) {
                    setTimeout(() => {
                        if (estaAbierto()) onModalAbierto();
                        else if (modalEstuvoAbierto) avanzarAlSiguiente();
                    }, 50);
                } else if (e.key === 'Escape' && modalEstuvoAbierto) {
                    setTimeout(avanzarAlSiguiente, 50);
                }
            };
            window.addEventListener('keydown', onKey);

            // 4. Clic en botón "Abrir Cuaderno" del tour
            const btnTourAbrir = document.getElementById('btn-tour-abrir-cuaderno');
            if (btnTourAbrir) {
                btnTourAbrir.onclick = () => {
                    if (typeof abrirModalNotas === 'function') abrirModalNotas();
                    onModalAbierto();
                };
            }

            // 5. Clics en la UI (Modo Zen y Modo Normal)
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const panelMenu = document.getElementById('zen-panel-menu');
                if (subEtapaZenCuaderno === 1 && panelMenu) {
                    panelMenu.classList.add('zen-active');
                    panelMenu.style.display = 'flex';
                    document.body.classList.add('tour-activo-zen-menu');
                } else if (subEtapaZenCuaderno === 0) {
                    document.body.classList.remove('tour-activo-zen-menu');
                }

                if (subEtapaZenCuaderno === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    if (btnZenMenu) {
                        targetCondicionalActivo = btnZenMenu;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaZenCuaderno = 1;
                                renderizarPasoTour();
                            }, 180);
                        };
                        btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                } else {
                    const btnZenCuaderno = document.getElementById('btn-zen-gestor-notas');
                    if (btnZenCuaderno) {
                        targetCondicionalActivo = btnZenCuaderno;
                        listenerCondicionalActivo = () => {
                            setTimeout(onModalAbierto, 60);
                        };
                        btnZenCuaderno.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                }
            } else {
                const b = document.getElementById('btn-gestor-notas');
                if (b) {
                    b.addEventListener('click', () => {
                        setTimeout(onModalAbierto, 60);
                    }, { once: true });
                }
            }

            // 6. Clic en el botón "✕" del modal de notas o en el fondo oscuro
            if (modal) {
                const btnCerrar = modal.querySelector('.notas-btn-close');
                if (btnCerrar) {
                    btnCerrar.addEventListener('click', () => {
                        if (modalEstuvoAbierto) setTimeout(avanzarAlSiguiente, 50);
                    });
                }
                modal.addEventListener('click', (e) => {
                    if (e.target === modal && modalEstuvoAbierto) {
                        setTimeout(avanzarAlSiguiente, 50);
                    }
                });
            }

            // 7. Polling de respaldo continuo (cada 60ms)
            intervalCheck = setInterval(() => {
                const ab = estaAbierto();
                if (ab && !modalEstuvoAbierto) {
                    onModalAbierto();
                } else if (!ab && modalEstuvoAbierto) {
                    avanzarAlSiguiente();
                }
            }, 60);

            // 8. Comprobación inicial si ya estaba abierto
            if (estaAbierto()) {
                onModalAbierto();
            }
        }
    },
];
window.PASOS_HERR_CUADERNO = PASOS_HERR_CUADERNO;
