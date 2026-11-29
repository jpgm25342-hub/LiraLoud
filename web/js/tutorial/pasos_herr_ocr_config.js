// ============================================================================
// PASOS HERRAMIENTAS: OCR, DESCARGA AUDIO Y CONFIG (10s-12)
// ============================================================================

const PASOS_HERR_OCR_CONFIG = [
    // ------------------------------------------------------------------------
    // FASE 5.6: RECONOCIMIENTO RAPIDOCR (AUTO-OCR) Y DESCARGA DE AUDIO MP3
    // ------------------------------------------------------------------------
    {
        id: "paso_10s_reconocimiento_ocr",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                if (subEtapaZenOCR === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    return btnZenMenu ? [btnZenMenu] : [];
                } else if (subEtapaZenOCR === 1) {
                    const summaryOcr = document.getElementById('btn-zen-summary-ocr') || document.querySelector('#zen-details-ocr summary');
                    return summaryOcr ? [summaryOcr] : [];
                } else {
                    const targets = [];
                    const detailsOcr = document.getElementById('zen-details-ocr');
                    if (detailsOcr) {
                        detailsOcr.querySelectorAll('button').forEach(b => targets.push(b));
                    }
                    return targets;
                }
            } else {
                const targets = [];
                if (subEtapaZenOCR <= 1) {
                    const btnOcr = document.getElementById('btn-menu-ocr');
                    if (btnOcr) targets.push(btnOcr);
                } else {
                    const menuOcr = document.getElementById('dropdown-ocr-menu');
                    if (menuOcr) {
                        menuOcr.querySelectorAll('button').forEach(b => targets.push(b));
                    }
                }
                return targets;
            }
        },
        posicion: "adaptable-paso-1",
        autoAvanzarTrasLectura: () => subEtapaZenOCR === 2,
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista && subEtapaZenOCR === 0) {
                return (langIso === 'es') ? "🔍 Paso 9.8: Menú Principal (Opciones OCR)" : cfg.tituloOCR;
            }
            return cfg.tituloOCR;
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (langIso === 'es') {
                if (esMinimalista && subEtapaZenOCR === 0) {
                    return "El reconocimiento OCR permite convertir las páginas que sean imágenes para que se transformen en texto legible. Para verlo, haz clic en el <b>Menú Principal (☰)</b> iluminado en azul.";
                }
                if (subEtapaZenOCR === 1 || (!esMinimalista && subEtapaZenOCR === 0)) {
                    return esMinimalista
                        ? "Ahora haz clic en el apartado de <b>'OCR'</b> iluminado en azul para desplegar sus funciones."
                        : "El reconocimiento OCR permite convertir las páginas que sean imágenes para que se transformen en texto legible. Haz clic en el botón de <b>'OCR'</b> iluminado en azul para desplegar sus funciones.";
                }
                return cfg.instOCR;
            }
            return cfg.instOCR;
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="background:rgba(2, 132, 199, 0.08); border:1px solid #0284c7; border-radius:8px; padding:9px 12px; font-size:12px; margin-bottom:10px;">
                    <div style="font-weight:bold; color:#0284c7; margin-bottom:4px;">⚡ ¿Cómo funciona el Auto-OCR?</div>
                    <div>Si abres un documento con páginas escaneadas o imágenes sin texto, LiraLoud activa <b>RapidOCR</b> automáticamente en segundo plano para que puedas leerlas con voz sin configurar nada.</div>
                </div>
                <div style="font-size:12px; margin-bottom:10px;">
                    • <b>Forzar OCR:</b> Reconoce la página actual si el texto no fue detectado al inicio.<br>
                    • <b>Rango / Todo:</b> Escanea paquetes de páginas o el libro completo en lote.
                </div>
                <button id="btn-tour-ocr-siguiente" class="btn-tour-accion" style="width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${cfg.btnOCRSiguiente}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            removerMouseHintPaso3();
            const esMinimalista = document.body.classList.contains('modo-minimalista');

            const btnSiguiente = document.getElementById('btn-tour-ocr-siguiente');
            if (btnSiguiente) {
                btnSiguiente.onclick = () => {
                    const detOcr = document.getElementById('zen-details-ocr');
                    if (detOcr) detOcr.open = false;
                    const ocrDropdown = document.getElementById('dropdown-ocr-menu');
                    if (ocrDropdown) ocrDropdown.classList.remove('show');
                    // Mantener abierto el menú Zen para que el Paso 9.9 señale directamente "Descargar Audio"
                    subEtapaZenDescarga = 1;
                    detenerAudioTutorial();
                    siguiente();
                };
            }

            if (esMinimalista) {
                const panelMenu = document.getElementById('zen-panel-menu');
                if (subEtapaZenOCR >= 1 && panelMenu) {
                    panelMenu.classList.add('zen-active');
                    panelMenu.style.display = 'flex';
                    document.body.classList.add('tour-activo-zen-menu');
                } else if (subEtapaZenOCR === 0) {
                    document.body.classList.remove('tour-activo-zen-menu');
                }

                if (subEtapaZenOCR === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    if (btnZenMenu) {
                        targetCondicionalActivo = btnZenMenu;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaZenOCR = 1;
                                renderizarPasoTour();
                            }, 180);
                        };
                        btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                } else if (subEtapaZenOCR === 1) {
                    const detailsOcr = document.getElementById('zen-details-ocr');
                    const summaryOcr = document.getElementById('btn-zen-summary-ocr') || document.querySelector('#zen-details-ocr summary');
                    if (detailsOcr?.open) {
                        subEtapaZenOCR = 2;
                        renderizarPasoTour();
                        return;
                    }
                    if (summaryOcr && detailsOcr) {
                        targetCondicionalActivo = summaryOcr;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                detailsOcr.open = true;
                                subEtapaZenOCR = 2;
                                renderizarPasoTour();
                            }, 120);
                        };
                        summaryOcr.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                } else {
                    const detailsOcr = document.getElementById('zen-details-ocr');
                    if (detailsOcr && !detailsOcr.open) {
                        detailsOcr.open = true;
                    }
                }
            } else {
                const btnOcr = document.getElementById('btn-menu-ocr');
                const menuOcr = document.getElementById('dropdown-ocr-menu');
                if (subEtapaZenOCR <= 1) {
                    if (btnOcr) {
                        targetCondicionalActivo = btnOcr;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                if (menuOcr) menuOcr.classList.add('show');
                                subEtapaZenOCR = 2;
                                renderizarPasoTour();
                            }, 120);
                        };
                        btnOcr.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                } else if (subEtapaZenOCR === 2) {
                    if (menuOcr) menuOcr.classList.add('show');
                }
            }
        }
    },
    {
        id: "paso_10t_descargar_audio",
        getTargets: () => {
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            if (esMinimalista) {
                const panelMenu = document.getElementById('zen-panel-menu');
                const menuAbierto = panelMenu && (panelMenu.classList.contains('zen-active') || panelMenu.style.display === 'flex' || panelMenu.style.display === 'block');
                if (subEtapaZenDescarga === 0 && !menuAbierto) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    return btnZenMenu ? [btnZenMenu] : [];
                } else {
                    const btnZenMp3 = document.getElementById('btn-zen-descarga-mp3');
                    return btnZenMp3 ? [btnZenMp3] : [];
                }
            } else {
                const btnMp3 = document.getElementById('btn-abrir-descarga');
                return btnMp3 ? [btnMp3] : [];
            }
        },
        posicion: "adaptable-paso-1",
        autoAvanzarTrasLectura: () => {
            if (!document.body.classList.contains('modo-minimalista')) return true;
            const panelMenu = document.getElementById('zen-panel-menu');
            const menuAbierto = panelMenu && (panelMenu.classList.contains('zen-active') || panelMenu.style.display === 'flex' || panelMenu.style.display === 'block');
            return subEtapaZenDescarga === 1 || Boolean(menuAbierto);
        },
        getTitulo: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const panelMenu = document.getElementById('zen-panel-menu');
            const menuAbierto = panelMenu && (panelMenu.classList.contains('zen-active') || panelMenu.style.display === 'flex' || panelMenu.style.display === 'block');
            if (esMinimalista && subEtapaZenDescarga === 0 && !menuAbierto) {
                return (langIso === 'es') ? "🎙️ Paso 9.9: Menú Principal (Descargar Audio)" : cfg.tituloDescarga;
            }
            return cfg.tituloDescarga;
        },
        getInstruccion: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const panelMenu = document.getElementById('zen-panel-menu');
            const menuAbierto = panelMenu && (panelMenu.classList.contains('zen-active') || panelMenu.style.display === 'flex' || panelMenu.style.display === 'block');
            if (esMinimalista && subEtapaZenDescarga === 0 && !menuAbierto) {
                return "Y si deseas escuchar tu lectura en otro dispositivo, abre el <b>Menú Principal (☰)</b> iluminado en azul para localizar el botón de descarga.";
            }
            return cfg.instDescarga;
        },
        getDetalleExtra: () => {
            const langIso = detectarIdiomaTutorialActivo();
            const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;
            return `<div style="line-height:1.45;">
                <div style="background:rgba(2, 132, 199, 0.08); border:1px solid #0284c7; border-radius:8px; padding:9px 12px; font-size:12px; margin-bottom:10px;">
                    <div style="font-weight:bold; color:#0284c7; margin-bottom:4px;">🎧 Estudia sin conexión y sin pantallas</div>
                    <div>Puedes generar archivos <b>MP3</b> o <b>WAV</b> de una página, un rango seleccionado o el libro completo, conservando exactamente la voz de estudio, velocidad y pausas elegidas.</div>
                </div>
                <button id="btn-tour-descarga-probar" class="btn-tour-accion" style="width:100%; margin-bottom:8px; background:linear-gradient(135deg, #0284c7, #06b6d4); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    🎙️ Previsualizar Ventana de Exportación
                </button>
                <button id="btn-tour-descarga-siguiente" class="btn-tour-accion" style="width:100%; background:linear-gradient(135deg, #10b981, #059669); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    ${cfg.btnDescargaContinuar}
                </button>
            </div>`;
        },
        accionCondicional: (siguiente) => {
            removerMouseHintPaso3();
            const esMinimalista = document.body.classList.contains('modo-minimalista');
            const detOcr = document.getElementById('zen-details-ocr');
            if (detOcr) detOcr.open = false;

            // Aprovechar que el menú sigue abierto desde el paso de OCR en modo minimalista
            if (esMinimalista) {
                const panelMenu = document.getElementById('zen-panel-menu');
                if (panelMenu) {
                    subEtapaZenDescarga = 1;
                    panelMenu.classList.add('zen-active');
                    panelMenu.style.display = 'flex';
                    document.body.classList.add('tour-activo-zen-menu');
                    const btnZenMp3 = document.getElementById('btn-zen-descarga-mp3');
                    if (btnZenMp3) btnZenMp3.classList.add('tour-spotlight-active');
                }
            }

            const cerrarYContinuar = () => {
                if (typeof cerrarModalDescarga === 'function') {
                    cerrarModalDescarga();
                }
                const modal = document.getElementById('modal-descarga');
                if (modal) modal.style.display = 'none';
                const pMenu = document.getElementById('zen-panel-menu');
                if (pMenu) {
                    pMenu.classList.remove('zen-active');
                    pMenu.style.display = 'none';
                }
                document.body.classList.remove('tour-activo-zen-menu');
                detenerAudioTutorial();
                siguiente();
            };

            const btnSiguiente = document.getElementById('btn-tour-descarga-siguiente');
            if (btnSiguiente) {
                btnSiguiente.onclick = cerrarYContinuar;
            }

            const btnProbar = document.getElementById('btn-tour-descarga-probar');
            if (btnProbar) {
                btnProbar.onclick = () => {
                    if (typeof abrirModalDescarga === 'function') {
                        abrirModalDescarga();
                    }
                };
            }

            if (esMinimalista) {
                if (subEtapaZenDescarga === 0) {
                    const btnZenMenu = document.getElementById('btn-zen-menu');
                    if (btnZenMenu) {
                        targetCondicionalActivo = btnZenMenu;
                        listenerCondicionalActivo = () => {
                            setTimeout(() => {
                                subEtapaZenDescarga = 1;
                                renderizarPasoTour();
                            }, 180);
                        };
                        btnZenMenu.addEventListener('click', listenerCondicionalActivo, { once: true });
                    }
                } else {
                    const btnZenMp3 = document.getElementById('btn-zen-descarga-mp3');
                    if (btnZenMp3) {
                        btnZenMp3.addEventListener('click', () => {
                            setTimeout(() => {
                                if (typeof abrirModalDescarga === 'function') abrirModalDescarga();
                            }, 80);
                        });
                    }
                }
            } else {
                const btnMp3 = document.getElementById('btn-abrir-descarga');
                if (btnMp3) {
                    btnMp3.addEventListener('click', () => {
                        setTimeout(() => {
                            if (typeof abrirModalDescarga === 'function') abrirModalDescarga();
                        }, 80);
                    });
                }
            }
        }
    },

    // ------------------------------------------------------------------------
    // FASE 6: CONFIGURACIÓN AVANZADA (PESTAÑA POR PESTAÑA) Y FINALIZACIÓN
    // ------------------------------------------------------------------------
    {
        id: "paso_11a_abrir_config",
        targetSelector: "#btn-config",
        posicion: "adaptable-paso-1",
        getTitulo: () => getTourText("tour-paso10-1-titulo", "⚙️ Paso 10.1: Abrir Configuración Avanzada"),
        getInstruccion: () => getTourText("tour-paso10-1-inst", "Para terminar, haz clic en el botón de <b>'Configuración Avanzada' (⚙️)</b> iluminado en azul."),
        getDetalleExtra: () => getTourText("tour-paso10-1-det", "💡 Aquí encontrarás los apartados de <b>Teclado</b>, <b>Audio</b>, <b>Estilo</b>, <b>Rendimiento</b> e <b>Idioma</b>."),
        accionCondicional: (siguiente) => {
            document.body.classList.remove('tour-config-abierto');
            const modalCfg = document.getElementById('modalConfig');
            if (modalCfg && modalCfg.style.display === 'flex') {
                modalCfg.style.display = 'none';
            }
            const panelIA = document.getElementById('ia-panel-lateral');
            if (panelIA) panelIA.style.display = 'none';

            const btn = document.getElementById('btn-config');
            if (btn) {
                targetCondicionalActivo = btn;
                listenerCondicionalActivo = () => {
                    setTimeout(() => siguiente(), 350);
                };
                btn.addEventListener('click', listenerCondicionalActivo, { once: true });
            }
        }
    },
    {
        id: "paso_11b_tab_teclado",
        getTargets: () => {
            asegurarModalConfigAbiertoEnTab('tab-atajos');
            const btnTab = document.querySelector("#modalConfig button[onclick*='tab-atajos']");
            return btnTab ? [btnTab] : [];
        },
        posicion: "right-panel",
        autoAvanzarTrasLectura: true,
        getTitulo: () => getTourText("tour-paso10-2-titulo", "⌨️ Paso 10.2: Pestaña de Teclado (Atajos)"),
        getInstruccion: () => getTourText("tour-paso10-2-inst", "En el apartado de <b>'Teclado'</b> encontrarás todos los atajos de la aplicación y podrás cambiarlos si lo deseas."),
        getDetalleExtra: () => getTourText("tour-paso10-2-det", "💡 Haz clic sobre cualquier tecla asignada para personalizarla o restablecer el mapeo original."),
        accionCondicional: (siguiente) => {
            asegurarModalConfigAbiertoEnTab('tab-atajos');
            const btnAudio = document.querySelector("#modalConfig button[onclick*='tab-karaoke']");
            if (btnAudio) {
                targetCondicionalActivo = btnAudio;
                listenerCondicionalActivo = () => {
                    setTimeout(() => siguiente(), 250);
                };
                btnAudio.addEventListener('click', listenerCondicionalActivo, { once: true });
            }
        }
    },
    {
        id: "paso_11c_tab_audio",
        getTargets: () => {
            asegurarModalConfigAbiertoEnTab('tab-karaoke');
            const btnTab = document.querySelector("#modalConfig button[onclick*='tab-karaoke']");
            return btnTab ? [btnTab] : [];
        },
        posicion: "right-panel",
        autoAvanzarTrasLectura: true,
        getTitulo: () => getTourText("tour-paso10-3-titulo", "🔊 Paso 10.3: Audio, Ecualizador, Clonación y Mezclador"),
        getInstruccion: () => getTourText("tour-paso10-3-inst", "En el apartado de <b>'Audio'</b> encontrarás el control de volúmenes, <b>Audio Ducking</b> (para atenuar música o videos de fondo), el <b>Ecualizador</b>, la <b>Clonación de voz</b>, el <b>Mezclador de voces</b> (compatible con los modelos <b>Kokoro</b> y <b>Pocket</b>) y la <b>Segmentación</b> de párrafos.<br><br>⏳ <i>Nota:</i> los modelos locales como Kokoro y Pocket son más pesados, por lo que pueden tardar un poco más en generar el audio."),
        getDetalleExtra: () => getTourText("tour-paso10-3-det", `<div style="line-height:1.45;">
            • <b>🎚️ Volúmenes y Ecualizador:</b> Ajusta la ganancia y frecuencias de la voz.<br>
            • <b>🧬 Clonación y Mezclador (Kokoro / Pocket):</b> Crea o combina voces (su procesamiento local es más pesado y demora un poco más).<br>
            • <b>🎧 Audio Ducking y ✂️ Segmentación:</b> Controla multimedia de fondo y saltos de párrafo/sangría.
        </div>`),
        accionCondicional: (siguiente) => {
            asegurarModalConfigAbiertoEnTab('tab-karaoke');
            const btnEstilo = document.querySelector("#modalConfig button[onclick*='tab-estilo']");
            if (btnEstilo) {
                targetCondicionalActivo = btnEstilo;
                listenerCondicionalActivo = () => {
                    setTimeout(() => siguiente(), 250);
                };
                btnEstilo.addEventListener('click', listenerCondicionalActivo, { once: true });
            }
        }
    },
    {
        id: "paso_11d_tab_estilo",
        getTargets: () => {
            asegurarModalConfigAbiertoEnTab('tab-estilo');
            const btnTab = document.querySelector("#modalConfig button[onclick*='tab-estilo']");
            return btnTab ? [btnTab] : [];
        },
        posicion: "right-panel",
        autoAvanzarTrasLectura: true,
        getTitulo: () => getTourText("tour-paso10-4-titulo", "🎨 Paso 10.4: Pestaña de Estilo y Diseño"),
        getInstruccion: () => getTourText("tour-paso10-4-inst", "En el apartado de <b>'Estilo'</b> puedes modificar el diseño del lector e incluso personalizar los colores del Karaoke o los botones que aparecen dentro del lector."),
        getDetalleExtra: () => getTourText("tour-paso10-4-det", "💡 Alterna entre el Modo Minimalista o Clásico y activa o desactiva el Modo Noche."),
        accionCondicional: (siguiente) => {
            asegurarModalConfigAbiertoEnTab('tab-estilo');
            const btnRendimiento = document.querySelector("#modalConfig button[onclick*='tab-rendimiento']");
            if (btnRendimiento) {
                targetCondicionalActivo = btnRendimiento;
                listenerCondicionalActivo = () => {
                    setTimeout(() => siguiente(), 250);
                };
                btnRendimiento.addEventListener('click', listenerCondicionalActivo, { once: true });
            }
        }
    },
    {
        id: "paso_11e_tab_rendimiento",
        getTargets: () => {
            asegurarModalConfigAbiertoEnTab('tab-rendimiento');
            const btnTab = document.querySelector("#modalConfig button[onclick*='tab-rendimiento']");
            return btnTab ? [btnTab] : [];
        },
        posicion: "right-panel",
        autoAvanzarTrasLectura: true,
        getTitulo: () => getTourText("tour-paso10-5-titulo", "⚡ Paso 10.5: Pestaña de Avanzado"),
        getInstruccion: () => getTourText("tour-paso10-5-inst", "En el apartado de <b>'Avanzado'</b> podrás jugar con los ajustes para mejorar la velocidad de lectura y la experiencia; considera que algunas de estas funciones pueden ser pesadas para tu equipo."),
        getDetalleExtra: () => getTourText("tour-paso10-5-det", "⚠️ Aquí puedes gestionar la precarga en RAM, hilos de CPU y motores de IA u OCR."),
        accionCondicional: (siguiente) => {
            asegurarModalConfigAbiertoEnTab('tab-rendimiento');
            const btnIdioma = document.getElementById('tab-idioma-btn') || document.querySelector("#modalConfig button[onclick*='tab-idioma']");
            if (btnIdioma) {
                targetCondicionalActivo = btnIdioma;
                listenerCondicionalActivo = () => {
                    setTimeout(() => siguiente(), 250);
                };
                btnIdioma.addEventListener('click', listenerCondicionalActivo, { once: true });
            }
        }
    },
    {
        id: "paso_11f_tab_idioma",
        getTargets: () => {
            asegurarModalConfigAbiertoEnTab('tab-idioma');
            const btnTab = document.getElementById('tab-idioma-btn') || document.querySelector("#modalConfig button[onclick*='tab-idioma']");
            return btnTab ? [btnTab] : [];
        },
        posicion: "right-panel",
        autoAvanzarTrasLectura: true,
        getTitulo: () => getTourText("tour-paso10-6-titulo", "🌐 Paso 10.6: Pestaña de Idioma"),
        getInstruccion: () => getTourText("tour-paso10-6-inst", "Y en el apartado de <b>'Idioma'</b> podrás seleccionar el idioma de la interfaz."),
        getDetalleExtra: () => getTourText("tour-paso10-6-det", "💡 Puedes cambiar el idioma de la aplicación en cualquier momento con un solo clic."),
        accionCondicional: (siguiente) => {
            asegurarModalConfigAbiertoEnTab('tab-idioma');
        }
    },
    {
        id: "paso_12_final",
        targetSelector: "body",
        sinSpotlightAnim: true,
        posicion: "center",
        getTitulo: () => getTourText("tour-paso12-final-titulo", "🎉 ¡Tour Completado!"),
        getInstruccion: () => getTourText("tour-paso12-final-inst", "¡Felicidades, has completado el tutorial de LiraLoud! Al pulsar en <b>'Finalizar Tour'</b>, la aplicación se reiniciará limpiamente para que comiences a disfrutar de tus lecturas."),
        getDetalleExtra: () => getTourText("tour-paso12-final-det", "🔄 Todo el entorno de demostración se limpiará automáticamente al finalizar."),
        accionCondicional: (siguiente) => {
            document.body.classList.remove('tour-config-abierto');
            const modalCfg = document.getElementById('modalConfig');
            if (modalCfg) modalCfg.style.display = 'none';
        }
    }
];
window.PASOS_HERR_OCR_CONFIG = PASOS_HERR_OCR_CONFIG;
