/* /lab/parity-derivation/ — Shankar §11.4 (parity invariance), one equation at a time (engine: mathwalk.js):
   Π|x⟩ = |−x⟩, Π² = I, eigenvalues ±1, X and P change sign, [Π, H] = 0 for a symmetric V, ΠU = UΠ, the selection
   rule for X, and the ⁶⁰Co experiment.
   Every number on the stage is computed here at load, with ħ = m = ω = 1: A a packet (the width of the ground state)
   leaving x = 1 with momentum 0.8 in V = x²/2; B the same width, even, at rest at x = 0 in V = (x − 1)²/2 — both are
   coherent states, so their centres follow the classical orbit and the chance of parity +1 is a grid integral of
   |ψ_e|²; matrix elements ⟨m|X|n⟩ are grid integrals of Hermite functions; C is ⁶⁰Co with P = 0.6, v/c = 0.6. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }

  // ---------- grid ----------
  var DX = 0.01, XL = -10, NX = 2001, GX = [], i;
  for (i = 0; i < NX; i++) GX.push(XL + i * DX);
  var PI4 = Math.pow(Math.PI, -0.25);
  // coherent state centred at (x₀, p₀): ψ = π^(−1/4) exp(−(x − x₀)²/2 + i p₀ x)
  function coh(x0, p0) { return function (x) { var a = PI4 * Math.exp(-(x - x0) * (x - x0) / 2); return [a * Math.cos(p0 * x), a * Math.sin(p0 * x)]; }; }
  function stats(f) {
    var n = 0, mx = 0, mp = 0, pe = 0, i;
    for (i = 0; i < NX; i++) {
      var x = GX[i], v = f(x), w = f(-x), a = f(x + DX), b = f(x - DX), r = v[0] * v[0] + v[1] * v[1];
      var er = (v[0] + w[0]) / 2, ei = (v[1] + w[1]) / 2;
      n += r * DX; mx += x * r * DX; pe += (er * er + ei * ei) * DX;
      mp += (v[0] * (a[1] - b[1]) - v[1] * (a[0] - b[0])) / (2 * DX) * DX;
    }
    return { n: n, x: mx / n, p: mp / n, pe: pe / n };
  }
  function mirror(f) { return function (x) { return f(-x); }; }

  // ---------- the worked examples ----------
  var AX0 = 1, AP0 = 0.8, BC = 1;                         // A: start (1, 0.8) in V = x²/2;  B: start (0, 0) in V = (x − 1)²/2
  function orbitA(t) { return { x: AX0 * Math.cos(t) + AP0 * Math.sin(t), p: AP0 * Math.cos(t) - AX0 * Math.sin(t) }; }
  function orbitB(t) { return { x: BC - BC * Math.cos(t), p: BC * Math.sin(t) }; }
  var EX = [
    { id: 'A', f: coh(AX0, AP0), V: function (x) { return x * x / 2; }, orbit: orbitA },
    { id: 'B', f: coh(0, 0), V: function (x) { return (x - BC) * (x - BC) / 2; }, orbit: orbitB }
  ];
  var TEND = Math.PI;
  EX.forEach(function (e) {
    e.s0 = stats(e.f); e.s1 = stats(mirror(e.f)); e.s2 = stats(mirror(mirror(e.f)));
    e.pe = function (t) { var o = e.orbit(t); return stats(coh(o.x, o.p)).pe; };
    e.peEnd = e.pe(TEND); e.peHalf = e.pe(TEND / 2);
    // [Π, H]ψ = (V(−x) − V(x)) ψ(−x) … for an even start this is (V(−x) − V(x)) ψ(x)
    var c = 0, dv = 0;
    for (var i = 0; i < NX; i++) {
      var x = GX[i], w = e.f(-x), d = e.V(-x) - e.V(x);
      c += d * d * (w[0] * w[0] + w[1] * w[1]) * DX; dv = Math.max(dv, Math.abs(d));
    }
    e.comm = Math.sqrt(c); e.dV = dv;
  });
  var A = EX[0], B = EX[1];

  // Hermite functions on the grid, and ⟨m|X|n⟩ in the centred well (A) and the shifted one (B)
  var NH = 5;
  function herm(x) { var f = [PI4 * Math.exp(-x * x / 2)]; f.push(Math.SQRT2 * x * f[0]); for (var n = 1; n < NH; n++) f.push(Math.sqrt(2 / (n + 1)) * x * f[n] - Math.sqrt(n / (n + 1)) * f[n - 1]); return f; }
  var XA = [], XB = [], k;
  for (k = 0; k < NH; k++) { XA.push(0); XB.push(0); }
  for (i = 0; i < NX; i++) {
    var x = GX[i], ha = herm(x), hb = herm(x - BC);
    for (k = 0; k < NH; k++) { XA[k] += ha[0] * x * ha[k] * DX; XB[k] += hb[0] * x * hb[k] * DX; }
  }
  var groundB = stats(coh(BC, 0));                        // B's ground state: the Gaussian centred at x = 1

  // C: ⁶⁰Co, W(θ) = 1 + A P (v/c) cos θ
  var CP = 0.6, CV = 0.6, PV = CP * CV, AW = -1;
  function Wd(a, along) { return 1 + a * PV * (along ? 1 : -1); }

  // ---------- the blackboard ----------
  function peak(v) { return fix(v, 0); }
  var columns = [
    { name: 'A 對稱的井', values: {
        2: '峰 ' + peak(A.s0.x) + ' → ' + peak(A.s1.x), 3: '峰回到 ' + peak(A.s2.x), 4: '總機率 ' + fix(A.s1.n, 3),
        5: 'P(+) = ' + fix(A.s0.pe, 3), 6: 'p 的峰 → ' + fix(-AP0, 1), 7: '⟨X⟩ = ' + fix(A.s1.x, 2), 8: '⟨P⟩ = ' + fix(A.s1.p, 2),
        9: 'V(−x) − V(x) = 0', 10: '0', 11: 'P(+) 一直 ' + fix(A.peEnd, 3),
        12: '基態 ⟨X⟩ = ' + fix(XA[0], 0), 13: '⟨0|X|2⟩ = ' + fix(XA[2], 0) } },
    { name: 'B 偏一邊的井', values: {
        2: '峰 ' + peak(B.s0.x) + ' → ' + peak(B.s1.x), 3: '峰回到 ' + peak(B.s2.x), 4: '總機率 ' + fix(B.s1.n, 3),
        5: 'P(+) = ' + fix(B.s0.pe, 3), 6: 'p 的峰 → 0', 7: '⟨X⟩ = ' + fix(B.s1.x, 2), 8: '⟨P⟩ = ' + fix(B.s1.p, 2),
        9: 'V(−x) − V(x) = 2x', 10: '‖[Π, H]ψ‖ = ' + fix(B.comm, 2), 11: 'P(+) → ' + fix(B.peEnd, 3),
        12: '基態 ⟨X⟩ = ' + fix(XB[0], 2), 13: '⟨0|X|0⟩ = ' + fix(XB[0], 2) }, mark: [9, 10, 11, 12, 13] },
    { name: 'C 鈷 60', values: { 14: 'P v/c = ' + fix(PV, 2), 15: '順 : 逆 = ' + fix(Wd(AW, true), 2) + ' : ' + fix(Wd(AW, false), 2) }, mark: [15] }
  ];

  // ---------- traces ----------
  var flip = [], tev = [], asym = [];
  for (k = 0; k <= 20; k++) flip.push({ vars: { s: k / 20 } });
  for (k = 0; k <= 16; k++) tev.push({ vars: { t: k * TEND / 16 } });
  for (k = 0; k <= 10; k++) asym.push({ vars: { a: -k / 10 } });
  var peA = tev.map(function (e) { return A.pe(e.vars.t); }), peB = tev.map(function (e) { return B.pe(e.vars.t); });

  // ---------- chapters and steps ----------
  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'def', n: '01', name: '定義', rows: [1, 3] },
    { id: 'eig', n: '02', name: '本徵值', rows: [4, 5] },
    { id: 'ops', n: '03', name: '算符怎麼變', rows: [6, 8] },
    { id: 'cons', n: '04', name: '守恆', rows: [9, 11] },
    { id: 'sel', n: '05', name: '選擇定則', rows: [12, 13] },
    { id: 'wu', n: '06', name: '鏡子壞了', rows: [14, 15] },
    { id: 'run', n: '07', name: '代入三個例子', rows: [2, 15], bracket: false },
    { id: 'end', n: '08', name: '回顧' }
  ];
  function evK(st, d) { return st.ev ? tev.indexOf(st.ev) : d; }
  function evA(st) { return st.ev ? st.ev.vars.a : AW; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 15] }, h: 1.5 },
    { id: 'def', ch: 'def', eq: 'def', hot: ['mx'],
      notes: [['x', 'A：峰在 x = ' + peak(A.s0.x)], ['mx', '翻完峰在 ' + peak(A.s1.x), 'hot']], h: 1.3 },
    { id: 'wave', ch: 'def', eq: 'wave', from: 'def', say: '用 |x⟩ 展開，再換變數 x′ = −x', zoom: 'm', zfrac: 0.36, hot: ['m'],
      notes: [['m', '#n-m', 'hot']], fig: 'mirror', scrub: { trace: 'flip' }, h: 2.6 },
    { id: 'sq', ch: 'def', eq: 'sq', from: 'def', say: '再翻一次', hot: ['sq'],
      notes: [['sq', 'A：峰回到 ' + peak(A.s2.x) + '，⟨P⟩ = ' + fix(A.s2.p, 2), 'hot']], h: 1.3 },
    { id: 'herm', ch: 'eig', eq: 'herm', from: 'sq', say: 'Π 保持 |x⟩ 正交歸一：么正', hot: ['dag'],
      notes: [['inv', '翻兩次就回來'], ['dag', '厄米：可以量', 'hot']], h: 1.3 },
    { id: 'eig', ch: 'eig', eq: 'eig', from: 'herm', say: '設 Π|ψ⟩ = λ|ψ⟩，再作用一次', hot: ['pm'],
      notes: [['pm', '+1 偶，−1 奇', 'hot']], h: 1.3 },
    { id: 'split', ch: 'eig', eq: 'split', from: 'eig', say: '不是本徵態：拆成一偶一奇', hot: ['e'], hot2: ['o'],
      notes: [['e', '偶：P(+) = ' + fix(A.s0.pe, 3), 'hot'], ['o', '奇：' + fix(1 - A.s0.pe, 3), 'hot2']], fig: 'split', h: 1.4 },
    { id: 'mom', ch: 'ops', eq: 'mom', from: 'def', say: '#s-mom', hot: ['mp'],
      notes: [['mp', 'A：p 的峰 ' + fix(AP0, 1) + ' → ' + fix(-AP0, 1), 'hot']], h: 1.3 },
    { id: 'ops', ch: 'ops', eq: 'ops', from: 'mom', say: '⟨ψ|Π†XΠ|ψ⟩，換變數 x → −x', hot: ['X', 'P'],
      notes: [['X', '⟨X⟩：' + fix(A.s0.x, 2) + ' → ' + fix(A.s1.x, 2), 'hot'], ['P', '⟨P⟩：' + fix(A.s0.p, 2) + ' → ' + fix(A.s1.p, 2), 'hot']], h: 1.3 },
    { id: 'Hinv', ch: 'cons', eq: 'Hinv', from: 'ops', say: 'H = P²/2m + V(X)，X、P 都換號', hot: ['V'],
      notes: [['k', '#n-k'], ['V', 'A：不變　B：多了 2x', 'hot']], h: 1.3 },
    { id: 'comm', ch: 'cons', eq: 'comm', from: 'Hinv', say: 'Π†HΠ = H，左乘 Π', hot: ['c'],
      notes: [['c', 'B：‖[Π, H]ψ‖ = ' + fix(B.comm, 2), 'hot']], h: 1.3 },
    { id: 'evo', ch: 'cons', eq: 'evo', from: 'comm', say: '#s-evo', hot: ['r'],
      notes: [['l', function (st) { return 'A：P(+) = ' + fix(peA[evK(st, 16)], 3); }],
              ['r', function (st) { return 'B：P(+) = ' + fix(peB[evK(st, 16)], 3); }, 'hot']],
      fig: 'evo', scrub: { trace: 'tev' }, h: 2.6 },
    { id: 'sel', ch: 'sel', eq: 'sel', from: 'ops', say: '#s-sel', hot: ['z'],
      notes: [['X', '#n-odd'], ['z', '等於自己的負號：0', 'hot']], h: 1.3 },
    { id: 'mn', ch: 'sel', eq: 'mn', from: 'sel', say: '#s-mn', hot: ['s'],
      notes: [['s', 'm + n 偶：= −1，整個是 0', 'hot']], fig: 'sel', h: 1.4 },
    { id: 'wu', ch: 'wu', eq: 'wu', from: 'evo', say: '弱作用：β 衰變', hot: ['e'],
      notes: [['e', '電子往上還是往下？', 'hot']], fig: 'wu', figEvent: 0, h: 1.4 },
    { id: 'W', ch: 'wu', eq: 'W', from: 'wu', say: 'θ：電子跟自旋的夾角', hot: ['A'],
      notes: [['A', function (st) { return 'A = ' + fix(evA(st), 1); }, 'hot'], ['P', 'P v/c = ' + fix(PV, 2)]],
      fig: 'wu', scrub: { trace: 'asym' }, h: 2.4 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [2, 15] }, h: 3.6 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 15] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  function line(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); }
  function curve(f, a, b, n, X, Y) { var p = []; for (var i = 0; i <= n; i++) { var x = a + (b - a) * i / n; p.push([X(x), Y(f(x))]); } return line(p); }
  function clipTo(api, s, id, x, y, w, h) { var c = api.el('clipPath', { id: id }, s.firstChild); api.R(c, x, y, w, h); return api.el('g', { 'clip-path': 'url(#' + id + ')' }, s); }
  function lerpEv(st, key, d) { if (!st.ev) return d; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }
  function abs2(v) { return v[0] * v[0] + v[1] * v[1]; }
  function gd(m) { return function (x) { var u = x - m; return Math.exp(-u * u) / Math.sqrt(Math.PI); }; }   // |coherent state|²

  // A turns over: the curve is drawn at (c·x, f(x)), c = cos πs, from c = 1 to c = −1
  var mirrorFig = { title: 'Fig · 波包翻過原點', trace: 'flip', make: function (api) {
    var s = api.svg('mirror', W, H), L = -3.6, R = 3.6, BASE = 168;
    function X(x) { return 40 + (x - L) / (R - L) * 370; }
    function Y(v) { return BASE - v * 190; }
    api.P(s, 'M40 ' + BASE + 'H410', 'axis');
    [-3, -2, -1, 0, 1, 2, 3].forEach(function (x) { api.P(s, 'M' + X(x) + ' ' + BASE + 'v4', 'axis'); api.T(s, X(x), BASE + 18, fix(x, 0), 'lab', 'middle'); });
    api.T(s, 416, BASE + 4, 'x', 'lab');
    api.P(s, 'M' + X(0) + ' 20V' + (BASE + 6), 'guide');
    var g = clipTo(api, s, 'mirror-clip', 40, 4, 370, BASE + 70);
    api.P(g, curve(function (x) { return abs2(A.f(x)); }, L, R, 200, X, Y), 'curve ghost');
    var ar = api.P(g, 'M0 0', 'area-a'), cv = api.P(g, 'M0 0', 'curve-a'), re = api.P(g, 'M0 0', 'curve thin');
    var arrow = api.P(s, 'M0 0', 'brk'), dot = api.el('circle', { r: 4.5, class: 'dot dot-a' }, s);
    var RX = 436;
    M(api, s, RX, 60, '⟨x⟩：' + fix(A.s0.x, 2) + ' → ' + fix(A.s1.x, 2));
    M(api, s, RX, 92, '⟨p⟩：' + fix(A.s0.p, 2) + ' → ' + fix(A.s1.p, 2));
    var r0 = M(api, s, RX, 132, '', 'md hl');
    api.T(s, RX, 176, '灰：翻之前 |ψ|²', 'lab'); api.T(s, RX, 196, '橘：翻過去的 |ψ|²', 'lab'); api.T(s, RX, 216, '細線：實部', 'lab'); api.T(s, RX, 236, '箭頭：動量的方向', 'lab');
    var xs = [];
    for (var i = 0; i <= 260; i++) xs.push(L + (R - L) * i / 260);
    var top = Y(abs2(A.f(AX0))) - 16;
    return { node: s, set: function (st) {
      var sv = lerpEv(st, 's', 1), c = Math.cos(Math.PI * sv), sE = st.ev ? st.ev.vars.s : 1;
      var d = line(xs.map(function (x) { return [X(c * x), Y(abs2(A.f(x)))]; }));
      api.set(cv, 'd', d); api.set(ar, 'd', d + 'L' + X(c * R).toFixed(1) + ' ' + BASE + 'L' + X(c * L).toFixed(1) + ' ' + BASE + 'Z');
      api.set(re, 'd', line(xs.map(function (x) { return [X(c * x), Y(A.f(x)[0])]; })));
      var px = X(c * AX0);
      api.set(arrow, 'd', 'M' + px.toFixed(1) + ' ' + top.toFixed(1) + 'h' + (c * AP0 * 60).toFixed(1));
      api.set(dot, 'cx', (px + c * AP0 * 60).toFixed(1)); api.set(dot, 'cy', top.toFixed(1));
      api.txt(r0, sE >= 1 ? '翻完' : sE <= 0 ? '翻之前' : '翻到 ' + Math.round(sE * 100) + '%');
    } };
  } };

  // even and odd parts of A
  var splitFig = { title: 'Fig · 拆成偶的和奇的', make: function (api) {
    var s = api.svg('split', W, H), L = -3.6, R = 3.6, BASE = 200;
    function X(x) { return 40 + (x - L) / (R - L) * 370; }
    function Y(v) { return BASE - v * 300; }
    api.P(s, 'M40 ' + BASE + 'H410', 'axis');
    [-2, 0, 2].forEach(function (x) { api.P(s, 'M' + X(x) + ' ' + BASE + 'v4', 'axis'); api.T(s, X(x), BASE + 18, fix(x, 0), 'lab', 'middle'); });
    api.P(s, 'M' + X(0) + ' 20V' + (BASE + 6), 'guide');
    function part(sg) { return function (x) { var v = A.f(x), w = A.f(-x); return abs2([(v[0] + sg * w[0]) / 2, (v[1] + sg * w[1]) / 2]); }; }
    function fill(f, cls) { var d = curve(f, L, R, 220, X, Y); api.P(s, d + 'L' + X(R) + ' ' + BASE + 'L' + X(L) + ' ' + BASE + 'Z', cls); return d; }
    api.P(s, curve(function (x) { return abs2(A.f(x)); }, L, R, 220, X, Y), 'curve ghost');
    api.P(s, fill(part(1), 'area-a'), 'curve-a');
    api.P(s, fill(part(-1), 'area-b'), 'curve-b');
    var RX = 436;
    M(api, s, RX, 64, 'P(+) = ' + fix(A.s0.pe, 3), 'md hl');
    M(api, s, RX, 100, 'P(−) = ' + fix(1 - A.s0.pe, 3), 'md c2');
    api.T(s, RX, 150, '灰：|ψ|²', 'lab'); api.T(s, RX, 170, '橘：偶的那塊', 'lab'); api.T(s, RX, 190, '藍：奇的那塊', 'lab');
    return { node: s, set: function () {} };
  } };

  // A in the symmetric well vs B in the shifted one: the packet, its mirror image, and the chance of parity +1
  var evoFig = { title: 'Fig · 對稱的井和偏一邊的井', trace: 'tev', make: function (api) {
    var s = api.svg('evo', W, H), L = -3.2, R = 3.2, BASE = 108;
    function Xa(x) { return 30 + (x - L) / (R - L) * 180; }
    function Xb(x) { return 240 + (x - L) / (R - L) * 180; }
    function Y(v) { return BASE - v * 130; }
    function Yv(v) { return BASE - v * 16; }
    function Xt(t) { return 40 + t / TEND * 380; }
    function Yp(p) { return 250 - (p - 0.4) / 0.65 * 110; }
    api.T(s, 30, 14, 'A 對稱', 'lab'); api.T(s, 240, 14, 'B 偏一邊', 'lab');
    var parts = [[Xa, A, 'evo-a'], [Xb, B, 'evo-b']].map(function (q) {
      var X = q[0], e = q[1];
      api.P(s, 'M' + X(L) + ' ' + BASE + 'H' + X(R), 'axis');
      api.P(s, 'M' + X(0) + ' 22V' + (BASE + 4), 'guide');
      var g = clipTo(api, s, q[2], X(L), 20, X(R) - X(L), BASE - 19);
      api.P(g, curve(e.V, L, R, 100, X, Yv), 'guide');
      var mi = api.P(g, 'M0 0', 'curve ghost');
      var ar = api.P(g, 'M0 0', e === B ? 'area-a' : 'sq'), cv = api.P(g, 'M0 0', e === B ? 'curve-a' : 'curve');
      return { X: X, e: e, mi: mi, ar: ar, cv: cv };
    });
    api.P(s, 'M40 ' + Yp(0.4) + 'H420', 'axis'); api.P(s, 'M40 ' + Yp(0.4) + 'V' + Yp(1.05), 'axis');
    [0.5, 1].forEach(function (p) { api.T(s, 34, Yp(p) + 4, fix(p, 1), 'lab', 'end'); api.P(s, 'M40 ' + Yp(p) + 'H420', 'guide'); });
    api.T(s, 424, Yp(0.4) + 4, 't', 'lab'); api.T(s, 46, Yp(1.05) + 4, 'P(+)', 'lab');
    var cc = api.el('clipPath', { id: 'evo-t' }, s.firstChild), cr = api.R(cc, 38, 130, 0, 130);
    var gt = api.el('g', { 'clip-path': 'url(#evo-t)' }, s), NS = 64, pa = [], pb = [];
    for (var j = 0; j <= NS; j++) { var t = TEND * j / NS; pa.push([Xt(t), Yp(A.pe(t))]); pb.push([Xt(t), Yp(B.pe(t))]); }
    api.P(gt, line(pa), 'curve'); api.P(gt, line(pb), 'curve-a');
    var q1 = api.el('circle', { r: 4, class: 'dot dot-z' }, s), q2 = api.el('circle', { r: 4.5, class: 'dot dot-a' }, s);
    var RX = 448;
    var r0 = M(api, s, RX, 40, '', 'md'), r1 = M(api, s, RX, 80, ''), r2 = M(api, s, RX, 110, '', 'hl');
    api.T(s, RX, 156, '上：波包和它的鏡像', 'lab'); api.T(s, RX, 176, '（虛線）', 'lab'); api.T(s, RX, 204, '下：宇稱 +1 的機率', 'lab');
    return { node: s, set: function (st) {
      var t = lerpEv(st, 't', TEND), kE = evK(st, 16);
      parts.forEach(function (p) {
        var o = p.e.orbit(t), d = curve(gd(o.x), L, R, 140, p.X, Y);
        api.set(p.cv, 'd', d); api.set(p.ar, 'd', p.e === B ? d + 'L' + p.X(R) + ' ' + BASE + 'L' + p.X(L) + ' ' + BASE + 'Z' : 'M0 0');
        api.set(p.mi, 'd', curve(gd(-o.x), L, R, 140, p.X, Y));
      });
      api.set(cr, 'width', (Xt(t) - 38 + 2).toFixed(1));
      api.set(q1, 'cx', Xt(t).toFixed(1)); api.set(q1, 'cy', Yp(A.pe(t)).toFixed(1));
      api.set(q2, 'cx', Xt(t).toFixed(1)); api.set(q2, 'cy', Yp(B.pe(t)).toFixed(1));
      api.txt(r0, 't = ' + fix(tev[kE].vars.t / Math.PI, 2) + 'π');
      api.txt(r1, 'A：' + fix(peA[kE], 3));
      api.txt(r2, 'B：' + fix(peB[kE], 3));
    } };
  } };

  // eigenfunctions with their parity, and ⟨0|X|n⟩ for the centred and the shifted well
  var selFig = { title: 'Fig · 誰跟基態有 X 的矩陣元', make: function (api) {
    var s = api.svg('sel', W, H), L = -3.6, R = 3.6;
    function X(x) { return 20 + (x - L) / (R - L) * 230; }
    api.T(s, 20, 16, '諧振子的本徵態', 'lab');
    for (var n = 0; n < 4; n++) {
      var b = 240 - n * 56;
      api.P(s, 'M' + X(L) + ' ' + b + 'H' + X(R), 'axis');
      (function (n, b) { api.P(s, curve(function (x) { return herm(x)[n]; }, L, R, 160, X, function (v) { return b - v * 34; }), n % 2 ? 'curve-b' : 'curve-a'); })(n, b);
      M(api, s, X(R) + 10, b + 5, (n % 2 ? '−1' : '+1'), 'sm ' + (n % 2 ? 'c2' : 'hl'));
    }
    api.P(s, 'M' + X(0) + ' 30V248', 'guide');
    // bars
    function Xn(n) { return 340 + n * 50; }
    function Yb(v) { return 210 - v * 150; }
    api.T(s, 330, 16, '⟨0|X|n⟩', 'lab');
    api.P(s, 'M330 ' + Yb(0) + 'H590', 'axis');
    for (n = 0; n < NH; n++) {
      var same = Math.abs(XA[n] - XB[n]) < 5e-4;
      [[XA[n], 'sq', -18], [XB[n], 'sq-a', 2]].forEach(function (q) {
        var v = Math.abs(q[0]) < 5e-4 ? 0 : q[0];
        api.R(s, Xn(n) + q[2], Yb(Math.max(v, 0)), 16, Math.abs(v) * 150 + 0.5, q[1]);
        if (v && !(same && q[1] === 'sq')) M(api, s, same ? Xn(n) : Xn(n) + q[2] + 8, Yb(v) - 6, fix(v, 2), 'sm' + (same ? '' : ' hl'), 'middle');
      });
      M(api, s, Xn(n), Yb(0) + 20, 'n = ' + n, 'sm', 'middle');
    }
    api.R(s, 334, 238, 10, 10, 'sq'); api.T(s, 350, 247, '對稱的井', 'lab');
    api.R(s, 440, 238, 10, 10, 'sq-a'); api.T(s, 456, 247, '偏一邊的井', 'lab');
    return { node: s, set: function () {} };
  } };

  // ⁶⁰Co: experiment A, its mirror image M, the real experiment B with the spin down
  var wuFig = { title: 'Fig · 實驗、鏡子裡、真實的鏡像實驗', trace: 'asym', make: function (api) {
    var s = api.svg('wu', W, H), CY = 130, RR = 42;
    var panels = [{ cx: 100, up: true, real: true, name: '實驗 A：自旋朝上' }, { cx: 300, up: false, real: false, name: '鏡子裡 M' }, { cx: 500, up: false, real: true, name: '實驗 B：自旋朝下' }];
    api.P(s, 'M200 20V230', 'guide'); api.T(s, 204, 236, '鏡子', 'lab');
    panels.forEach(function (p) {
      api.T(s, p.cx, 18, p.name, 'lab', 'middle');
      p.area = api.P(s, 'M0 0', 'area-a'); p.cv = api.P(s, 'M0 0', 'curve-a');
      api.el('circle', { cx: p.cx, cy: CY, r: 15, class: 'sq' }, s);
      var d = p.up ? -1 : 1;
      api.P(s, 'M' + p.cx + ' ' + (CY - d * 10) + 'V' + (CY + d * 7), 'curve-b');
      api.P(s, 'M' + (p.cx - 5) + ' ' + (CY + d * 5) + 'L' + p.cx + ' ' + (CY + d * 12) + 'L' + (p.cx + 5) + ' ' + (CY + d * 5) + 'Z', 'dot dot-b');
      p.tu = M(api, s, p.cx, CY - RR * 1.4 - 10, '', 'sm', 'middle');
      p.td = M(api, s, p.cx, CY + RR * 1.4 + 22, '', 'sm', 'middle');
    });
    var r0 = M(api, s, 300, 258, '', 'hl', 'middle');
    return { node: s, set: function (st) {
      var a = lerpEv(st, 'a', AW), aE = evA(st);
      panels.forEach(function (p) {
        // electron distribution: in A and B it follows W about the spin; M is A seen in the mirror (electrons unchanged)
        var spinUp = p.real ? p.up : true;
        var pts = [];
        for (var j = 0; j <= 96; j++) {
          var ph = 2 * Math.PI * j / 96, th = spinUp ? ph : Math.PI - ph, r = RR * (1 + a * PV * Math.cos(th));
          pts.push([p.cx + r * Math.sin(ph), CY - r * Math.cos(ph)]);
        }
        var d = line(pts) + 'Z';
        api.set(p.cv, 'd', d); api.set(p.area, 'd', d);
        var upW = Wd(aE, spinUp), dnW = Wd(aE, !spinUp);
        api.txt(p.tu, '上 ' + fix(upW, 2)); api.txt(p.td, '下 ' + fix(dnW, 2));
      });
      var diff = Math.abs(2 * aE * PV);
      api.txt(r0, diff < 1e-9 ? 'A = 0：M 和 B 一樣' : 'A = ' + fix(aE, 1) + '：M 和 B 差 ' + fix(diff, 2));
    } };
  } };

  // exposed for the build-time check (node) and the console; not used by the page
  window.__parity = { A: A, B: B, XA: XA, XB: XB, groundB: groundB, columns: columns, peA: peA, peB: peB };

  MathWalk({
    chapters: chapters, steps: steps, traces: { flip: flip, tev: tev, asym: asym },
    figs: { mirror: mirrorFig, split: splitFig, evo: evoFig, sel: selFig, wu: wuFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
