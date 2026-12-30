/* San Francisco: un paso a la vez. Los datos llegan cifrados; la clave vive solo en el dispositivo. */
'use strict';
var V = '1.5.0', KL = 'sf_key', SL = 'sf_state', PL = 'sf_docs', D = null, KEY = null, TAB = 'ahora', REAL = false, REALT = 0, INST = null, DIA = null;
var view = document.getElementById('view'), $ = function (s) { return document.querySelector(s); };
var DN = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function lg(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function ls(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
var S = Object.assign({ hecho: {}, gastos: [], hotel: '', oferta: {}, reg: {}, pack: {} }, JSON.parse(lg(SL) || '{}'));
function save() { ls(SL, JSON.stringify(S)); }
function toast(t) { var e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(function () { e.className = ''; }, 2600); }
function p2(n) { return (n < 10 ? '0' : '') + n; }
var FAKE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && (location.search.match(/hoy=([\dT:-]+)/) || [])[1];
function now() { return FAKE ? new Date(FAKE) : new Date(); }
function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function hoy() { return iso(now()); }
function pd(s) { var a = s.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); }
function fl(s) { var d = pd(s); return DN[d.getDay()] + ' ' + d.getDate() + ' de ' + MN[d.getMonth()]; }
function fc(s) { var d = pd(s); return DN[d.getDay()].slice(0, 3) + ' ' + d.getDate(); }
function dif(a, b) { return Math.round((pd(b) - pd(a)) / 864e5); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function h12(h) { var a = h.split(':').map(Number); return ((a[0] % 12) || 12) + ':' + p2(a[1]) + (a[0] < 12 ? ' a. m.' : ' p. m.'); }
function cop(n) { return '$' + Math.round(n).toLocaleString('es-CO').replace(/,/g, '.'); }
function usd(n) { return 'USD ' + (Math.round(n * 100) / 100).toLocaleString('es-CO', { maximumFractionDigits: 2 }); }

/* ---------- Cifrado ---------- */
function b64(b) { var s = atob(b.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
function abrir(enc, k) {
  return crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['decrypt']).then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(enc.iv) }, key, b64(enc.ct)); }).then(function (x) { return JSON.parse(new TextDecoder().decode(x)); });
}
function hash(t) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }

/* ---------- Vista discreta: quita todo lo que no se debe ver ---------- */
var TABU = /$^/;   // llega cifrado con los datos
function limpio(o) {
  if (typeof o === 'string') {
    if (!TABU.test(o)) return o;
    return o.split(/(?<=[.!?:»])\s+/).filter(function (x) { return !TABU.test(x); }).join(' ');
  }
  if (Array.isArray(o)) return o.map(limpio).filter(function (x) { return x !== '' && !(Array.isArray(x) && x[0] === ''); });
  if (o && typeof o === 'object') { var r = {}; for (var k in o) r[k] = limpio(o[k]); return r; }
  return o;
}
var _pub = null;
function X() {   // datos según el modo
  if (REAL) return D;
  if (!_pub) {
    var c = JSON.parse(JSON.stringify(D));
    c.pre = c.pre.filter(function (p) { return !p.sec; }); c.regalos.forEach(function (g) { delete g.quien; delete g.mail; }); c.correos = [];
    c.dias.forEach(function (d) {
      if (d.pub) { Object.assign(d, d.pub); delete d.pub; }
      d.p.forEach(function (p) { if (p.pub) { Object.assign(p, p.pub); delete p.pub; } delete p.sec; });
    });
    c.dinero.tarjeta = c.dinero.tarjeta.map(function (t) { return [TABU.test(t[0]) ? 'cena especial' : t[0], t[1]]; });
    _pub = limpio(c); _pub.pin = D.pin; delete _pub.tabu;
  }
  return _pub;
}
function pedirPin() {
  if (REAL) { REAL = false; toast('Listo'); return render(); }
  modal('<h2>Código</h2><input class="i pin" id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" aria-label="Código"><button class="b" id="pok">Entrar</button><button class="b lin" data-x>Cerrar</button>');
  var go = function () { hash('sf:' + $('#pin').value).then(function (h) { if (h === D.pin) { REAL = true; REALT = Date.now(); cerrar(); render(); } else { $('#pin').value = ''; toast('Código incorrecto'); } }); };
  $('#pok').onclick = go; $('#pin').onkeydown = function (e) { if (e.key === 'Enter') go(); }; $('#pin').focus();
}
document.addEventListener('visibilitychange', function () { if (document.hidden && REAL) { REAL = false; cerrar(); render(); } else if (!document.hidden && D) { render(); recargar(); } });
var ULT = Date.now();
function recargar() { if (Date.now() - ULT < 6e5) return; ULT = Date.now(); traer().then(function (d) { if (JSON.stringify(d) !== JSON.stringify(D)) { D = d; _pub = null; if ($('#modal').hidden) render(true); } }).catch(function () { }); }
function traer(k) { return fetch('data/viaje.enc.json').then(function (r) { if (!r.ok) throw new Error('red'); return r.json(); }).then(function (e) { return abrir(e, k || KEY); }); }
setInterval(function () { if (REAL && Date.now() - REALT > 6e5) { REAL = false; cerrar(); render(); } else if (D && TAB === 'ahora' && $('#modal').hidden) render(true); }, 6e4);

/* ---------- Mapas ---------- */
function dirDe(p) {
  if (p.hotel) { var h = X().hoteles.filter(function (x) { return x.id === S.hotel; })[0]; if (h) return h.d; }
  return p.d;
}
function mapa(p, prev) {
  var m = /a pie/i.test(p.como) && !/bus|muni|bart|tranv|metro|uber/i.test(p.como) ? 'walking' : /uber|carro|taxi/i.test(p.como) ? 'driving' : 'transit';
  return 'https://www.google.com/maps/dir/?api=1' + (prev ? '&origin=' + encodeURIComponent(dirDe(prev)) : '') + '&destination=' + encodeURIComponent(dirDe(p)) + '&travelmode=' + m;
}
function croquis(ps) {
  var q = ps.filter(function (p) { return p.lon < -100 && p.lat > 37.7 && !/^OPC/.test(p.h); }); if (q.length < 2) return '';
  var W = 340, H = 210, la = q.map(function (p) { return p.lat; }), lo = q.map(function (p) { return p.lon; });
  var a0 = Math.min.apply(0, la), a1 = Math.max.apply(0, la), o0 = Math.min.apply(0, lo), o1 = Math.max.apply(0, lo), k = Math.cos(37.78 * Math.PI / 180);
  var e = Math.min((W - 60) / Math.max((o1 - o0) * k, .004), (H - 60) / Math.max(a1 - a0, .004)), cx = (o0 + o1) / 2, cy = (a0 + a1) / 2;
  var xy = q.map(function (p) { return [W / 2 + (p.lon - cx) * k * e, H / 2 - (p.lat - cy) * e]; });
  var vis = {}; xy.forEach(function (c, i) { var id = Math.round(c[0] / 13) + '_' + Math.round(c[1] / 13); (vis[id] = vis[id] || { c: c, n: [] }).n.push(i + 1); });
  var kmb = .5 / 111.32 * e;
  return '<svg class="cro" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Croquis de la ruta del día"><polyline points="' + xy.map(function (c) { return c.map(function (z) { return z.toFixed(1); }).join(','); }).join(' ') + '"/>' +
    Object.keys(vis).map(function (i) { var v = vis[i], t = v.n.join('·'), w = Math.max(22, t.length * 7.5 + 10); return '<rect x="' + (v.c[0] - w / 2) + '" y="' + (v.c[1] - 11) + '" width="' + w + '" height="22" rx="11"/><text x="' + v.c[0] + '" y="' + (v.c[1] + 4.5) + '">' + t + '</text>'; }).join('') +
    '<path d="M12 ' + (H - 12) + 'h' + kmb.toFixed(1) + '"/><text class="esc" x="12" y="' + (H - 18) + '">500 m</text></svg>';
}

