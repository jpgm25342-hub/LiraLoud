/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { registrarServiciosApp } from '../../core/appServices';
import type { OpcionesAbrirTutorial } from './types';

type TutorialModule = typeof import('./index');

let promesaMotorTutorial: Promise<TutorialModule> | null = null;
let motorTutorialInicializado = false;

export function cargarMotorTutorial(): Promise<TutorialModule> {
  if (!promesaMotorTutorial) {
    promesaMotorTutorial = import('./index').then((mod) => {
      if (!motorTutorialInicializado) {
        motorTutorialInicializado = true;
        mod.inicializarMotorTutorial();
      }
      return mod;
    });
  }
  return promesaMotorTutorial;
}

function crearStubServicio<TArgs extends unknown[]>(
  invocar: (mod: TutorialModule, ...args: TArgs) => unknown,
): (...args: TArgs) => Promise<unknown> {
  return (...args: TArgs) => cargarMotorTutorial().then((mod) => invocar(mod, ...args));
}

export function inicializarMotorTutorialLazy(): void {
  registrarServiciosApp({
    mostrarSelectorIdiomaInicial: crearStubServicio((m) =>
      m.mostrarSelectorIdiomaInicial(m.abrirTutorial),
    ),
    abrirTutorial: crearStubServicio(
      (m, pasoInicial?: number, opciones?: OpcionesAbrirTutorial) =>
        m.abrirTutorial(pasoInicial, opciones),
    ),
    cerrarTutorial: crearStubServicio((m, completado?: boolean) =>
      m.cerrarTutorial(completado),
    ),
    finalizarTutorial: crearStubServicio((m, completado?: boolean) =>
      m.finalizarTutorial(completado),
    ),
    saltarTutorial: crearStubServicio((m) => m.saltarTutorial()),
    avanzarPasoTutorial: crearStubServicio((m) => m.avanzarPasoTutorial()),
    retrocederPasoTutorial: crearStubServicio((m) => m.retrocederPasoTutorial()),
    repetirAudioTutorial: crearStubServicio((m) => m.repetirAudioTutorial()),
    toggleAudioTutorial: crearStubServicio((m) => m.toggleAudioTutorial()),
    togglePausaTutorial: crearStubServicio((m) => m.togglePausaTutorial()),
    detenerAudioTutorial: crearStubServicio((m) => m.detenerAudioTutorial()),
    narrarPasoTutorial: crearStubServicio(
      (m, ...args: Parameters<TutorialModule['narrarPasoTutorial']>) =>
        m.narrarPasoTutorial(...args),
    ),
    renderizarPasoTour: crearStubServicio((m) => m.renderizarPasoTour()),
    limpiarListenersCondicionales: crearStubServicio((m) =>
      m.limpiarListenersCondicionales(),
    ),
    quitarResaltadoTour: crearStubServicio((m) => m.quitarResaltadoTour()),
    sincronizarSpotlightPaso1: crearStubServicio((m) =>
      m.sincronizarSpotlightPaso1(),
    ),
    asegurarModalConfigAbiertoEnTab: crearStubServicio(
      (m, ...args: Parameters<TutorialModule['asegurarModalConfigAbiertoEnTab']>) =>
        m.asegurarModalConfigAbiertoEnTab(...args),
    ),
  });
}

export function avanzarPasoTutorial(): void {
  void cargarMotorTutorial().then((m) => m.avanzarPasoTutorial());
}

export function retrocederPasoTutorial(): void {
  void cargarMotorTutorial().then((m) => m.retrocederPasoTutorial());
}

export function saltarTutorial(): Promise<void> {
  return cargarMotorTutorial().then((m) => m.saltarTutorial());
}

export function repetirAudioTutorial(): void {
  void cargarMotorTutorial().then((m) => m.repetirAudioTutorial());
}

export function toggleAudioTutorial(): void {
  void cargarMotorTutorial().then((m) => m.toggleAudioTutorial());
}

export function togglePausaTutorial(): void {
  void cargarMotorTutorial().then((m) => m.togglePausaTutorial());
}

export function abrirHubTutorial(): void {
  void cargarMotorTutorial().then((m) => m.abrirHubTutorial());
}

export function cerrarHubTutorial(): void {
  void cargarMotorTutorial().then((m) => m.cerrarHubTutorial());
}

export function iniciarTutorialCompleto(): void {
  void cargarMotorTutorial().then((m) => m.iniciarTutorialCompleto());
}

export function iniciarModuloTutorial(moduloId: string): void {
  void cargarMotorTutorial().then((m) => m.iniciarModuloTutorial(moduloId));
}

export function iniciarSubmoduloTutorial(submoduloId: string): void {
  void cargarMotorTutorial().then((m) => m.iniciarSubmoduloTutorial(submoduloId));
}

export function volverAlHubDesdeTour(): void {
  void cargarMotorTutorial().then((m) => m.volverAlHubDesdeTour());
}

export function mostrarCierreBloqueTutorial(): void {
  void cargarMotorTutorial().then((m) => m.mostrarCierreBloqueTutorial());
}

export function ocultarCierreBloqueTutorial(): void {
  void cargarMotorTutorial().then((m) => m.ocultarCierreBloqueTutorial());
}
