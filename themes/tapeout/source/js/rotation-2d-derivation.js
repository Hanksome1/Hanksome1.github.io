/* /lab/rotation-2d-derivation/ — Shankar §12.2–12.3 (rotations in two dimensions, the eigenvalue problem of L_z), one
   equation at a time (engine: mathwalk.js): U[R]|x, y⟩, ψ_R = ψ(R⁻¹r), the small-angle comparison that gives
   L_z = xp_y − yp_x, L_z = −iħ∂_φ in polar coordinates, and ℓ_z = mħ because the circle closes.
   Every number on the stage is computed here at load, with ħ = μ = 1. The worked examples are waves on a ring, written as
   sums c·e^{iℓφ} on 0 ≤ φ < 2π (not normalised): A e^{2iφ}, B e^{iφ} + e^{4iφ}, C e^{iφ/2}. A turned wave is ψ(φ − φ₀)
   with the angle taken back into [0, 2π), so C's seam at φ = 0 turns with it; overlaps are 4096-point grid sums. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  var TAU = 2 * Math.PI, DEG = Math.PI / 180;

  // ---------- ring states ----------
  var NG = 4096;
  function wave(terms) {   // terms: [[ℓ, c]], value on [0, 2π)
    return function (phi) {
      phi = ((phi % TAU) + TAU) % TAU;
      var re = 0, im = 0;
      terms.forEach(function (t) { re += t[1] * Math.cos(t[0] * phi); im += t[1] * Math.sin(t[0] * phi); });
      return [re, im];
    };
  }
  function ip(f, g) {      // ⟨f|g⟩ on the grid
    var re = 0, im = 0, d = TAU / NG;
    for (var k = 0; k < NG; k++) {
      var p = (k + 0.5) * d, a = f(p), b = g(p);
      re += (a[0] * b[0] + a[1] * b[1]) * d; im += (a[0] * b[1] - a[1] * b[0]) * d;
    }
    return [re, im];
  }
  function cabs(z) { return Math.hypot(z[0], z[1]); }
  function turned(f, a) { return function (p) { return f(p - a); }; }
  var PHI0 = 60 * DEG, EPS = 0.1;
  var EX = [
    { id: 'A', terms: [[2, 1]] },
    { id: 'B', terms: [[1, 1], [4, 1]] },
    { id: 'C', terms: [[0.5, 1]] }
  ];
  EX.forEach(function (e) {
    e.f = wave(e.terms);
    var n = cabs(ip(e.f, e.f));
    e.ov = cabs(ip(e.f, turned(e.f, PHI0))) / n;            // actual turn by 60°
    e.ovE = cabs(ip(e.f, turned(e.f, EPS))) / n;            // actual turn by ε
    var w = 0, l = 0, pr = [0, 0];
    e.terms.forEach(function (t) { w += t[1] * t[1]; l += t[1] * t[1] * t[0]; pr[0] += t[1] * t[1] * Math.cos(-t[0] * PHI0); pr[1] += t[1] * t[1] * Math.sin(-t[0] * PHI0); });
    e.Lz = l / w;                                          // ⟨L_z⟩
    e.pred = cabs(pr) / w;                                 // |⟨ψ|e^{−iφ₀L_z}|ψ⟩|
    var z0 = [0, 0], z1 = [0, 0];
    e.terms.forEach(function (t) { z0[0] += t[1]; z1[0] += t[1] * Math.cos(TAU * t[0]); z1[1] += t[1] * Math.sin(TAU * t[0]); });
    e.gap = Math.hypot(z1[0] - z0[0], z1[1] - z0[1]);      // |ψ(2π) − ψ(0)| of the continued formula
  });
  var A = EX[0], B = EX[1], C = EX[2];

  // Hermiticity with C and A (both / √2π): ⟨C|L_z A⟩, ⟨L_z C|A⟩ and the boundary term −i ψ₁*ψ₂ |₀^{2π}
  var nrm = function (f) { return function (p) { var v = f(p); return [v[0] / Math.sqrt(TAU), v[1] / Math.sqrt(TAU)]; }; };
  var cA = nrm(A.f), cC = nrm(C.f);
  var lhs = ip(cC, function (p) { var v = cA(p); return [2 * v[0], 2 * v[1]]; });
  var rhs = ip(function (p) { var v = cC(p); return [0.5 * v[0], 0.5 * v[1]]; }, cA);
  var bd = (Math.cos(3 * Math.PI) - 1) / TAU;              // ψ₁*ψ₂ = e^{3iφ/2}/2π, from 0 to 2π (real here)
  var bdI = -bd;                                           // −i·bd, imaginary part

  // ---------- the blackboard ----------
  var columns = [
    { name: 'A：m = 2', values: {
        2: '重疊 ' + fix(A.ov, 2), 3: '重疊 ' + fix(A.ovE, 3), 4: '⟨L⟩ = ' + fix(A.Lz, 2), 5: '預測 ' + fix(A.pred, 2),
        6: '2ψ', 7: 'ℓ = 2', 8: '差 ' + fix(A.gap, 2), 9: 'm = 2' } },
    { name: 'B：m = 1, 4', values: {
        2: '重疊 ' + fix(B.ov, 2), 3: '重疊 ' + fix(B.ovE, 3), 4: '⟨L⟩ = ' + fix(B.Lz, 2), 5: '預測 ' + fix(B.pred, 2),
        6: '不是本徵態', 7: 'ℓ = 1 和 4', 8: '差 ' + fix(B.gap, 2), 9: 'm = 1, 4' } },
    { name: 'C：ℓ = ½', values: {
        2: '重疊 ' + fix(C.ov, 3), 3: '重疊 ' + fix(C.ovE, 3), 4: '⟨L⟩ = ' + fix(C.Lz, 2), 5: '預測 1 ≠ ' + fix(C.ov, 3),
        6: '0.5ψ', 7: 'ℓ = 0.5', 8: '差 ' + fix(C.gap, 2), 9: '不是整數' }, mark: [5, 8, 9] }
  ];

  // ---------- traces ----------
  var LUMP = 1.2, turn = [], eps = [], ell = [], k;
  for (k = 0; k <= 18; k++) turn.push({ vars: { a: k * 5 } });
  for (k = 0; k <= 20; k++) eps.push({ vars: { e: k * 0.025 } });
  for (k = 0; k <= 20; k++) ell.push({ vars: { l: k / 10 } });
  function gapOf(l) { return 2 * Math.abs(Math.sin(Math.PI * l)); }

  // ---------- chapters and steps ----------
  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'turn', n: '01', name: '轉一個點', rows: [1, 2] },
    { id: 'small', n: '02', name: '小角度', rows: [3, 5] },
    { id: 'polar', n: '03', name: '極座標', rows: [6, 7] },
    { id: 'close', n: '04', name: '圓要接起來', rows: [8, 9] },
    { id: 'run', n: '05', name: '代入三個例子', rows: [2, 9], bracket: false },
    { id: 'end', n: '06', name: '回顧' }
  ];
  function evA(st) { return st.ev ? st.ev.vars.a : 60; }
  function evE(st) { return st.ev ? st.ev.vars.e : 0.3; }
  function evL(st) { return st.ev ? st.ev.vars.l : 0.5; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 9] }, h: 1.5 },
    { id: 'mat', ch: 'turn', eq: 'mat', hot: ['R'], notes: [['R', '#n-R', 'hot']], h: 1.3 },
    { id: 'ket', ch: 'turn', eq: 'ket', from: 'mat', say: '粒子在 (x, y)，轉完就在轉過去的那一點', hot: ['k'],
      notes: [['k', '|1, 0⟩ → |0.500, 0.866⟩', 'hot']], h: 1.3 },
    { id: 'psiR', ch: 'turn', eq: 'psiR', from: 'ket', say: '一般的態：整個波函數跟著轉', zoom: 'arg', zfrac: 0.5, hot: ['arg'],
      notes: [['arg', '#n-back', 'hot']], fig: 'turn', scrub: { trace: 'turn' }, h: 2.6 },
    { id: 'small', ch: 'small', eq: 'small', from: 'psiR', say: '#s-small', hot: ['s'],
      notes: [['s', function (st) { return 'ε = ' + fix(evE(st), 3) + '：離圓 ' + fix(Math.sqrt(1 + evE(st) * evE(st)) - 1, 3); }, 'hot']],
      fig: 'eps', scrub: { trace: 'eps' }, h: 2.6 },
    { id: 'gen', ch: 'small', eq: 'gen', from: 'small', say: '#s-gen', hot: ['g'],
      notes: [['g', 'A：−2iε ψ = −0.2i ψ', 'hot']], h: 1.3 },
    { id: 'tay', ch: 'small', eq: 'tay', from: 'gen', say: '#s-tay', hot: ['g'], hot2: ['t'],
      notes: [['t', '一定跟上一式的一次項相等', 'hot2']], h: 1.3 },
    { id: 'Lpos', ch: 'small', eq: 'Lpos', from: 'tay', say: '#s-ord', hot: ['py'], hot2: ['px'],
      notes: [['py', '#n-py', 'hot'], ['px', '#n-px', 'hot2']], h: 1.3 },
    { id: 'Lop', ch: 'small', eq: 'Lop', from: 'Lpos', say: '把位置表象拿掉；有限角度 = 很多小轉動', hot: ['U'],
      notes: [['L', '#n-cl'], ['U', '#n-U', 'hot']], h: 1.3 },
    { id: 'chain', ch: 'polar', eq: 'chain', from: 'Lop', say: '#s-polar', hot: ['lz'],
      notes: [['ch', '#n-same'], ['lz', '跟平移的 −iħ∂/∂x 一樣簡單', 'hot']], h: 1.3 },
    { id: 'eig', ch: 'polar', eq: 'eig', from: 'chain', say: '#s-eig', hot: ['e'],
      notes: [['e', function (st) { var l = evL(st); return '本徵值 ' + fix(l, 1) + ' ħ：兩端差 ' + fix(gapOf(l), 2); }, 'hot']],
      fig: 'ring', scrub: { trace: 'ell' }, h: 2.6 },
    { id: 'herm', ch: 'close', eq: 'herm', from: 'eig', say: '#s-herm', zoom: 'bd', zfrac: 0.42, hot: ['bd'],
      notes: [['bd', '#n-bd'], ['bd', 'C 和 A：' + fix(bdI, 3) + ' i', 'hot']], fig: 'ring', figEvent: 5, h: 1.4 },
    { id: 'quant', ch: 'close', eq: 'quant', from: 'eig', say: '#s-q', hot: ['m'],
      notes: [['m', '#n-m', 'hot']], fig: 'ring', figEvent: 20, h: 1.3 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [2, 9] }, h: 3.2 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 9] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  function line(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); }
  function lerpEv(st, key, d) { if (!st.ev) return d; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }

  // a lump at (1.2, 0), stretched along x, turned by φ₀; the ghost is where it started
  var turnFig = { title: 'Fig · 一團波繞原點轉', trace: 'turn', make: function (api) {
    var s = api.svg('turn', W, H), CX = 170, CY = 140, S = 62;
    function X(x) { return CX + x * S; }
    function Y(y) { return CY - y * S; }
    api.P(s, 'M' + X(-1.9) + ' ' + CY + 'H' + X(2.2), 'axis'); api.P(s, 'M' + CX + ' ' + Y(-1.9) + 'V' + Y(2.0), 'axis');
    api.T(s, X(2.2) + 6, CY + 4, 'x', 'lab'); api.T(s, CX + 6, Y(2.0), 'y', 'lab');
    api.el('circle', { cx: CX, cy: CY, r: LUMP * S, class: 'guide' }, s);
    [[0.62, 0.3], [0.4, 0.19], [0.2, 0.1]].forEach(function (r) {
      api.el('ellipse', { cx: X(LUMP), cy: CY, rx: r[0] * S, ry: r[1] * S, class: 'curve ghost' }, s);
    });
    var g = api.el('g', {}, s);
    [[0.62, 0.3, 'area-a'], [0.4, 0.19, 'area-a'], [0.2, 0.1, 'area-a']].forEach(function (r) {
      api.el('ellipse', { cx: X(LUMP), cy: CY, rx: r[0] * S, ry: r[1] * S, class: r[2] }, g);
    });
    api.el('ellipse', { cx: X(LUMP), cy: CY, rx: 0.62 * S, ry: 0.3 * S, class: 'curve-a' }, g);
    var arc = api.P(s, 'M0 0', 'brk'), dot = api.el('circle', { r: 4.5, class: 'dot dot-a' }, s);
    var RX = 400;
    var r0 = M(api, s, RX, 56, '', 'md hl'), r1 = M(api, s, RX, 100, ''), r2 = M(api, s, RX, 134, '');
    api.T(s, RX, 182, '灰：轉之前', 'lab'); api.T(s, RX, 202, '橘：轉過去之後', 'lab');
    api.T(s, RX, 222, '形狀不變，只是轉過去', 'lab');
    return { node: s, set: function (st) {
      var a = lerpEv(st, 'a', 60), aE = evA(st);
      api.set(g, 'transform', 'rotate(' + (-a).toFixed(2) + ' ' + CX + ' ' + CY + ')');
      var pts = []; for (var j = 0; j <= 30; j++) { var q = a * DEG * j / 30; pts.push([X(LUMP * Math.cos(q)), Y(LUMP * Math.sin(q))]); }
      api.set(arc, 'd', line(pts));
      api.set(dot, 'cx', X(LUMP * Math.cos(a * DEG)).toFixed(1)); api.set(dot, 'cy', Y(LUMP * Math.sin(a * DEG)).toFixed(1));
      api.txt(r0, '轉 ' + aE + '°');
      api.txt(r1, '⟨x⟩：' + fix(LUMP, 2) + ' → ' + fix(LUMP * Math.cos(aE * DEG), 2));
      api.txt(r2, '⟨y⟩：' + fix(0, 2) + ' → ' + fix(LUMP * Math.sin(aE * DEG), 2));
    } };
  } };

  // every point takes the straight step ε(−y, x); the point (1, 0) leaves its circle only at order ε²
  var epsFig = { title: 'Fig · 小角度：每一點沿切線走一步', trace: 'eps', make: function (api) {
    var s = api.svg('eps', W, H), CX = 170, CY = 135, S = 62;
    function X(x) { return CX + x * S; }
    function Y(y) { return CY - y * S; }
    api.P(s, 'M' + X(-1.9) + ' ' + CY + 'H' + X(2.1), 'axis'); api.P(s, 'M' + CX + ' ' + Y(-1.9) + 'V' + Y(1.95), 'axis');
    [1, 1.7].forEach(function (r) { api.el('circle', { cx: CX, cy: CY, r: r * S, class: 'guide' }, s); });
    var pts = [];
    [1, 1.7].forEach(function (r) { for (var j = 0; j < 8; j++) { var q = j * Math.PI / 4 + (r > 1 ? Math.PI / 8 : 0); pts.push([r * Math.cos(q), r * Math.sin(q)]); } });
    var arrows = pts.map(function (p, i) {
      api.el('circle', { cx: X(p[0]), cy: Y(p[1]), r: 2.6, class: 'dot' + (i === 0 ? ' dot-a' : ' dot-z') }, s);
      return api.P(s, 'M0 0', i === 0 ? 'curve-a' : 'curve thin');
    });
    var tip = api.el('circle', { r: 3.4, class: 'dot dot-a' }, s);
    var RX = 400;
    var r0 = M(api, s, RX, 56, '', 'md hl'), r1 = M(api, s, RX, 100, ''), r2 = M(api, s, RX, 134, '');
    api.T(s, RX, 182, '每一點走 ε(−y, x)', 'lab'); api.T(s, RX, 202, '橘：點 (1, 0) 的一步', 'lab');
    api.T(s, RX, 222, '離圓的距離是二次項', 'lab');
    return { node: s, set: function (st) {
      var e = lerpEv(st, 'e', 0.3), eE = evE(st);
      pts.forEach(function (p, i) {
        var q = [p[0] - e * p[1], p[1] + e * p[0]];
        api.set(arrows[i], 'd', 'M' + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1) + 'L' + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1));
      });
      api.set(tip, 'cx', X(1).toFixed(1)); api.set(tip, 'cy', Y(e).toFixed(1));
      api.txt(r0, 'ε = ' + fix(eE, 3));
      api.txt(r1, '離圓 ' + fix(Math.sqrt(1 + eE * eE) - 1, 3));
      api.txt(r2, 'ε²/2 = ' + fix(eE * eE / 2, 3));
    } };
  } };

  // the real part of e^{iℓφ} drawn outward from a ring; the two ends at φ = 0 and 2π meet only for whole ℓ
  var ringFig = { title: 'Fig · 繞一圈，波接不接得回來', trace: 'ell', make: function (api) {
    var s = api.svg('ring', W, H), CX = 170, CY = 135, R0 = 72, AMP = 30;
    api.el('circle', { cx: CX, cy: CY, r: R0, class: 'guide' }, s);
    api.P(s, 'M' + (CX + R0 - AMP - 8) + ' ' + CY + 'H' + (CX + R0 + AMP + 12), 'guide');
    var cv = api.P(s, 'M0 0', 'curve-a'), gap = api.P(s, 'M0 0', 'brk');
    var d0 = api.el('circle', { r: 4.5, class: 'dot dot-z' }, s), d1 = api.el('circle', { r: 4.5, class: 'dot dot-a' }, s);
    api.T(s, CX + R0 + AMP + 16, CY - 8, 'φ = 0', 'lab'); api.T(s, CX + R0 + AMP + 16, CY + 14, '和 2π', 'lab');
    var RX = 400;
    var r0 = M(api, s, RX, 56, '', 'md hl'), r1 = M(api, s, RX, 100, ''), r2 = api.T(s, RX, 134, '', 'lab');
    api.T(s, RX, 182, '實部往外畫', 'lab'); api.T(s, RX, 202, '灰點：φ = 0 的一端', 'lab'); api.T(s, RX, 222, '橘點：繞一圈回來的一端', 'lab');
    function P(phi, l) { var r = R0 + AMP * Math.cos(l * phi); return [CX + r * Math.cos(phi), CY - r * Math.sin(phi)]; }
    return { node: s, set: function (st) {
      var l = lerpEv(st, 'l', 0.5), lE = evL(st), pts = [];
      for (var j = 0; j <= 240; j++) pts.push(P(TAU * j / 240, l));
      api.set(cv, 'd', line(pts));
      var a = P(0, l), b = P(TAU - 1e-9, l);
      api.set(d0, 'cx', a[0].toFixed(1)); api.set(d0, 'cy', a[1].toFixed(1));
      api.set(d1, 'cx', b[0].toFixed(1)); api.set(d1, 'cy', b[1].toFixed(1));
      api.set(gap, 'd', 'M' + a[0].toFixed(1) + ' ' + (a[1] + 0.01).toFixed(2) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1));
      api.txt(r0, '本徵值 ' + fix(lE, 1) + ' ħ');
      api.txt(r1, '|ψ(2π) − ψ(0)| = ' + fix(gapOf(lE), 2));
      api.txt(r2, gapOf(lE) < 1e-9 ? '接上了：整數' : '沒接上');
    } };
  } };

  // exposed for the build-time check (node) and the console; not used by the page
  window.__rot2d = { A: A, B: B, C: C, lhs: lhs, rhs: rhs, bdI: bdI, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { turn: turn, eps: eps, ell: ell },
    figs: { turn: turnFig, eps: epsFig, ring: ringFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
