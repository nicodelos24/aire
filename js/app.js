import * as E from './estado.js';
import { TIPS, FUENTES, fraseDelDia, hitosConEstado, duracion, reloj, textoComparacion, plural } from './textos.js';
import { fase, FASES } from './respiracion.js';

const paths = {
  air: 'M3 9c4-6 7 5 11-1s7-3 7-3M3 15c4-6 7 5 11-1s7-3 7-3M3 21c4-6 7 5 11-1',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  arrow: 'M4 12h15M13 6l6 6-6 6',
  back: 'M20 12H5M11 6l-6 6 6 6',
  undo: 'M8 5l-4 4 4 4M4 9h10a6 6 0 0 1 0 12',
  clock: 'M12 8v5l3 2M12 3a9 9 0 1 0 9 9M8 2h8',
  shield: 'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3M8 12l3 3 5-6',
  water: 'M12 3c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12M8 15a4 4 0 0 0 4 4',
  spark: 'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z',
  chart: 'M4 20V11M10 20V5M16 20v-6M21 20H3',
  check: 'M5 12.5l4.5 4.5L19 7',
  walk: 'M5 19c2-5 5-8 7-14M12 5c2 3 4 4 7 4M9 12l5 2v6',
  chat: 'M4 5h16v11H10l-5 4v-4H4z',
  coin: 'M12 3a9 9 0 1 0 .01 0M14.8 9.2c-.4-1-1.5-1.6-2.8-1.6-1.6 0-2.8.8-2.8 2s1.2 1.7 2.8 2 2.8.8 2.8 2-1.2 2-2.8 2c-1.3 0-2.4-.6-2.8-1.6M12 6v1.6M12 16.4V18',
  heart: 'M12 20s-8-4.6-8-10.4A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.6C20 15.4 12 20 12 20z',
  phone: 'M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1M11 18h2',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  pause: 'M9 6v12M15 6v12',
};
const icon = (n) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[n] || paths.air}"/></svg>`;

const almacen = window.localStorage;
let estado = E.cargar(almacen);
const root = document.getElementById('root');
const toastEl = document.getElementById('toast');
const dinero = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 });
const DIAS_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

let pantalla = 'inicio';
let claveHoy = E.claveDia(Date.now());
let tipActual = (estado.tip + TIPS.length - 1) % TIPS.length;
let ajusteAbierto = false;
let entroDesdeInicio = false;
let eventoInstalar = null;
let respiracion = null; // { inicio, raf }

function persistir() {
  if (!E.guardar(almacen, estado)) toast('No se pudo guardar en este teléfono. Revisá el espacio disponible.');
}

