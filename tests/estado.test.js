import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/estado.js';

const t = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(); // diciembre 2026, hora local

class Almacen {
  constructor() { this.datos = new Map(); }
  getItem(k) { return this.datos.has(k) ? this.datos.get(k) : null; }
  setItem(k, v) { this.datos.set(k, String(v)); }
  removeItem(k) { this.datos.delete(k); }
}

function conPerfil(promedio = 12, ahora = t(10, 8)) {
  const s = E.estadoVacio();
  E.configurarPerfil(s, { promedio, precioCaja: null }, ahora);
  E.marcarApertura(s, ahora);
  return s;
}

test('el día de Aire cambia a las 05:00, no a medianoche', () => {
  assert.equal(E.claveDia(t(10, 23, 59)), '2026-12-10');
  assert.equal(E.claveDia(t(11, 1, 30)), '2026-12-10');
  assert.equal(E.claveDia(t(11, 4, 59)), '2026-12-10');
  assert.equal(E.claveDia(t(11, 5, 0)), '2026-12-11');
  assert.equal(E.inicioDia('2026-12-11'), t(11, 5));
  assert.equal(E.claveAnterior('2026-12-01', 1), '2026-11-30');
  assert.equal(E.claveAnterior('2027-01-01', 1), '2026-12-31');
});

test('lo guardado sobrevive a cerrar y volver a abrir', () => {
  const almacen = new Almacen();
  const s = conPerfil(15);
  E.registrar(s, t(10, 9));
  E.registrar(s, t(10, 11));
  E.registrarGanas(s, t(10, 12));
  assert.equal(E.guardar(almacen, s), true);
  const leido = E.cargar(almacen);
  assert.equal(leido.perfil.promedio, 15);
  assert.equal(E.cantidadDe(leido, '2026-12-10'), 2);
  assert.equal(E.ganasDe(leido, '2026-12-10'), 1);
});

test('un almacenamiento ilegible se aparta en otra clave y no se pisa', () => {
  const almacen = new Almacen();
  almacen.setItem(E.CLAVE, '{roto');
  const s = E.cargar(almacen);
  assert.equal(s.perfil, null);
  const copias = [...almacen.datos.keys()].filter((k) => k.startsWith(`${E.CLAVE}.ilegible.`));
  assert.equal(copias.length, 1);
  assert.equal(almacen.getItem(copias[0]), '{roto');
});

test('sin datos guardados se empieza por el onboarding (perfil vacío)', () => {
  assert.equal(E.cargar(new Almacen()).perfil, null);
});

test('validación del promedio y del precio', () => {
  assert.equal(E.validarPromedio('12'), 12);
  assert.equal(E.validarPromedio('0'), null);
  assert.equal(E.validarPromedio('201'), null);
  assert.equal(E.validarPromedio('2.5'), null);
  assert.equal(E.validarPromedio(''), null);
  assert.deepEqual(E.validarPrecio(''), { ok: true, precio: null });
  assert.deepEqual(E.validarPrecio('250,50'), { ok: true, precio: 250.5 });
  assert.equal(E.validarPrecio('abc').ok, false);
  assert.equal(E.validarPrecio('-3').ok, false);
});

test('registrar y deshacer; deshacer no toca días cerrados', () => {
  const s = conPerfil();
  E.registrar(s, t(9, 22)); // ayer
  E.registrar(s, t(10, 9));
  E.registrar(s, t(10, 10));
  assert.equal(E.cantidadDe(s, '2026-12-10'), 2);
  assert.equal(E.deshacer(s, t(10, 12)), true);
  assert.equal(E.cantidadDe(s, '2026-12-10'), 1);
  assert.equal(E.registrosDe(s, '2026-12-10')[0], t(10, 9), 'se deshace el último, no el primero');
  assert.equal(E.deshacer(s, t(10, 12)), true);
  assert.equal(E.deshacer(s, t(10, 12)), false);
  assert.equal(E.cantidadDe(s, '2026-12-09'), 1);
});

