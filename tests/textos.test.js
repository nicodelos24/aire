import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fase, CICLO_MS } from '../js/respiracion.js';
import { HITOS, hitosConEstado, fraseDelDia, FRASE_DUENO, DIAS_FRASE_DUENO, TIPS, duracion, reloj, textoComparacion } from '../js/textos.js';

test('pauta 4-7-8: fases, cuenta regresiva y repetición', () => {
  assert.equal(CICLO_MS, 19000);
  assert.deepEqual([fase(0).nombre, fase(0).restante], ['Inhalá', 4]);
  assert.deepEqual([fase(3999).nombre, fase(3999).restante], ['Inhalá', 1]);
  assert.deepEqual([fase(4000).nombre, fase(4000).restante], ['Retené', 7]);
  assert.deepEqual([fase(10999).nombre, fase(10999).restante], ['Retené', 1]);
  assert.deepEqual([fase(11000).nombre, fase(11000).restante], ['Exhalá', 8]);
  assert.deepEqual([fase(19000).nombre, fase(19000).ciclo], ['Inhalá', 1]);
  assert.equal(fase(18999).ciclo, 0);
});

test('hitos: alcanzados, próximo con progreso, sin registro ninguno', () => {
  const nada = hitosConEstado(null);
  assert.equal(nada.some((h) => h.alcanzado || h.proximo), false);
  const a10min = hitosConEstado(600);
  assert.equal(a10min[0].proximo, true);
  assert.equal(a10min[0].progreso, 0.5);
  const a13h = hitosConEstado(13 * 3600);
  assert.deepEqual(a13h.slice(0, 3).map((h) => [h.alcanzado, h.proximo]), [[true, false], [true, false], [false, true]]);
  assert.equal(a13h.filter((h) => h.proximo).length, 1);
});

test('los hitos son los ocho de la lista de la OMS, en orden', () => {
  assert.deepEqual(HITOS.map((h) => h.plazo), ['20 minutos', '12 horas', '2 a 12 semanas', '1 a 9 meses', '1 año', '5 a 15 años', '10 años', '15 años']);
  for (let i = 1; i < HITOS.length; i++) assert.ok(HITOS[i].desde > HITOS[i - 1].desde);
});

test('la frase del dueño acompaña la primera semana', () => {
  assert.equal(FRASE_DUENO, 'Los primeros días son los más difíciles, luego simplemente lo olvidarás y te sentirás libre.');
  for (let d = 0; d < DIAS_FRASE_DUENO; d++) assert.equal(fraseDelDia(d), FRASE_DUENO);
  const despues = new Set(Array.from({ length: 10 }, (_, i) => fraseDelDia(DIAS_FRASE_DUENO + i)));
  assert.ok(despues.size > 1, 'después rota entre varias');
});

test('seis consejos, cada uno con título, texto e ícono', () => {
  assert.equal(TIPS.length, 6);
  for (const tip of TIPS) assert.ok(tip.titulo && tip.texto && tip.icono);
});

test('formatos de tiempo y comparación', () => {
  assert.equal(reloj(4680), '01:18:00');
  assert.equal(duracion(59), '0 min');
  assert.equal(duracion(3 * 3600 + 5 * 60), '3 h 05 min');
  assert.equal(duracion(86400 + 7200), '1 día y 2 h');
  assert.equal(duracion(3 * 86400), '3 días');
  assert.equal(textoComparacion({ tipo: 'menos', diferencia: 9 }), '9 menos que tu promedio, hasta ahora');
  assert.equal(textoComparacion({ tipo: 'mas', diferencia: 1 }), '1 más que tu promedio, hasta ahora');
});
