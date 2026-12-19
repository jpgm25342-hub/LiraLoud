import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarCreditosPure() {
    const entry = path.join(ROOT, 'web', 'src', 'components', 'creditos', 'creditosPure.ts');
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

const modPromise = cargarCreditosPure();

test('dividirSegmentosConUrls separa multiples URLs y preserva texto sin HTML crudo', async () => {
    const m = await modPromise;
    assert.deepEqual(m.dividirSegmentosConUrls(''), []);
    assert.deepEqual(m.dividirSegmentosConUrls('Sin enlaces <script>alert(1)</script>'), [
        { tipo: 'texto', valor: 'Sin enlaces <script>alert(1)</script>' },
    ]);
    assert.deepEqual(
        m.dividirSegmentosConUrls('Project: https://opencv.org / https://numpy.org end'),
        [
            { tipo: 'texto', valor: 'Project: ' },
            { tipo: 'url', valor: 'https://opencv.org' },
            { tipo: 'texto', valor: ' / ' },
            { tipo: 'url', valor: 'https://numpy.org' },
            { tipo: 'texto', valor: ' end' },
        ]
    );
});

test('parsearCreditosTxt clasifica banner, h4, h5, item, subitem, p e ignora separadores', async () => {
    const m = await modPromise;
    const muestra = [
        '========================================================================',
        '                   LIRALOUD 2.0 - CREDITS & LEGAL NOTICE',
        '========================================================================',
        '',
        '1. DEVELOPMENT & AUTHORSHIP ATTRIBUTION',
        '------------------------------------------------------------------------',
        '* Core Architect: Jane Doe',
        '--- Desktop Interface & Core Runtime ---',
        '- pywebview (Bridge) https://github.com/r0x0r/pywebview',
        '  License: BSD 3-Clause',
        '  Project: https://github.com/r0x0r/pywebview',
        'Texto plano normal con <b>tags</b> y https://ejemplo.org',
        '             Copyright (C) 2026 Autor Demo',
    ].join('\r\n');

    const bloques = m.parsearCreditosTxt(muestra);
    assert.deepEqual(bloques, [
        { tipo: 'banner', segmentos: [{ tipo: 'texto', valor: 'LIRALOUD 2.0 - CREDITS & LEGAL NOTICE' }] },
        { tipo: 'h4', segmentos: [{ tipo: 'texto', valor: '1. DEVELOPMENT & AUTHORSHIP ATTRIBUTION' }] },
        { tipo: 'item', segmentos: [{ tipo: 'texto', valor: 'Core Architect: Jane Doe' }] },
        { tipo: 'h5', segmentos: [{ tipo: 'texto', valor: 'Desktop Interface & Core Runtime' }] },
        {
            tipo: 'item',
            segmentos: [
                { tipo: 'texto', valor: 'pywebview (Bridge) ' },
                { tipo: 'url', valor: 'https://github.com/r0x0r/pywebview' },
            ],
        },
        { tipo: 'subitem', segmentos: [{ tipo: 'texto', valor: 'License: BSD 3-Clause' }] },
        {
            tipo: 'subitem',
            segmentos: [
                { tipo: 'texto', valor: 'Project: ' },
                { tipo: 'url', valor: 'https://github.com/r0x0r/pywebview' },
            ],
        },
        {
            tipo: 'p',
            segmentos: [
                { tipo: 'texto', valor: 'Texto plano normal con <b>tags</b> y ' },
                { tipo: 'url', valor: 'https://ejemplo.org' },
            ],
        },
        { tipo: 'banner', segmentos: [{ tipo: 'texto', valor: 'Copyright (C) 2026 Autor Demo' }] },
    ]);
});