test('comparar con el promedio', () => {
  assert.deepEqual(E.comparar(3, 12), { tipo: 'menos', diferencia: 9 });
  assert.deepEqual(E.comparar(12, 12), { tipo: 'igual', diferencia: 0 });
  assert.deepEqual(E.comparar(14, 12), { tipo: 'mas', diferencia: 2 });
  assert.equal(E.comparar(3, null).tipo, 'sin-referencia');
});

test('la pausa de la mañana corre hasta el primero y se conserva al registrarlo', () => {
  const s = conPerfil(12, t(10, 7));
  let p = E.pausaManana(s, '2026-12-10', t(10, 8, 30));
  assert.equal(p.enCurso, true);
  assert.equal(p.segundos, 90 * 60);
  E.registrar(s, t(10, 9));
  p = E.pausaManana(s, '2026-12-10', t(10, 15));
  assert.equal(p.enCurso, false);
  assert.equal(p.segundos, 2 * 3600);
  E.deshacer(s, t(10, 15));
  assert.equal(E.pausaManana(s, '2026-12-10', t(10, 15)).enCurso, true, 'deshacer vuelve a la mañana en curso');
});

test('ajustar la hora de despertar: válida, futura, posterior al primero', () => {
  const s = conPerfil(12, t(10, 9));
  assert.equal(E.ajustarDespertar(s, t(10, 9), '07:15').ok, true);
  assert.equal(E.pausaManana(s, '2026-12-10', t(10, 9)).segundos, 105 * 60);
  assert.equal(E.ajustarDespertar(s, t(10, 9), '04:00').motivo, 'fuera-del-dia');
  assert.equal(E.ajustarDespertar(s, t(10, 9), 'mañana').motivo, 'formato');
  E.registrar(s, t(10, 9, 30));
  assert.equal(E.ajustarDespertar(s, t(10, 10), '09:45').motivo, 'despues-del-primero');
});

test('entre medianoche y las 05:00 la hora de despertar se lee en el día de Aire', () => {
  const s = conPerfil(12, t(10, 8));
  // A la 01:00 del 11 sigue siendo el día 10: «07:00» es la mañana del 10.
  assert.equal(E.ajustarDespertar(s, t(11, 1), '07:00').ok, true);
  assert.equal(s.dias['2026-12-10'].despertar, t(10, 7));
});

test('la mejor pausa anterior ignora días sin primer tabaco', () => {
  const s = conPerfil(12, t(8, 7));
  E.registrar(s, t(8, 8)); // 1 h
  E.marcarApertura(s, t(9, 7));
  E.registrar(s, t(9, 10)); // 3 h
  E.marcarApertura(s, t(10, 7)); // hoy, sin registro todavía
  assert.equal(E.mejorPausaAnterior(s, '2026-12-10'), 3 * 3600);
  assert.equal(E.mejorPausaAnterior(s, '2026-12-08'), null);
});

test('promedio real y acumulado sólo cuentan días cerrados en que se abrió Aire', () => {
  const s = conPerfil(10, t(7, 8));
  for (let i = 0; i < 6; i++) E.registrar(s, t(7, 9 + i)); // 6 → 4 menos
  // el día 8 no se abrió la app
  E.marcarApertura(s, t(9, 8));
  for (let i = 0; i < 12; i++) E.registrar(s, t(9, 8, i)); // 12 → 2 más
  E.marcarApertura(s, t(10, 8));
  E.registrar(s, t(10, 9)); // hoy no cuenta
  assert.deepEqual(E.promedioReal(s, '2026-12-10'), { promedio: 9, dias: 2 });
  assert.deepEqual(E.acumuladoMenos(s, '2026-12-10'), { total: 2, dias: 2 });
});

test('cambiar el promedio afecta hoy pero no los días cerrados', () => {
  const s = conPerfil(10, t(9, 8));
  E.registrar(s, t(9, 9));
  E.marcarApertura(s, t(10, 8));
  E.configurarPerfil(s, { promedio: 20, precioCaja: null }, t(10, 9));
  assert.equal(E.referenciaDe(s, '2026-12-09'), 10);
  assert.equal(E.referenciaDe(s, '2026-12-10'), 20);
  assert.equal(s.perfil.creado, t(9, 8), 'se conserva la fecha de inicio');
});