/* ---------- Ahora ---------- */
function viaje() { var ps = []; X().dias.forEach(function (d) { d.p.forEach(function (p, i) { if (!/^OPC/.test(p.h)) ps.push({ d: d, p: p, prev: d.p[i - 1] }); }); }); return ps; }
function enViaje() { var h = hoy(), t = now().getHours(); return (h > '2027-01-21' || (h === '2027-01-21' && t >= 17)) && h <= '2027-01-29'; }
function actual() {
  var h = hoy(), hm = p2(now().getHours()) + ':' + p2(now().getMinutes()), v = viaje();
  var hoyp = v.filter(function (x) { return x.d.f === h && !S.hecho[x.p.id]; });
  // si ya empezó una parada posterior, no se queda pegado en las de atrás
  for (var i = hoyp.length - 1; i > 0; i--) if (hoyp[i].p.h <= hm) return hoyp[i];
  return hoyp[0] || v.filter(function (x) { return x.d.f > h && !S.hecho[x.p.id]; })[0];
}
function fila(ic, t, x) { return x ? '<div class="f f-' + ic + '"><b>' + t + '</b><p>' + esc(x) + '</p></div>' : ''; }
function fin(p) { var m = +p.h.slice(0, 2) * 60 + +p.h.slice(3) + p.min; return h12(p2(Math.floor(m / 60) % 24) + ':' + p2(m % 60)); }
function ol(a) { return a && a.length ? '<ol class="pasos">' + a.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' : ''; }
function pc(p, c) { return (p && p.length ? '<div class="f"><b>A favor</b>' + lista(p) + '</div>' : '') + (c && c.length ? '<div class="f"><b>En contra y cómo resolverlo</b>' + lista(c) + '</div>' : ''); }
function boton(u, t, k) { return u ? '<a class="b ' + (k || '') + '" target="_blank" rel="noopener" href="' + esc(u) + '">' + t + '</a>' : ''; }
function parada(x, n) {
  var t = x.p.det || {}, rs = t.reservar;
  var p = x.p, r = p.regalo && D.regalos.filter(function (g) { return g.id === p.regalo; })[0], conf = r && r.estado === 'confirmado';
  return '<article class="paso"><div class="hora">' + (/^OPC/.test(p.h) ? 'Plan B' : h12(p.h)) + '<span>' + (p.min >= 60 ? Math.floor(p.min / 60) + ' h' + (p.min % 60 ? ' ' + p.min % 60 + ' min' : '') : p.min + ' min') + (/^OPC/.test(p.h) ? '' : ' · hasta las ' + fin(p)) + '</span></div><h2>' + esc(p.l) + '</h2><p class="q">' + esc(p.q) + '</p>' +
    (REAL && p.sec ? '<div class="sec">' + esc(p.sec) + '</div>' : '') +
    (r ? '<div class="est ' + (conf ? 'ok' : '') + '">' + (conf ? 'Regalo confirmado' : 'Regalo por confirmar') + (REAL && r.quien ? ' · ' + esc(r.quien) : '') + '</div>' : '') +
    (p.como && p.tmin ? '<div class="ir"><p><b>Cómo llegar: ' + p.tmin + ' min' + (p.km ? ' · ' + String(p.km).replace('.', ',') + ' km' : '') + '</b><br>' + esc(p.como) + '</p>' + (t.pasos && t.pasos.length ? '<details' + (n === 1 ? ' open' : '') + '><summary>Paso a paso para llegar</summary>' + ol(t.pasos) + '</details>' : '') + (p.hotel && S.hotel && S.hotel !== X().hoteles[0].id ? '<p class="mini">Estos pasos son para ' + esc(X().hoteles[0].n) + '. Ustedes reservaron otro: usen el botón del mapa.</p>' : '') + (t.transporte ? '<p><b>Pasaje:</b> ' + esc(t.transporte) + '</p>' : '') + (t.uber ? '<p><b>Si van en Uber:</b> ' + esc(t.uber) + '</p>' : '') + (p.lon < -100 || p.cop ? '<a class="b" target="_blank" rel="noopener" href="' + esc(mapa(p, x.prev && x.prev.lon < -100 ? x.prev : null)) + '">Abrir la ruta en el mapa</a>' : '') + '</div>' : '') +
    (t.hacer && t.hacer.length ? '<b>Qué hacer aquí</b>' + ol(t.hacer) : '') + (rs && rs.que ? '<div class="ir"><p><b>Reservar o comprar:</b> ' + esc(rs.que) + (rs.precio ? ' · ' + esc(rs.precio) : '') + (rs.cuando ? '<br>' + esc(rs.cuando) : '') + '</p>' + boton(rs.link, 'Abrir la página', 'sec2') + '</div>' : '') + fila('on', 'Para comer algo', t.once) +
    '<div class="cost">' + (p.cop ? 'Cuesta hasta ' + cop(p.cop) : p.c ? (p.tarjeta ? 'Aparte del tope diario: ' : 'Gasten máximo ') + usd(p.c) + ' los dos' : 'Gratis o ya pagado') + '</div>' +
    fila('ojo', 'Ojo', p.ojo) + (t.bano || t.agua || t.pros ? '<details><summary>Baño, agua, a favor y en contra</summary>' + fila('ba', 'Baño', t.bano) + fila('ag', 'Agua', t.agua) + pc(t.pros, t.contras) + '</details>' : '') + '<details><summary>Ahorro, lluvia y foto</summary>' + (fila('ah', 'Para gastar menos', p.ah) + fila('ll', 'Si llueve', p.ll) + fila('fo', 'La foto', p.foto) || '<p>Nada especial aquí.</p>') + (p.lon < -100 ? '<p class="dir">' + esc(dirDe(p)) + '</p>' : '') + (p.web ? '<a target="_blank" rel="noopener" href="' + esc(p.web) + '">Página oficial</a>' : '') + '</details>' + fila('sg', 'Al terminar', t.al_terminar) + '</article>';
}
function tareaPre(t, i, n) {
  var h = hoy(), late = t.f < h, fut = t.f > h;
  return '<article class="paso"><div class="hora">' + (fut ? cap(fl(t.f)) : late ? 'Pendiente desde el ' + fl(t.f) : 'Hoy') + '<span>Paso ' + i + ' de ' + n + '</span></div><h2>' + esc(t.t) + '</h2><p class="q">' + esc(t.q) + '</p>' +
    (t.pasos.length ? '<ol class="pasos">' + t.pasos.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>' : '') + (t.cop ? '<div class="cost">Cuesta hasta ' + cop(t.cop) + '</div>' : '') +
    (t.link ? '<a class="b sec2" target="_blank" rel="noopener" href="' + esc(t.link) + '">' + esc(t.linkt) + '</a>' : '') + (/hotel del 26/.test(t.t) ? '<button class="b sec2" data-ir="hotel">Ver la lista de hoteles</button>' : '') + (/carpeta/.test(t.t) ? '<button class="b sec2" data-tab="papeles">Ver la lista</button>' : '') +
    '<p class="lim">Máximo hasta el ' + fl(t.lim) + '.' + (t.por ? ' ' + esc(t.por) : '') + '</p></article>';
}
function vAhora() {
  var x = X();
  if (hoy() > '2027-01-29') return '<article class="paso"><h2>¡Qué viaje!</h2><p class="q">Ya están en casa. En Días queda todo el recorrido.</p></article>';
  if (enViaje()) {
    var a = actual(); if (!a) return '<article class="paso"><h2>Todo listo por hoy</h2><p class="q">Descansen.</p></article>';
    var v = viaje(), i = v.map(function (z) { return z.p.id; }).indexOf(a.p.id), s = v[i + 1];
    return '<p class="mig">' + cap(fl(a.d.f)) + ' · ' + esc(a.d.titulo) + '</p>' + parada(a, 1) + '<button class="b gr" data-hecho="' + a.p.id + '">Listo, ¿qué sigue?</button>' +
      (s ? '<div class="sig"><b>Después</b> ' + (s.d.f !== a.d.f ? fc(s.d.f) + ', ' : '') + h12(s.p.h) + ' · ' + esc(s.p.l) + '</div>' : '') + '<button class="b lin" data-dia="' + a.d.f + '">Ver todo el día</button>';
  }
  var ps = x.pre, t = ps.filter(function (p) { return !S.hecho[p.id]; })[0], dd = dif(hoy(), x.salida);
  if (!t) return '<article class="paso"><h2>Todo listo para viajar</h2><p class="q">Faltan ' + dd + ' días. La noche del 21 esta pantalla empieza a guiarlos paso a paso.</p></article>';
  var k = ps.indexOf(t) + 1, hecho = ps.filter(function (p) { return S.hecho[p.id]; }).length, sg = ps.filter(function (p) { return !S.hecho[p.id] && p !== t; })[0];
  return (t.f > hoy() ? '<p class="mig">Hoy no tienes nada del viaje. Lo próximo es esto:</p>' : '<p class="mig">Haz solo esto. Nada más.</p>') + tareaPre(t, k, ps.length) + '<button class="b gr" data-hecho="' + t.id + '">Ya lo hice</button>' +
    '<div class="bar"><i style="width:' + (100 * hecho / ps.length) + '%"></i></div>' + (sg ? '<div class="sig"><b>Después</b> ' + fc(sg.f) + ' · ' + esc(sg.t) + '</div>' : '') + '<button class="b lin" data-ir="pre">Ver todos los pasos antes del viaje</button>';
}

/* ---------- Días ---------- */
function vDias() {
  return '<h1>El viaje, día por día</h1>' + X().dias.map(function (d) {
    var hechas = d.p.filter(function (p) { return S.hecho[p.id]; }).length;
    return '<button class="dia' + (d.f === hoy() ? ' hoy' : '') + '" data-dia="' + d.f + '"><span class="df"><b>' + pd(d.f).getDate() + '</b>' + DN[pd(d.f).getDay()].slice(0, 3) + '</span><span><b>' + esc(d.titulo) + '</b><small>' + (d.usd ? usd(d.usd) + ' · ' : '') + (d.km ? String(d.km).replace('.', ',') + ' km a pie · ' : '') + d.p.length + ' paradas' + (hechas ? ' · ' + hechas + ' listas' : '') + '</small></span></button>'; }).join('');
}
function vDia(f) {
  var d = X().dias.filter(function (z) { return z.f === f; })[0], n = 0;
  return '<button class="volver" data-tab="dias">‹ Todos los días</button><p class="mig">' + cap(fl(f)) + '</p><h1>' + esc(d.titulo) + '</h1><p>' + esc(d.resumen) + '</p>' + croquis(d.p) +
    '<div class="dat">' + (d.usd ? '<span><b>' + usd(d.usd) + '</b>del bolsillo diario</span>' : '') + (d.tar ? '<span><b>' + usd(d.tar) + '</b>aparte del tope diario</span>' : '') + (d.km ? '<span><b>' + String(d.km).replace('.', ',') + ' km</b>a pie</span>' : '') + '</div>' +
    (d.sol ? '<p class="cli">Sol: ' + esc(d.sol.replace(/^\w/, function (c) { return c.toLowerCase(); }).replace(/\.$/, '')) + '. ' + esc(d.clima) + '</p>' : '') +
    (d.onces ? fila('on', 'Onces', d.onces) : '') + (d.cuidado ? fila('ojo', 'Lo más difícil de hoy', d.cuidado) : '') +
    d.p.map(function (p, i) { var o = /^OPC/.test(p.h); if (!o && p.lon < -100 && p.lat > 37.7) n++;
      return '<details class="par' + (S.hecho[p.id] ? ' ok' : '') + '"><summary><span class="hh">' + (o ? 'Plan B' : h12(p.h)) + '</span><span class="ll">' + esc(p.l) + (p.tmin ? '<small>' + p.tmin + ' min de camino' + (p.c ? ' · ' + usd(p.c) : '') + '</small>' : '') + '</span>' + (!o && p.lon < -100 && p.lat > 37.7 ? '<i>' + n + '</i>' : '') + '</summary>' + parada({ p: p, prev: d.p[i - 1], d: d }) + '<button class="b lin" data-hecho="' + p.id + '">' + (S.hecho[p.id] ? 'Marcar como pendiente' : 'Marcar como lista') + '</button></details>'; }).join('');
}

/* ---------- Plata ---------- */
function vPlata() {
  var m = X().dinero, tot = m.efectivo + m.cuenta, h = hoy(), g = S.gastos, s = function (a) { return a.reduce(function (x, y) { return x + y.u; }, 0); };
  var gh = s(g.filter(function (x) { return x.f === h; })), gt = s(g), en = h >= '2027-01-22' && h <= '2027-01-28', q = en ? dif(h, '2027-01-28') + 1 : 7, antes = s(g.filter(function (x) { return x.f < h; })), tope = en ? Math.max(0, (tot - antes) / q) : m.tope;
  return '<h1>Plata del viaje</h1><section class="saldo"><span>' + (en ? 'Hoy les queda' : 'Tope por día, los dos') + '</span><b>' + usd(Math.round(tope - (en ? gh : 0))) + '</b><small>' + cop((tope - (en ? gh : 0)) * m.trm) + ' · Quedan ' + usd(Math.round(tot - gt)) + ' de ' + usd(tot) + ' en todo el viaje</small></section>' +
    '<section class="card"><h2>Anotar un gasto</h2><div class="fg"><input class="i" id="gu" inputmode="decimal" placeholder="Dólares, por ejemplo 12,50" aria-label="Valor en dólares"><input class="i" id="gn" placeholder="¿En qué?" maxlength="60" aria-label="En qué"></div><button class="b" id="gok">Guardar gasto</button>' +
    g.slice(-6).reverse().map(function (x) { return '<div class="ga"><span>' + fc(x.f) + ' · ' + esc(x.n || 'Gasto') + '</span><b>' + usd(x.u) + '</b><button data-delg="' + x.i + '" aria-label="Borrar">×</button></div>'; }).join('') + '<p class="mini">Anota solo lo que pagan con la tarjeta en dólares o en efectivo.</p></section>' +
    '<section class="card"><h2>¿Cuánto es en pesos?</h2><input class="i" id="cv" inputmode="decimal" placeholder="Precio en dólares" aria-label="Precio en dólares"><p id="cr" class="res">Escribe un precio</p></section>' +
    '<section class="card"><h2>Lo que tienen</h2><div class="tb"><p><span>Tarjeta en dólares, para el día a día</span><b>' + usd(m.cuenta) + '</b></p><p><span>Efectivo</span><b>' + usd(m.efectivo) + '</b></p>' + m.tarjeta.map(function (t) { return '<p><span>Aparte: ' + esc(t[0]) + '</span><b>' + usd(t[1]) + '</b></p>'; }).join('') + '</div></section>' +
    '<section class="card"><h2>Reglas para que alcance</h2><ol>' + m.reglas.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol></section><section class="card"><h2>Cambiar pesos a dólares</h2><ol>' + m.cambio.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol></section>';
}

/* ---------- Papeles ---------- */
function chk(gr, items) { return items.map(function (t, i) { var id = gr + i; return '<label class="ck"><input type="checkbox" data-pack="' + id + '"' + (S.pack[id] ? ' checked' : '') + '><span>' + esc(t) + '</span></label>'; }).join(''); }
function docs() { try { return JSON.parse(lg(PL) || '{}'); } catch (e) { return {}; } }
function vPapeles() {
  var p = X().papeles, ph = docs(), nm = { pw: 'Pasaporte 1', vw: 'Visa 1', pa: 'Pasaporte 2', va: 'Visa 2' };
  return '<h1>Papeles</h1><section class="card"><h2>Pasaportes y visas en este celular</h2><p class="mini">Las fotos se guardan solo en este aparato. No se suben a internet.</p><div class="docs">' + Object.keys(nm).map(function (k) { return ph[k] ? '<button data-ver="' + k + '"><img alt="" src="' + ph[k] + '">' + nm[k] + '</button>' : '<label>Agregar<br>' + nm[k] + '<input type="file" accept="image/*" data-doc="' + k + '" hidden></label>'; }).join('') + '</div></section>' +
    '<section class="card"><h2>Imprimir y llevar en una carpeta</h2>' + chk('i', p.imprimir) + '</section><section class="card"><h2>Tener en el celular, sin internet</h2>' + chk('c', p.celular) + '</section><section class="card"><h2>Maleta</h2>' + chk('m', p.maleta) + '</section>' +
    '<section class="card"><h2>Lo que preguntan en migración</h2><p>' + esc(p.consejo) + '</p>' + p.preguntas.map(function (q) { return '<details class="pre"><summary>' + esc(q[0]) + '</summary>' + (q[1] ? '<p class="en">' + esc(q[1]) + '</p>' : '') + '<p><b>' + esc(q[2]) + '</b></p></details>'; }).join('') + '<p class="mini">' + esc(p.nota) + '</p></section><section class="card"><h2>El 27, para el regreso</h2>' + chk('r', p.regreso) + '</section>';
}

/* ---------- Más ---------- */
var SUB = '';
function hdet(h, i) {
  var z = h.x; if (!z) return '<p>' + esc(h.ojo) + '</p>';
  return '<p><b>Por qué está de ' + (i + 1) + '.º:</b> ' + esc(z.porque) + '</p><p><b>Precio:</b> ' + usd(h.usd) + ' (' + cop(h.usd * X().dinero.trm) + ') las 2 noches, los dos. ' + esc(z.visto) + '</p>' + (z.incluye && z.incluye.length ? '<p><b>Incluye:</b> ' + esc(z.incluye.join(', ')) + '</p>' : '') + pc(z.pros, z.contras) +
    fila('', 'Entrada', z.entrada) + fila('', 'Salida', z.salida) + fila('', 'Si cancelan', z.cancelar) + (z.llegar_silvia && z.llegar_silvia.length ? '<details><summary>Cómo llegar desde donde Silvia</summary>' + ol([].concat(z.llegar_silvia)) + '</details>' : '') + fila('', 'De noche, después de la cena del 26', z.llegar_cena) + fila('', 'De ahí al aeropuerto', z.ir_sfo) + fila('ojo', 'La zona de noche', z.noche) + '<p class="dir">' + esc(h.d) + '</p>';
}
function opc(a) { return a.map(function (o) { return '<details class="par"><summary><span class="ll">' + esc(o.n) + '<small>' + esc(o.precio) + '</small></span></summary><div class="hd">' + fila('', 'Incluye', o.incluye) + fila('', 'Dónde se recoge', o.recoger) + fila('ojo', 'Ojo', o.ojo) + '<p class="mini">' + esc(o.fecha_precio || '') + '</p>' + boton(o.link, 'Ver y reservar', 'sec2') + '</div></details>'; }).join(''); }
function vMover() {
  var m = X().mover, c = m.carro, b = m.bici, u = m.bus, a = m.carro_app, s = function (t, h) { return '<section class="card"><h2>' + t + '</h2>' + h + '</section>'; }, g = function (t, h) { return '<details><summary>' + t + '</summary>' + h + '</details>'; };
  return '<h1>Cómo moverse</h1><div class="rec"><p>' + esc(m.veredicto) + '</p></div>' +
    s('Bus, tranvía y metro', '<b>Cómo pagar</b>' + ol(u.como_pagar) + '<p>' + esc(u.pase) + '</p>' + g('Tarifas', tabla(u.tarifas.map(function (r) { return [r[0], r[1], r[2]]; }))) + g('Las líneas que van a usar', u.lineas.map(function (r) { return '<div class="f"><b>' + esc(r[0]) + '</b><p>' + esc(r[1]) + '</p><p class="mini">' + esc(r[2]) + ' · ' + esc(r[3]) + '</p></div>'; }).join('')) + g('Consejos', lista(u.consejos))) +
    s('Uber, Lyft y Waymo', '<p>' + esc(a.cuando) + '</p>' + tabla(a.precios) + g('Pedirlo sin hablar inglés', ol(a.pasos)) + g('Waymo, el carro sin conductor', '<p>' + esc(a.waymo) + '</p>') + g('Seguridad', lista(a.seguridad))) +
    s('Alquilar carro', '<p>' + esc(c.veredicto) + '</p><div class="cost">Máximo que deben aceptar: ' + usd(c.maximo_usd_dia) + ' por día, todo incluido</div><p>' + esc(c.maximo_explica) + '</p>' + fila('', 'Mejor día', c.mejor_dia) + g('Lo que no dicen en el precio', tabla(c.costos_ocultos.map(function (r) { return [r[0], r[1], r[2]]; }))) + g('Requisitos', lista(c.requisitos)) + g('Ruta si lo alquilan', ol(c.ruta_sugerida))) + opc(c.opciones) +
    s('Bicicleta', '<p>' + esc(b.veredicto) + '</p>' + g('Ruta', ol(b.ruta)) + g('Reglas', lista(b.reglas)) + fila('ojo', 'Ojo', b.ojo)) + opc(b.opciones) +
    s('Baños y agua gratis', m['baños_agua'].map(function (r) { return '<div class="f"><b>' + esc(r[0]) + '</b><p>' + esc(r[1]) + '</p><p class="mini">' + esc(r[2]) + '</p></div>'; }).join('')) + g('De dónde salen estos datos', m.fuentes.map(function (f) { return '<p><a target="_blank" rel="noopener" href="' + esc(f[1]) + '">' + esc(f[0]) + '</a></p>'; }).join(''));
}
function vReservas() {
  var x = X(), h = '<h1>Reservas y compras</h1><p>Todo lo que se reserva o se compra, con su página.</p><h2>Antes de viajar</h2>' + x.pre.filter(function (p) { return p.link; }).map(function (p) { return '<section class="card"><b>' + esc(p.t) + '</b><p>' + esc(p.q) + '</p><p class="mini">Entre el ' + fc(p.f) + ' y el ' + fc(p.lim) + (S.hecho[p.id] ? ' · Listo' : '') + '</p>' + boton(p.link, esc(p.linkt), 'sec2') + '</section>'; }).join('') + '<h2>Por día</h2>';
  x.dias.forEach(function (d) { d.p.forEach(function (p) { var r = p.det && p.det.reservar; if (r && r.que) h += '<section class="card"><span class="mini">' + fc(d.f) + ', ' + (/^OPC/.test(p.h) ? 'plan B' : h12(p.h)) + ' · ' + esc(p.l) + '</span><p><b>' + esc(r.que) + '</b>' + (r.precio ? '<br>' + esc(r.precio) : '') + '</p><p class="mini">' + esc(r.cuando || '') + '</p>' + boton(r.link, 'Abrir la página', 'sec2') + '</section>'; }); });
  return h;
}
function valor(h) { var o = S.oferta[h.id]; return o > 0 ? o : h.usd; }
function vHotel() {
  var hs = X().hoteles, of = hs.filter(function (h) { return S.oferta[h.id] > 0 && S.oferta[h.id] <= 180; }).sort(function (a, b) { return S.oferta[a.id] - S.oferta[b.id]; })[0], rec = of || hs[0];
  return '<h1>Hotel del 26 al 28</h1><p>Dos noches, los dos. Los precios ya suman impuestos y son del 30 de diciembre: pueden cambiar. Se reserva el viernes 8 de enero.</p>' + (X().criterio ? '<p class="mini">' + esc(X().criterio) + '</p>' : '') + '<section class="rec"><span>Hoy reservaría este</span><b>' + esc(rec.n) + '</b><p>' + usd(valor(rec)) + ' las 2 noches' + (of ? ', el precio que te ofrecieron' : ': el mejor de la lista dentro del tope') + '.</p></section>' +
    hs.map(function (h, i) { return '<details class="par"><summary><span class="hh">' + (i + 1) + '</span><span class="ll">' + esc(h.n) + '<small>' + usd(valor(h)) + (S.oferta[h.id] ? ' ofrecido' : h.est ? ' estimado' : '') + ' · ' + esc(h.cal) + ' · ' + esc(h.b) + '</small></span>' + (S.hotel === h.id ? '<i>✓</i>' : '') + '</summary><div class="hd">' + hdet(h, i) + (REAL && h.oferta ? '<p class="mini">Le propusiste ' + usd(h.oferta) + ' por correo y quedaste abierto a su precio.</p>' : '') +
      '<a class="b" target="_blank" rel="noopener" href="' + esc(h.web) + '">Ver y reservar</a>' + (h.web2 ? '<a class="b lin" target="_blank" rel="noopener" href="' + esc(h.web2) + '">Si está ocupado, este otro igual</a>' : '') + '<a class="b lin" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(h.n.replace(/ \(.*/, '') + ' ' + h.d) + '">Verlo en el mapa</a><div class="fg"><input class="i" inputmode="decimal" id="of_' + h.id + '" placeholder="Precio que te ofrecieron (total USD)" value="' + (S.oferta[h.id] || '') + '" aria-label="Precio ofrecido"><button class="b sec2" data-of="' + h.id + '">Guardar precio</button></div><button class="b gr" data-hotel="' + h.id + '">' + (S.hotel === h.id ? 'Este es mi hotel ✓' : 'Ya reservé este') + '</button></div></details>'; }).join('');
}
function tabla(t) { return '<div class="tb">' + t.map(function (r) { return '<p><span>' + esc(r[0]) + (r[2] ? '<small>' + esc(r[2]) + '</small>' : '') + '</span><b>' + esc(r[1]) + '</b></p>'; }).join('') + '</div>'; }
function lista(a) { return '<ul>' + a.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; }
function vRegalos() {
  var gs = X().regalos, T = [['confirmado', 'Confirmado', 'Día y hora listos.'], ['ofrecido', 'Dijeron que sí, falta confirmar', 'No cuenten con esto hasta que pase a Confirmado.'], ['decidir', 'Descuentos por decidir', 'No son gratis.']];
  var ir = function (g, m, t) { return '<a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(g.d) + '&travelmode=' + m + '">' + t + '</a>'; };
  return '<h1>Cosas gratis</h1><p class="mini">Revisado el ' + esc(X().regalos_act.replace(/\.$/, '')) + '. Se actualiza sola cuando hay respuestas nuevas.</p>' + ((X().correos || []).length ? '<h2>Cómo van los correos</h2>' + tabla(X().correos) : '') + T.map(function (t) {
    var l = gs.filter(function (g) { return g.estado === t[0]; }).sort(function (a, b) { return a.f < b.f ? -1 : 1; });
    return '<h2>' + t[1] + ' (' + l.length + ')</h2>' + (l.length ? '<p class="mini">' + t[2] + '</p>' : '<p>Todavía no hay.</p>') + l.map(function (g) {
      return '<details class="par"><summary><span class="hh">' + (g.f ? fc(g.f) : 'Sin fecha') + '</span><span class="ll">' + esc(g.n) + '<small>' + esc([g.h, g.lugar].filter(Boolean).join(' · ')) + '</small></span></summary><div class="hd"><p><b>Qué incluye:</b> ' + esc(g.incluye) + '</p><p><b>Lo que pagan:</b> ' + esc(g.pagan) + '</p>' +
        (g.ahorro ? '<p><b>Se ahorran:</b> ' + usd(g.ahorro) + '</p>' : '') + (g.falta && g.estado !== 'confirmado' ? fila('ojo', 'Falta', g.falta) : '') + (g.pasos && g.pasos.length ? '<b>Al llegar</b><ol>' + g.pasos.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>' : '') +
        (g.d ? '<div class="ir"><p><b>Dónde:</b> ' + esc(g.d) + '</p>' + (g.como ? '<p><b>Desde la parada anterior: ' + g.tmin + ' min</b><br>' + esc(g.como) + '</p>' : '') + '<p class="modos">' + ir(g, 'transit', 'En bus o metro') + ir(g, 'walking', 'A pie') + ir(g, 'driving', 'En carro') + '</p></div>' : '') +
        (g.f ? '<button class="b lin" data-dia="' + g.f + '">Ver ese día completo</button>' : '') + (REAL && g.quien ? '<p class="mini">Contacto: ' + esc(g.quien) + (g.mail ? ' · ' + esc(g.mail) : '') + '</p>' : '') + '</div></details>'; }).join(''); }).join('');
}
function vMas() {
  var x = X(), back = '<button class="volver" data-ir="">‹ Más</button>';
  if (SUB === 'hotel') return back + vHotel();
  if (SUB === 'pre') return back + '<h1>Antes del viaje</h1>' + x.pre.map(function (t, i) { return '<details class="par' + (S.hecho[t.id] ? ' ok' : '') + '"><summary><span class="hh">' + fc(t.f) + '</span><span class="ll">' + esc(t.t) + '</span></summary>' + tareaPre(t, i + 1, x.pre.length) + '<button class="b lin" data-hecho="' + t.id + '">' + (S.hecho[t.id] ? 'Marcar como pendiente' : 'Ya lo hice') + '</button></details>'; }).join('');
  if (SUB === 'sim') return back + '<h1>' + esc(x.sim.titulo) + '</h1><p>' + esc(x.sim.texto) + '</p>' + tabla(x.sim.tabla) + '<p>' + esc(x.sim.conecty).replace(/(https:\S+)/, '<a target="_blank" rel="noopener" href="$1">Ver Conecty</a>') + '</p>';
  if (SUB === 'iphone') return back + '<h1>' + esc(x.iphone.titulo) + '</h1><div class="rec"><p>' + esc(x.iphone.veredicto) + '</p></div>' + tabla(x.iphone.cuentas) + '<h2>¿De dónde saldría la plata?</h2>' + lista(x.iphone.plata) + '<h2>Dónde lo reciben</h2>' + lista(x.iphone.donde) + x.iphone.enlaces.map(function (e) { return '<a class="b lin" target="_blank" rel="noopener" href="' + esc(e[1]) + '">' + esc(e[0]) + '</a>'; }).join('');
  if (SUB === 'comida') return back + '<h1>Comer rico y barato</h1>' + tabla(x.comida.map(function (c) { return [c.lugar, 'USD ' + c.precio_usd.split(' (')[0].split(',  ')[0], c.que_pedir + '. ' + c.direccion]; })) + '<h2>Más planes gratis</h2>' + lista(x.gratis);
  if (SUB === 'frases') return back + '<h1>Hablar sin saber inglés</h1><p>Muestra la frase en la pantalla. Para conversar, usa el traductor.</p><a class="b" target="_blank" rel="noopener" href="https://translate.google.com/?sl=es&tl=en&op=translate">Abrir Google Traductor</a>' + x.frases.map(function (f) { return '<section class="card frase"><small>' + esc(f[0]) + '</small><b lang="en">' + esc(f[1]) + '</b><p>Se dice: ' + esc(f[2]) + '</p></section>'; }).join('');
  if (SUB === 'sos') return back + '<h1>Emergencias</h1><a class="b rojo" href="tel:911">Llamar al 911</a>' + lista(x.emergencia);
  if (SUB === 'datos') return back + '<h1>Datos verificados</h1>' + x.hechos.map(function (h) { return '<details class="pre"><summary>' + esc(h.tema) + (h.verificado ? '' : ' · por confirmar') + '</summary><p>' + esc(h.dato) + '</p><p class="mini">' + esc(h.fuente) + '</p></details>'; }).join('');
  if (SUB === 'reg') return back + vRegalos();
  if (SUB === 'mover') return back + vMover();
  if (SUB === 'resv') return back + vReservas();
  var it = [['resv', 'Reservas y compras', 'Todos los enlaces en un solo lugar']].concat(x.mover ? [['mover', 'Cómo moverse', 'Bus, Uber, carro, bici, baños y agua']] : [], [['pre', 'Antes del viaje', 'Todos los pasos, con fecha'], ['frases', 'Frases y traductor', 'Para mostrar en la pantalla'], ['sim', 'Internet y eSIM', 'Cuál comprar y cómo instalarla'], ['comida', 'Comer barato y planes gratis', ''], ['iphone', 'Cambiar el iPhone', 'Opcional, con cuentas claras'], ['sos', 'Emergencias', 'Teléfonos y qué hacer'], ['datos', 'Datos verificados', 'Horarios, tarifas y fuentes']]);
  var nc = x.regalos.filter(function (g) { return g.estado === 'confirmado'; }).length, no = x.regalos.filter(function (g) { return g.estado === 'ofrecido'; }).length;
  it.unshift(['reg', 'Cosas gratis', nc + ' confirmadas · ' + no + ' por confirmar']);
  return '<h1>Más</h1>' + it.map(function (i) { return '<button class="dia" data-ir="' + i[0] + '"><span><b>' + i[1] + '</b><small>' + i[2] + '</small></span></button>'; }).join('') +
    '<section class="card"><h2>Alarmas</h2><p>Descarga las alarmas y ábrelas con el calendario del celular. Te avisan cada paso, incluso con la app cerrada.</p><button class="b sec2" id="ics">Descargar alarmas</button></section><section class="card"><h2>Instalar y compartir</h2><button class="b sec2" id="inst">Instalar en este celular</button><button class="b lin" id="qr">Mostrar QR para otro celular</button><button class="b lin" id="imp">Imprimir el itinerario</button></section><p class="mini c">Versión ' + V + ' · datos del ' + esc(x.version) + '</p>';
}

/* ---------- Alarmas (.ics): los títulos SIEMPRE salen de la vista discreta ---------- */
function ics() {
  var r = REAL; REAL = false; var x = X(), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SF//ES', 'CALSCALE:GREGORIAN'], e = function (s) { return String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); };
  // hora flotante: el celular la muestra en la hora del lugar donde esté
  var ev = function (id, f, h, t, d, al) { var i = f.replace(/-/g, '') + 'T' + h.replace(':', '') + '00'; L.push('BEGIN:VEVENT', 'UID:sf-' + id + '@viaje', 'DTSTAMP:20261230T000000Z', 'DTSTART:' + i, 'DURATION:PT15M', 'SUMMARY:' + e(t), 'DESCRIPTION:' + e(d), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(t), 'TRIGGER:-PT' + al + 'M', 'END:VALARM', 'END:VEVENT'); };
  x.pre.forEach(function (p) { ev(p.id, p.f, '09:00', 'Viaje: ' + p.t, p.q, 0); });
  x.dias.forEach(function (d) { d.p.forEach(function (p) { if (!/^OPC/.test(p.h)) ev(p.id, d.f, p.h, p.l, p.q + (p.tmin ? ' Cómo llegar: ' + p.como : ''), Math.max(10, p.tmin + 5)); }); });
  L.push('END:VCALENDAR'); REAL = r;
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([L.map(function (l) { var o = ''; while (l.length > 70) { o += l.slice(0, 70) + '\r\n '; l = l.slice(70); } return o + l; }).join('\r\n')], { type: 'text/calendar' })); a.download = 'viaje-san-francisco.ics'; a.click();
}

/* ---------- Render ---------- */
function modal(h) { var m = $('#modal'); m.innerHTML = '<div class="box">' + h + '</div>'; m.hidden = false; m.onclick = function (e) { if (e.target === m || e.target.hasAttribute('data-x')) cerrar(); }; }
function cerrar() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
function render(quieto) {
  if (!D) return; var y = window.scrollY, dd = dif(hoy(), D.salida);
  $('#tabs').hidden = false; $('#cuenta').textContent = dd > 0 ? (dd === 1 ? 'Mañana' : 'En ' + dd + ' días') : dd >= -6 ? 'Día ' + (1 - dd) : '';
  $('#sub').textContent = 'Del 22 al 28 de enero'; document.body.classList.toggle('real', REAL);
  view.innerHTML = TAB === 'ahora' ? vAhora() : TAB === 'dias' ? (DIA ? vDia(DIA) : vDias()) : TAB === 'hotel' ? vHotel() : TAB === 'plata' ? vPlata() : TAB === 'papeles' ? vPapeles() : vMas();
  Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.classList.toggle('on', b.dataset.t === TAB); });
  window.scrollTo(0, quieto ? y : 0);
}
function num(v) { v = String(v).trim(); if (/,\d{1,2}$/.test(v)) v = v.replace(/\./g, '').replace(',', '.'); return parseFloat(v.replace(/[^\d.]/g, '')) || 0; }
document.addEventListener('click', function (ev) {
  var t = ev.target.closest('button,a'); if (!t || !D) return; var d = t.dataset;
  if (REAL) REALT = Date.now();
  if (d.t) { TAB = d.t; DIA = null; SUB = ''; render(); }
  else if (d.tab) { TAB = d.tab; DIA = null; SUB = ''; render(); }
  else if (d.dia) { TAB = 'dias'; DIA = d.dia; render(); }
  else if ('ir' in d) { TAB = d.ir === 'hotel' ? 'hotel' : 'mas'; SUB = d.ir === 'hotel' ? '' : d.ir; render(); }
  else if (d.hecho) { if (S.hecho[d.hecho]) delete S.hecho[d.hecho]; else S.hecho[d.hecho] = 1; save(); render(TAB !== 'ahora'); if (TAB === 'ahora') toast('Listo. Este es el siguiente paso.'); }
  else if (d.hotel) { S.hotel = d.hotel; save(); render(true); toast('Las rutas del 26 al 28 ya salen desde ese hotel'); }
  else if (d.of) { S.oferta[d.of] = num($('#of_' + d.of).value) || 0; save(); render(true); toast('Precio guardado'); }
  else if (d.delg) { S.gastos = S.gastos.filter(function (g) { return g.i !== d.delg; }); save(); render(true); }
  else if (d.ver) { modal('<img class="doc" alt="Documento" src="' + docs()[d.ver] + '"><button class="b lin" data-x>Cerrar</button><button class="b lin" data-borra="' + d.ver + '">Borrar esta foto</button>'); }
  else if (d.borra) { var o = docs(); delete o[d.borra]; ls(PL, JSON.stringify(o)); cerrar(); render(true); }
  else if (t.id === 'gok') { var u = num($('#gu').value); if (!u) return toast('Escribe el valor en dólares'); S.gastos.push({ i: Date.now().toString(36), f: hoy(), u: u, n: $('#gn').value.trim() }); save(); render(true); toast('Gasto guardado'); }
  else if (t.id === 'ics') ics();
  else if (t.id === 'imp') { REAL = false; view.innerHTML = '<div class="imp"><h1>San Francisco, 22 al 28 de enero de 2027</h1><p>Reserva ' + esc(D.reserva) + ' · ' + esc(D.casa) + '</p>' + X().dias.map(function (z) { return '<h2>' + cap(fl(z.f)) + ': ' + esc(z.titulo) + '</h2><table>' + z.p.map(function (p) { return '<tr><td>' + (/^OPC/.test(p.h) ? 'Plan B' : h12(p.h)) + '</td><td>' + esc(p.l) + '</td><td>' + esc(p.d) + '</td></tr>'; }).join('') + '</table>'; }).join('') + '</div>'; window.print(); setTimeout(render, 500); }
  else if (t.id === 'inst') { if (INST) INST.prompt(); else modal('<h2>Instalar</h2><p><b>Samsung:</b> en Chrome toca los tres puntos y luego «Agregar a pantalla principal» → «Instalar».</p><p><b>iPhone:</b> en Safari toca Compartir y luego «Agregar a inicio».</p><button class="b" data-x>Entendido</button>'); }
  else if (t.id === 'qr') { var url = location.origin + location.pathname + '#k=' + KEY; modal('<h2>Escanéalo con el otro celular</h2><div class="qr">' + QR.toSVG(url, { ecl: 'M' }) + '</div><p class="mini">Quien lo tenga puede abrir el itinerario. No lo compartas fuera de ustedes dos.</p><button class="b" data-x>Listo</button>'); }
});
$('#ttl').onclick = function () { if (D) pedirPin(); };
document.addEventListener('input', function (e) { if (e.target.id === 'cv') { var n = num(e.target.value), m = D.dinero.trm; $('#cr').innerHTML = n ? '<b>' + cop(n * m) + '</b><br>Con impuesto (8,6 %): ' + usd(n * 1.086) + ' · con impuesto y propina: ' + usd(n * 1.27) : 'Escribe un precio'; } });
document.addEventListener('change', function (e) {
  var t = e.target; if (t.dataset.pack) { S.pack[t.dataset.pack] = t.checked; save(); }
  if (t.dataset.doc && t.files[0]) { var im = new Image(), k = t.dataset.doc; im.onload = function () { var r = Math.min(1, 1300 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * r; c.height = im.height * r; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); var o = docs(); o[k] = c.toDataURL('image/jpeg', .72); if (ls(PL, JSON.stringify(o))) { render(true); toast('Guardada en este celular'); } else toast('No hay espacio en este navegador'); }; im.src = URL.createObjectURL(t.files[0]); }
});
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); INST = e; });

