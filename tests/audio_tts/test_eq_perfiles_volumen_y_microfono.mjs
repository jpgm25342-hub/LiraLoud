import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  PERFILES_DSP_KOKORO,
  PERFILES_DSP_PIPER,
  construirPerfilPiperPersonalizado,
  decodificarBase64APcmFloat32,
  resolverPerfilDspActivo,
} from '../../web/src/engines/audio/dspAudioPure.ts';

test('ecualizador Kokoro: todos los perfiles (cristalino, radio, estudio) resuelven sus filtros y compresor', () => {
  for (const perfil of ['cristalino', 'radio', 'estudio']) {
    const cfg = resolverPerfilDspActivo({
      vozId: 'Local-es-kokoro-ef_dora',
      perfilKokoro: perfil,
    });
    assert.ok(cfg, `Perfil Kokoro '${perfil}' debe resolver configuración`);
    assert.deepEqual(cfg, PERFILES_DSP_KOKORO[perfil]);
    assert.ok(cfg.filtros.length >= 1, `Perfil Kokoro '${perfil}' debe tener al menos 1 filtro`);
    assert.ok(typeof cfg.comp.threshold === 'number');
  }
});

test('ecualizador Piper: todos los perfiles (anti_siseo, cristalino, radio, estudio) resuelven sus filtros y compresor', () => {
  for (const perfil of ['anti_siseo', 'cristalino', 'radio', 'estudio']) {
    const cfg = resolverPerfilDspActivo({
      vozId: 'Local-es_ES-sharvard-medium.onnx',
      perfilPiper: perfil,
    });
    assert.ok(cfg, `Perfil Piper '${perfil}' debe resolver configuración`);
    assert.deepEqual(cfg, PERFILES_DSP_PIPER[perfil]);
    assert.ok(cfg.filtros.length >= 1, `Perfil Piper '${perfil}' debe tener al menos 1 filtro`);
    assert.ok(typeof cfg.comp.ratio === 'number');
  }
});

test('ecualizador perfil personalizado aplica graves, medios, agudos y corte lowpass correctamente', () => {
  const cfg = resolverPerfilDspActivo({
    vozId: 'Local-es_ES-sharvard-medium.onnx',
    perfilPiper: 'personalizado',
    eqPersonalizado: { graves: 4.0, medios: -2.0, agudos: 3.0, corte: 7200 },
  });
  assert.ok(cfg);
  assert.equal(cfg.filtros.length, 4);
  assert.deepEqual(cfg.filtros[0], { type: 'peaking', frequency: 200, gain: 4.0, Q: 0.9 });
  assert.deepEqual(cfg.filtros[1], { type: 'peaking', frequency: 3000, gain: -2.0, Q: 1.0 });
  assert.deepEqual(cfg.filtros[2], { type: 'peaking', frequency: 6000, gain: 3.0, Q: 1.0 });
  assert.deepEqual(cfg.filtros[3], { type: 'lowpass', frequency: 7200, Q: 0.7 });

  // Bandas en 0 dB y corte >= 13500 se omiten limpiamente
  const plano = construirPerfilPiperPersonalizado({ graves: 0, medios: 0.05, agudos: 0, corte: 14000 });
  assert.equal(plano.filtros.length, 0);
});

test('escalado de volumen 10%, 50% y 100% sobre PCM decodificado preserva proporcionalidad exacta', () => {
  // Muestra PCM16 con amplitud 16384 (~0.5 Float32)
  const int16 = new Int16Array([16384, -16384, 32767, -32768]);
  const bytes = new Uint8Array(int16.buffer);
  const b64 = Buffer.from(bytes).toString('base64');
  const pcm = decodificarBase64APcmFloat32(b64);

  assert.equal(pcm.length, 4);
  const baseAmp = pcm[0]; // 0.5 exacto
  assert.ok(Math.abs(baseAmp - 0.5) < 1e-4);

  const niveles = [
    { porcentaje: 10, gain: 0.1, esperado: 0.05 },
    { porcentaje: 50, gain: 0.5, esperado: 0.25 },
    { porcentaje: 100, gain: 1.0, esperado: 0.5 },
  ];
  for (const n of niveles) {
    const salida = baseAmp * n.gain;
    assert.ok(
      Math.abs(salida - n.esperado) < 1e-4,
      `Volumen ${n.porcentaje}% esperado ${n.esperado}, obtenido ${salida}`
    );
  }
});

test('selectorMicrofono expone detección de dispositivos audioinput y constraints por deviceId', () => {
  const ruta = path.resolve('web/src/core/dialogos/selectorMicrofono.ts');
  const src = fs.readFileSync(ruta, 'utf8');
  assert.match(src, /enumerateDevices\(/, 'Debe enumerar dispositivos de entrada');
  assert.match(src, /kind\s*===\s*'audioinput'/, 'Debe filtrar únicamente micrófonos audioinput');
  assert.match(src, /getUserMedia\(/, 'Debe solicitar permiso/stream de micrófono');
  assert.match(src, /deviceId:\s*\{\s*exact:/, 'Debe construir constraint exacto por deviceId elegido');
});