test('ahorro proporcional al precio de la caja de 20', () => {
  assert.equal(E.ahorro(4, 300), 60);
  assert.equal(E.ahorro(0, 300), 0);
  assert.equal(E.ahorro(5, null), 0);
});

test('los últimos 7 días marcan en blanco los días sin abrir Aire', () => {
  const s = conPerfil(10, t(9, 8));
  E.registrar(s, t(9, 9));
  E.marcarApertura(s, t(10, 8));
  const dias = E.ultimosDias(s, '2026-12-10', 7);
  assert.equal(dias.length, 7);
  assert.equal(dias[6].hoy, true);
  assert.equal(dias[6].cantidad, 0);
  assert.equal(dias[5].cantidad, 1);
  assert.equal(dias[0].cantidad, null);
});

test('cada vez que aparecen las ganas se toma un consejo distinto, en ronda', () => {
  const s = E.estadoVacio();
  const vistos = Array.from({ length: 7 }, () => E.tomarTip(s, 6));
  assert.deepEqual(vistos, [0, 1, 2, 3, 4, 5, 0]);
});

test('días desde el inicio', () => {
  const s = conPerfil(10, t(8, 23));
  assert.equal(E.diasDesdeInicio(s, t(8, 23, 30)), 0);
  assert.equal(E.diasDesdeInicio(s, t(9, 4)), 0);
  assert.equal(E.diasDesdeInicio(s, t(10, 6)), 2);
});

test('validación de la hora del primero', () => {
  assert.equal(E.validarHora('8:05'), '08:05');
  assert.equal(E.validarHora('23:59'), '23:59');
  assert.equal(E.validarHora('24:00'), null);
  assert.equal(E.validarHora('08:60'), null);
  assert.equal(E.validarHora(''), null);
  assert.equal(E.validarHora(undefined), null);
});

test('la hora del primero se guarda con el perfil y sobrevive a recargar', () => {
  const almacen = new Almacen();
  const s = E.estadoVacio();
  E.configurarPerfil(s, { promedio: 12, precioCaja: null, horaPrimero: '08:30' }, t(10, 7));
  E.guardar(almacen, s);
  assert.equal(E.cargar(almacen).perfil.horaPrimero, '08:30');
  almacen.setItem(E.CLAVE, JSON.stringify({ perfil: { promedio: 12, horaPrimero: 'cualquiera' } }));
  assert.equal(E.cargar(almacen).perfil.horaPrimero, null, 'una hora ilegible no rompe la carga');
});

test('el primero contra la hora habitual: antes, pasada, más tarde, más temprano', () => {
  const s = E.estadoVacio();
  E.configurarPerfil(s, { promedio: 12, horaPrimero: '08:30' }, t(10, 7));
  E.marcarApertura(s, t(10, 7));
  assert.deepEqual(E.primeroContraHabitual(s, '2026-12-10', t(10, 8)), { habitual: t(10, 8, 30), primero: null, tipo: 'antes', minutos: -30 });
  assert.equal(E.primeroContraHabitual(s, '2026-12-10', t(10, 9, 15)).tipo, 'pasada');
  assert.equal(E.primeroContraHabitual(s, '2026-12-10', t(10, 9, 15)).minutos, 45);
  E.registrar(s, t(10, 10));
  const tarde = E.primeroContraHabitual(s, '2026-12-10', t(10, 12));
  assert.equal(tarde.tipo, 'mas-tarde');
  assert.equal(tarde.minutos, 90);
  E.deshacer(s, t(10, 12));
  E.registrar(s, t(10, 8));
  assert.equal(E.primeroContraHabitual(s, '2026-12-10', t(10, 12)).tipo, 'mas-temprano');
});

test('una hora habitual de madrugada cae en la noche del mismo día de Aire', () => {
  const s = E.estadoVacio();
  E.configurarPerfil(s, { promedio: 12, horaPrimero: '01:30' }, t(10, 7));
  assert.equal(E.horaHabitualDe(s, '2026-12-10'), t(11, 1, 30));
  E.configurarPerfil(s, { promedio: 12, horaPrimero: null }, t(10, 7));
  assert.equal(E.primeroContraHabitual(s, '2026-12-10', t(10, 9)), null);
});