function hora(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function pesos(n) {
  return `$ ${dinero.format(n)}`;
}

/* ---------- Tema ---------- */
const oscuroSistema = window.matchMedia('(prefers-color-scheme: dark)');
function aplicarTema() {
  const oscuro = estado.tema === 'oscuro' || (estado.tema === 'auto' && oscuroSistema.matches);
  document.body.classList.toggle('dark', oscuro);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', oscuro ? '#071a2b' : '#edf8ff');
}
oscuroSistema.addEventListener?.('change', aplicarTema);

/* ---------- Piezas ---------- */
function encabezado(volver, nota) {
  if (volver) {
    return `<header class="apphead"><button class="iconbutton" id="back" aria-label="Volver a Inicio">${icon('back')}</button><span class="headnote">${nota}</span></header>`;
  }
  const derecha = estado.perfil
    ? `<a class="iconbutton" href="#progreso" id="go-progress" aria-label="Ver tu progreso">${icon('chart')}</a>`
    : '';
  return `<header class="apphead"><p class="brand">${icon('air')}aire</p><div class="headright">${derecha}</div></header>`;
}

function datosHoy(ahora = Date.now()) {
  const cantidad = E.cantidadDe(estado, claveHoy);
  const referencia = E.referenciaDe(estado, claveHoy);
  return { cantidad, referencia, comp: E.comparar(cantidad, referencia), ahora };
}

/* ---------- Bienvenida ---------- */
function vistaBienvenida() {
  return `${encabezado(false)}
<div class="intro"><div class="eyebrow">Empezar</div><h1>Tu punto de partida.</h1><p>No tenés que prometer nada. Empecemos por saber dónde estás.</p></div>
<form class="welcome" id="welcome" novalidate>
  <section class="counter">
    <div class="lens" aria-hidden="true"></div>
    <label class="question" for="avg">¿Cuántos tabacos fumás en un día normal?</label>
    <input class="big-input" id="avg" name="avg" type="number" inputmode="numeric" min="${E.PROMEDIO_MIN}" max="${E.PROMEDIO_MAX}" step="1" placeholder="0" autocomplete="off" required>
    <p class="hint">Un aproximado está bien. Será tu referencia, no una meta.</p>
    <div class="steps"><button type="button" id="avg-minus" aria-label="Uno menos">${icon('minus')}</button><button type="button" id="avg-plus" aria-label="Uno más">${icon('plus')}</button></div>
  </section>
  <div class="setting first-time">
    <label for="first">¿A qué hora solés fumar el primero del día?</label>
    <input class="field" id="first" name="first" type="time" required>
    <p class="hint">Con esa hora, Aire te muestra cuánto lo vas retrasando.</p>
  </div>
  <div class="setting optional">
    <label for="price">¿Cuánto te sale una caja de 20? <span class="hint">(opcional)</span></label>
    <div class="money"><span>$</span><input class="field" id="price" name="price" type="text" inputmode="decimal" autocomplete="off" placeholder="Precio"></div>
    <p class="hint">Sirve para mostrarte lo que no gastás. Podés cambiarlo después.</p>
  </div>
  <p class="error" id="welcome-error" role="alert"></p>
  <button class="primary solo" type="submit"><span>Empezar desde acá</span></button>
  <ul class="promise">
    <li>${icon('phone')}Todo queda guardado en este teléfono.</li>
    <li>${icon('shield')}Sin cuenta y sin notificaciones.</li>
  </ul>
</form>`;
}

function enlazarBienvenida() {
  const avg = document.getElementById('avg');
  const paso = (d) => {
    const actual = Number(avg.value) || 0;
    avg.value = Math.min(E.PROMEDIO_MAX, Math.max(E.PROMEDIO_MIN, actual + d));
  };
  document.getElementById('avg-minus').onclick = () => paso(-1);
  document.getElementById('avg-plus').onclick = () => paso(1);
  document.getElementById('welcome').onsubmit = (e) => {
    e.preventDefault();
    const promedio = E.validarPromedio(avg.value);
    const horaPrimero = E.validarHora(document.getElementById('first').value);
    const precio = E.validarPrecio(document.getElementById('price').value.trim());
    const error = document.getElementById('welcome-error');
    if (!promedio) { error.textContent = `Escribí cuántos tabacos fumás en un día: un número de ${E.PROMEDIO_MIN} a ${E.PROMEDIO_MAX}.`; avg.focus(); return; }
    if (!horaPrimero) { error.textContent = 'Elegí a qué hora solés fumar el primero. Un aproximado está bien.'; document.getElementById('first').focus(); return; }
    if (!precio.ok) { error.textContent = 'Revisá el precio: sólo números, por ejemplo 250.'; document.getElementById('price').focus(); return; }
    const ahora = Date.now();
    E.configurarPerfil(estado, { promedio, precioCaja: precio.precio, horaPrimero }, ahora);
    E.marcarApertura(estado, ahora);
    persistir();
    history.replaceState(null, '', location.pathname + location.search);
    ir('inicio');
    toast('Tu punto de partida quedó listo.');
  };
}

/* ---------- Inicio ---------- */
function textoHabitual(r) {
  if (!r) return '';
  const hh = estado.perfil.horaPrimero;
  if (r.tipo === 'antes') return `Tu primero suele ser a las <b>${hh}</b>.`;
  if (r.tipo === 'pasada') {
    return r.minutos < 1
      ? `Llegó tu hora habitual del primero (<b>${hh}</b>). Cada minuto que lo retrasás cuenta.`
      : `<b>${duracion(r.minutos * 60)}</b> más allá de tu hora habitual (${hh}).`;
  }
  if (r.tipo === 'mas-tarde') return `El primero llegó <b>${duracion(r.minutos * 60)}</b> después de tu hora habitual (${hh}).`;
  if (r.tipo === 'a-la-hora') return `El primero llegó a tu hora habitual (${hh}).`;
  return `Hoy el primero llegó antes de tu hora habitual (${hh}). Mañana es otra oportunidad de retrasarlo.`;
}

function tarjetaManana(ahora) {
  const p = E.pausaManana(estado, claveHoy, ahora);
  if (!p) return '';
  const habitual = E.primeroContraHabitual(estado, claveHoy, ahora);
  const adelante = habitual && (habitual.tipo === 'mas-tarde' || (habitual.tipo === 'pasada' && habitual.minutos >= 1));
  const mejor = E.mejorPausaAnterior(estado, claveHoy);
  const nuevaMarca = mejor !== null && p.segundos > mejor;
  const dia = estado.dias[claveHoy] ?? {};
  const etiqueta = nuevaMarca ? 'Nueva marca' : p.enCurso ? 'En curso' : 'Pausa guardada';
  const desde = dia.despertar ? `desde que te despertaste, a las ${hora(dia.despertar)}` : `desde que abriste Aire hoy, a las ${hora(p.inicio)}`;
  const leyenda = p.enCurso ? `Sin el primero ${desde}.` : 'Tu pausa antes del primero. Este tiempo queda.';
  const marca = mejor !== null ? ` Tu marca anterior: ${reloj(mejor)}.` : '';
  const ajuste = ajusteAbierto
    ? `<form class="wake" id="wake" novalidate><label for="wake-time">Hoy me desperté a las</label><input class="field" type="time" id="wake-time" required><button class="small-button accent" type="submit">Usar esta hora</button><button class="small-button" type="button" id="wake-cancel">Cancelar</button><p class="error" id="wake-error" role="alert"></p></form>`
    : `<button class="linkbutton" id="wake-open" type="button">${icon('clock')}Me desperté antes: ajustar la hora</button>`;
  return `<section class="card morning" aria-label="Retrasar el primero">
  <div><p class="card-title">${icon('clock')}Retrasar el primero</p><strong class="timer" id="timer" data-live="manana">${reloj(p.segundos)}</strong></div>
  <span class="tag ${nuevaMarca ? 'record' : ''}" id="morning-tag">${etiqueta}</span>
  <p class="caption">${leyenda}${marca}</p>
  ${habitual ? `<p class="habitual ${adelante ? 'adelante' : ''}" data-live="habitual">${textoHabitual(habitual)}</p>` : ''}
  ${ajuste}
</section>`;
}

function tarjetaDia({ cantidad, referencia, comp }, ahora) {
  if (comp.tipo === 'menos') {
    const ventajas = [];
    const precio = estado.perfil?.precioCaja;
    if (precio) ventajas.push([icon('coin'), `<b>${pesos(E.ahorro(comp.diferencia, precio))}</b> que hoy no se fueron en tabaco.`]);
    const acum = E.acumuladoMenos(estado, claveHoy);
    if (acum.total > 0) ventajas.push([icon('spark'), `<b>${plural(acum.total, 'tabaco menos', 'tabacos menos')}</b> que tu promedio desde que empezaste, sin contar hoy.`]);
    const ganas = E.ganasDe(estado, claveHoy);
    if (ganas > 0) ventajas.push([icon('air'), `<b>${plural(ganas, 'pausa', 'pausas')}</b> cuando aparecieron las ganas.`]);
    const p = E.pausaManana(estado, claveHoy, ahora);
    const mejor = E.mejorPausaAnterior(estado, claveHoy);
    if (p && mejor !== null && p.segundos > mejor) ventajas.push([icon('clock'), `<b>Tu mejor mañana:</b> el primero esperó más que nunca.`]);
    const habitual = E.primeroContraHabitual(estado, claveHoy, ahora);
    if (habitual?.tipo === 'mas-tarde') ventajas.push([icon('clock'), `<b>El primero, ${duracion(habitual.minutos * 60)} más tarde</b> que tu hora habitual.`]);
    const frase = fraseDelDia(E.diasDesdeInicio(estado, ahora));
    return `<section class="card logro" id="day-card" aria-label="Hoy vas por debajo de tu promedio">
  <div class="logro-top"><span class="logro-num">${comp.diferencia}</span><p class="logro-head">${comp.diferencia === 1 ? 'tabaco menos' : 'tabacos menos'} que tu promedio<small>Hoy, hasta ahora: ${cantidad} de ${referencia}.</small></p></div>
  ${ventajas.length ? `<ul class="ventajas">${ventajas.map(([i, t]) => `<li>${i}<span>${t}</span></li>`).join('')}</ul>` : ''}
  <p class="frase">${frase}</p>
</section>`;
  }
  if (comp.tipo === 'igual') {
    return `<section class="card animo" id="day-card"><b>Hoy estás en tu promedio.</b> Un número no cuenta toda tu historia. Si aparecen las ganas, probá con una pausa.</section>`;
  }
  if (comp.tipo === 'mas') {
    return `<section class="card animo" id="day-card"><b>Un día difícil no borra lo que venís intentando.</b> Podés hacer una pausa ahora, sin castigarte por lo anterior.</section>`;
  }
  return '';
}

function tarjetaLibre(ahora) {
  const ultimo = E.ultimoRegistro(estado);
  if (ultimo === null) return '';
  const seg = Math.floor((ahora - ultimo) / 1000);
  const proximo = hitosConEstado(seg).find((h) => h.proximo);
  const siguiente = proximo
    ? `<div class="bar" aria-hidden="true"><i data-live="barra" style="width:${Math.round(proximo.progreso * 100)}%"></i></div><p class="next">Próximo hito: <b>${proximo.plazo}</b>. ${proximo.texto}</p>`
    : '';
  return `<section class="card" aria-label="Tiempo sin fumar">
  <p class="card-title">${icon('heart')}Sin fumar desde tu último registro</p>
  <p class="libre-time" data-live="libre" data-hito="${proximo?.plazo ?? ''}">${duracion(seg)}</p>
  ${siguiente}
  <p class="cite">Según la OMS, al dejar de fumar. Información general, no una medición de tu salud.</p>
  <a class="morelink" href="#progreso">Ver todos los hitos ${icon('arrow')}</a>
</section>`;
}

function tarjetaInstalar() {
  if (!eventoInstalar) return '';
  return `<section class="card install"><p><b>Tené Aire a mano</b>Instalala en tu pantalla de inicio. Funciona sin internet.</p><button class="small-button accent" id="install" type="button">Instalar</button></section>`;
}

function vistaInicio() {
  const ahora = Date.now();
  const d = datosHoy(ahora);
  return `${encabezado(false)}
<div class="intro"><div class="eyebrow">Hoy · tu registro</div><h1>Un momento a la vez.</h1><p>Tu proceso sigue abierto.</p></div>
<section class="counter" aria-label="Registro de hoy y promedio">
  <div class="lens" aria-hidden="true"></div>
  <div class="count-content"><span class="count-label">Hoy</span><strong class="big-number" id="count" aria-live="polite">${d.cantidad}</strong></div>
  <div class="reference"><strong id="average">${d.referencia}</strong><span>tu promedio diario</span></div>
  <p class="difference ${d.comp.tipo === 'mas' ? 'mas' : ''}" id="difference">${textoComparacion(d.comp)}</p>
</section>
<p class="quota">Tu promedio es una referencia, no una meta.</p>
<div class="actions"><button class="secondary" id="register" type="button">${icon('plus')}Registrar un tabaco</button><button class="undo" id="undo" type="button" aria-label="Deshacer el último registro" ${d.cantidad ? '' : 'disabled'}>${icon('undo')}</button></div>
<button class="primary" id="urge" type="button">${icon('air')}<span>Tengo ganas</span>${icon('arrow')}</button>
${tarjetaDia(d, ahora)}
${tarjetaManana(ahora)}
${tarjetaLibre(ahora)}
${tarjetaInstalar()}
<p class="footnote">${icon('shield')}Todo queda en este teléfono. Sin cuenta, sin culpa, sin notificaciones.</p>`;
}

function enlazarInicio() {
  document.getElementById('register').onclick = () => {
    E.registrar(estado, Date.now());
    persistir();
    render();
    document.getElementById('count')?.classList.add('bump');
    toast('Tabaco registrado. Podés deshacerlo.');
  };
  document.getElementById('undo').onclick = () => {
    if (!E.deshacer(estado, Date.now())) return;
    persistir();
    render();
    toast('Último registro deshecho.');
  };
  document.getElementById('urge').onclick = () => {
    E.registrarGanas(estado, Date.now());
    tipActual = E.tomarTip(estado, TIPS.length);
    persistir();
    entroDesdeInicio = true;
    location.hash = '#ganas';
  };
  document.getElementById('go-progress')?.addEventListener('click', () => { entroDesdeInicio = true; });
  document.querySelector('.morelink')?.addEventListener('click', () => { entroDesdeInicio = true; });
  const abrir = document.getElementById('wake-open');
  if (abrir) abrir.onclick = () => { ajusteAbierto = true; render(); document.getElementById('wake-time')?.focus(); };
  const form = document.getElementById('wake');
  if (form) {
    document.getElementById('wake-cancel').onclick = () => { ajusteAbierto = false; render(); };
    form.onsubmit = (e) => {
      e.preventDefault();
      const r = E.ajustarDespertar(estado, Date.now(), document.getElementById('wake-time').value);
      if (!r.ok) {
        const motivos = {
          formato: 'Elegí una hora.',
          'fuera-del-dia': 'Elegí una hora de hoy que no sea futura.',
          'despues-del-primero': 'Esa hora es posterior a tu primer tabaco de hoy.',
        };
        document.getElementById('wake-error').textContent = motivos[r.motivo];
        return;
      }
      ajusteAbierto = false;
      persistir();
      render();
      toast('Listo: tu mañana se cuenta desde que te despertaste.');
    };
  }
  const instalar = document.getElementById('install');
  if (instalar) instalar.onclick = async () => {
    const ev = eventoInstalar;
    eventoInstalar = null;
    ev.prompt();
    await ev.userChoice.catch(() => null);
    render();
  };
}

/* ---------- Modo ganas ---------- */
function vistaGanas() {
  const tip = TIPS[tipActual];
  return `${encabezado(true, 'Modo ganas')}
<div class="intro"><div class="eyebrow">Una pausa para vos</div><h1>Dejá pasar la ola.</h1><p>No tenés que resolver todo ahora.</p></div>
<div class="breath-stage"><button class="orb" id="breath" type="button" aria-label="Mantené presionado para respirar. Inhalar 4 segundos, retener 7, exhalar 8"><span class="breath-value" id="breath-value">${icon('air')}</span><span class="breath-label" id="breath-label">Mantené</span><span class="breath-caption" id="breath-caption">Presionado para respirar</span></button></div>
<div class="phase-row" aria-label="Inhalar 4 segundos, retener 7 segundos, exhalar 8 segundos">${FASES.map((f) => `<div class="phase"><strong>${f.segundos} s</strong>${f.accion}</div>`).join('')}</div>
<p class="breath-help" id="breath-help" aria-live="polite">Sin forzar. Si te incomoda o te mareás,<br>soltá y respirá a tu ritmo.</p>
<section class="tip" aria-label="Una idea para ahora"><div class="tiptop">${icon(tip.icono)}<span>Una idea para ahora</span><span>${tipActual + 1} / ${TIPS.length}</span></div><h2>${tip.titulo}</h2><p>${tip.texto}</p><button class="tipbutton" id="tip" type="button">Otra idea ${icon('arrow')}</button></section>
<button class="secondary" id="done" type="button" style="width:100%;margin-top:14px">Volver a mi día</button>`;
}

function enlazarGanas() {
  document.getElementById('tip').onclick = () => {
    tipActual = E.tomarTip(estado, TIPS.length);
    persistir();
    render();
  };
  document.getElementById('done').onclick = volver;
  const b = document.getElementById('breath');
  b.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch { /* el puntero ya se soltó */ }
    empezarRespiracion();
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = terminarRespiracion;
  b.oncontextmenu = (e) => e.preventDefault();
  b.onkeydown = (e) => {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) empezarRespiracion(); }
  };
  b.onkeyup = (e) => {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); terminarRespiracion(); }
  };
  b.onblur = terminarRespiracion;
}

