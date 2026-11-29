// ============================================================================
// PASOS HERRAMIENTAS: LIRA AI Y TRADUCTOR (10a-10j)
// ============================================================================

const PASOS_HERR_IA_TRAD = [
    // ------------------------------------------------------------------------
    // FASE 5: ASISTENTE LIRA AI (TOUR INFORMATIVO GUIADO)
    // ------------------------------------------------------------------------
    {
        id: "paso_10a_abrir_ia",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenIA === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    return btnZenMenu ? [btnZenMenu] : [];
                } else {
                    const btnZenIA = document.getElementById('btn-zen-ia') ||
                        document.querySelector('#zen-panel-menu button[onclick*="abrirModalIA"]');
                    return btnZenIA ? [btnZenIA] : [];
                }
            } else {
                const btn = document.getElementById('btn-ia');
                return btn ? [btn] : [];
            }
        },
        posicion: "adaptable-paso-1",
        getTitulo: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista && subEtapaZenIA === 0) {
                return getTourText("tour-paso7-1-titulo-zen", "✨ Paso 7.1: Abrir Menú de Herramientas");
            }
            return getTourText("tour-paso7-1-titulo", "✨ Paso 7.1: Abrir Lira AI");
        },
        getInstruccion: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenIA === 0) {
                    return getTourText("tour-paso7-1-inst-zen-menu", "Pasemos a Lira AI, tu asistente de inteligencia artificial integrado. Haz clic en el <b>Menú Principal (☰)</b>.");
                } else {
                    return getTourText("tour-paso7-1-inst-zen-ia", "Ahora haz clic en el botón de <b>'Lira AI'</b> remarcado en azul para abrirlo.");
                }
            }
            return getTourText("tour-paso7-1-inst-normal", "Pasemos a Lira AI, tu asistente de inteligencia artificial integrado. Haz clic en el botón de <b>'Lira AI'</b> remarcado en azul para abrirlo.");
        },
        getDetalleExtra: () => getTourText("tour-paso7-1-detalle", "💡 <i>Lira AI te permite consultar dudas, resumir conceptos y analizar el texto con citas exactas o modelos locales sin internet.</i>"),
        accionCondicional: (siguiente) => {
            // Durante la apertura de IA la pantalla permanece opacada hasta ver el panel abierto
            document.body.classList.remove('tour-paso-lectura');
            document.body.classList.remove('tour-ia-abierto');

            const modalTeatro = document.getElementById('modal-teatro');
            if (modalTeatro) modalTeatro.style.display = 'none';
            const modalDicc = document.getElementById('modal-diccionario');
            if (modalDicc) modalDicc.style.display = 'none';

            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const panelMenu = document.getElementById('zen-panel-menu');
                if (subEtapaZenIA === 1 && panelMenu) {
                    panelMenu.classList.add('zen-active');
                    panelMenu.style.display = 'flex';
                    document.body.classList.add('tour-activo-zen-menu');
                } else {
                    document.body.classList.remove('tour-activo-zen-menu');
                }

                if (subEtapaZenIA === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    if (btnZenMenu) {
                        targetCondicionalActivo = btnZenMenu;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaZenIA = 1;
                                renderizarPasoTour();
                            }, 180);
                        };
                        btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                } else {
                    const btnZenIA = document.getElementById('btn-zen-ia') ||
                        document.querySelector('#zen-panel-menu button[onclick*="abrirModalIA"]');
                    if (btnZenIA) {
                        targetCondicionalActivo = btnZenIA;
                        listenerCondicionalActivo = () => {
                            document.body.classList.remove('tour-activo-zen-menu');
                            if (typeof abrirModalIA === 'function') abrirModalIA();
                            setTimeout(() => siguiente(), 200);
                        };
                        btnZenIA.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                }
            } else {
                const btn = document.getElementById('btn-ia');
                if (btn) {
                    targetCondicionalActivo = btn;
                    listenerCondicionalActivo = () => {
                        if (typeof abrirModalIA === 'function') abrirModalIA();
                        setTimeout(() => siguiente(), 200);
                    };
                    btn.addEventListener('click', listenerCondicionalActivo, { once: true });
                }
            }
        }
    },
    {
        id: "paso_10b_chat_ia",
        getTargets: () => {
            const tab = document.getElementById('btn-tab-chat');
            const selModo = document.getElementById('sel-ia-modo-salida');
            const inputChat = document.getElementById('ia-chat-input');
            const targets = [];
            if (tab) targets.push(tab);
            if (selModo) targets.push(selModo);
            if (inputChat) targets.push(inputChat);
            return targets;
        },
        posicion: "right-panel",
        autoAvanzarTrasLectura: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-2-titulo", cfg.chatTitulo);
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-2-instruccion", cfg.chatInstruccion);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-2-detalle", cfg.chatDetalle);
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-ia-abierto');
            const modalIA = document.getElementById('modal-ia');
            if (modalIA && modalIA.style.display !== 'flex') {
                if (typeof abrirModalIA === 'function') abrirModalIA();
                else modalIA.style.display = 'flex';
            }
            if (typeof cambiarTabIA === 'function') cambiarTabIA('chat');
        }
    },
    {
        id: "paso_10c_solicitudes_ia",
        getTargets: () => {
            const tab = document.getElementById('btn-tab-solicitudes');
            const grid = document.querySelector('.ia-grid-solicitudes');
            const targets = [];
            if (tab) targets.push(tab);
            if (grid) targets.push(grid);
            return targets;
        },
        posicion: "right-panel",
        autoAvanzarTrasLectura: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-3-titulo", cfg.solicitudesTitulo);
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-3-instruccion", cfg.solicitudesInstruccion);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-3-detalle", cfg.solicitudesDetalle);
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-ia-abierto');
            const modalIA = document.getElementById('modal-ia');
            if (modalIA && modalIA.style.display !== 'flex') {
                if (typeof abrirModalIA === 'function') abrirModalIA();
                else modalIA.style.display = 'flex';
            }
            if (typeof cambiarTabIA === 'function') cambiarTabIA('solicitudes');
        }
    },
    {
        id: "paso_10d_fuentes_ia",
        getTargets: () => {
            const tab = document.getElementById('btn-tab-fuentes');
            const chkPdf = document.getElementById('chk-ia-fuente-pdf');
            const chkSub = document.getElementById('chk-ia-fuente-subrayados');
            const chkNotas = document.getElementById('chk-ia-fuente-notas');
            const targets = [];
            if (tab) targets.push(tab);
            if (chkPdf) targets.push(chkPdf);
            if (chkSub) targets.push(chkSub);
            if (chkNotas) targets.push(chkNotas);
            return targets;
        },
        posicion: "right-panel",
        autoAvanzarTrasLectura: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-4-titulo", cfg.fuentesTitulo);
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-4-instruccion", cfg.fuentesInstruccion);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-4-detalle", cfg.fuentesDetalle);
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-ia-abierto');
            const modalIA = document.getElementById('modal-ia');
            if (modalIA && modalIA.style.display !== 'flex') {
                if (typeof abrirModalIA === 'function') abrirModalIA();
                else modalIA.style.display = 'flex';
            }
            if (typeof cambiarTabIA === 'function') cambiarTabIA('fuentes');
        }
    },
    {
        id: "paso_10e_modelos_ia",
        getTargets: () => {
            const tab = document.getElementById('btn-tab-config');
            const selProv = document.getElementById('sel-ia-proveedor');
            const btnCerrar = document.querySelector('.btn-cerrar-ia');
            const targets = [];
            if (tab) targets.push(tab);
            if (selProv) targets.push(selProv);
            if (btnCerrar) targets.push(btnCerrar);
            return targets;
        },
        posicion: "right-panel",
        autoAvanzarTrasLectura: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-5-titulo", cfg.modelosTitulo);
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-5-instruccion", cfg.modelosInstruccion);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_IA_POR_IDIOMA[langIso] || DEMO_IA_POR_IDIOMA.es;
            return getTourText("tour-paso7-5-detalle", cfg.modelosDetalle);
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-ia-abierto');
            const modalIA = document.getElementById('modal-ia');
            if (modalIA && modalIA.style.display !== 'flex') {
                if (typeof abrirModalIA === 'function') abrirModalIA();
                else modalIA.style.display = 'flex';
            }
            if (typeof cambiarTabIA === 'function') cambiarTabIA('config');

            const btnCerrar = document.querySelector('.btn-cerrar-ia');
            let yaAvanzo = false;
            const avanzarPaso = () => {
                if (yaAvanzo) return;
                yaAvanzo = true;
                if (typeof cerrarModalIA === 'function') cerrarModalIA();
                else if (modalIA) modalIA.style.display = 'none';
                document.body.classList.remove('tour-ia-abierto');
                setTimeout(() => siguiente(), 100);
            };

            if (btnCerrar) {
                targetCondicionalActivo = btnCerrar;
                listenerCondicionalActivo = avanzarPaso;
                btnCerrar.addEventListener('click', listenerCondicionalActivo, { once: true });
            }
            if (modalIA && modalIA.style.display === 'none') {
                avanzarPaso();
            } else if (modalIA) {
                const onOverlayClick = (e) => {
                    if (e.target === modalIA) {
                        setTimeout(avanzarPaso, 50);
                    }
                };
                modalIA.addEventListener('click', onOverlayClick, { once: true });
            }
        }
    },

    // ------------------------------------------------------------------------
    // FASE 8: TRADUCTOR EN TIEMPO REAL
    // ------------------------------------------------------------------------
    {
        id: "paso_10f_abrir_traductor",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenTraductor === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    return btnZenMenu ? [btnZenMenu] : [];
                } else {
                    const detZen = document.getElementById('zen-details-traduccion');
                    const sumZen = detZen ? detZen.querySelector('summary') : null;
                    return sumZen ? [sumZen] : (detZen ? [detZen] : []);
                }
            } else {
                const detMain = document.getElementById('details-traduccion-main');
                const sumMain = detMain ? detMain.querySelector('summary') : null;
                return sumMain ? [sumMain] : (detMain ? [detMain] : []);
            }
        },
        posicion: "adaptable-paso-1",
        getTitulo: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            if (esMinimalista && subEtapaZenTraductor === 0) {
                return getTourText("tour-traductor-titulo-zen-menu", "✨ Paso 8.1: Abrir Menú Zen");
            }
            return getTourText("tour-traductor-titulo", cfg.tituloPaso1);
        },
        getInstruccion: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            if (esMinimalista) {
                if (subEtapaZenTraductor === 0) {
                    return getTourText("tour-traductor-inst-zen-menu", cfg.instPaso1ZenMenu);
                } else {
                    return getTourText("tour-traductor-inst-zen-trad", cfg.instPaso1ZenTrad);
                }
            }
            return getTourText("tour-traductor-inst-normal", cfg.instPaso1Normal);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return cfg.detallePaso1;
        },
        accionCondicional: (siguiente) => {
            const modalIA = document.getElementById('modal-ia');
            if (modalIA && modalIA.style.display === 'flex') {
                if (typeof cerrarModalIA === 'function') cerrarModalIA();
                else modalIA.style.display = 'none';
                document.body.classList.remove('tour-ia-abierto');
            }
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;

            let completado = false;
            const finalizarPaso = () => {
                if (completado) return;
                completado = true;
                const detMain = document.getElementById('details-traduccion-main');
                if (detMain) detMain.open = true;
                const detZen = document.getElementById('zen-details-traduccion');
                if (detZen) detZen.open = true;
                document.body.classList.add('tour-traductor-abierto');
                configurarTraduccionTutorial(true, cfg.origen, cfg.destino, 'solo_traduccion');
                setTimeout(() => siguiente(), 150);
            };

            if (esMinimalista && subEtapaZenTraductor === 0) {
                document.body.classList.add('tour-activo-zen-menu');
                const btnZenMenu = document.getElementById('btn-zen-menu');
                if (btnZenMenu) {
                    targetCondicionalActivo = btnZenMenu;
                    listenerCondicionalActivo = () => {
                        setTimeout(() => {
                            subEtapaZenTraductor = 1;
                            renderizarPasoTour();
                        }, 180);
                    };
                    btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                }
            } else if (esMinimalista && subEtapaZenTraductor === 1) {
                document.body.classList.remove('tour-activo-zen-menu');
                const detZen = document.getElementById('zen-details-traduccion');
                const sumZen = detZen ? detZen.querySelector('summary') : null;
                if (sumZen) {
                    targetCondicionalActivo = sumZen;
                    listenerCondicionalActivo = () => {
                        setTimeout(() => {
                            if (detZen) detZen.open = true;
                            finalizarPaso();
                        }, 150);
                    };
                    sumZen.addEventListener('click', listenerCondicionalActivo, { once: true });
                } else {
                    finalizarPaso();
                }
            } else {
                const detMain = document.getElementById('details-traduccion-main');
                const sumMain = detMain ? detMain.querySelector('summary') : null;
                if (sumMain) {
                    targetCondicionalActivo = sumMain;
                    listenerCondicionalActivo = () => {
                        setTimeout(() => {
                            if (detMain) detMain.open = true;
                            finalizarPaso();
                        }, 150);
                    };
                    sumMain.addEventListener('click', listenerCondicionalActivo, { once: true });
                } else {
                    finalizarPaso();
                }
            }
        }
    },
    {
        id: "paso_10g_trad_activar",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const el = document.getElementById('zen-chk-traduccion-activa');
                return el ? [el.closest('div') || el] : [];
            } else {
                const el = document.getElementById('main-chk-traduccion-activa');
                return el ? [el.closest('div') || el] : [];
            }
        },
        posicion: "adaptable-paso-1",
        autoAvanzarTrasLectura: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-activar-titulo", cfg.tituloActivar);
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-activar-inst", cfg.instActivar);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return cfg.detalleActivar;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-traductor-abierto');
            const detMain = document.getElementById('details-traduccion-main');
            if (detMain) detMain.open = true;
            const detZen = document.getElementById('zen-details-traduccion');
            if (detZen) detZen.open = true;
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            configurarTraduccionTutorial(true, cfg.origen, cfg.destino, 'solo_traduccion');
        }
    },
    {
        id: "paso_10h_trad_origen",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const el = document.getElementById('zen-sel-traduccion-origen');
                return el ? [el.closest('div') || el] : [];
            } else {
                const el = document.getElementById('main-sel-traduccion-origen');
                return el ? [el.closest('div') || el] : [];
            }
        },
        posicion: "adaptable-paso-1",
        autoAvanzarTrasLectura: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-origen-titulo", cfg.tituloOrigen);
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-origen-inst", cfg.instOrigen);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return cfg.detalleOrigen;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-traductor-abierto');
            const detMain = document.getElementById('details-traduccion-main');
            if (detMain) detMain.open = true;
            const detZen = document.getElementById('zen-details-traduccion');
            if (detZen) detZen.open = true;
        }
    },
    {
        id: "paso_10i_trad_destino",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const el = document.getElementById('zen-sel-traduccion-destino');
                return el ? [el.closest('div') || el] : [];
            } else {
                const el = document.getElementById('main-sel-traduccion-destino');
                return el ? [el.closest('div') || el] : [];
            }
        },
        posicion: "adaptable-paso-1",
        autoAvanzarTrasLectura: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-destino-titulo", cfg.tituloDestino);
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-destino-inst", cfg.instDestino);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return cfg.detalleDestino;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-traductor-abierto');
            const detMain = document.getElementById('details-traduccion-main');
            if (detMain) detMain.open = true;
            const detZen = document.getElementById('zen-details-traduccion');
            if (detZen) detZen.open = true;
        }
    },
    {
        id: "paso_10j_trad_modos",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const el = document.getElementById('zen-sel-traduccion-modo');
                return el ? [el.closest('div') || el] : [];
            } else {
                const el = document.getElementById('main-sel-traduccion-modo');
                return el ? [el.closest('div') || el] : [];
            }
        },
        posicion: "adaptable-paso-1",
        autoAvanzarTrasLectura: true,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-modos-titulo", cfg.tituloModos);
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return getTourText("tour-traductor-modos-inst", cfg.instModos);
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
            return cfg.detalleModos;
        },
        accionCondicional: (siguiente) => {
            document.body.classList.add('tour-traductor-abierto');
            const detMain = document.getElementById('details-traduccion-main');
            if (detMain) detMain.open = true;
            const detZen = document.getElementById('zen-details-traduccion');
            if (detZen) detZen.open = true;
        }
    },
];
window.PASOS_HERR_IA_TRAD = PASOS_HERR_IA_TRAD;
