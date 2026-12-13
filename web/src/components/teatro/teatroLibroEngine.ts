import {
  normalizarClavePersonaje,
  type ActorTeatroUI,
  type EntradaPersonajeTeatro,
  type IntervencionLibroTeatro,
  type LibroTeatroEstado,
  type MotorVozTeatro,
  type OracionTeatroInput,
  type ParametrosVozTeatro,
} from './types';

const REGLAS_MOTOR_VOZ: Array<{
  motor: MotorVozTeatro;
  coincide: (v: string) => boolean;
}> = [
  { motor: 'kokoro', coincide: (v) => v.includes('kokoro') },
  { motor: 'pocket', coincide: (v) => v.includes('pocket') },
  {
    motor: 'piper',
    coincide: (v) => v.startsWith('Local-') || v.endsWith('.onnx'),
  },
  {
    motor: 'edge',
    coincide: (v) => v.includes('Neural') || v.includes('Online'),
  },
];

export function detectarMotorVozTeatro(vozId: string): MotorVozTeatro {
  const v = String(vozId || '');
  if (!v) return 'edge';
  const regla = REGLAS_MOTOR_VOZ.find((r) => r.coincide(v));
  return regla ? regla.motor : 'navegador';
}

export function normalizarNombreTeatro(txt: string): string {
  return String(txt || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function crearLibroTeatroVacio(
  rutaDoc = '',
  obra: string | null = null
): LibroTeatroEstado {
  return {
    rutaDoc,
    obra,
    intervenciones: [],
    personajes: {},
  };
}

export function construirEntradaPersonajeTeatro(
  clave: string,
  voz: string,
  on: boolean,
  parametrosVoz: ParametrosVozTeatro
): EntradaPersonajeTeatro {
  return {
    personaje: clave,
    voz,
    motor: detectarMotorVozTeatro(voz),
    on,
    parametrosVoz: { ...parametrosVoz },
  };
}

function coincideActorConCandidato(actorNorm: string, candNorm: string): boolean {
  return actorNorm === candNorm || candNorm.endsWith(` ${actorNorm}`);
}

export function detectarPersonajeEnTextoTeatro(
  txt: string,
  reparto: Record<string, ActorTeatroUI>
): { personaje: string | null; textoLimpio: string } {
  const mPrefijo = txt.match(/^\s*([A-ZÁÉÍÓÚÑa-záéíóúñ0-9_\s]{1,28}:)\s*(.*)$/);
  if (!mPrefijo) {
    return { personaje: null, textoLimpio: txt };
  }

  const cand = mPrefijo[1].trim();
  const candNorm = normalizarNombreTeatro(cand.replace(':', ''));
  for (const actorKey of Object.keys(reparto)) {
    const actorNorm = normalizarNombreTeatro(actorKey.replace(':', ''));
    if (coincideActorConCandidato(actorNorm, candNorm)) {
      return {
        personaje: normalizarClavePersonaje(actorKey),
        textoLimpio: (mPrefijo[2] || '').trim() || txt,
      };
    }
  }
  return {
    personaje: cand.length <= 24 ? cand : null,
    textoLimpio: txt,
  };
}

function construirMapaPersonajesReparto(
  base: Record<string, EntradaPersonajeTeatro>,
  reparto: Record<string, ActorTeatroUI>,
  parametrosVoz: ParametrosVozTeatro
): Record<string, EntradaPersonajeTeatro> {
  const personajes: Record<string, EntradaPersonajeTeatro> = { ...base };
  for (const [nombre, info] of Object.entries(reparto)) {
    const clave = normalizarClavePersonaje(nombre);
    if (!clave) continue;
    personajes[clave] = construirEntradaPersonajeTeatro(
      clave,
      info.voz,
      info.on,
      parametrosVoz
    );
  }
  return personajes;
}

function actualizarIntervencionConPersonaje(
  item: IntervencionLibroTeatro,
  personajes: Record<string, EntradaPersonajeTeatro>
): IntervencionLibroTeatro {
  const pInfo = personajes[item.personaje];
  if (!pInfo || !pInfo.on || !pInfo.voz) {
    return item;
  }
  return {
    ...item,
    voz: pInfo.voz,
    motor: pInfo.motor,
    parametrosVoz: { ...pInfo.parametrosVoz },
  };
}

export function sincronizarVocesEnLibro(
  libro: LibroTeatroEstado,
  obraActual: string | null,
  reparto: Record<string, ActorTeatroUI>,
  parametrosVoz: ParametrosVozTeatro
): LibroTeatroEstado {
  const personajes = construirMapaPersonajesReparto(
    libro.personajes,
    reparto,
    parametrosVoz
  );
  const intervenciones = libro.intervenciones.map((item) =>
    actualizarIntervencionConPersonaje(item, personajes)
  );
  return {
    ...libro,
    obra: obraActual,
    personajes,
    intervenciones,
  };
}

function resolverVozParaActor(
  actorCfg: ActorTeatroUI | undefined,
  vozDefault: string
): { voz: string; on: boolean } {
  if (actorCfg && actorCfg.on && actorCfg.voz) {
    return { voz: actorCfg.voz, on: true };
  }
  return {
    voz: vozDefault,
    on: actorCfg ? actorCfg.on : true,
  };
}

function construirIntervencionOracion(
  numPagina: number,
  idx: number,
  orac: OracionTeatroInput | undefined,
  estado: { personajeActual: string },
  reparto: Record<string, ActorTeatroUI>,
  personajes: Record<string, EntradaPersonajeTeatro>,
  vozDefault: string,
  parametrosVoz: ParametrosVozTeatro
): IntervencionLibroTeatro | null {
  const txt = String(orac?.texto ?? '').trim();
  if (!txt) return null;

  const { personaje, textoLimpio } = detectarPersonajeEnTextoTeatro(txt, reparto);
  if (personaje) estado.personajeActual = personaje;

  const pActual = estado.personajeActual;
  const actorCfg = reparto[pActual] || reparto[pActual.replace(':', '')];
  const { voz, on } = resolverVozParaActor(actorCfg, vozDefault);
  const entry = construirEntradaPersonajeTeatro(pActual, voz, on, parametrosVoz);
  if (!personajes[pActual]) {
    personajes[pActual] = entry;
  }

  return {
    id: `p${numPagina}_o${idx}`,
    pagina: numPagina,
    indiceOracion: idx,
    personaje: pActual,
    texto: textoLimpio,
    motor: entry.motor,
    voz,
    parametrosVoz: entry.parametrosVoz,
  };
}

export function compilarPaginaEnLibro(
  libro: LibroTeatroEstado,
  numPagina: number,
  oraciones: OracionTeatroInput[],
  reparto: Record<string, ActorTeatroUI>,
  vozDefault: string,
  obraActual: string | null,
  parametrosVoz: ParametrosVozTeatro
): LibroTeatroEstado {
  if (oraciones.length === 0) return libro;

  const personajes: Record<string, EntradaPersonajeTeatro> = {
    ...libro.personajes,
  };
  const restantes = libro.intervenciones.filter((x) => x.pagina !== numPagina);
  const estado = { personajeActual: 'Narrador:' };

  for (let idx = 0; idx < oraciones.length; idx++) {
    const interv = construirIntervencionOracion(
      numPagina,
      idx,
      oraciones[idx],
      estado,
      reparto,
      personajes,
      vozDefault,
      parametrosVoz
    );
    if (interv) restantes.push(interv);
  }

  restantes.sort((a, b) => a.pagina - b.pagina || a.indiceOracion - b.indiceOracion);
  return sincronizarVocesEnLibro(
    { ...libro, personajes, intervenciones: restantes },
    obraActual,
    reparto,
    parametrosVoz
  );
}

function dentroDeRangoPagina(
  pagina: number,
  pagIni: number | null,
  pagFin: number | null
): boolean {
  if (pagIni !== null && pagina < pagIni) return false;
  if (pagFin !== null && pagina > pagFin) return false;
  return true;
}

export function filtrarIntervencionesLibro(
  libro: LibroTeatroEstado,
  pagIni: number | null = null,
  pagFin: number | null = null
): IntervencionLibroTeatro[] {
  return libro.intervenciones.filter((item) =>
    dentroDeRangoPagina(item.pagina, pagIni, pagFin)
  );
}