function empezarRespiracion() {
  if (respiracion) return;
  respiracion = { inicio: performance.now(), raf: 0, ultimaFase: -1 };
  document.body.classList.add('active-breath');
  document.getElementById('breath-caption').textContent = 'Soltá cuando necesites';
  document.getElementById('tip').disabled = true;
  pasoRespiracion();
}

function pasoRespiracion() {
  if (!respiracion) return;
  const f = fase(performance.now() - respiracion.inicio);
  document.getElementById('breath-value').textContent = f.restante;
  if (f.indice !== respiracion.ultimaFase || f.ciclo !== respiracion.ultimoCiclo) {
    document.getElementById('breath-label').textContent = f.nombre;
    document.querySelectorAll('.phase').forEach((p, i) => p.classList.toggle('active', i === f.indice));
    document.getElementById('breath-caption').textContent = f.ciclo > 0 ? 'Podés seguir o soltar' : 'Soltá cuando necesites';
    document.getElementById('breath-help').innerHTML = `${f.nombre} durante ${f.segundos} segundos.<br>Sin forzar: si te mareás, soltá y respirá a tu ritmo.`;
    respiracion.ultimaFase = f.indice;
    respiracion.ultimoCiclo = f.ciclo;
  }
  respiracion.raf = requestAnimationFrame(pasoRespiracion);
}

