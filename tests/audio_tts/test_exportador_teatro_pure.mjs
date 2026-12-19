import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const FILES = {
  modal: path.join(ROOT, 'web', 'src', 'components', 'exportadorMP3', 'ExportadorMP3Modal.tsx'),
  tabAudio: path.join(ROOT, 'web', 'src', 'components', 'exportadorMP3', 'ExportadorMP3TabAudio.tsx'),
  tabPdf: path.join(ROOT, 'web', 'src', 'components', 'exportadorMP3', 'ExportadorMP3TabPdf.tsx'),
  diccTeatroCss: path.join(ROOT, 'web', 'css', 'features', 'diccionario-teatro.css'),
  avisoZen: path.join(ROOT, 'web', 'src', 'components', 'teatro', 'TeatroAvisoZen.tsx'),
  teatroModal: path.join(ROOT, 'web', 'src', 'components', 'teatro', 'TeatroModal.tsx'),
  teatroActores: path.join(ROOT, 'web', 'src', 'components', 'teatro', 'TeatroActores.tsx'),
  karaokeSubCard: path.join(ROOT, 'web', 'src', 'components', 'config', 'ConfigEstiloKaraokeSubCard.tsx'),
};

test('ExportadorMP3Modal, TabAudio, and TabPdf contain zero hardcoded inline colors on action buttons and use semantic classes', () => {
  const modalContent = fs.readFileSync(FILES.modal, 'utf8');
  const audioContent = fs.readFileSync(FILES.tabAudio, 'utf8');
  const pdfContent = fs.readFileSync(FILES.tabPdf, 'utf8');

  const forbiddenInlineColors = [
    /#27ae60/i,
    /#95a5a6/i,
    /#7f8c8d/i,
    /#3498db/i,
    /#cbd5e1/i,
    /color\s*:\s*white/i,
    /color\s*:\s*'white'/i,
  ];

  // Check btn-cerrar-x in modal
  assert.ok(!modalContent.includes('color:#7f8c8d'), 'ExportadorMP3Modal .btn-cerrar-x should not have color:#7f8c8d inline');
  assert.ok(!modalContent.includes('border-bottom: 2px solid #3498db'), 'ExportadorMP3Modal header should not have #3498db border');

  // Check buttons in tabAudio
  assert.ok(!audioContent.includes('background:#95a5a6'), 'tabAudio #btn-cancelar-exportacion should not have background:#95a5a6 inline');
  assert.ok(!audioContent.includes('background: #27ae60') && !audioContent.includes("background: '#27ae60'"), 'tabAudio #btn-iniciar-descarga should not have #27ae60 inline');
  assert.ok(!audioContent.includes('color:white') && !audioContent.includes("color: 'white'"), 'tabAudio buttons should not have color:white inline');

  // Check buttons in tabPdf
  assert.ok(!pdfContent.includes('background:#95a5a6'), 'tabPdf #btn-cancelar-export-pdf should not have background:#95a5a6 inline');
  assert.ok(!pdfContent.includes('background: #27ae60') && !pdfContent.includes("background: '#27ae60'"), 'tabPdf #btn-iniciar-export-pdf should not have #27ae60 inline');
  assert.ok(!pdfContent.includes('color:#3498db'), 'tabPdf Todo el PDF button should not have color:#3498db inline');

  // Check that buttons use semantic classes or clean token-backed styles
  assert.match(audioContent, /btn-export-cancel|btn-cancelar-exportacion/, 'tabAudio should reference cancel button');
  assert.match(audioContent, /btn-export-primary|btn-iniciar-descarga/, 'tabAudio should reference primary button');
  assert.match(pdfContent, /btn-export-cancel|btn-cancelar-export-pdf/, 'tabPdf should reference cancel button');
  assert.match(pdfContent, /btn-export-primary|btn-iniciar-export-pdf/, 'tabPdf should reference primary button');
  assert.match(pdfContent, /btn-export-secondary|btn-todo-pdf/, 'tabPdf Todo el PDF button should use clean semantic class');
});

