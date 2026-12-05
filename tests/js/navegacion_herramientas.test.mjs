import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoJS, cargarScript } from './harness.mjs';

test('buscadorPDF: navegarBusquedaPDF cicla resultados (+1/-1), tolera lista vacía y limpiarResaltadoBusqueda limpia estado', () => {
    let saltos = 0;
    let redibujos = 0;
    const env = crearEntornoJS({
        api: {},
        globals: {
            resaltadoBusqueda: null,
            irAPaginaDirecta: () => { saltos += 1; },
            dibujar: () => { redibujos += 1; },
            datosPagina: { factor_zoom: 1.5 },
        },
    });
    cargarScript(env.context, 'web/js/navegacion/buscadorPDF.js');

    const cnt = env.document.registrarElemento('span', 'busqueda-contador');
    const inpPag = env.document.registrarElemento('input', 'input-pagina-actual');

    // Lista vacía no hace nada
    env.window._busquedaListaGlobal = [];
    env.window.navegarBusquedaPDF(1);
    assert.equal(saltos, 0);

    // Con 2 resultados: wrap-around hacia adelante y atrás
    env.window._busquedaListaGlobal = [
        { pagina: 2, coords: [10, 20, 50, 35] },
        { pagina: 5, coords: [30, 40, 90, 55] },
    ];
    env.window._busquedaIdxActual = 0;

    env.window.navegarBusquedaPDF(1);
    assert.equal(env.window._busquedaIdxActual, 1);
    assert.equal(cnt.textContent, '2/2');
    assert.equal(inpPag.value, 5);
    assert.equal(env.window.resaltadoPagina, 4);

    // Wrap-around 1 -> 0
    env.window.navegarBusquedaPDF(1);
    assert.equal(env.window._busquedaIdxActual, 0);
    assert.equal(cnt.textContent, '1/2');
    assert.equal(inpPag.value, 2);

    // Wrap-around inverso 0 -> 1
    env.window.navegarBusquedaPDF(-1);
    assert.equal(env.window._busquedaIdxActual, 1);
    assert.equal(saltos, 3);

    env.window.limpiarResaltadoBusqueda(true);
    assert.equal(env.window.resaltadoBusqueda, null);
    assert.equal(env.window.resaltadoPagina, null);
    assert.equal(env.window._preservarResaltadoEnSalto, false);
    assert.equal(redibujos, 1);
});

test('atajos: formatearTecla normaliza combos y aplicarAtajosAlNavegador respeta textoEditandoActivo e inputs', () => {
    let modalesCerrados = 0;
    const env = crearEntornoJS({
        api: {},
        globals: {
            translateDynamicText: (k) => k,
            cerrarModalesAbiertos: () => { modalesCerrados += 1; },
            atajosConfig: { play_pause: ' ' },
            togglePlayPause: () => { env.window._played = true; },
        },
    });
    cargarScript(env.context, 'web/js/navegacion/atajos.js');

    assert.equal(env.window.formatearTecla(''), 'SIN ASIGNAR');
    assert.equal(env.window.formatearTecla('control+ '), 'CTRL+ESPACIO');
    assert.equal(env.window.formatearTecla('arrowup'), 'ARRIBA');
    assert.equal(env.window.formatearTecla('arrowright'), 'DER');

    env.window.aplicarAtajosAlNavegador();
    assert.equal(typeof env.document.onkeydown, 'function');

    // Con textoEditandoActivo = true, ignora teclas
    env.window.textoEditandoActivo = true;
    let blurred = false;
    env.document.onkeydown({
        key: 'Escape',
        target: { tagName: 'INPUT', getAttribute: () => null, blur: () => { blurred = true; } },
    });
    assert.equal(modalesCerrados, 0);
    assert.equal(blurred, false);

    // Con textoEditandoActivo = false y Escape dentro de INPUT -> cierra modales y hace blur
    env.window.textoEditandoActivo = false;
    env.document.onkeydown({
        key: 'Escape',
        target: { tagName: 'INPUT', getAttribute: () => null, blur: () => { blurred = true; } },
    });
    assert.equal(modalesCerrados, 1);
    assert.equal(blurred, true);
});

