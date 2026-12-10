// Estado de Aire: datos puros y reglas del día. Sin DOM, para poder probarlo en Node.
// Todo instante es un número de milisegundos (Date.now()); `ahora` siempre se recibe
// como parámetro para que las pruebas controlen el reloj.

export const CLAVE = 'aire.v1';
export const VERSION = 1;

// El día de Aire empieza a las 05:00 y no a medianoche: un tabaco a la 01:00 pertenece
// a la noche anterior. Con medianoche, el cronómetro de «retrasar el primero» arrancaba
// a las 00:00 y el primer tabaco de la madrugada se contaba como «el primero del día».
export const HORA_CAMBIO_DIA = 5;

export const PROMEDIO_MIN = 1;
export const PROMEDIO_MAX = 200;
export const TABACOS_POR_CAJA = 20;

const HORA = 3600e3;

const dos = (n) => String(n).padStart(2, '0');

export function claveDia(ts) {
  const d = new Date(ts - HORA_CAMBIO_DIA * HORA);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

export function inicioDia(clave) {
  const [a, m, d] = clave.split('-').map(Number);
  return new Date(a, m - 1, d, HORA_CAMBIO_DIA).getTime();
}

export function claveAnterior(clave, dias = 1) {
  const [a, m, d] = clave.split('-').map(Number);
  const f = new Date(a, m - 1, d - dias, 12);
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
}

export function estadoVacio() {
  return { version: VERSION, perfil: null, registros: [], dias: {}, ganas: [], tip: 0, tema: 'auto' };
}

function normalizar(crudo) {
  const base = estadoVacio();
  if (!crudo || typeof crudo !== 'object') return base;
  const numeros = (xs) => (Array.isArray(xs) ? xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b) : []);
  const perfil = crudo.perfil && Number.isFinite(crudo.perfil.promedio)
    ? { ...crudo.perfil, horaPrimero: validarHora(crudo.perfil.horaPrimero) }
    : null;
  return {
    ...base,
    perfil,
    registros: numeros(crudo.registros),
    dias: crudo.dias && typeof crudo.dias === 'object' ? crudo.dias : {},
    ganas: numeros(crudo.ganas),
    tip: Number.isInteger(crudo.tip) ? crudo.tip : 0,
    tema: ['auto', 'claro', 'oscuro'].includes(crudo.tema) ? crudo.tema : 'auto',
  };
}

// Si lo guardado no se puede leer, se aparta en otra clave en vez de pisarlo:
// perder el historial en silencio es justo lo que esta versión tiene que evitar.
export function cargar(almacen) {
  let texto = null;
  try {
    texto = almacen.getItem(CLAVE);
  } catch {
    return estadoVacio();
  }
  if (!texto) return estadoVacio();
  try {
    return normalizar(JSON.parse(texto));
  } catch {
    try { almacen.setItem(`${CLAVE}.ilegible.${Date.now()}`, texto); } catch { /* sin espacio: no hay más que hacer */ }
    return estadoVacio();
  }
}