function terminarRespiracion() {
  if (!respiracion) return;
  const ciclos = fase(performance.now() - respiracion.inicio).ciclo;
  cancelAnimationFrame(respiracion.raf);
  respiracion = null;
  document.body.classList.remove('active-breath');
  const valor = document.getElementById('breath-value');
  if (!valor) return;
  valor.innerHTML = icon('air');
  document.getElementById('breath-label').textContent = 'Mantené';
  document.getElementById('breath-caption').textContent = 'Presionado para respirar';
  document.querySelectorAll('.phase').forEach((p) => p.classList.remove('active'));
  const hecho = ciclos > 0 ? `<b>${plural(ciclos, 'ciclo completo', 'ciclos completos')}.</b> ` : 'Pausa. ';
  document.getElementById('breath-help').innerHTML = `${hecho}Podés volver a empezar cuando quieras.<br>Si te incomoda o te mareás, soltá y respirá a tu ritmo.`;
  document.getElementById('tip').disabled = false;
}

window.addEventListener('blur', terminarRespiracion);
document.addEventListener('visibilitychange', () => { if (document.hidden) terminarRespiracion(); });

/* ---------- Progreso ---------- */
function vistaProgreso() {
  const ahora = Date.now();
  const promedio = estado.perfil.promedio;
  const dias = E.ultimosDias(estado, claveHoy, 7);
  const tope = Math.max(promedio, ...dias.map((d) => d.cantidad ?? 0)) || 1;
  const PLOT = 112; // px de barra para el valor más alto; el resto del gráfico es para el número
  const columnas = dias.map((d) => {
    const ref = d.referencia ?? promedio;
    const clase = d.cantidad === null ? 'vacio' : d.cantidad > ref ? 'mas' : '';
    const alto = d.cantidad === null ? 0 : Math.max(4, Math.round((d.cantidad / tope) * PLOT));
    const etiqueta = d.cantidad === null ? 'sin datos' : `${d.cantidad} tabacos`;
    const nombre = d.hoy ? 'hoy' : DIAS_SEMANA[new Date(E.inicioDia(d.clave)).getDay()];
    return `<div class="col ${clase} ${d.hoy ? 'hoy' : ''}" role="img" aria-label="${nombre}: ${etiqueta}"><b>${d.cantidad ?? ''}</b><i style="${d.cantidad === null ? '' : `height:${alto}px`}"></i></div>`;
  }).join('');
  const nombres = dias.map((d) => `<span class="${d.hoy ? 'hoy' : ''}">${d.hoy ? 'hoy' : DIAS_SEMANA[new Date(E.inicioDia(d.clave)).getDay()]}</span>`).join('');
  const lineaPx = Math.round((promedio / tope) * PLOT);

  const real = E.promedioReal(estado, claveHoy, 7);
  const acum = E.acumuladoMenos(estado, claveHoy);
  const p = E.pausaManana(estado, claveHoy, ahora);
  const mejorAnterior = E.mejorPausaAnterior(estado, claveHoy);
  const mejor = Math.max(mejorAnterior ?? -1, p && !p.enCurso ? p.segundos : -1);
  const precio = estado.perfil.precioCaja;
  const ganasHoy = E.ganasDe(estado, claveHoy);

  const stats = [
    real
      ? [real.promedio.toLocaleString('es-UY', { maximumFractionDigits: 1 }), `promedio real de ${plural(real.dias, 'día cerrado', 'días cerrados')}`]
      : ['—', 'promedio real: aparece al cerrar tu primer día'],
    acum.total > 0 ? [acum.total, 'tabacos menos que tu promedio, en días cerrados'] : ['—', 'tabacos menos que tu promedio: se suma al cerrar cada día'],
    mejor >= 0 ? [reloj(mejor), 'tu mejor pausa antes del primero'] : ['—', 'tu mejor pausa antes del primero'],
    [estado.ganas.length, `${plural(estado.ganas.length, 'pausa', 'pausas')} por ganas · ${ganasHoy} hoy`],
  ];
  if (precio) stats.push([acum.total > 0 ? pesos(E.ahorro(acum.total, precio)) : '—', 'que no se fueron en tabaco, en días cerrados', 'wide']);

  const ultimo = E.ultimoRegistro(estado);
  const seg = ultimo === null ? null : Math.floor((ahora - ultimo) / 1000);
  const hitos = hitosConEstado(seg);
  const notaHitos = ultimo === null
    ? 'Todavía no registraste ningún tabaco. Desde tu próximo registro, Aire cuenta el tiempo sin fumar.'
    : `Tu último tabaco registrado fue hace ${duracion(seg)}. Se cuenta desde ese registro: si fumaste sin registrarlo, el tiempo real es menor.`;

  return `${encabezado(true, 'Progreso')}
<div class="intro"><div class="eyebrow">Progreso · sin apuro</div><h1>Lo que hacés hoy cuenta.</h1><p>${E.diasDesdeInicio(estado, ahora) === 0 ? 'Tu primer día con Aire.' : `Día ${E.diasDesdeInicio(estado, ahora) + 1} con Aire.`}</p></div>
<section class="card week" aria-label="Últimos 7 días">
  <p class="card-title">${icon('chart')}Últimos 7 días</p>
  <div class="chart" id="chart">
    <div class="baseline" style="bottom:${lineaPx}px"><span>tu promedio · ${promedio}</span></div>
    ${columnas}
  </div>
  <div class="days" aria-hidden="true">${nombres}</div>
  <p class="legend">Hoy cuenta hasta ahora. Los días en que no abriste Aire quedan en blanco: no sabemos cuánto fumaste.</p>
</section>
<div class="stats">${stats.map(([v, t, c]) => `<div class="stat ${c ?? ''}"><strong>${v}</strong><span>${t}</span></div>`).join('')}</div>

<h2 class="section-title">Al dejar de fumar</h2>
<p class="section-note">${notaHitos}</p>
<ol class="milestones">${hitos.map((h) => `<li class="milestone ${h.alcanzado ? 'done' : ''} ${h.proximo ? 'next' : ''}"><span class="dot">${h.alcanzado ? icon('check') : ''}</span><div><b>${h.plazo}</b><p>${h.texto}</p>${h.alcanzado ? '<small>Ya pasaste este tiempo sin fumar.</small>' : h.proximo ? `<small>Faltan ${duracion(h.faltan)}.</small><div class="bar" aria-hidden="true"><i style="width:${Math.round(h.progreso * 100)}%"></i></div>` : ''}</div></li>`).join('')}</ol>
<details class="sources"><summary>Fuentes y límites</summary>
  <ul>
    <li>Hitos: <a href="${FUENTES.omsBeneficios.url}" target="_blank" rel="noopener">${FUENTES.omsBeneficios.nombre}</a>. Son plazos generales al dejar de fumar; Aire los cuenta desde tu último registro y no mide tu salud.</li>
    <li>Ideas para las ganas: <a href="${FUENTES.omsConsejos.url}" target="_blank" rel="noopener">${FUENTES.omsConsejos.nombre}</a>. «No lo lleves en soledad» se suma como apoyo; no figura en esa página.</li>
    <li>«El impulso no es una orden»: <a href="${FUENTES.surfear.url}" target="_blank" rel="noopener">${FUENTES.surfear.nombre}</a>. No promete que las ganas desaparezcan en un plazo fijo.</li>
    <li>La respiración 4-7-8 es una pauta de relajación; podés detenerla en cualquier momento.</li>
    <li>Aire acompaña; no sustituye la atención profesional. Si querés más apoyo, consultá a tu equipo de salud.</li>
  </ul>
</details>

<h2 class="section-title">Ajustes</h2>
<form class="settings" id="settings" novalidate>
  <div class="setting"><label for="set-avg">Tu promedio diario</label>
    <div class="stepper"><button type="button" id="set-minus" aria-label="Uno menos">${icon('minus')}</button><input id="set-avg" type="number" inputmode="numeric" min="${E.PROMEDIO_MIN}" max="${E.PROMEDIO_MAX}" value="${promedio}"><button type="button" id="set-plus" aria-label="Uno más">${icon('plus')}</button></div>
    <p class="hint">Cambia la referencia de hoy en adelante. Los días cerrados conservan la que tenían.</p></div>
  <div class="setting"><label for="set-first">Hora habitual del primero</label>
    <input class="field" id="set-first" type="time" value="${estado.perfil.horaPrimero ?? ''}"></div>
  <div class="setting"><label for="set-price">Precio de la caja de 20 (opcional)</label>
    <div class="money"><span>$</span><input class="field" id="set-price" type="text" inputmode="decimal" value="${precio ?? ''}" placeholder="Precio"></div></div>
  <p class="error" id="settings-error" role="alert"></p>
  <button class="small-button accent" type="submit">Guardar cambios</button>
  <div class="setting"><span class="label" id="theme-label">Apariencia</span>
    <div class="segmented" role="group" aria-labelledby="theme-label">${[['auto', 'Automática'], ['claro', 'Clara'], ['oscuro', 'Oscura']].map(([v, t]) => `<button type="button" data-theme="${v}" aria-pressed="${estado.tema === v}">${t}</button>`).join('')}</div></div>
  <button class="danger" type="button" id="reset">Borrar todos mis datos</button>
</form>
<dialog id="reset-dialog"><h2>¿Borrar todo?</h2><p>Se borran tu promedio, tus registros y tus pausas de este teléfono. No se puede deshacer.</p><div class="row"><button class="small-button" id="reset-cancel" type="button">Cancelar</button><button class="small-button accent" id="reset-ok" type="button">Borrar</button></div></dialog>
<p class="footnote">${icon('shield')}Tus datos no salen de este teléfono.</p>`;
}