test('diccionario-teatro.css defines unified styling for Exportar buttons and removes duplicated dark overrides', () => {
  const css = fs.readFileSync(FILES.diccTeatroCss, 'utf8');

  // Must define unified styling and hover with --ui-hover-bg and --ui-hover-ink
  assert.match(css, /#btn-iniciar-descarga[\s\S]*?:hover[\s\S]*?var\(--ui-hover-bg\)/i, 'diccionario-teatro.css should have hover with --ui-hover-bg for #btn-iniciar-descarga');
  assert.match(css, /#btn-iniciar-descarga[\s\S]*?:hover[\s\S]*?var\(--ui-hover-ink\)/i, 'diccionario-teatro.css should have hover with --ui-hover-ink for #btn-iniciar-descarga');

  // Duplicated body.ui-dark-mode overrides for these buttons must be removed
  assert.doesNotMatch(css, /body\.ui-dark-mode\s+#btn-cancelar-exportacion/, 'Must remove body.ui-dark-mode #btn-cancelar-exportacion');
  assert.doesNotMatch(css, /body\.ui-dark-mode\s+#btn-cancelar-export-pdf/, 'Must remove body.ui-dark-mode #btn-cancelar-export-pdf');
  assert.doesNotMatch(css, /body\.ui-dark-mode\s+#btn-iniciar-descarga/, 'Must remove body.ui-dark-mode #btn-iniciar-descarga');
  assert.doesNotMatch(css, /body\.ui-dark-mode\s+#btn-iniciar-export-pdf/, 'Must remove body.ui-dark-mode #btn-iniciar-export-pdf');
  assert.doesNotMatch(css, /body\.ui-dark-mode\s+\.btn-cerrar-x\b/, 'Must remove duplicated body.ui-dark-mode .btn-cerrar-x');

  // Zero forbidden purple or blue in diccionario-teatro.css
  const forbidden = [/#5b4db8/i, /#6c5ce7/i, /#8e44ad/i, /#3498db/i, /#2980b9/i];
  for (const pat of forbidden) {
    assert.doesNotMatch(css, pat, `diccionario-teatro.css must not contain ${pat}`);
  }
});

test('TeatroAvisoZen, TeatroModal, and ConfigEstiloKaraokeSubCard contain ZERO purple (#8e44ad or rgba(142,68,173))', () => {
  const aviso = fs.readFileSync(FILES.avisoZen, 'utf8');
  const modal = fs.readFileSync(FILES.teatroModal, 'utf8');
  const karaoke = fs.readFileSync(FILES.karaokeSubCard, 'utf8');

  assert.doesNotMatch(aviso, /#8e44ad/i, 'TeatroAvisoZen must not contain #8e44ad');
  assert.doesNotMatch(aviso, /rgba\(\s*142\s*,\s*68\s*,\s*173/i, 'TeatroAvisoZen must not contain rgba(142,68,173)');

  assert.doesNotMatch(modal, /#8e44ad/i, 'TeatroModal must not contain #8e44ad');
  assert.doesNotMatch(modal, /rgba\(\s*142\s*,\s*68\s*,\s*173/i, 'TeatroModal must not contain rgba(142,68,173)');

  assert.doesNotMatch(karaoke, /#8e44ad/i, 'ConfigEstiloKaraokeSubCard must not contain #8e44ad');
  assert.doesNotMatch(karaoke, /rgba\(\s*142\s*,\s*68\s*,\s*173/i, 'ConfigEstiloKaraokeSubCard must not contain rgba(142,68,173)');
});

test('diccionario-teatro.css harmonizes inner hover inside #tabla-terminos, .fila-termino:hover, [data-personaje]:hover, and .fila-actor:hover', () => {
  const css = fs.readFileSync(FILES.diccTeatroCss, 'utf8');

  // .fila-termino:hover must use semantic tokens
  assert.match(css, /\.fila-termino:hover\s*\{[\s\S]*?var\(--ui-hover-bg\)/i, '.fila-termino:hover must use var(--ui-hover-bg)');
  assert.match(css, /\.fila-termino:hover\s*\{[\s\S]*?var\(--ui-hover-ink\)/i, '.fila-termino:hover must use var(--ui-hover-ink)');

  // Inner hover rules for both diccionario and teatro rows
  assert.match(css, /(?:#tabla-terminos\s+\.fila-termino:hover|\[data-personaje\]:hover|\.fila-actor:hover)[\s\S]*?\.col-sigla[\s\S]*?var\(--ui-hover-ink\)/i, 'Inner labels must turn var(--ui-hover-ink)');
  assert.match(css, /(?:#tabla-terminos\s+\.fila-termino:hover|\[data-personaje\]:hover|\.fila-actor:hover)[\s\S]*?\.switch-individual[\s\S]*?var\(--ui-hover-ink\)|var\(--ui-hover-svg-sec\)/i, 'Inner switch-individual must harmonize on row hover');
  assert.match(css, /(?:#tabla-terminos\s+\.fila-termino:hover|\[data-personaje\]:hover|\.fila-actor:hover)[\s\S]*?\.btn-editar-term[\s\S]*?var\(--ui-hover-ink\)/i, 'Inner .btn-editar-term must turn var(--ui-hover-ink)');
  assert.match(css, /(?:#tabla-terminos\s+\.fila-termino:hover|\[data-personaje\]:hover|\.fila-actor:hover)[\s\S]*?\.select-mover[\s\S]*?var\(--ui-hover-ink\)/i, 'Inner .select-mover must harmonize on row hover');
  assert.match(css, /(?:#tabla-terminos\s+\.fila-termino:hover|\[data-personaje\]:hover|\.fila-actor:hover)[\s\S]*?svg[\s\S]*?var\(--ui-hover-ink\)|currentColor/i, 'Inner SVGs must harmonize on row hover');

  // Obsolete attribute selector hacks must be removed from diccionario-teatro.css
  assert.doesNotMatch(css, /#panel-descarga\s+div\[style\*="background:\s*#f8f9fa"\]/i, 'Obsolete #f8f9fa hack should be removed');
  assert.doesNotMatch(css, /#panel-descarga\s+div\[style\*="background:\s*#f0f0f0"\]/i, 'Obsolete #f0f0f0 hack should be removed');
  assert.doesNotMatch(css, /#panel-descarga\s+div\[style\*="background:\s*#eef6fc"\]/i, 'Obsolete #eef6fc hack should be removed');
  assert.doesNotMatch(css, /#panel-descarga\s+div\[style\*="background:\s*#ddd"\]/i, 'Obsolete #ddd hack should be removed');

  // Zero hardcoded colors in .seccion-input-group or .btn-add-seccion
  assert.doesNotMatch(css, /\.seccion-input-group\s*\{[^}]*#fdfefe/i, '.seccion-input-group should not have #fdfefe');
  assert.doesNotMatch(css, /\.btn-add-seccion\s*\{[^}]*#ecf0f1/i, '.btn-add-seccion should not have #ecf0f1');
});

test('ExportadorMP3TabAudio, ExportadorMP3TabPdf, and TeatroActores contain zero hardcoded colors on panels, boxes, selects, or text', () => {
  const audioContent = fs.readFileSync(FILES.tabAudio, 'utf8');
  const pdfContent = fs.readFileSync(FILES.tabPdf, 'utf8');
  const teatroContent = fs.readFileSync(FILES.teatroActores, 'utf8');

  // TeatroActores checks
  assert.doesNotMatch(teatroContent, /#2c3e50/i, 'TeatroActores must not contain hardcoded #2c3e50');
  assert.doesNotMatch(teatroContent, /#7f8c8d/i, 'TeatroActores must not contain hardcoded #7f8c8d');

  // TabAudio checks
  assert.doesNotMatch(audioContent, /#d33682/i, 'TabAudio #mp3-box-teatro must not contain magenta #d33682');
  assert.doesNotMatch(audioContent, /#eef6fc/i, 'TabAudio #mp3-box-traduccion must not contain blue #eef6fc');
  assert.doesNotMatch(audioContent, /#1d4ed8/i, 'TabAudio #mp3-box-traduccion must not contain blue #1d4ed8');
  assert.doesNotMatch(audioContent, /background:\s*#f0f0f0/i, 'TabAudio must not contain background: #f0f0f0');
  assert.doesNotMatch(audioContent, /background:\s*white/i, 'TabAudio selects must not contain background:white');
  assert.doesNotMatch(audioContent, /border:\s*1px solid #3498db/i, 'TabAudio selects must not contain border:1px solid #3498db');
  assert.doesNotMatch(audioContent, /background:\s*#f8fafc/i, 'TabAudio #mp3-trad-wrap must not contain #f8fafc');

  // TabPdf checks
  assert.doesNotMatch(pdfContent, /background:\s*#f8f9fa/i, 'TabPdf must not contain background: #f8f9fa');
  assert.doesNotMatch(pdfContent, /border:\s*1px solid #ecf0f1/i, 'TabPdf must not contain border: 1px solid #ecf0f1');
  assert.doesNotMatch(pdfContent, /background:\s*#ddd/i, 'TabPdf preview box must not contain #ddd');
});