/* ---------- Entrada: la llave puede venir en el enlace, estar guardada aquí o salir sola de Finanzas (mismo sitio, mismo navegador) ---------- */
var FIN = '/Finanzas/', ABRIENDO = false;
function deFinanzas(k) {   // con la llave de Finanzas se lee, dentro de este dispositivo, la del viaje
  return fetch(FIN + 'data/plan.enc.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('red'); return r.json(); })
    .then(function (e) { return abrir(e, k); }).then(function (p) { var m = String(p.viajeUrl || '').match(/k=([A-Za-z0-9_-]{40,})/); if (!m) throw new Error('sin enlace'); return m[1]; });
}
function probar(k) { return traer(k).then(function (d) { KEY = k; ls(KL, k); return d; }); }
function entrar(pegada) {
  if (ABRIENDO) return; ABRIENDO = true;
  var h = location.hash.match(/k=([A-Za-z0-9_-]{40,})/); if (h) history.replaceState(null, '', location.pathname + location.search);
  var ks = [pegada, h && h[1], lg(KL)].filter(function (x, i, a) { return x && a.indexOf(x) === i; }), fk = [pegada, lg('fin_key')].filter(Boolean), red = false;
  function falla(e) { if (e && (e.name === 'TypeError' || e.message === 'red')) red = true; }
  var p = Promise.reject(new Error('inicio'));
  ks.forEach(function (k) { p = p.catch(function (e) { falla(e); return probar(k); }); });
  fk.forEach(function (k) { p = p.catch(function (e) { falla(e); return deFinanzas(k).then(probar); }); });
  p.then(function (d) {
    D = d; TABU = new RegExp(d.tabu, 'i'); document.body.classList.remove('cerrada'); render();
    if (h && !matchMedia('(display-mode: standalone)').matches) setTimeout(function () { toast('Instálala: Más → Instalar en este celular'); }, 900);
  }).catch(function (e) { falla(e); console.warn(e); candado(red ? 'red' : pegada ? 'mala' : ''); }).then(function () { ABRIENDO = false; });
}
function candado(por) {
  var enFin = !!lg('fin_key');
  view.innerHTML = '<section class="lock"><h1>' + (por === 'red' ? 'No hay internet' : 'Falta la llave') + '</h1>' +
    (por === 'red' ? '<p>Revisa el wifi o los datos y toca el botón.</p><button class="b" id="otra">Intentar otra vez</button>'
      : (por === 'mala' ? '<p><b>Esa llave no abre el viaje.</b> Copia otra vez el enlace completo.</p>' : '<p>' + (enFin ? 'La llave guardada en este navegador ya no sirve.' : 'Este navegador todavía no tiene la llave. Solo se hace una vez.') + '</p>') +
        '<ol class="lk"><li>Abre Finanzas, donde sí te funciona.</li><li>Toca <b>Más</b> → <b>Copiar la llave de San Francisco</b>.</li><li>Vuelve aquí y toca <b>Pegar y abrir</b>.</li></ol>' +
        '<button class="b" id="pegar">Pegar y abrir</button><label for="lk">Si el botón no pega, mantén el dedo aquí y elige Pegar</label><input id="lk" autocomplete="off" autocapitalize="off" spellcheck="false">') + '</section>';
  function usar(t) { var m = String(t || '').match(/[A-Za-z0-9_-]{40,}/g); if (!m) return toast('Ahí no hay una llave. Cópiala otra vez.'); entrar(m[m.length - 1]); }
  if ($('#otra')) $('#otra').onclick = function () { entrar(); };
  if ($('#pegar')) $('#pegar').onclick = function () { if ($('#lk').value) return usar($('#lk').value); if (!navigator.clipboard || !navigator.clipboard.readText) return $('#lk').focus(); navigator.clipboard.readText().then(usar, function () { $('#lk').focus(); toast('Mantén el dedo en la casilla y elige Pegar'); }); };
  if ($('#lk')) $('#lk').oninput = function () { if (this.value.length >= 40) usar(this.value); };
}
// Si la página ya estaba abierta (en el candado), al llegar desde Finanzas o al volver a ella intenta de nuevo.
window.addEventListener('hashchange', function () { if (/k=/.test(location.hash)) entrar(); });
document.addEventListener('visibilitychange', function () { if (!document.hidden && !D && (lg(KL) || lg('fin_key'))) entrar(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
entrar();