export function guardar(almacen, estado) {
  try {
    almacen.setItem(CLAVE, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}

export function validarPromedio(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n >= PROMEDIO_MIN && n <= PROMEDIO_MAX ? n : null;
}

export function validarPrecio(valor) {
  if (valor === '' || valor === null || valor === undefined) return { ok: true, precio: null };
  const n = Number(String(valor).replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n < 100000 ? { ok: true, precio: Math.round(n * 100) / 100 } : { ok: false };
}

export function validarHora(valor) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(valor ?? '').trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${dos(Number(m[1]))}:${m[2]}`;
}

function diaDe(estado, clave) {
  if (!estado.dias[clave]) estado.dias[clave] = {};
  return estado.dias[clave];
}

export function configurarPerfil(estado, { promedio, precioCaja = null, horaPrimero = null }, ahora) {
  const creado = estado.perfil?.creado ?? ahora;
  estado.perfil = { promedio, precioCaja, horaPrimero, creado };
  // El día en curso adopta la referencia nueva; los días cerrados conservan la que tenían.
  diaDe(estado, claveDia(ahora)).referencia = promedio;
  return estado;
}

export function marcarApertura(estado, ahora) {
  const dia = diaDe(estado, claveDia(ahora));
  if (dia.abierto === undefined) dia.abierto = ahora;
  if (dia.referencia === undefined && estado.perfil) dia.referencia = estado.perfil.promedio;
  return estado;
}

export function referenciaDe(estado, clave) {
  return estado.dias[clave]?.referencia ?? estado.perfil?.promedio ?? null;
}

export function registrosDe(estado, clave) {
  return estado.registros.filter((ts) => claveDia(ts) === clave);
}

export function cantidadDe(estado, clave) {
  return registrosDe(estado, clave).length;
}

export function registrar(estado, ahora) {
  marcarApertura(estado, ahora);
  estado.registros.push(ahora);
  estado.registros.sort((a, b) => a - b);
  return estado;
}

// Deshacer sólo alcanza al día en curso: corregir días cerrados cambiaría promedios
// y marcas ya mostradas sin que la persona lo vea.
export function deshacer(estado, ahora) {
  const hoy = claveDia(ahora);
  for (let i = estado.registros.length - 1; i >= 0; i--) {
    if (claveDia(estado.registros[i]) === hoy) {
      estado.registros.splice(i, 1);
      return true;
    }
  }
  return false;
}

export function comparar(cantidad, referencia) {
  if (!referencia) return { tipo: 'sin-referencia', diferencia: 0 };
  if (cantidad < referencia) return { tipo: 'menos', diferencia: referencia - cantidad };
  if (cantidad > referencia) return { tipo: 'mas', diferencia: cantidad - referencia };
  return { tipo: 'igual', diferencia: 0 };
}

// «Retrasar el primero»: desde que la persona se despertó (si lo indicó) o desde la
// primera apertura del día, hasta el primer tabaco registrado de ese día.
export function pausaManana(estado, clave, ahora) {
  const dia = estado.dias[clave] ?? {};
  const inicio = dia.despertar ?? dia.abierto ?? null;
  if (inicio === null) return null;
  const primero = registrosDe(estado, clave)[0] ?? null;
  const fin = primero ?? ahora;
  return { inicio, fin: primero, enCurso: primero === null, segundos: Math.max(0, Math.floor((fin - inicio) / 1000)) };
}

export function mejorPausaAnterior(estado, claveHoy) {
  let mejor = null;
  for (const clave of Object.keys(estado.dias)) {
    if (clave >= claveHoy) continue;
    const p = pausaManana(estado, clave, Infinity);
    // Un día sin ningún registro no tiene «primero»: no hay pausa cerrada que comparar.
    if (!p || p.enCurso) continue;
    if (mejor === null || p.segundos > mejor) mejor = p.segundos;
  }
  return mejor;
}

// Instante de la hora habitual del primero dentro de un día de Aire. Una hora anterior
// a las 05:00 cae en la madrugada siguiente, que todavía pertenece a ese día.
export function horaHabitualDe(estado, clave) {
  const hora = estado.perfil?.horaPrimero;
  if (!hora) return null;
  const [h, m] = hora.split(':').map(Number);
  const [a, mes, d] = clave.split('-').map(Number);
  return new Date(a, mes - 1, h < HORA_CAMBIO_DIA ? d + 1 : d, h, m).getTime();
}

// Compara el primer tabaco del día con la hora habitual que la persona indicó.
// `minutos` es positivo cuando el primero llegó (o todavía no llegó) después de esa hora.
export function primeroContraHabitual(estado, clave, ahora) {
  const habitual = horaHabitualDe(estado, clave);
  if (habitual === null) return null;
  const primero = registrosDe(estado, clave)[0] ?? null;
  if (primero === null) {
    const minutos = Math.floor((ahora - habitual) / 60e3);
    return { habitual, primero, tipo: minutos >= 0 ? 'pasada' : 'antes', minutos };
  }
  const minutos = Math.round((primero - habitual) / 60e3);
  return { habitual, primero, tipo: minutos > 0 ? 'mas-tarde' : minutos < 0 ? 'mas-temprano' : 'a-la-hora', minutos };
}

export function ajustarDespertar(estado, ahora, horaTexto) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(horaTexto ?? '');
  if (!m) return { ok: false, motivo: 'formato' };
  const clave = claveDia(ahora);
  const base = new Date(ahora);
  let ts = new Date(base.getFullYear(), base.getMonth(), base.getDate(), Number(m[1]), Number(m[2])).getTime();
  // Entre medianoche y las 05:00 el día de Aire todavía es el de ayer: una hora como
  // 06:30 se refiere a la mañana de ese día, no a la de mañana.
  if (ts > ahora) ts -= 24 * HORA;
  if (ts < inicioDia(clave) || ts > ahora) return { ok: false, motivo: 'fuera-del-dia' };
  const primero = registrosDe(estado, clave)[0];
  if (primero !== undefined && ts > primero) return { ok: false, motivo: 'despues-del-primero' };
  diaDe(estado, clave).despertar = ts;
  return { ok: true };
}

export function quitarDespertar(estado, ahora) {
  const dia = estado.dias[claveDia(ahora)];
  if (dia) delete dia.despertar;
  return estado;
}

function diasCerrados(estado, claveHoy) {
  return Object.keys(estado.dias).filter((c) => c < claveHoy).sort();
}

export function promedioReal(estado, claveHoy, cuantos = 7) {
  const dias = diasCerrados(estado, claveHoy).slice(-cuantos);
  if (dias.length === 0) return null;
  const total = dias.reduce((s, c) => s + cantidadDe(estado, c), 0);
  return { promedio: total / dias.length, dias: dias.length };
}

// Cuenta sólo días cerrados en los que se abrió Aire: un día sin abrir la app no
// significa cero tabacos, significa que no sabemos.
export function acumuladoMenos(estado, claveHoy) {
  let total = 0;
  let dias = 0;
  for (const c of diasCerrados(estado, claveHoy)) {
    const ref = referenciaDe(estado, c);
    if (!ref) continue;
    total += ref - cantidadDe(estado, c);
    dias++;
  }
  return { total, dias };
}

export function ahorro(tabacosMenos, precioCaja) {
  if (!precioCaja || tabacosMenos <= 0) return 0;
  return (tabacosMenos * precioCaja) / TABACOS_POR_CAJA;
}

export function ultimoRegistro(estado) {
  return estado.registros.length ? estado.registros[estado.registros.length - 1] : null;
}

export function ultimosDias(estado, claveHoy, cuantos = 7) {
  const salida = [];
  for (let i = cuantos - 1; i >= 0; i--) {
    const clave = claveAnterior(claveHoy, i);
    const usado = Boolean(estado.dias[clave]);
    salida.push({ clave, hoy: i === 0, usado, cantidad: usado ? cantidadDe(estado, clave) : null, referencia: referenciaDe(estado, clave) });
  }
  return salida;
}

export function registrarGanas(estado, ahora) {
  marcarApertura(estado, ahora);
  estado.ganas.push(ahora);
  return estado;
}

export function ganasDe(estado, clave) {
  return estado.ganas.filter((ts) => claveDia(ts) === clave).length;
}

// Devuelve el consejo a mostrar ahora y deja preparado el siguiente, para que cada
// vez que aparecen las ganas se lea uno distinto.
export function tomarTip(estado, total) {
  const indice = ((estado.tip % total) + total) % total;
  estado.tip = (indice + 1) % total;
  return indice;
}

export function diasDesdeInicio(estado, ahora) {
  if (!estado.perfil) return 0;
  return Math.round((inicioDia(claveDia(ahora)) - inicioDia(claveDia(estado.perfil.creado))) / (24 * HORA));
}
