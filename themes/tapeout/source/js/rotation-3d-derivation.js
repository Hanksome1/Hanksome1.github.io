/* /lab/rotation-3d-derivation/ — Shankar §12.4 (angular momentum in three dimensions), one equation at a time
   (engine: mathwalk.js): L = r × p, U[R] = e^{−iθ·L/ħ} that does not split into three factors, the round trip of four
   small turns that leaves a turn about z by −ε², [L_x, L_y] = iħL_z, the uncertainty relation, and vector operators.
   Every number on the stage is computed here at load, with ħ = 1: turns are 3 × 3 rotation matrices; the angle of a
   rotation comes from its trace, its axis from its antisymmetric part. For rows 7–8 the state |ℓ = 1, m = 1⟩ is turned
   about x by the same angle; its ⟨L⟩ and the symmetric part of ⟨L_i L_j⟩ = diag(½, ½, 1) turn with R (vector operators). */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  var DEG = Math.PI / 180;

  // ---------- rotations ----------
  function mul(A, B) { return A.map(function (r, i) { return B[0].map(function (_, j) { return r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]; }); }); }
  function tr(A) { return A[0].map(function (_, j) { return A.map(function (r) { return r[j]; }); }); }
  function app(A, v) { return A.map(function (r) { return r[0] * v[0] + r[1] * v[1] + r[2] * v[2]; }); }
  function Rx(a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
  function Ry(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }
  function angle(M) { return Math.acos(Math.max(-1, Math.min(1, (M[0][0] + M[1][1] + M[2][2] - 1) / 2))); }
  function axis(M) { var a = [M[2][1] - M[1][2], M[0][2] - M[2][0], M[1][0] - M[0][1]], n = Math.hypot(a[0], a[1], a[2]) || 1; return a.map(function (v) { return v / n; }); }
  function trip(e) { return mul(mul(Ry(-e), Rx(-e)), mul(Ry(e), Rx(e))); }        // x, y, −x, −y: the last on the left
  function orders(e) { return mul(tr(mul(Rx(e), Ry(e))), mul(Ry(e), Rx(e))); }    // (y after x) relative to (x after y)

  // ---------- the worked examples: ε = 1°, 30°, 90° ----------
  var EX = [1, 30, 90].map(function (d) {
    var e = d * DEG, T = trip(e), R = Rx(e);
    var L = app(R, [0, 0, 1]);                                     // ⟨L⟩ of |1,1⟩ turned about x
    var S = mul(mul(R, [[0.5, 0, 0], [0, 0.5, 0], [0, 0, 1]]), tr(R)); // symmetric ⟨L_i L_j⟩
    var dx = Math.sqrt(Math.max(0, S[0][0] - L[0] * L[0])), dy = Math.sqrt(Math.max(0, S[1][1] - L[1] * L[1]));
    return { d: d, e: e, left: angle(T) / DEG, pred: e * e / DEG, ratio: angle(T) / (e * e), ax: axis(T), ord: angle(orders(e)) / DEG,
      unc: dx * dy, bound: Math.abs(L[2]) / 2, Lz: L[2] };
  });
  var A = EX[0], B = EX[1], C = EX[2];
  function vec(v) { return '(' + v.map(function (x) { return fix(x, 2); }).join(', ') + ')'; }

  // ---------- the blackboard ----------
  function col(e, name, mark) {
    return { name: name, values: {
      2: 'ε = ' + fix(e.e, e.d < 10 ? 4 : 3), 3: '剩 ' + fix(e.left, e.d < 10 ? 4 : 2) + '°', 4: 'ε² = ' + fix(e.pred, e.d < 10 ? 4 : e.d < 60 ? 2 : 1) + '°',
      5: vec(e.ax), 6: '比值 ' + fix(e.ratio, 3), 8: fix(e.unc, 3) + ' = ' + fix(e.bound, 3), 9: 'z 分量 ' + fix(e.Lz, 3) }, mark: mark };
  }
  var columns = [col(A, 'A：1°'), col(B, 'B：30°'), col(C, 'C：90°', [4, 5, 6])];

  // ---------- traces ----------
  var book = [], small = [], know = [], k;
  for (k = 0; k <= 18; k++) book.push({ vars: { d: k * 5 } });
  for (k = 0; k <= 15; k++) small.push({ vars: { d: k * 2 } });
  ['z', 'x', 'y'].forEach(function (a) { know.push({ vars: { ax: a } }); });

  // ---------- chapters and steps ----------
  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'three', n: '01', name: '三個分量', rows: [1, 2] },
    { id: 'trip', n: '02', name: '繞一圈回不來', rows: [3, 5] },
    { id: 'comm', n: '03', name: '對易子', rows: [6, 7] },
    { id: 'vec', n: '04', name: '向量算符', rows: [8, 9] },
    { id: 'run', n: '05', name: '代入三個例子', rows: [2, 9], bracket: false },
    { id: 'end', n: '06', name: '回顧' }
  ];
  function evD(st, d) { return st.ev ? st.ev.vars.d : d; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 9] }, h: 1.5 },
    { id: 'L', ch: 'three', eq: 'L', hot: ['Lz'], notes: [['Lz', '#n-Lz', 'hot']], h: 1.3 },
    { id: 'U', ch: 'three', eq: 'U', from: 'L', say: '#s-U', hot: ['ne'],
      notes: [['ne', function (st) { var d = evD(st, 90); return '轉 ' + d + '°：兩種順序差 ' + fix(angle(orders(d * DEG)) / DEG, 2) + '°'; }, 'hot']],
      fig: 'book', scrub: { trace: 'book' }, h: 2.6 },
    { id: 'trip', ch: 'trip', eq: 'trip', from: 'U', say: '#s-trip', hot: ['c'],
      notes: [['c', '#n-trip'], ['c', function (st) { var d = evD(st, 30); return 'ε = ' + d + '°：剩 ' + fix(angle(trip(d * DEG)) / DEG, 2) + '°'; }, 'hot']],
      fig: 'trip', scrub: { trace: 'small' }, h: 2.6 },
    { id: 'z', ch: 'trip', eq: 'z', from: 'trip', say: '#s-z', hot: ['iz'],
      notes: [['iz', '#n-z', 'hot'], ['iz', 'B：剩 ' + fix(B.left, 2) + '°，ε² = ' + fix(B.pred, 2) + '°']], fig: 'trip', figEvent: 15, h: 1.4 },
    { id: 'Lxy', ch: 'comm', eq: 'Lxy', from: 'z', say: '#s-cmp', hot: ['lhs'], hot2: ['rhs'],
      notes: [['lhs', '從繞一圈的 ε² 項', 'hot'], ['rhs', '從繞 z 轉 −ε² 的 ε² 項', 'hot2']], h: 1.3 },
    { id: 'dir', ch: 'comm', eq: 'dir', from: 'Lxy', say: '#s-dir', hot: ['a', 'b'],
      notes: [['a', '#n-pz', 'hot'], ['b', '#n-zp', 'hot']], h: 1.3 },
    { id: 'eps', ch: 'comm', eq: 'eps', from: 'Lxy', say: '#s-eps', hot: ['e'], notes: [['e', '#n-eps', 'hot']], h: 1.3 },
    { id: 'unc', ch: 'vec', eq: 'unc', from: 'eps', say: '#s-unc', hot: ['z'],
      notes: [['z', '#n-unc', 'hot']], fig: 'cone', scrub: { trace: 'know' }, h: 2.4 },
    { id: 'vec', ch: 'vec', eq: 'vec', from: 'unc', say: '#s-vec', hot: ['R'],
      notes: [['R', '#n-R', 'hot']], fig: 'cone', figEvent: 0, h: 1.3 },
    { id: 'vx', ch: 'vec', eq: 'vx', from: 'vec', say: '#s-vx', hot: ['r'],
      notes: [['r', '(1.2, 0) 轉 60°：⟨x⟩ = 0.600', 'hot']], h: 1.3 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [2, 9] }, h: 3.2 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 9] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  function lerpEv(st, key, d) { if (!st.ev) return d; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }
  function cam(az, el) {          // orthographic camera: right, up, toward the viewer
    var a = az * DEG, e = el * DEG;
    var c = [Math.sin(a) * Math.cos(e), -Math.cos(a) * Math.cos(e), Math.sin(e)], r = [Math.cos(a), Math.sin(a), 0];
    var u = [-Math.sin(a) * Math.sin(e), Math.cos(a) * Math.sin(e), Math.cos(e)];
    function dot(p, q) { return p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; }
    return function (p, cx, cy, s) { return [cx + dot(p, r) * s, cy - dot(p, u) * s, dot(p, c)]; };
  }
  // a book: +z face is the front cover (blue), −x face is the spine (accent)
  var BX = 0.85, BY = 0.6, BZ = 0.13;
  var VERT = [];
  [-1, 1].forEach(function (i) { [-1, 1].forEach(function (j) { [-1, 1].forEach(function (k) { VERT.push([i * BX, j * BY, k * BZ]); }); }); });
  function vi(i, j, k) { return (i > 0 ? 4 : 0) + (j > 0 ? 2 : 0) + (k > 0 ? 1 : 0); }
  var FACES = [
    { v: [vi(-1, -1, 1), vi(1, -1, 1), vi(1, 1, 1), vi(-1, 1, 1)], cls: 'sq-b' },     // cover
    { v: [vi(-1, -1, -1), vi(-1, 1, -1), vi(1, 1, -1), vi(1, -1, -1)], cls: 'sq' },
    { v: [vi(-1, -1, -1), vi(-1, -1, 1), vi(-1, 1, 1), vi(-1, 1, -1)], cls: 'sq-a' },  // spine
    { v: [vi(1, -1, -1), vi(1, 1, -1), vi(1, 1, 1), vi(1, -1, 1)], cls: 'sq' },
    { v: [vi(-1, -1, -1), vi(1, -1, -1), vi(1, -1, 1), vi(-1, -1, 1)], cls: 'sq' },
    { v: [vi(-1, 1, -1), vi(-1, 1, 1), vi(1, 1, 1), vi(1, 1, -1)], cls: 'sq' }
  ];
  function makeBook(api, g) { return FACES.map(function (f) { return { f: f, p: api.P(g, 'M0 0', f.cls) }; }); }
  function drawBook(api, g, parts, Rm, P, cx, cy, s) {
    var pts = VERT.map(function (v) { return P(app(Rm, v), cx, cy, s); });
    parts.map(function (q) {
      var z = 0; q.f.v.forEach(function (i) { z += pts[i][2]; });
      return { q: q, z: z };
    }).sort(function (a, b) { return a.z - b.z; }).forEach(function (o) {
      var d = o.q.f.v.map(function (i, n) { return (n ? 'L' : 'M') + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1); }).join('') + 'Z';
      api.set(o.q.p, 'd', d); g.appendChild(o.q.p);
    });
  }
  function axes(api, g, P, cx, cy, s, L) {
    [[[L, 0, 0], 'x'], [[0, L, 0], 'y'], [[0, 0, L], 'z']].forEach(function (a) {
      var o = P([0, 0, 0], cx, cy, s), e = P(a[0], cx, cy, s);
      api.P(g, 'M' + o[0].toFixed(1) + ' ' + o[1].toFixed(1) + 'L' + e[0].toFixed(1) + ' ' + e[1].toFixed(1), 'guide');
      api.T(g, e[0] + 4, e[1] + 4, a[1], 'lab');
    });
  }

  // the same book turned twice by the same angle, in the two orders
  var bookFig = { title: 'Fig · 同一本書，兩種順序', trace: 'book', make: function (api) {
    var s = api.svg('book', W, H), P = cam(35, 22), S = 70;
    var LC = [120, 140], RC = [330, 140];
    axes(api, s, P, LC[0], LC[1], S, 1.45); axes(api, s, P, RC[0], RC[1], S, 1.45);
    var gl = api.el('g', {}, s), gr = api.el('g', {}, s), bl = makeBook(api, gl), br = makeBook(api, gr);
    api.T(s, LC[0], 18, '先繞 x，再繞 y', 'lab', 'middle'); api.T(s, RC[0], 18, '先繞 y，再繞 x', 'lab', 'middle');
    var RX = 458;
    var r0 = M(api, s, RX, 64, '', 'md'), r1 = M(api, s, RX, 104, '', 'hl'), r2 = M(api, s, RX, 132, '', 'sm');
    api.T(s, RX, 186, '藍：封面', 'lab'); api.T(s, RX, 206, '橘：書背', 'lab'); api.T(s, RX, 226, '兩次轉的角度一樣', 'lab');
    return { node: s, set: function (st) {
      var d = lerpEv(st, 'd', 90) * DEG, dE = evD(st, 90);
      drawBook(api, gl, bl, mul(Ry(d), Rx(d)), P, LC[0], LC[1], S);
      drawBook(api, gr, br, mul(Rx(d), Ry(d)), P, RC[0], RC[1], S);
      api.txt(r0, '每次轉 ' + dE + '°');
      api.txt(r1, '兩個結果差 ' + fix(angle(orders(dE * DEG)) / DEG, 2) + '°');
      api.txt(r2, '軸 ' + vec(axis(orders(dE * DEG))));
    } };
  } };

  // the round trip x, y, −x, −y: the book comes back turned about −z by about ε²
  var tripFig = { title: 'Fig · 四個小轉動之後', trace: 'small', make: function (api) {
    var s = api.svg('trip', W, H), P = cam(20, 62), S = 92, CC = [200, 140];
    axes(api, s, P, CC[0], CC[1], S, 1.35);
    var ghost = api.el('g', { class: 'trip-ghost' }, s), gb = api.el('g', {}, s), bg = makeBook(api, ghost), bb = makeBook(api, gb);
    drawBook(api, ghost, bg, Rx(0), P, CC[0], CC[1], S);
    bg.forEach(function (q) { api.set(q.p, 'class', 'curve ghost'); });
    var RX = 420;
    var r0 = M(api, s, RX, 56, '', 'md'), r1 = M(api, s, RX, 96, '', 'hl'), r2 = M(api, s, RX, 126, ''), r3 = M(api, s, RX, 156, '', 'sm');
    api.T(s, RX, 204, '虛線：出發時', 'lab'); api.T(s, RX, 224, '從上方往下看 z 軸', 'lab');
    return { node: s, set: function (st) {
      var d = lerpEv(st, 'd', 30) * DEG, dE = evD(st, 30), T = trip(dE * DEG);
      drawBook(api, gb, bb, trip(d), P, CC[0], CC[1], S);
      api.txt(r0, 'ε = ' + dE + '°');
      api.txt(r1, '剩 ' + fix(angle(T) / DEG, 2) + '°');
      api.txt(r2, 'ε² = ' + fix(dE * dE * DEG, 2) + '°');
      api.txt(r3, dE ? '軸 ' + vec(axis(T)) : '軸：還沒有');
    } };
  } };

  // what we know: one component and the length √2 (ℓ = 1, m = 1); the cone jumps to whichever axis we measure
  var AXV = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  var coneFig = { title: 'Fig · 只知道一個分量', trace: 'know', make: function (api) {
    var s = api.svg('cone', W, H), P = cam(35, 20), S = 78, CC = [200, 160];
    axes(api, s, P, CC[0], CC[1], S, 1.6);
    var arrows = []; for (var i = 0; i < 10; i++) arrows.push(api.P(s, 'M0 0', 'curve thin ghost'));
    var ring = api.P(s, 'M0 0', 'curve-b'), known = api.P(s, 'M0 0', 'curve-a'), tip = api.el('circle', { r: 4, class: 'dot dot-a' }, s);
    var RX = 410;
    var r0 = M(api, s, RX, 60, '', 'md hl'), r1 = M(api, s, RX, 100, '長度 √2 = 1.41'), r2 = M(api, s, RX, 130, '分量 1，夾角 45°', 'sm');
    api.T(s, RX, 180, '橘：知道的那個分量', 'lab'); api.T(s, RX, 200, '藍：另外兩個，不知道', 'lab'); api.T(s, RX, 220, '細線：都跟已知的相符', 'lab');
    return { node: s, set: function (st) {
      var k = st.ev ? know.indexOf(st.ev) : 0, nx = st.next ? know.indexOf(st.next) : k, f = st.frac || 0;
      var a = AXV[know[k].vars.ax], b = AXV[know[nx].vars.ax];
      var n = [0, 1, 2].map(function (i) { return a[i] * (1 - f) + b[i] * f; }), nn = Math.hypot(n[0], n[1], n[2]); n = n.map(function (v) { return v / nn; });
      var u = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      var e1 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], m1 = Math.hypot(e1[0], e1[1], e1[2]); e1 = e1.map(function (v) { return v / m1; });
      var e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
      function at(t) { return [0, 1, 2].map(function (i) { return n[i] + Math.cos(t) * e1[i] + Math.sin(t) * e2[i]; }); }
      var o = P([0, 0, 0], CC[0], CC[1], S), pts = [];
      for (var j = 0; j <= 48; j++) { var q = P(at(2 * Math.PI * j / 48), CC[0], CC[1], S); pts.push((j ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)); }
      api.set(ring, 'd', pts.join(''));
      arrows.forEach(function (ar, i) { var q = P(at(2 * Math.PI * i / 10 + 0.3), CC[0], CC[1], S); api.set(ar, 'd', 'M' + o[0].toFixed(1) + ' ' + o[1].toFixed(1) + 'L' + q[0].toFixed(1) + ' ' + q[1].toFixed(1)); });
      var t = P(n, CC[0], CC[1], S);
      api.set(known, 'd', 'M' + o[0].toFixed(1) + ' ' + o[1].toFixed(1) + 'L' + t[0].toFixed(1) + ' ' + t[1].toFixed(1));
      api.set(tip, 'cx', t[0].toFixed(1)); api.set(tip, 'cy', t[1].toFixed(1));
      api.txt(r0, '知道 ' + know[k].vars.ax + ' 分量');
    } };
  } };

  // exposed for the build-time check (node) and the console; not used by the page
  window.__rot3d = { EX: EX, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { book: book, small: small, know: know },
    figs: { book: bookFig, trip: tripFig, cone: coneFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
