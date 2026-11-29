// ==========================================================================
// 🔊 MOTOR DE LECTURA SECUENCIAL POR BLOQUES DE LIRAAI (CON KARAOKE 60 FPS)
// ==========================================================================

window.liraAIAudioState = {
    activo: false,
    sesionLocal: 0,
    contenedorPrincipal: null,
    btnId: null,
    bloques: [],              // [{ el, textoLimpio, oraciones, spans }]
    idxBloque: 0,
    idxOracion: 0,
    cursorPalabraEnBloque: 0,
    spansFraseActual: [],
    ultimoIdxPalabraFrase: -1,
    esSoloSeleccion: false
};

// 1. Limpieza estructural de markdown (los filtros fonéticos y médicos los aplica el motor central)
function extraerTextoLimpioParaLectura(textoMarkdown) {
    if (!textoMarkdown) return "";
    let t = String(textoMarkdown);

    // Quitar citas interactivas de Lira: [Pág. 3], [Página 1-2], [Fragmento 2], [Ref. 1]
    t = t.replace(/\[(?:P&aacute;g\.|P&aacute;gina|P&aacute;gs\.|P&Aacute;G\.|P&Aacute;GINA|P&Aacute;GS\.|Pag\.|Pagina|Pags\.|Pág\.|Página|Págs\.|Fragmento|Sección|Secci&oacute;n|Ref\.)\s*[\d\-,\s]+\]/gi, '');

    // Quitar bloques de código
    t = t.replace(/```[\s\S]*?```/g, '');

    // Quitar sintaxis markdown básica (encabezados, negritas, cursivas, código inline, tachados)
    t = t.replace(/^#{1,6}\s+/gm, '');
    t = t.replace(/\*\*([^*]+)\*\*/g, '$1');
    t = t.replace(/\*([^*]+)\*/g, '$1');
    t = t.replace(/`([^`]+)`/g, '$1');
    t = t.replace(/~~([^~]+)~~/g, '$1');

    // Quitar viñetas al inicio de línea
    t = t.replace(/^\s*[-*+]\s+/gm, '');

    // Quitar etiquetas HTML residuales
    t = t.replace(/<[^>]*>/g, '');

    // Normalizar espacios y saltos de línea
    t = t.replace(/\r\n|\r/g, '\n');
    t = t.replace(/[ \t]+/g, ' ').trim();

    return t;
}

// 2. Segmentación en oraciones naturales reutilizable
function segmentarTextoEnOracionesIA(textoLimpio) {
    if (!textoLimpio) return [];
    let fragmentos = [];
    const lineas = textoLimpio.split(/\n+/);

    for (let linea of lineas) {
        let l = linea.trim();
        if (!l) continue;
        const matches = l.match(/[^.!?:]+[.!?:]+(?=\s|$)|[^.!?:]+$/g);
        if (matches) {
            for (let m of matches) {
                let mTrim = m.trim();
                if (mTrim.length > 0) fragmentos.push(mTrim);
            }
        } else {
            fragmentos.push(l);
        }
    }
    return fragmentos.filter(s => s.length > 1);
}

// 3. Envolver palabras del DOM en spans interactivos para Karaoke sin romper el HTML
function envolverPalabrasKaraokeIA(elementoContenedor) {
    if (!elementoContenedor) return [];

    // Guardamos el HTML original para restaurar al terminar
    if (!elementoContenedor.getAttribute('data-k-orig-html')) {
        elementoContenedor.setAttribute('data-k-orig-html', elementoContenedor.innerHTML);
    }

    let palabraGlobalIdx = 0;
    let listaSpans = [];

    function recorrerNodos(nodo) {
        if (nodo.nodeType === Node.TEXT_NODE) {
            const texto = nodo.textContent;
            if (!texto.trim()) return;

            // Tokenizar por espacios en blanco manteniendo la puntuación
            const tokens = texto.split(/(\s+)/);
            const fragmento = document.createDocumentFragment();

            for (let token of tokens) {
                if (!token) continue;
                if (/^\s+$/.test(token)) {
                    fragmento.appendChild(document.createTextNode(token));
                } else {
                    const span = document.createElement('span');
                    span.className = 'ia-k-palabra';
                    span.textContent = token;
                    span.setAttribute('data-k-idx', palabraGlobalIdx);
                    listaSpans.push({
                        el: span,
                        texto: token.toLowerCase().replace(/[^\wáéíóúñü]/gi, ''),
                        globalIdx: palabraGlobalIdx
                    });
                    palabraGlobalIdx++;
                    fragmento.appendChild(span);
                }
            }
            nodo.parentNode.replaceChild(fragmento, nodo);
        } else if (nodo.nodeType === Node.ELEMENT_NODE) {
            // Ignorar botones de acciones de mensajes o listas de fuentes
            if (nodo.classList.contains('ia-msg-acciones') || nodo.classList.contains('ia-fuentes-box') || nodo.tagName === 'BUTTON' || nodo.tagName === 'SVG') {
                return;
            }
            const hijos = Array.from(nodo.childNodes);
            for (let hijo of hijos) {
                recorrerNodos(hijo);
            }
        }
    }

    recorrerNodos(elementoContenedor);
    return listaSpans;
}

// 4. Extractor de bloques legibles individuales dentro de un contenedor
function extraerBloquesLegiblesIA(contenedor) {
    let nodos = Array.from(contenedor.querySelectorAll('.ia-bloque-texto, p, li, h1, h2, h3, h4, blockquote'))
        .filter(el => {
            if (el.closest('.ia-msg-acciones, .ia-fuentes-box, button')) return false;
            const parent = el.parentElement?.closest('.ia-bloque-texto, p, li, h1, h2, h3, h4, blockquote');
            if (parent && contenedor.contains(parent)) return false;
            return el.innerText.trim().length > 0;
        });

    if (nodos.length === 0) {
        nodos = [contenedor];
    }

    return nodos.map(el => {
        const textoLimpio = extraerTextoLimpioParaLectura(el.innerText);
        const oraciones = segmentarTextoEnOracionesIA(textoLimpio);
        const spans = Array.from(el.querySelectorAll('.ia-k-palabra')).map(span => ({
            el: span,
            texto: (span.textContent || '').toLowerCase().replace(/[^\wáéíóúñü]/gi, '')
        }));
        return {
            el: el,
            textoLimpio: textoLimpio,
            oraciones: oraciones,
            spans: spans
        };
    }).filter(b => b.oraciones.length > 0);
}

// 5. Iniciar o alternar lectura fluida por bloques (igual que en el visor de PDF)
window.liraIniciarLecturaSecuencial = function (contenedorPrincipal, bloqueInicialEl = null, btnId = null, soloTextoSeleccion = null) {
    if (!contenedorPrincipal) return;

    // Si ya estamos reproduciendo este mismo botón o contenedor y no se solicitó saltar a un bloque nuevo
    if (window.liraAIAudioState.activo && window.liraAIAudioState.contenedorPrincipal === contenedorPrincipal && !bloqueInicialEl) {
        window.liraDetenerLectura();
        return;
    }

    // Detener cualquier lectura previa limpiamente
    if (window.liraAIAudioState.activo) {
        window.liraDetenerLectura();
    }

    // Caso A: Modo Lectura de Selección Específica
    if (soloTextoSeleccion && soloTextoSeleccion.trim().length > 1) {
        const textoLimpio = extraerTextoLimpioParaLectura(soloTextoSeleccion);
        const oraciones = segmentarTextoEnOracionesIA(textoLimpio);
        if (oraciones.length === 0) {
            mostrarToastLira("No se detectaron oraciones para leer.", 'advertencia');
            return;
        }

        const spansTotales = envolverPalabrasKaraokeIA(contenedorPrincipal);
        contenedorPrincipal.classList.add('ia-lectura-activa');

        let spansAjustados = spansTotales;
        const primeraPalabraSel = textoLimpio.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^\wáéíóúñü]/gi, '') || "";
        const matchIdx = spansTotales.findIndex(s => s.texto && s.texto.includes(primeraPalabraSel));
        if (matchIdx !== -1) {
            spansAjustados = spansTotales.slice(matchIdx);
        }

        const sesionId = _iniciarEstadoLecturaSecuencialIA(
            contenedorPrincipal, btnId,
            [{ el: contenedorPrincipal, textoLimpio, oraciones, spans: spansAjustados }],
            0, true
        );
        mostrarToastLira(`Leyendo selección (${oraciones.length} frases)...`, 'audio');
        reproducirPasoIA(sesionId);
        return;
    }

    // Caso B: Lectura Fluida Secuencial de Bloques
    envolverPalabrasKaraokeIA(contenedorPrincipal);
    contenedorPrincipal.classList.add('ia-lectura-activa');

    const listaBloques = extraerBloquesLegiblesIA(contenedorPrincipal);
    if (listaBloques.length === 0) {
        mostrarToastLira("No hay contenido legible en esta respuesta.", 'advertencia');
        window.liraDetenerLectura();
        return;
    }

    // Encontrar índice del bloque inicial si se hizo clic en uno
    let idxInicial = 0;
    if (bloqueInicialEl) {
        const found = listaBloques.findIndex(b => b.el === bloqueInicialEl || b.el.contains(bloqueInicialEl) || bloqueInicialEl.contains(b.el));
        if (found !== -1) idxInicial = found;
    }

    const sesionId = _iniciarEstadoLecturaSecuencialIA(contenedorPrincipal, btnId, listaBloques, idxInicial, false);
    const totalBloquesRestantes = listaBloques.length - idxInicial;
    mostrarToastLira(`Lectura fluida (${totalBloquesRestantes} ${totalBloquesRestantes === 1 ? 'bloque' : 'bloques'})...`, 'audio');

    reproducirPasoIA(sesionId);
};

function _iniciarEstadoLecturaSecuencialIA(contenedorPrincipal, btnId, bloques, idxBloque, esSoloSeleccion) {
    const sesionId = Date.now();
    Object.assign(window.liraAIAudioState, {
        sesionLocal: sesionId,
        activo: true,
        contenedorPrincipal,
        btnId,
        bloques,
        idxBloque,
        idxOracion: 0,
        cursorPalabraEnBloque: 0,
        esSoloSeleccion
    });
    actualizarBotonLecturaIA(btnId, true);
    return sesionId;
}

// Alias compatible
window.liraToggleLectura = function (textoBruto, btnId, esSeleccion = false, contenedorTarget = null) {
    if (contenedorTarget) {
        window.liraIniciarLecturaSecuencial(contenedorTarget, null, btnId, esSeleccion ? textoBruto : null);
    }
};

// 6. Bucle secuencial paso a paso (un bloque sigue a otro de manera fluida y continua)
function reproducirPasoIA(sesionId) {
    if (!window.liraAIAudioState.activo || window.liraAIAudioState.sesionLocal !== sesionId) {
        return;
    }

    const state = window.liraAIAudioState;

    // ¿Se terminaron todos los bloques de la respuesta?
    if (state.idxBloque >= state.bloques.length) {
        mostrarToastLira("Lectura de respuesta completada.", 'exito');
        window.liraDetenerLectura();
        return;
    }

    const bloqueActual = state.bloques[state.idxBloque];

    // Si estamos en la primera oración del bloque, actualizar resaltado de bloque y auto-scroll
    if (state.idxOracion === 0) {
        document.querySelectorAll('.ia-bloque-reproduciendo').forEach(el => el.classList.remove('ia-bloque-reproduciendo'));
        if (bloqueActual.el && bloqueActual.el !== state.contenedorPrincipal) {
            bloqueActual.el.classList.add('ia-bloque-reproduciendo');
            try {
                bloqueActual.el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            } catch (e) { }
        }
        state.cursorPalabraEnBloque = 0;
    }

    // ¿Se terminaron las oraciones de este bloque específico?
    if (state.idxOracion >= bloqueActual.oraciones.length) {
        if (bloqueActual.el) bloqueActual.el.classList.remove('ia-bloque-reproduciendo');
        state.idxBloque++;
        state.idxOracion = 0;
        state.cursorPalabraEnBloque = 0;

        setTimeout(() => {
            if (window.liraAIAudioState.activo && window.liraAIAudioState.sesionLocal === sesionId) {
                reproducirPasoIA(sesionId);
            }
        }, 130); // Pausa natural entre párrafos/bloques
        return;
    }

    const frase = bloqueActual.oraciones[state.idxOracion];
    state.idxOracion++;

    // Preparar lote de spans para el Karaoke de esta frase
    if (bloqueActual.spans && bloqueActual.spans.length > 0) {
        const palabrasFrase = frase.trim().split(/\s+/).filter(w => w.length > 0);
        const cantPalabras = palabrasFrase.length;
        const inicio = state.cursorPalabraEnBloque;
        const fin = Math.min(bloqueActual.spans.length, inicio + cantPalabras);

        state.spansFraseActual = bloqueActual.spans.slice(inicio, fin);
        state.cursorPalabraEnBloque = fin;
        state.ultimoIdxPalabraFrase = -1;

        state.spansFraseActual.forEach(s => {
            if (s.el) s.el.className = 'ia-k-palabra';
        });
    } else {
        state.spansFraseActual = [];
    }

    if (typeof hablarTexto === 'function') {
        hablarTexto(frase, () => {
            // Callback al terminar la frase actual
            if (state.spansFraseActual) {
                state.spansFraseActual.forEach(s => {
                    if (s.el) s.el.className = 'ia-k-palabra ia-k-palabra-leida';
                });
            }

            setTimeout(() => {
                if (window.liraAIAudioState.activo && window.liraAIAudioState.sesionLocal === sesionId) {
                    reproducirPasoIA(sesionId);
                }
            }, 60); // Pausa natural entre oraciones
        });
    } else {
        console.warn("⚠️ [LiraAI] hablarTexto no está disponible.");
        window.liraDetenerLectura();
    }
}

// 7. Actualizador de Karaoke a 60 FPS (invocado desde loopKaraokeAltaPrecision de motorPiper.js)
window.actualizarKaraokeIA = function (tiempoAudioActual, pAudio, pIdx) {
    if (!window.liraAIAudioState.activo || !window.liraAIAudioState.spansFraseActual || window.liraAIAudioState.spansFraseActual.length === 0) {
        return;
    }

    const totalPalabras = window.liraAIAudioState.spansFraseActual.length;
    let targetIdx = -1;

    if (window.partituraActual && window.partituraActual.length > 0) {
        if (pAudio && pAudio.vIdx !== undefined) {
            targetIdx = Math.min(totalPalabras - 1, Math.max(0, pAudio.vIdx));
        } else if (pIdx !== -1) {
            targetIdx = Math.min(totalPalabras - 1, pIdx);
        } else {
            const ultima = window.partituraActual[window.partituraActual.length - 1];
            const durTotal = (ultima && ultima.e > 0) ? ultima.e : 1.0;
            const progresoRel = Math.max(0, Math.min(1, tiempoAudioActual / durTotal));
            targetIdx = Math.min(totalPalabras - 1, Math.floor(progresoRel * totalPalabras));
        }
    } else if (pIdx !== -1) {
        targetIdx = Math.min(totalPalabras - 1, pIdx);
    }

    if (targetIdx === window.liraAIAudioState.ultimoIdxPalabraFrase) {
        return;
    }
    window.liraAIAudioState.ultimoIdxPalabraFrase = targetIdx;

    for (let i = 0; i < totalPalabras; i++) {
        const item = window.liraAIAudioState.spansFraseActual[i];
        if (!item || !item.el) continue;

        if (i < targetIdx) {
            if (item.el.className !== 'ia-k-palabra ia-k-palabra-leida') {
                item.el.className = 'ia-k-palabra ia-k-palabra-leida';
            }
        } else if (i === targetIdx) {
            if (item.el.className !== 'ia-k-palabra ia-k-palabra-activa') {
                item.el.className = 'ia-k-palabra ia-k-palabra-activa';
                // Auto-scroll suave para mantener la palabra activa a la vista
                try {
                    item.el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
                } catch (e) { }
            }
        } else {
            if (item.el.className !== 'ia-k-palabra') {
                item.el.className = 'ia-k-palabra';
            }
        }
    }
};

// 8. Detener lectura de LiraAI y restaurar DOM limpio
window.liraDetenerLectura = function () {
    const btnId = window.liraAIAudioState.btnId;
    const contenedor = window.liraAIAudioState.contenedorPrincipal;

    // Restaurar HTML original del contenedor para no dejar residuos de spans
    if (contenedor) {
        const origHtml = contenedor.getAttribute('data-k-orig-html');
        if (origHtml) {
            contenedor.innerHTML = origHtml;
            contenedor.removeAttribute('data-k-orig-html');
        }
        contenedor.classList.remove('ia-lectura-activa');
    }

    document.querySelectorAll('.ia-bloque-reproduciendo').forEach(el => {
        el.classList.remove('ia-bloque-reproduciendo');
    });

    window.liraAIAudioState.activo = false;
    window.liraAIAudioState.sesionLocal = 0;
    window.liraAIAudioState.contenedorPrincipal = null;
    window.liraAIAudioState.btnId = null;
    window.liraAIAudioState.bloques = [];
    window.liraAIAudioState.idxBloque = 0;
    window.liraAIAudioState.idxOracion = 0;
    window.liraAIAudioState.cursorPalabraEnBloque = 0;
    window.liraAIAudioState.spansFraseActual = [];
    window.liraAIAudioState.ultimoIdxPalabraFrase = -1;
    window.liraAIAudioState.esSoloSeleccion = false;

    if (btnId) {
        actualizarBotonLecturaIA(btnId, false);
    }

    document.querySelectorAll('.ia-btn-reading').forEach(b => {
        b.classList.remove('ia-btn-reading');
        const icon = b.querySelector('.ia-btn-icon');
        const txt = b.querySelector('.ia-btn-texto');
        if (icon) icon.innerText = '🔊';
        if (txt) txt.innerText = 'Escuchar';
        if (!icon && !txt) b.innerText = '🔊 Escuchar';
    });

    if (typeof detenerLectura === 'function') {
        detenerLectura(true);
    }
};

// 9. Helpers de UI para botones de audio
function actualizarBotonLecturaIA(btnId, isPlaying) {
    if (!btnId) return;
    const btn = document.getElementById(btnId);
    if (!btn) return;

    if (isPlaying) {
        btn.classList.add('ia-btn-reading');
        const icon = btn.querySelector('.ia-btn-icon');
        const txt = btn.querySelector('.ia-btn-texto');
        if (icon) icon.innerText = '⏹️';
        if (txt) txt.innerText = 'Detener';
        if (!icon && !txt) btn.innerText = '⏹️ Detener';
    } else {
        btn.classList.remove('ia-btn-reading');
        const icon = btn.querySelector('.ia-btn-icon');
        const txt = btn.querySelector('.ia-btn-texto');
        if (icon) icon.innerText = '🔊';
        if (txt) txt.innerText = 'Escuchar';
        if (!icon && !txt) btn.innerText = '🔊 Escuchar';
    }
}

// Buffer de última selección de texto del usuario en el panel de IA
window._liraUltimaSeleccion = { texto: "", time: 0 };
document.addEventListener('selectionchange', () => {
    try {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed) {
            const txt = sel.toString().trim();
            if (txt.length > 1) {
                window._liraUltimaSeleccion = {
                    texto: txt,
                    time: Date.now()
                };
            }
        }
    } catch (e) { }
});

function _obtenerSeleccionActivaLecturaIA() {
    let sel = (window.getSelection ? window.getSelection().toString() : '').trim();
    if (!sel && window._liraUltimaSeleccion && (Date.now() - window._liraUltimaSeleccion.time < 2500)) {
        sel = window._liraUltimaSeleccion.texto;
    }
    return (sel && sel.length > 1) ? sel : null;
}

function _copiarTextoAlPortapapelesIA(texto, msgExito) {
    navigator.clipboard.writeText(texto).then(() => {
        mostrarToastLira(msgExito, 'portapapeles');
    }).catch(() => {
        liraAlert("No se pudo copiar automáticamente.", 'advertencia');
    });
}

// 10. Handlers de acciones para mensajes de Chat (con lectura secuencial y soporte de selección)
window.liraToggleLecturaMensaje = function (msgId) {
    const msgDiv = document.getElementById(msgId);
    const cuerpo = msgDiv ? msgDiv.querySelector('.ia-burbuja') : null;
    if (!cuerpo) return;
    window.liraIniciarLecturaSecuencial(cuerpo, null, `btn-escuchar-${msgId}`, _obtenerSeleccionActivaLecturaIA());
};

window.liraCopiarTextoMensaje = function (msgId) {
    let txtACopiar = (window._liraTextosMap && window._liraTextosMap[msgId]) ? window._liraTextosMap[msgId] : null;
    if (!txtACopiar) {
        const msgDiv = document.getElementById(msgId);
        const cuerpo = msgDiv ? msgDiv.querySelector('.ia-burbuja') : null;
        if (cuerpo) txtACopiar = cuerpo.innerText;
    }
    if (!txtACopiar) return;
    _copiarTextoAlPortapapelesIA(txtACopiar, "Respuesta copiada al portapapeles.");
};

// 11. Handlers de acciones para resultado de Solicitudes Rápidas (con lectura secuencial y selección)
function copiarResultadoIA() {
    const cuerpo = document.getElementById('ia-resultado-cuerpo');
    if (!cuerpo) return;
    const texto = cuerpo.getAttribute('data-texto-plano') || cuerpo.innerText;
    _copiarTextoAlPortapapelesIA(texto, "Copiado al portapapeles con éxito.");
}

function escucharResultadoIA() {
    if (window.modoSoloLecturaActivo) {
        if (typeof window.notificarBloqueoSoloLectura === 'function') {
            window.notificarBloqueoSoloLectura();
        }
        return;
    }
    const cuerpo = document.getElementById('ia-resultado-cuerpo');
    if (!cuerpo) return;
    window.liraIniciarLecturaSecuencial(cuerpo, null, 'btn-ia-escuchar-solicitud', _obtenerSeleccionActivaLecturaIA());
}


// 12. Delegación global de eventos para "Lectura interactiva al hacer clic en bloque"
document.addEventListener('click', (e) => {
    // 1. Verificar si la opción está activa
    const chk = document.getElementById('chk-ia-leer-bloque');
    if (chk && !chk.checked) return;

    // 2. Si el clic fue en un elemento interactivo (botones, enlaces, citas [Pág. X], inputs, etc.), no intervenir
    if (e.target.closest('button, a, .ia-cite-badge, .ia-btn-accion-msg, .ia-fuentes-toggle, input, textarea, select, svg')) {
        return;
    }

    // 3. Si el usuario está realizando una selección con el ratón (más de 2 letras seleccionadas), priorizar selección
    const sel = (window.getSelection ? window.getSelection().toString() : '').trim();
    if (sel && sel.length > 2) {
        return;
    }

    // 4. Buscar si el clic ocurrió dentro de un bloque legible en Chat o Solicitudes
    const bloque = e.target.closest('.ia-bloque-texto, .ia-burbuja p, .ia-burbuja li, .ia-burbuja h1, .ia-burbuja h2, .ia-burbuja h3, .ia-burbuja h4, .ia-burbuja blockquote, #ia-resultado-cuerpo p, #ia-resultado-cuerpo li, #ia-resultado-cuerpo h1, #ia-resultado-cuerpo h2, #ia-resultado-cuerpo h3, #ia-resultado-cuerpo h4, #ia-resultado-cuerpo blockquote');
    if (!bloque) return;

    // Identificar el contenedor principal de la respuesta (la burbuja del mensaje o el cuerpo de resultados)
    const contenedorPrincipal = bloque.closest('.ia-burbuja') || bloque.closest('#ia-resultado-cuerpo');
    if (!contenedorPrincipal) return;

    // Identificar el ID del botón principal asociado si existe
    const msgDiv = bloque.closest('.ia-mensaje');
    const btnId = msgDiv ? `btn-escuchar-${msgDiv.id}` : (bloque.closest('#ia-resultado-cuerpo') ? 'btn-ia-escuchar-solicitud' : null);

    // Si ya estamos reproduciendo activamente en este mismo contenedor:
    if (window.liraAIAudioState.activo && window.liraAIAudioState.contenedorPrincipal === contenedorPrincipal && Array.isArray(window.liraAIAudioState.bloques) && window.liraAIAudioState.bloques.length > 0) {
        const idxTarget = window.liraAIAudioState.bloques.findIndex(b => b.el === bloque || b.el.contains(bloque) || bloque.contains(b.el));

        // Caso 1: Clic en el bloque que está sonando actualmente -> Detener/Pausar
        if (idxTarget === window.liraAIAudioState.idxBloque) {
            window.liraDetenerLectura();
            return;
        }

        // Caso 2: Clic en otro bloque -> Saltar inmediatamente a ese bloque y continuar fluidamente
        if (idxTarget !== -1) {
            if (typeof detenerLectura === 'function') {
                detenerLectura(false); // Detiene el audio de Piper sin restaurar DOM
            }
            window.liraAIAudioState.sesionLocal = Date.now();
            const sesionId = window.liraAIAudioState.sesionLocal;
            window.liraAIAudioState.idxBloque = idxTarget;
            window.liraAIAudioState.idxOracion = 0;
            window.liraAIAudioState.cursorPalabraEnBloque = 0;
            mostrarToastLira(`Continuando desde bloque ${idxTarget + 1}...`, 'reproducir');
            reproducirPasoIA(sesionId);
            return;
        }
    }

    // Si no estábamos reproduciendo o el clic fue en otra respuesta/mensaje:
    window.liraIniciarLecturaSecuencial(contenedorPrincipal, bloque, btnId, null);
});