function enlazarProgreso() {
  const avg = document.getElementById('set-avg');
  const paso = (d) => { avg.value = Math.min(E.PROMEDIO_MAX, Math.max(E.PROMEDIO_MIN, (Number(avg.value) || 0) + d)); };
  document.getElementById('set-minus').onclick = () => paso(-1);
  document.getElementById('set-plus').onclick = () => paso(1);
  document.getElementById('settings').onsubmit = (e) => {
    e.preventDefault();
    const promedio = E.validarPromedio(avg.value);
    const precio = E.validarPrecio(document.getElementById('set-price').value.trim());
    const horaPrimero = E.validarHora(document.getElementById('set-first').value);
    const error = document.getElementById('settings-error');
    if (!promedio) { error.textContent = `El promedio va de ${E.PROMEDIO_MIN} a ${E.PROMEDIO_MAX}.`; return; }
    if (!horaPrimero) { error.textContent = 'Elegí la hora habitual del primero.'; return; }
    if (!precio.ok) { error.textContent = 'Revisá el precio: sólo números, por ejemplo 250.'; return; }
    E.configurarPerfil(estado, { promedio, precioCaja: precio.precio, horaPrimero }, Date.now());
    persistir();
    render();
    toast('Cambios guardados.');
  };
  document.querySelectorAll('[data-theme]').forEach((b) => {
    b.onclick = () => { estado.tema = b.dataset.theme; persistir(); aplicarTema(); render(); };
  });
  const dialogo = document.getElementById('reset-dialog');
  document.getElementById('reset').onclick = () => dialogo.showModal();
  document.getElementById('reset-cancel').onclick = () => dialogo.close();
  document.getElementById('reset-ok').onclick = () => {
    dialogo.close();
    try { almacen.removeItem(E.CLAVE); } catch { /* sin acceso: igual se reinicia en memoria */ }
    estado = E.estadoVacio();
    aplicarTema();
    history.replaceState(null, '', location.pathname + location.search);
    ir('inicio');
  };
}