test('webReader: abrirLanzador, cerrarLanzador y _setBotonesBloqueados gestionan overlay y estado', () => {
    const env = crearEntornoJS({ api: {}, usarFakeTimers: true });
    cargarScript(env.context, 'web/js/navegacion/webReader.js');

    const overlay = env.document.registrarElemento('div', 'lira-lanzador-overlay');
    const grid = env.document.registrarElemento('div', 'lanzador-vista-grid');
    const urlInput = env.document.registrarElemento('input', 'lira-url-input', { value: 'https://ejemplo.com' });
    const btn1 = env.document.registrarElemento('button', 'btn-imp-1', { disabled: false });
    const btn2 = env.document.registrarElemento('button', 'btn-imp-2', { disabled: false });

    env.window.abrirLanzador();
    assert.equal(overlay.classList.contains('activo'), true);
    assert.equal(grid.style.display, 'block');

    env.window._setBotonesBloqueados(['btn-imp-1', 'btn-imp-2'], true);
    assert.equal(btn1.disabled, true);
    assert.equal(btn2.disabled, true);

    env.window._setBotonesBloqueados(['btn-imp-1', 'btn-imp-2'], false);
    assert.equal(btn1.disabled, false);
    assert.equal(btn2.disabled, false);

    env.window.cerrarLanzador();
    assert.equal(overlay.classList.contains('activo'), false);
    assert.equal(urlInput.value, '');
});

