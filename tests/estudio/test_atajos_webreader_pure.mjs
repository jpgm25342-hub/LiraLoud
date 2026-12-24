import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarAtajosPure() {
    const entry = path.join(ROOT, 'web', 'src', 'engines', 'herramientas', 'atajosPure.ts');
    const res = buildSync({
        entryPoints: [entry],
        bundle: true,
        format: 'esm',
        platform: 'neutral',
        write: false,
        target: 'es2022',
    });
    const code = res.outputFiles[0].text;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
    return import(dataUrl);
}

const modPromise = cargarAtajosPure();

test('esElementoEditableTeclado detecta inputs, textareas, contenteditable y ancestros', async () => {
    const m = await modPromise;
    assert.equal(m.esElementoEditableTeclado(null), false);
    assert.equal(m.esElementoEditableTeclado({ tagName: 'DIV', getAttribute: () => null }), false);
    assert.equal(m.esElementoEditableTeclado({ tagName: 'INPUT' }), true);
    assert.equal(m.esElementoEditableTeclado({ tagName: 'TEXTAREA' }), true);
    assert.equal(m.esElementoEditableTeclado({ tagName: 'DIV', isContentEditable: true }), true);
    assert.equal(
        m.esElementoEditableTeclado({
            tagName: 'DIV',
            getAttribute: (name) => (name === 'contenteditable' ? 'true' : null),
        }),
        true
    );
    assert.equal(
        m.esElementoEditableTeclado({
            tagName: 'SPAN',
            getAttribute: () => null,
            closest: (sel) => (sel === '[contenteditable="true"]' ? {} : null),
        }),
        true
    );
});

test('construirComboTeclado normaliza modificadores y tecla en minusculas', async () => {
    const m = await modPromise;
    assert.equal(
        m.construirComboTeclado({ ctrlKey: true, altKey: false, shiftKey: true, key: 'K' }),
        'control+shift+k'
    );
    assert.equal(
        m.construirComboTeclado({ ctrlKey: false, altKey: true, shiftKey: false, key: 'ArrowRight' }),
        'alt+arrowright'
    );
    assert.equal(
        m.construirComboTeclado({ ctrlKey: true, altKey: false, shiftKey: false, key: 'Control' }),
        'control'
    );
    assert.equal(
        m.construirComboTeclado({ ctrlKey: false, altKey: false, shiftKey: false, key: ' ' }),
        ' '
    );
});

test('esAtajoBloqueadoEnCambioPagina solo bloquea atajos de reproduccion/navegacion cuando hay bloqueo', async () => {
    const m = await modPromise;
    const atajos = {
        play_pause: ' ',
        prev_page: 'arrowleft',
        next_page: 'arrowright',
        prev_sentence: 'arrowup',
        next_sentence: 'arrowdown',
        toggle_dicc: 'control+d',
    };
    assert.equal(m.esAtajoBloqueadoEnCambioPagina(' ', atajos, false), false);
    assert.equal(m.esAtajoBloqueadoEnCambioPagina('', atajos, true), false);
    assert.equal(m.esAtajoBloqueadoEnCambioPagina(' ', atajos, true), true);
    assert.equal(m.esAtajoBloqueadoEnCambioPagina('arrowleft', atajos, true), true);
    assert.equal(m.esAtajoBloqueadoEnCambioPagina('arrowright', atajos, true), true);
    assert.equal(m.esAtajoBloqueadoEnCambioPagina('arrowup', atajos, true), true);
    assert.equal(m.esAtajoBloqueadoEnCambioPagina('arrowdown', atajos, true), true);
    assert.equal(m.esAtajoBloqueadoEnCambioPagina('control+d', atajos, true), false);
});