/* ---------- Navegación ---------- */
function pantallaDesdeHash() {
  const h = location.hash.replace('#', '');
  return h === 'ganas' || h === 'progreso' ? h : 'inicio';
}

function volver() {
  if (entroDesdeInicio) { entroDesdeInicio = false; history.back(); }
  else { history.replaceState(null, '', location.pathname + location.search); ir('inicio'); }
}

function ir(destino) {
  terminarRespiracion();
  if (destino === 'inicio') entroDesdeInicio = false;
  pantalla = estado.perfil ? destino : 'bienvenida';
  ajusteAbierto = false;
  render();
  window.scrollTo(0, 0);
}

const vistas = {
  bienvenida: [vistaBienvenida, enlazarBienvenida],
  inicio: [vistaInicio, enlazarInicio],
  ganas: [vistaGanas, enlazarGanas],
  progreso: [vistaProgreso, enlazarProgreso],
};

function render() {
  const [vista, enlazar] = vistas[pantalla];
  document.body.classList.toggle('urge', pantalla === 'ganas');
  const titulos = { bienvenida: 'Empezar', inicio: 'Hoy', ganas: 'Modo ganas', progreso: 'Progreso' };
  document.title = `Aire · ${titulos[pantalla]}`;
  root.innerHTML = `<main class="screen">${vista()}</main>`;
  enlazar();
  const back = document.getElementById('back');
  if (back) back.onclick = volver;
}