test('buscadorPDF: paginación "Buscar más" concatena lotes sin duplicados y oculta botón al finalizar', async () => {
    const llamadas = [];
    const env = crearEntornoJS({
        api: {
            buscar_texto_avanzado: async (query, pagIni, offIni) => {
                llamadas.push({ query, pagIni, offIni });
                if (pagIni === 0) {
                    return {
                        resultados: [
                            { pagina: 1, frase: '...uno...', coords: [10, 20, 40, 30] },
                            { pagina: 2, frase: '...dos...', coords: [15, 25, 45, 35] },
                        ],
                        hay_mas: true,
                        siguiente_pagina: 2,
                        siguiente_offset: 0,
                    };
                }
                return {
                    resultados: [
                        // Duplicado intencional del primer lote que debe ser ignorado
                        { pagina: 2, frase: '...dos...', coords: [15, 25, 45, 35] },
                        { pagina: 3, frase: '...tres...', coords: [20, 30, 50, 40] },
                    ],
                    hay_mas: false,
                    siguiente_pagina: null,
                    siguiente_offset: 0,
                };
            },
        },
        globals: {
            resaltadoBusqueda: null,
            irAPaginaDirecta: () => {},
            dibujar: () => {},
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/navegacion/buscadorPDF.js');

    env.document.registrarElemento('input', 'input-busqueda-pdf', { value: 'liraloud' });
    const cont = env.document.registrarElemento('div', 'resultados-busqueda');
    const cnt = env.document.registrarElemento('span', 'busqueda-contador');

    await env.window.ejecutarBusquedaPDF();
    assert.equal(env.window._busquedaListaGlobal.length, 2);
    assert.equal(cnt.textContent, '1/2+');
    const btnMas = cont.children.find((el) => el.id === 'btn-buscar-mas-pdf');
    assert.ok(btnMas, 'Debe mostrarse el botón Buscar más cuando hay_mas=true');

    await env.window.buscarMasResultadosPDF();
    assert.equal(llamadas.length, 2);
    assert.deepEqual(llamadas[1], { query: 'liraloud', pagIni: 2, offIni: 0 });
    assert.equal(env.window._busquedaListaGlobal.length, 3);
    assert.equal(cnt.textContent, '1/3');
    assert.equal(cont.children.some((el) => el.id === 'btn-buscar-mas-pdf'), false);
});

test('pdfEditorCursores + cuadroTexto: cursor move inmediato en borde punteado y text en interior editable', () => {
    const env = crearEntornoJS({ api: {}, usarFakeTimers: true });
    cargarScript(env.context, 'web/js/modulos/pdfEditorCursores.js');
    cargarScript(env.context, 'web/js/navegacion/cuadroTexto.js');

    const visor = env.document.registrarElemento('div', 'visor-container');
    const rectMock = { left: 100, top: 100, right: 260, bottom: 160, width: 160, height: 60 };

    // Helper puro: borde vs interior
    assert.equal(env.window.LiraEditorCursores.estaEnBordeElemento(103, 130, rectMock, 8), true);
    assert.equal(env.window.LiraEditorCursores.estaEnBordeElemento(180, 130, rectMock, 8), false);
    assert.equal(env.window.LiraEditorCursores.resolverCursorElementoEditable(103, 130, rectMock, 8), 'move');
    assert.equal(env.window.LiraEditorCursores.resolverCursorElementoEditable(180, 130, rectMock, 8), 'text');

    // Caja flotante: hover sobre borde sin hacer clic -> cursor move; centro -> cursor text
    env.window.crearCajaTextoFlotante(100, 100);
    const caja = visor.children[0];
    assert.ok(caja);
    caja.getBoundingClientRect = () => rectMock;

    const disparar = (el, tipo, evt) => {
        for (const fn of (el.listeners.get(tipo) || [])) fn(evt);
    };

    disparar(caja, 'mousemove', { clientX: 102, clientY: 130 });
    assert.equal(caja.style.cursor, 'move');

    disparar(caja, 'mousemove', { clientX: 180, clientY: 130 });
    assert.equal(caja.style.cursor, 'text');
});

test('pdfEditorUtils + menuContextualElementos: imán suave a 0°/90°/180°/270° y acción rápida Restablecer 0°', () => {
    let resetLlamadoCon = null;
    const env = crearEntornoJS({
        api: {},
        globals: {
            restablecerRotacionImagenMover: (el) => { resetLlamadoCon = el; },
        },
    });
    cargarScript(env.context, 'web/js/navegacion/pdfEditorUtils.js');
    cargarScript(env.context, 'web/js/navegacion/menuContextualElementos.js');

    const { aplicarImanRotacion } = env.window.LiraPdfEditorUtils;
    const plano = (o) => ({ delta: o.delta, total: o.total, snapped: o.snapped });
    // Snap suave desde base 0° hacia cardinales
    assert.deepEqual(plano(aplicarImanRotacion(3.2, 0)), { delta: 0, total: 0, snapped: true });
    assert.deepEqual(plano(aplicarImanRotacion(87.5, 0)), { delta: 90, total: 90, snapped: true });
    assert.deepEqual(plano(aplicarImanRotacion(178.1, 0)), { delta: 180, total: 180, snapped: true });
    assert.deepEqual(plano(aplicarImanRotacion(-88.0, 0)), { delta: -90, total: 270, snapped: true });
    // Retorno exacto a 0° desde una imagen previamente rotada a 30°
    assert.deepEqual(plano(aplicarImanRotacion(-27.8, 30)), { delta: -30, total: 0, snapped: true });
    // Ángulo libre fuera de tolerancia
    assert.equal(aplicarImanRotacion(22.5, 0).snapped, false);

    // Menú contextual de imagen incluye "Restablecer 0°" y dispara el reset
    const elImg = { id: 'img-0-0-5', tipo: 'imagen', xref: 5, bbox: [10, 10, 110, 80], angulo_rotacion: 30 };
    env.window.abrirMenuContextualElemento(elImg, 120, 140);
    const menu = env.document.getElementById('menu-contextual-elementos');
    assert.ok(menu);
    const buscarPorAccion = (nodo, acc) => {
        if (!nodo) return null;
        if (nodo.dataset && nodo.dataset.accion === acc) return nodo;
        for (const h of (nodo.children || [])) {
            const found = buscarPorAccion(h, acc);
            if (found) return found;
        }
        return null;
    };
    const itemReset = buscarPorAccion(menu, 'restablecer-0');
    assert.ok(itemReset, 'El submenú Rotar debe contener la acción Restablecer 0°');
    for (const fn of (itemReset.listeners.get('click') || [])) {
        fn({ preventDefault: () => {}, stopPropagation: () => {} });
    }
    assert.equal(resetLlamadoCon, elImg);
});
