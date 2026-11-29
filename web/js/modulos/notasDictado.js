// ==========================================================================
// 3. DICTADO POR VOZ LOCAL BAJO DEMANDA (MEDIARECORDER -> FASTER-WHISPER)
// ==========================================================================

let _mediaRecorderDictado = null;
let _mediaStreamDictado = null;
let _chunksAudioDictado = [];
let _mimeTypeDictado = 'audio/webm';
let reconociendoVozActivo = false;
let _transcribiendoDictado = false;
let editorDictadoActualId = null;
let btnDictadoActualId = null;

window.idiomaDictadoActual = window.idiomaDictadoActual || 'auto';

const _MIME_CANDIDATOS_DICTADO = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
    'audio/mp4'
];

const _ESTADOS_BTN_DICTADO = {
    grabando: { clase: true, title: '🎙️ Grabando... Clic para transcribir', texto: 'Detener' },
    procesando: { clase: false, title: 'Transcribiendo audio localmente...', texto: 'Procesando...' },
    inactivo: { clase: false, title: 'Dictar con Micrófono', texto: 'Dictar' }
};

function _seleccionarMimeTypeDictado() {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
        return '';
    }
    return _MIME_CANDIDATOS_DICTADO.find(m => MediaRecorder.isTypeSupported(m)) || '';
}

function _actualizarEstadoBtnDictado(btn, estado) {
    if (!btn) return;
    const cfg = _ESTADOS_BTN_DICTADO[estado] || _ESTADOS_BTN_DICTADO.inactivo;
    btn.classList.toggle('grabando', cfg.clase);
    btn.disabled = estado === 'procesando';
    btn.title = cfg.title;
    const spanTxt = btn.querySelector('.btn-mic-txt');
    if (spanTxt) spanTxt.innerText = cfg.texto;
}

function _resolverIdiomaDictado() {
    const sel = document.getElementById('sel-idioma-dictado');
    if (sel && sel.value) return sel.value;
    return window.idiomaDictadoActual || 'auto';
}

function inicializarSelectorIdiomaDictado(valorInicial = null) {
    const sel = document.getElementById('sel-idioma-dictado');
    if (!sel) return;
    if (sel.options.length === 0) {
        const optAuto = document.createElement('option');
        optAuto.value = 'auto';
        optAuto.textContent = 'Detección automática';
        sel.appendChild(optAuto);
    }
    if (sel.options.length <= 1 && typeof window.poblarSelectIdiomas === 'function') {
        window.poblarSelectIdiomas(sel);
    }
    if (valorInicial) {
        sel.value = valorInicial;
        window.idiomaDictadoActual = sel.value || 'auto';
    }
}

window.inicializarSelectorIdiomaDictado = inicializarSelectorIdiomaDictado;

function _liberarStreamDictado() {
    if (!_mediaStreamDictado) return;
    _mediaStreamDictado.getTracks().forEach(track => track.stop());
    _mediaStreamDictado = null;
}

function _blobABase64Dictado(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const res = String(reader.result || '');
            const idx = res.indexOf(',');
            resolve(idx >= 0 ? res.slice(idx + 1) : res);
        };
        reader.onerror = () => reject(new Error('No se pudo leer el audio grabado.'));
        reader.readAsDataURL(blob);
    });
}

async function _notificarDictado(mensaje) {
    if (typeof liraAlert === 'function') {
        await liraAlert(mensaje, 'mic');
    }
}

function _mensajeErrorMicrofonoDictado(err) {
    const nombre = err && err.name;
    if (nombre === 'NotAllowedError' || nombre === 'PermissionDeniedError') {
        return 'Permiso de micrófono denegado. Permite el acceso al micrófono para usar el dictado.';
    }
    if (nombre === 'NotFoundError' || nombre === 'DevicesNotFoundError') {
        return 'No se detectó ningún micrófono disponible.';
    }
    return 'No se pudo acceder al micrófono para iniciar el dictado.';
}

async function _enviarAudioATranscripcion(blob, editorId) {
    if (typeof eel === 'undefined' || typeof eel.transcribir_dictado_voz !== 'function') {
        await _notificarDictado('El servicio local de transcripción no está disponible.');
        return;
    }
    const base64 = await _blobABase64Dictado(blob);
    const idioma = _resolverIdiomaDictado();
    const res = await eel.transcribir_dictado_voz(base64, _mimeTypeDictado, idioma)();
    if (res && res.exito) {
        if (res.texto) insertarTextoEnEditor(editorId, res.texto);
        return;
    }
    await _notificarDictado((res && res.error) || 'No se pudo transcribir el audio grabado.');
}

