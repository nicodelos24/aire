// Comprobaciones de la app instalable: lo que el service worker guarda tiene que existir,
// y lo que la app usa tiene que estar en lo que guarda (si falta, sin internet se rompe).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TIPS } from '../js/textos.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (p) => readFileSync(join(raiz, p), 'utf8');
const sw = leer('sw.js');
const precache = [...sw.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);

test('todo lo que el service worker guarda existe', () => {
  for (const archivo of precache) assert.ok(existsSync(join(raiz, archivo)), `falta ${archivo}`);
});

test('el service worker guarda todos los módulos, estilos, fuentes e íconos de la app', () => {
  const necesarios = [
    'index.html', 'manifest.webmanifest',
    ...readdirSync(join(raiz, 'js')).map((f) => `js/${f}`),
    ...readdirSync(join(raiz, 'css')).map((f) => `css/${f}`),
    ...readdirSync(join(raiz, 'fonts')).filter((f) => f.endsWith('.woff2')).map((f) => `fonts/${f}`),
    ...readdirSync(join(raiz, 'icons')).filter((f) => f.endsWith('.png') || f === 'icon.svg').map((f) => `icons/${f}`),
  ];
  for (const archivo of necesarios) assert.ok(precache.includes(archivo), `el SW no guarda ${archivo}`);
});

test('manifest instalable: nombre, standalone, alcance relativo e íconos 192/512/maskable', () => {
  const m = JSON.parse(leer('manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  assert.ok(m.name && m.short_name);
  const tam = m.icons.map((i) => `${i.sizes}:${i.purpose}`);
  assert.ok(tam.includes('192x192:any') && tam.includes('512x512:any') && tam.includes('512x512:maskable'));
  for (const i of m.icons) assert.ok(existsSync(join(raiz, i.src)), `falta ${i.src}`);
});

test('index.html enlaza manifest, estilos y módulo con rutas relativas (Pages sirve en /aire/)', () => {
  const html = leer('index.html');
  for (const ref of [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1])) {
    assert.ok(!ref.startsWith('/'), `ruta absoluta: ${ref}`);
    assert.ok(existsSync(join(raiz, ref)), `falta ${ref}`);
  }
});

test('cada ícono de consejo existe en el juego de íconos de la app', () => {
  const app = leer('js/app.js');
  const bloque = app.slice(app.indexOf('const paths = {'), app.indexOf('};', app.indexOf('const paths = {')));
  for (const t of TIPS) assert.match(bloque, new RegExp(`\\b${t.icono}:`), `ícono ${t.icono}`);
});

test('las hojas de estilo no tienen comentarios abiertos ni llaves desparejas', () => {
  for (const f of readdirSync(join(raiz, 'css'))) {
    const css = leer(`css/${f}`);
    assert.equal((css.match(/\/\*/g) || []).length, (css.match(/\*\//g) || []).length, `${f}: comentario sin cerrar`);
    const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal((sinComentarios.match(/{/g) || []).length, (sinComentarios.match(/}/g) || []).length, `${f}: llaves`);
  }
});

test('el contenedor de la app recorta con clip, no con hidden (hidden se desplazaba y corría la app)', () => {
  const regla = leer('css/aire.css').match(/\.app #root\{[^}]*\}/)[0];
  assert.match(regla, /overflow:clip/);
});

test('la fuente es Manrope woff2 y viaja con su licencia', () => {
  const buf = readFileSync(join(raiz, 'fonts/manrope.woff2'));
  assert.equal(buf.subarray(0, 4).toString('latin1'), 'wOF2');
  assert.ok(existsSync(join(raiz, 'fonts/LICENCIA-MANROPE.txt')));
});
