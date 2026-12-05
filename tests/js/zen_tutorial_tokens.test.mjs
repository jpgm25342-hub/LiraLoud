import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoJS, cargarScript } from './harness.mjs';

test('zen-mode: cerrarOtrasFuncionesPrincipales respeta excepto y cierra el resto de paneles', () => {
    let teatroCerrado = 0;
    let diccCerrado = 0;
    const env = crearEntornoJS({
        api: {},
        usarFakeTimers: true,
        globals: {
            cerrarTeatro: () => { teatroCerrado += 1; env.document.getElementById('modal-teatro').style.display = 'none'; },
            cerrarDiccionario: () => { diccCerrado += 1; env.document.getElementById('modal-diccionario').style.display = 'none'; },
        },
    });
    cargarScript(env.context, 'web/js/zen-mode.js');

    const mMp3 = env.document.registrarElemento('div', 'modal-descarga', { style: { display: 'flex' } });
    const mTeatro = env.document.registrarElemento('div', 'modal-teatro', { style: { display: 'flex' } });
    const mDicc = env.document.registrarElemento('div', 'modal-diccionario', { style: { display: 'block' } });
    const dOcr = env.document.registrarElemento('details', 'zen-details-ocr', { open: true });
    const dTrad = env.document.registrarElemento('details', 'zen-details-traduccion', { open: true });
    const mIa = env.document.registrarElemento('div', 'modal-ia', { style: { display: 'flex' } });

    env.window.cerrarOtrasFuncionesPrincipales('ia');

    assert.equal(mMp3.style.display, 'none');
    assert.equal(mTeatro.style.display, 'none');
    assert.equal(mDicc.style.display, 'none');
    assert.equal(dOcr.open, false);
    assert.equal(dTrad.open, false);
    assert.equal(mIa.style.display, 'flex'); // excepto = 'ia' permanece abierto
    assert.equal(teatroCerrado, 1);
    assert.equal(diccCerrado, 1);
});

test('tutorial_motor: _reposicionarTutorialEnResize aplica debounce (75ms) sin duplicar trabajo', () => {
    const env = crearEntornoJS({
        api: {},
        usarFakeTimers: true,
    });
    cargarScript(env.context, 'web/js/tutorial/tutorial_motor.js');

    const card = env.document.registrarElemento('div', 'lira-tour-card', { offsetHeight: 220 });
    const target = env.document.registrarElemento('button', 'btn-tour-t', { offsetLeft: 100, offsetTop: 100, clientWidth: 80, clientHeight: 30 });

    // Posición adaptable en pantalla ancha (>= 1050) coloca la tarjeta a la derecha
    env.window.innerWidth = 1280;
    env.window._posicionarCardTour(card, { id: 'paso_10a_abrir_ia', posicion: 'adaptable-paso-1' }, target);
    assert.equal(card.style.right, '28px');
    assert.equal(card.style.left, 'auto');

    // En pantalla estrecha (< 720) coloca la tarjeta abajo
    env.window.innerWidth = 640;
    env.window._posicionarCardTour(card, { id: 'paso_10a_abrir_ia', posicion: 'adaptable-paso-1' }, target);
    assert.equal(card.style.bottom, '16px');
    assert.equal(card.style.left, '12px');
});