async function _procesarAudioGrabadoDictado(editorId, btnId) {
    const btn = document.getElementById(btnId);
    const chunks = _chunksAudioDictado;
    _chunksAudioDictado = [];
    _liberarStreamDictado();

    if (!chunks.length) {
        _actualizarEstadoBtnDictado(btn, 'inactivo');
        return;
    }

    _transcribiendoDictado = true;
    _actualizarEstadoBtnDictado(btn, 'procesando');
    try {
        const blob = new Blob(chunks, { type: _mimeTypeDictado || 'audio/webm' });
        await _enviarAudioATranscripcion(blob, editorId);
    } catch (err) {
        console.error('[Dictado] Error durante la transcripción:', err);
        await _notificarDictado('Error al transcribir el audio grabado.');
    } finally {
        _transcribiendoDictado = false;
        _actualizarEstadoBtnDictado(btn, 'inactivo');
    }
}

async function toggleDictadoVoz(editorId = 'nota-editor-content', btnId = 'btn-dictar-nota-general') {
    if (_transcribiendoDictado) return;
    if (reconociendoVozActivo) {
        detenerDictadoVoz();
        return;
    }
    await iniciarDictadoVoz(editorId, btnId);
}

async function iniciarDictadoVoz(editorId, btnId) {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof MediaRecorder === 'undefined') {
        await _notificarDictado('Tu entorno no soporta grabación de audio con MediaRecorder.');
        return;
    }

    const btn = document.getElementById(btnId);
    try {
        _mediaStreamDictado = await navigator.mediaDevices.getUserMedia({ audio: true });
        _mimeTypeDictado = _seleccionarMimeTypeDictado() || 'audio/webm';
        const opciones = _seleccionarMimeTypeDictado() ? { mimeType: _mimeTypeDictado } : undefined;
        _chunksAudioDictado = [];
        editorDictadoActualId = editorId;
        btnDictadoActualId = btnId;

        _mediaRecorderDictado = new MediaRecorder(_mediaStreamDictado, opciones);
        _mediaRecorderDictado.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) _chunksAudioDictado.push(ev.data);
        };
        _mediaRecorderDictado.onstop = () => {
            _mediaRecorderDictado = null;
            reconociendoVozActivo = false;
            _procesarAudioGrabadoDictado(editorId, btnId);
        };

        _mediaRecorderDictado.start();
        reconociendoVozActivo = true;
        _actualizarEstadoBtnDictado(btn, 'grabando');
    } catch (err) {
        console.warn('[Dictado] Error al iniciar grabación:', err);
        _liberarStreamDictado();
        reconociendoVozActivo = false;
        _actualizarEstadoBtnDictado(btn, 'inactivo');
        await _notificarDictado(_mensajeErrorMicrofonoDictado(err));
    }
}

function detenerDictadoVoz() {
    reconociendoVozActivo = false;
    if (_mediaRecorderDictado && _mediaRecorderDictado.state !== 'inactive') {
        try { _mediaRecorderDictado.stop(); } catch (e) { _liberarStreamDictado(); }
        return;
    }
    _mediaRecorderDictado = null;
    _liberarStreamDictado();
    if (btnDictadoActualId) {
        _actualizarEstadoBtnDictado(document.getElementById(btnDictadoActualId), 'inactivo');
    }
}

function insertarTextoEnEditor(editorId, texto) {
    const editor = document.getElementById(editorId);
    if (!editor) return;
    editor.focus();

    const textoFormateado = texto.charAt(0).toUpperCase() + texto.slice(1);
    const contenidoActual = editor.innerHTML.trim();
    if (contenidoActual === '' || contenidoActual === '<br>') {
        editor.innerHTML = textoFormateado + '. ';
    } else {
        editor.innerHTML = editor.innerHTML + ' ' + textoFormateado + '. ';
    }

    editor.scrollTop = editor.scrollHeight;
    if (editorId === 'nota-editor-content' && window.notaSeleccionadaActual) {
        window.notaSeleccionadaActual.contenido = editor.innerHTML;
    }
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => inicializarSelectorIdiomaDictado());
}
