/**
 * Helper puro y centralizado para cursores dinámicos del editor básico de PDF.
 * Mantiene todas las funciones con baja complejidad ciclomática (CC < 5).
 */
(function () {
    const MAPA_CURSORES_EDITOR = {
        navegacion: 'default',
        figura: 'crosshair',
        mover: 'grab',
        borde: 'move',
        arrastrando: 'grabbing',
        texto: 'text'
    };

    const MAPA_CLASES_MODO_EDITOR = {
        figura: 'editor-modo-figura',
        texto: 'editor-modo-texto',
        mover: 'editor-modo-mover'
    };

    const MAPA_CURSORES_HANDLE = {
        nw: 'nwse-resize',
        se: 'nwse-resize',
        ne: 'nesw-resize',
        sw: 'nesw-resize',
        n: 'ns-resize',
        s: 'ns-resize',
        e: 'ew-resize',
        w: 'ew-resize'
    };

    const CLASES_MODO = Object.values(MAPA_CLASES_MODO_EDITOR);
    const CLASES_RESIZE = [
        'editor-redimensionando-nwse',
        'editor-redimensionando-nesw',
        'editor-redimensionando-ns',
        'editor-redimensionando-ew'
    ];

    const PRIORIDAD_HERRAMIENTAS = [
        { key: 'figura', check: () => Boolean(window.modoFigurasActivo) },
        { key: 'texto', check: () => Boolean(window.modoEditorTextoActivo || window.modoCuadroTextoActivo) },
        { key: 'mover', check: () => Boolean(window.modoMoverElementosActivo) }
    ];

    function resolverModoCursorActivo() {
        const activa = PRIORIDAD_HERRAMIENTAS.find((item) => item.check());
        return activa ? activa.key : 'navegacion';
    }

    function sincronizarCursorVisor() {
        const modo = resolverModoCursorActivo();
        aplicarModoCursorEditor(modo);
        if (
            modo === 'navegacion' &&
            typeof window.actualizarCursorSubrayador === 'function' &&
            (window.modoSubrayadorActivo || window.modoBorradorActivo)
        ) {
            window.actualizarCursorSubrayador();
        }
        return modo;
    }

    function resolverCursorEditor(herramienta) {
        return MAPA_CURSORES_EDITOR[herramienta] || 'default';
    }

    function resolverCursorHandle(dir) {
        return MAPA_CURSORES_HANDLE[dir] || 'default';
    }

    function aplicarModoCursorEditor(herramienta, objetivo) {
        const container = objetivo || document.getElementById('visor-container');
        const canvas = document.getElementById('lienzo-pdf');
        const claseActiva = MAPA_CLASES_MODO_EDITOR[herramienta];

        [container, canvas].forEach((el) => {
            if (!el) return;
            CLASES_MODO.forEach((cls) => el.classList.remove(cls));
            if (claseActiva) {
                el.classList.add(claseActiva);
            } else {
                el.style.cursor = '';
            }
        });
    }

    function setEstadoArrastreCursorEditor(activo, dirResize) {
        const body = document.body;
        if (!body) return;
        body.classList.remove('editor-arrastrando', ...CLASES_RESIZE);
        if (!activo) return;

        if (dirResize && MAPA_CURSORES_HANDLE[dirResize]) {
            const tipo = MAPA_CURSORES_HANDLE[dirResize].replace('-resize', '');
            body.classList.add(`editor-redimensionando-${tipo}`);
            return;
        }
        body.classList.add('editor-arrastrando');
    }

    function estaEnBordeElemento(clientX, clientY, rect, margen = 8) {
        if (!rect || typeof clientX !== 'number' || typeof clientY !== 'number') return false;
        const m = Math.max(2, Number(margen) || 8);
        return (
            clientX <= rect.left + m ||
            clientX >= rect.right - m ||
            clientY <= rect.top + m ||
            clientY >= rect.bottom - m
        );
    }

    function resolverCursorElementoEditable(clientX, clientY, rect, margen = 8, cursorInterior = 'text') {
        return estaEnBordeElemento(clientX, clientY, rect, margen) ? 'move' : cursorInterior;
    }

    function aplicarCursorHoverBorde(el, clientX, clientY, cursorInterior = 'text', margen = 8) {
        if (!el || typeof el.getBoundingClientRect !== 'function') return cursorInterior;
        const cursor = resolverCursorElementoEditable(
            clientX,
            clientY,
            el.getBoundingClientRect(),
            margen,
            cursorInterior
        );
        el.style.cursor = cursor;
        return cursor;
    }

    window.LiraEditorCursores = {
        MAPA_CURSORES_EDITOR,
        MAPA_CURSORES_HANDLE,
        resolverCursorEditor,
        resolverCursorHandle,
        resolverModoCursorActivo,
        sincronizarCursorVisor,
        aplicarModoCursorEditor,
        setEstadoArrastreCursorEditor,
        estaEnBordeElemento,
        resolverCursorElementoEditable,
        aplicarCursorHoverBorde
    };
})();
