// Pauta 4-7-8 mientras se mantiene el botón: inhalar 4 s, retener 7 s, exhalar 8 s, y repetir.

export const FASES = [
  { nombre: 'Inhalá', accion: 'Inhalar', segundos: 4 },
  { nombre: 'Retené', accion: 'Retener', segundos: 7 },
  { nombre: 'Exhalá', accion: 'Exhalar', segundos: 8 },
];

export const CICLO_MS = FASES.reduce((s, f) => s + f.segundos, 0) * 1000;

export function fase(transcurridoMs) {
  const t = Math.max(0, transcurridoMs);
  const ciclo = Math.floor(t / CICLO_MS);
  let resto = t % CICLO_MS;
  for (let indice = 0; indice < FASES.length; indice++) {
    const dur = FASES[indice].segundos * 1000;
    if (resto < dur) {
      return { indice, ...FASES[indice], restante: Math.ceil((dur - resto) / 1000), ciclo };
    }
    resto -= dur;
  }
  /* inalcanzable: resto < CICLO_MS */
  return { indice: 0, ...FASES[0], restante: FASES[0].segundos, ciclo: ciclo + 1 };
}
