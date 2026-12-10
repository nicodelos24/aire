// Textos de Aire. Lo que habla de salud sale literalmente de las fuentes de FUENTES.

export const FUENTES = {
  omsBeneficios: {
    nombre: 'OMS · Beneficios para la salud de dejar de fumar (2020)',
    url: 'https://www.who.int/news-room/questions-and-answers/item/tobacco-health-benefits-of-smoking-cessation',
  },
  omsConsejos: {
    nombre: 'OMS · Consejos rápidos para las ganas (demorar, respirar, agua, otra actividad)',
    url: 'https://www.who.int/campaigns/world-no-tobacco-day/2021/quitting-toolkit/quick-tips',
  },
  surfear: {
    nombre: 'Bowen y Marlatt (2009) · Surfing the urge',
    url: 'https://pubmed.ncbi.nlm.nih.gov/20025372/',
  },
};

export const TIPS = [
  { titulo: 'El impulso no es una orden.', texto: 'Observá dónde sentís las ganas. El impulso puede subir y bajar. No hace falta pelear con él ni actuar ahora.', icono: 'air' },
  { titulo: 'Demorá la decisión.', texto: 'No decidas por todo el día. Dejá pasar este momento antes de elegir si vas a fumar.', icono: 'clock' },
  { titulo: 'Volvé a la respiración.', texto: 'Probá 10 respiraciones profundas, sin forzar. Si seguís la guía 4-7-8 y te incomoda, soltá el botón y respirá a tu ritmo.', icono: 'air' },
  { titulo: 'Tomá un poco de agua.', texto: 'Buscá un vaso de agua y tomalo despacio. Por este momento, cambiá el gesto de fumar por otro.', icono: 'water' },
  { titulo: 'Cambiá de actividad.', texto: 'Levantate, caminá un poco o poné una canción. Elegí algo sencillo que te saque un momento de la situación.', icono: 'walk' },
  { titulo: 'No lo lleves en soledad.', texto: 'Escribile a alguien de confianza: «Tengo ganas de fumar. ¿Hablamos un momento?». No necesitás explicar más.', icono: 'chat' },
];

// La primera es textual del dueño de Aire; se muestra sola durante la primera semana.
export const FRASE_DUENO = 'Los primeros días son los más difíciles, luego simplemente lo olvidarás y te sentirás libre.';
export const DIAS_FRASE_DUENO = 7;

export const FRASES = [
  FRASE_DUENO,
  'No tenés que poder con todo el día. Sólo con este momento.',
  'Las ganas suben y bajan. Vos seguís acá.',
  'Cada tabaco que dejás pasar es tiempo que vuelve a ser tuyo.',
  'Hoy estás aprendiendo otra forma de estar. Eso lleva práctica, no perfección.',
];

export function fraseDelDia(diasDesdeInicio) {
  if (diasDesdeInicio < DIAS_FRASE_DUENO) return FRASE_DUENO;
  return FRASES[diasDesdeInicio % FRASES.length];
}

const MIN = 60;
const HORA = 3600;
const DIA = 86400;

// Traducción de la lista de la OMS. `desde` es el comienzo del plazo que da la OMS;
// cuando la OMS da un rango, la etiqueta lo muestra completo.
export const HITOS = [
  { desde: 20 * MIN, plazo: '20 minutos', texto: 'Bajan la frecuencia cardíaca y la presión arterial.' },
  { desde: 12 * HORA, plazo: '12 horas', texto: 'El nivel de monóxido de carbono en la sangre baja a lo normal.' },
  { desde: 14 * DIA, plazo: '2 a 12 semanas', texto: 'Mejora la circulación y aumenta la función pulmonar.' },
  { desde: 30 * DIA, plazo: '1 a 9 meses', texto: 'Disminuyen la tos y la falta de aire.' },
  { desde: 365 * DIA, plazo: '1 año', texto: 'El riesgo de enfermedad coronaria es cerca de la mitad del de una persona que fuma.' },
  { desde: 5 * 365 * DIA, plazo: '5 a 15 años', texto: 'El riesgo de accidente cerebrovascular baja al de una persona que no fuma.' },
  { desde: 10 * 365 * DIA, plazo: '10 años', texto: 'El riesgo de cáncer de pulmón cae a cerca de la mitad del de una persona que fuma, y baja el de cáncer de boca, garganta, esófago, vejiga, cuello uterino y páncreas.' },
  { desde: 15 * 365 * DIA, plazo: '15 años', texto: 'El riesgo de enfermedad coronaria es el de una persona que no fuma.' },
];

export function hitosConEstado(segundosSinFumar) {
  const s = segundosSinFumar ?? -1;
  let proximoMarcado = false;
  return HITOS.map((h, i) => {
    const alcanzado = s >= h.desde;
    const anterior = i === 0 ? 0 : HITOS[i - 1].desde;
    const proximo = !alcanzado && !proximoMarcado && s >= 0;
    if (proximo) proximoMarcado = true;
    const progreso = proximo ? Math.min(1, Math.max(0, (s - anterior) / (h.desde - anterior))) : alcanzado ? 1 : 0;
    return { ...h, alcanzado, proximo, progreso, faltan: alcanzado || s < 0 ? 0 : h.desde - s };
  });
}

export function duracion(segundos) {
  const s = Math.max(0, Math.floor(segundos));
  const d = Math.floor(s / DIA);
  const h = Math.floor((s % DIA) / HORA);
  const m = Math.floor((s % HORA) / MIN);
  if (d > 0) return `${d} ${d === 1 ? 'día' : 'días'}${h ? ` y ${h} h` : ''}`;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  return `${m} min`;
}

export function reloj(segundos) {
  const s = Math.max(0, Math.floor(segundos));
  return [Math.floor(s / HORA), Math.floor(s / MIN) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

export function plural(n, uno, varios) {
  return `${n} ${n === 1 ? uno : varios}`;
}

export function textoComparacion(c) {
  if (c.tipo === 'menos') return `${c.diferencia} menos que tu promedio, hasta ahora`;
  if (c.tipo === 'mas') return `${c.diferencia} más que tu promedio, hasta ahora`;
  if (c.tipo === 'igual') return 'Hoy estás en tu promedio';
  return '';
}