/* ---------- Reloj en vivo ---------- */
function tic() {
  const ahora = Date.now();
  const clave = E.claveDia(ahora);
  if (clave !== claveHoy) {
    claveHoy = clave;
    if (estado.perfil) { E.marcarApertura(estado, ahora); persistir(); }
    if (!respiracion && pantalla !== 'bienvenida') render();
    return;
  }
  if (pantalla !== 'inicio') return;
  const p = E.pausaManana(estado, claveHoy, ahora);
  const timer = document.querySelector('[data-live=manana]');
  if (timer && p) {
    timer.textContent = reloj(p.segundos);
    const mejor = E.mejorPausaAnterior(estado, claveHoy);
    const tag = document.getElementById('morning-tag');
    if (tag && p.enCurso && mejor !== null && p.segundos > mejor && !tag.classList.contains('record')) {
      tag.textContent = 'Nueva marca';
      tag.classList.add('record');
      tag.closest('.card')?.classList.add('glow');
    }
  }
  const lineaHabitual = document.querySelector('[data-live=habitual]');
  if (lineaHabitual) {
    const r = E.primeroContraHabitual(estado, claveHoy, ahora);
    const html = textoHabitual(r);
    if (lineaHabitual.innerHTML !== html) {
      lineaHabitual.innerHTML = html;
      lineaHabitual.classList.toggle('adelante', r.tipo === 'mas-tarde' || (r.tipo === 'pasada' && r.minutos >= 1));
    }
  }
  const libre = document.querySelector('[data-live=libre]');
  const ultimo = E.ultimoRegistro(estado);
  if (libre && ultimo !== null) {
    const seg = Math.floor((ahora - ultimo) / 1000);
    const antes = libre.textContent;
    libre.textContent = duracion(seg);
    const prox = hitosConEstado(seg).find((h) => h.proximo);
    const barra = document.querySelector('[data-live=barra]');
    if (barra && prox) barra.style.width = `${Math.round(prox.progreso * 100)}%`;
    // Al cruzar un hito cambia el texto del próximo: se vuelve a pintar la pantalla.
    if (antes !== libre.textContent && (prox?.plazo ?? '') !== (libre.dataset.hito ?? '')) render();
  }
}

/* ---------- Avisos ---------- */
let toastHandle;
function toast(texto) {
  toastEl.textContent = texto;
  toastEl.hidden = false;
  clearTimeout(toastHandle);
  toastHandle = setTimeout(() => { toastEl.hidden = true; }, 2600);
}

/* ---------- Arranque ---------- */
window.addEventListener('hashchange', () => ir(pantallaDesdeHash()));
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  eventoInstalar = e;
  if (pantalla === 'inicio' && !respiracion) render();
});
window.addEventListener('appinstalled', () => { eventoInstalar = null; if (pantalla === 'inicio') render(); });
// Otra pestaña con Aire abierta puede haber guardado: se recarga el estado para no pisarlo.
window.addEventListener('storage', (e) => {
  if (e.key !== E.CLAVE) return;
  estado = E.cargar(almacen);
  aplicarTema();
  if (!respiracion) ir(pantalla === 'bienvenida' ? 'inicio' : pantalla);
});

if (estado.perfil) { E.marcarApertura(estado, Date.now()); persistir(); }
aplicarTema();
ir(pantallaDesdeHash());
setInterval(tic, 1000);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* sin SW la app sigue andando, sólo sin modo offline */ });
}
