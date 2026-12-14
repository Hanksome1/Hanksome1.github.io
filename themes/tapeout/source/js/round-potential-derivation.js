/* /lab/round-potential-derivation/ — Shankar §12.3 (rotationally invariant problems in two dimensions), one equation at a
   time (engine: mathwalk.js): H in polar coordinates, [H, L_z] = 0, Ψ = R(ρ)e^{imφ}e^{−iEt/ħ}, the radial equation and
   the centrifugal wall m²ħ²/2μρ², R ~ ρ^{|m|}, the round box J_m(ka) = 0, and the IBM quantum corral.
   Every number on the stage is computed here at load, with ħ = μ = a = 1 (energies in ħ²/2μa²): J_m(x) from the integral
   (1/π)∫₀^π cos(mτ − x sin τ) dτ by Simpson's rule, zeros by bisection; the corral has a = 71.3 Å, m* = 0.38 mₑ,
   ħ²/2mₑ = 3.81 eV·Å², and E_F = 440 meV above the bottom of the surface band. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  var TAU = 2 * Math.PI;

  // ---------- Bessel functions ----------
  function J(m, x) {
    var N = 120, s = 0;
    for (var i = 0; i <= N; i++) { var t = Math.PI * i / N, w = (i === 0 || i === N) ? 1 : (i % 2 ? 4 : 2); s += w * Math.cos(m * t - x * Math.sin(t)); }
    return s / (3 * N);
  }
  function zeros(m, n) {
    var z = [], x = 0.02, f = J(m, x);
    while (z.length < n) {
      var x2 = x + 0.05, f2 = J(m, x2);
      if (f * f2 < 0) { var a = x, b = x2; for (var k = 0; k < 40; k++) { var c = (a + b) / 2; if (J(m, a) * J(m, c) <= 0) b = c; else a = c; } z.push((a + b) / 2); }
      x = x2; f = f2;
    }
    return z;
  }
  var Z = [0, 1, 2, 3, 4].map(function (m) { return zeros(m, 5); });

  // ---------- the worked examples ----------
  var HE = 3.80998, MSTAR = 0.38, AC = 71.3, EF = 440;    // eV·Å², mₑ, Å, meV
  var UNIT = HE / MSTAR / (AC * AC) * 1000;                // ħ²/2m*a² in meV
  var KA_EF = Math.sqrt(EF / UNIT);
  var A = { m: 0, ka: Z[0][0] }, B = { m: 3, ka: Z[3][0] }, C = { m: 0, ka: Z[0][4] };
  [A, B, C].forEach(function (e) { e.E = e.ka * e.ka; e.meV = UNIT * e.E; });
  var SPACING = TAU * AC / 48, LAMBDA = TAU * AC / C.ka;

  // ---------- the blackboard ----------
  var columns = [
    { name: 'A：m = 0', values: { 3: 'm = 0', 4: '0', 5: '沒有牆', 6: '中心最亮', 7: 'ka = ' + fix(A.ka, 3), 8: 'E = ' + fix(A.E, 2), 9: fix(A.meV, 1) + ' meV' } },
    { name: 'B：m = 3', values: { 3: 'm = 3', 4: '−9', 5: '牆 9/ρ²', 6: 'ρ³：中心暗', 7: 'ka = ' + fix(B.ka, 3), 8: 'E = ' + fix(B.E, 1), 9: fix(B.meV, 1) + ' meV' } },
    { name: 'C：量子圍欄', values: { 3: 'm = 0', 4: '0', 5: '沒有牆', 6: '中心最亮', 7: 'ka = ' + fix(C.ka, 2), 8: 'E = ' + fix(C.E, 1), 9: fix(C.meV, 1) + ' ≈ ' + EF + ' meV' }, mark: [9] }
  ];

  // ---------- traces ----------
  var ph = [], mm = [], k;
  for (k = 0; k <= 24; k++) ph.push({ vars: { th: k * TAU / 24 } });
  for (k = 0; k <= 4; k++) mm.push({ vars: { m: k } });

  // radial curves for the wall figure: ρR² on a grid, normalised, for m = 0 … 4 (lowest state)
  var NR = 160, RHO = [], PROB = [], PEAK = [];
  for (k = 0; k <= NR; k++) RHO.push(k / NR);
  [0, 1, 2, 3, 4].forEach(function (m) {
    var z = Z[m][0], p = RHO.map(function (r) { var v = J(m, z * r); return r * v * v; });
    var mx = Math.max.apply(null, p), im = p.indexOf(mx);
    PROB.push(p.map(function (v) { return v / mx; })); PEAK.push(RHO[im]);
  });

  // ---------- chapters and steps ----------
  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'sym', n: '01', name: '轉動對稱', rows: [1, 3] },
    { id: 'rad', n: '02', name: '徑向方程', rows: [4, 5] },
    { id: 'wall', n: '03', name: '離心牆', rows: [6, 6] },
    { id: 'box', n: '04', name: '圓盒子', rows: [7, 9] },
    { id: 'run', n: '05', name: '代入三個例子', rows: [3, 9], bracket: false },
    { id: 'end', n: '06', name: '回顧' }
  ];
  function evTh(st) { return st.ev ? st.ev.vars.th : Math.PI; }
  function evM(st) { return st.ev ? st.ev.vars.m : 3; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 9] }, h: 1.5 },
    { id: 'T', ch: 'sym', eq: 'T', hot: ['ang'], notes: [['ang', '#n-ang', 'hot'], ['V', '#n-V']], h: 1.3 },
    { id: 'comm', ch: 'sym', eq: 'comm', from: 'T', say: '#s-comm', hot: ['c'], notes: [['c', '#n-c', 'hot']], h: 1.3 },
    { id: 'sep', ch: 'sym', eq: 'sep', from: 'comm', say: '#s-sep', hot: ['m'],
      notes: [['m', 'B：m = 3', 'hot'], ['t', function (st) { return '相位 ' + fix(evTh(st) / Math.PI, 2) + 'π'; }]],
      fig: 'spin', scrub: { trace: 'ph' }, h: 2.6 },
    { id: 'rad', ch: 'rad', eq: 'rad', from: 'sep', say: '#s-rad', hot: ['m2'],
      notes: [['m2', '#n-m2', 'hot'], ['m2', 'B：−9/ρ²']], h: 1.3 },
    { id: 'veff', ch: 'rad', eq: 'veff', from: 'rad', say: '#s-veff', hot: ['w'],
      notes: [['w', '#n-wall', 'hot'], ['w', function (st) { var m = evM(st); return '|m| = ' + m + '：E = ' + fix(Z[m][0] * Z[m][0], 1); }]],
      fig: 'wall', scrub: { trace: 'mm' }, h: 2.6 },
    { id: 'near', ch: 'wall', eq: 'near', from: 'veff', say: '#s-near', hot: ['p'],
      notes: [['p', '#n-pow', 'hot']], fig: 'wall', figEvent: 3, h: 1.4 },
    { id: 'box', ch: 'box', eq: 'box', from: 'rad', say: '#s-box', hot: ['z'],
      notes: [['J', '#n-J'], ['z', 'A：' + fix(A.ka, 3) + '　B：' + fix(B.ka, 3), 'hot']], fig: 'bessel', h: 1.4 },
    { id: 'unit', ch: 'box', eq: 'unit', from: 'box', say: '#s-unit', hot: ['u'],
      notes: [['u', '#n-mstar', 'hot'], ['u', '#n-he']], fig: 'corral', h: 1.3 },
    { id: 'EF', ch: 'box', eq: 'EF', from: 'unit', say: '#s-EF', hot: ['k'],
      notes: [['k', '第 5 個零點：' + fix(C.meV, 1) + ' meV', 'hot']], fig: 'corral', h: 1.4 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [3, 9] }, h: 3 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 9] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  function line(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); }
  function lerpEv(st, key, d) { if (!st.ev) return d; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }
  function annulus(cx, cy, r0, r1) {
    return 'M' + (cx + r1) + ' ' + cy + 'A' + r1 + ' ' + r1 + ' 0 1 0 ' + (cx - r1) + ' ' + cy + 'A' + r1 + ' ' + r1 + ' 0 1 0 ' + (cx + r1) + ' ' + cy +
      'M' + (cx + r0) + ' ' + cy + 'A' + r0 + ' ' + r0 + ' 0 1 1 ' + (cx - r0) + ' ' + cy + 'A' + r0 + ' ' + r0 + ' 0 1 1 ' + (cx + r0) + ' ' + cy + 'Z';
  }
  function sector(cx, cy, r0, r1, a0, a1) {
    function p(r, a) { return (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy - r * Math.sin(a)).toFixed(2); }
    return 'M' + p(r0, a0) + 'L' + p(r1, a0) + 'A' + r1 + ' ' + r1 + ' 0 0 0 ' + p(r1, a1) + 'L' + p(r0, a1) + 'A' + r0 + ' ' + r0 + ' 0 0 1 ' + p(r0, a0) + 'Z';
  }

  // B (m = 3): the density |Ψ|² stays still, the real part R cos(3φ − Et/ħ) turns by Et/3ħ
  var spinFig = { title: 'Fig · 密度不動，實部在轉', trace: 'ph', make: function (api) {
    var s = api.svg('spin', W, H), R = 96, CY = 135, CL = 112, CR = 335, NRB = 18, NPB = 72;
    var RB = []; for (var i = 0; i < NRB; i++) { var r = (i + 0.5) / NRB; RB.push(J(B.m, B.ka * r)); }
    var mx = Math.max.apply(null, RB.map(Math.abs));
    RB.forEach(function (v, i) { var o = Math.abs(v) / mx; var p = api.P(s, annulus(CL, CY, R * i / NRB, R * (i + 1) / NRB + 0.3), 'shade-a'); api.set(p, 'fill-opacity', (0.04 + 0.7 * o * o).toFixed(2)); });
    api.el('circle', { cx: CL, cy: CY, r: R, class: 'curve thin' }, s);
    var g = api.el('g', {}, s);
    for (i = 0; i < NRB; i++) for (var j = 0; j < NPB; j++) {
      var a0 = TAU * j / NPB, a1 = TAU * (j + 1) / NPB, v = RB[i] / mx * Math.cos(B.m * (a0 + a1) / 2);
      if (Math.abs(v) < 0.04) continue;
      var q = api.P(g, sector(CR, CY, R * i / NRB, R * (i + 1) / NRB, a0, a1 + 0.004), v > 0 ? 'shade-a' : 'shade-b');
      api.set(q, 'fill-opacity', (0.06 + 0.7 * Math.abs(v)).toFixed(2));
    }
    api.el('circle', { cx: CR, cy: CY, r: R, class: 'curve thin' }, s);
    var mark = api.P(s, 'M0 0', 'brk');
    api.T(s, CL, 20, '量得到的：|Ψ|²', 'lab', 'middle'); api.T(s, CR, 20, '波本身：實部', 'lab', 'middle');
    var RX = 462;
    var r0 = M(api, s, RX, 70, '', 'md hl'), r1 = M(api, s, RX, 110, ''), r2 = api.T(s, RX, 142, '左邊的密度：不動', 'lab');
    api.T(s, RX, 196, '橘：實部正', 'lab'); api.T(s, RX, 216, '藍：實部負', 'lab'); api.T(s, RX, 236, '深淺跟著 |Ψ|', 'lab');
    return { node: s, set: function (st) {
      var th = lerpEv(st, 'th', Math.PI), thE = evTh(st), rot = th / B.m;
      api.set(g, 'transform', 'rotate(' + (-rot * 180 / Math.PI).toFixed(2) + ' ' + CR + ' ' + CY + ')');
      var ex = CR + (R + 6) * Math.cos(rot), ey = CY - (R + 6) * Math.sin(rot);
      api.set(mark, 'd', 'M' + (CR + R * 0.25 * Math.cos(rot)).toFixed(1) + ' ' + (CY - R * 0.25 * Math.sin(rot)).toFixed(1) + 'L' + ex.toFixed(1) + ' ' + ey.toFixed(1));
      api.txt(r0, '相位 ' + fix(thE / Math.PI, 2) + 'π');
      api.txt(r1, '瓣轉了 ' + fix(thE / B.m * 180 / Math.PI, 0) + '°');
      r2.textContent = '左邊的密度：不動';
    } };
  } };

  // the centrifugal wall m²/ρ², the lowest energy z², and the radial probability ρR² sitting on that energy
  var wallFig = { title: 'Fig · 離心牆把機率往外推', trace: 'mm', make: function (api) {
    var s = api.svg('wall', W, H), X0 = 54, X1 = 404, Y0 = 236, YT = 20, EMAX = 70;
    function X(r) { return X0 + r * (X1 - X0); }
    function Y(e) { return Y0 - Math.min(e, EMAX) / EMAX * (Y0 - YT); }
    api.P(s, 'M' + X0 + ' ' + Y0 + 'H' + X1, 'axis'); api.P(s, 'M' + X0 + ' ' + Y0 + 'V' + YT, 'axis');
    api.P(s, 'M' + X1 + ' ' + Y0 + 'V' + YT, 'curve');
    [0, 0.5, 1].forEach(function (r) { api.T(s, X(r), Y0 + 18, fix(r, 1), 'lab', 'middle'); });
    api.T(s, X1 + 6, Y0 + 4, 'ρ/a', 'lab');
    [20, 40, 60].forEach(function (e) { api.T(s, X0 - 6, Y(e) + 4, String(e), 'lab', 'end'); api.P(s, 'M' + X0 + ' ' + Y(e) + 'H' + X1, 'guide'); });
    var cc = api.el('clipPath', { id: 'wall-clip' }, s.firstChild); api.R(cc, X0, YT, X1 - X0, Y0 - YT);
    var g = api.el('g', { 'clip-path': 'url(#wall-clip)' }, s);
    var wall = api.P(g, 'M0 0', 'curve'), eline = api.P(g, 'M0 0', 'guide'), ar = api.P(g, 'M0 0', 'area-a'), cv = api.P(g, 'M0 0', 'curve-a');
    var pk = api.el('circle', { r: 4, class: 'dot dot-a' }, s);
    var RX = 430;
    var r0 = M(api, s, RX, 56, '', 'md hl'), r1 = M(api, s, RX, 96, ''), r2 = M(api, s, RX, 130, '');
    api.T(s, RX, 182, '黑：有效位能', 'lab'); api.T(s, RX, 202, '橘：徑向機率 ρR²', 'lab'); api.T(s, RX, 222, '畫在它的能量上', 'lab');
    return { node: s, set: function (st) {
      var m = lerpEv(st, 'm', 3), lo = Math.min(4, Math.floor(m)), hi = Math.min(4, lo + 1), f = m - lo, mE = evM(st);
      var e = (1 - f) * Z[lo][0] * Z[lo][0] + f * Z[hi][0] * Z[hi][0], m2 = m * m;
      var w = []; for (var i = 1; i <= 200; i++) { var r = i / 200; w.push([X(r), Y0 - m2 / (r * r) / EMAX * (Y0 - YT)]); }
      api.set(wall, 'd', m2 < 1e-6 ? 'M' + X0 + ' ' + Y0 + 'H' + X1 : line(w));
      api.set(eline, 'd', 'M' + X0 + ' ' + Y(e).toFixed(1) + 'H' + X1);
      var p = RHO.map(function (r, i) { return [X(r), Y(e) - ((1 - f) * PROB[lo][i] + f * PROB[hi][i]) * 46]; });
      var d = line(p); api.set(cv, 'd', d); api.set(ar, 'd', d + 'L' + X1 + ' ' + Y(e).toFixed(1) + 'L' + X0 + ' ' + Y(e).toFixed(1) + 'Z');
      var pr = (1 - f) * PEAK[lo] + f * PEAK[hi];
      api.set(pk, 'cx', X(pr).toFixed(1)); api.set(pk, 'cy', (Y(e) - 46).toFixed(1));
      api.txt(r0, '|m| = ' + mE);
      api.txt(r1, 'E = ' + fix(Z[mE][0] * Z[mE][0], 1));
      api.txt(r2, '最可能半徑 ' + fix(PEAK[mE], 2));
    } };
  } };

  // J₀ and J₃ with their zeros: the wall at ρ = a needs ka on a zero
  var besselFig = { title: 'Fig · 牆上要是零點', make: function (api) {
    var s = api.svg('bessel', W, H), X0 = 40, X1 = 420, YM = 130, SY = 110, XM = 16;
    function X(x) { return X0 + x / XM * (X1 - X0); }
    function Y(v) { return YM - v * SY; }
    api.P(s, 'M' + X0 + ' ' + YM + 'H' + X1, 'axis');
    [0, 4, 8, 12, 16].forEach(function (x) { api.T(s, X(x), YM + 120, String(x), 'lab', 'middle'); api.P(s, 'M' + X(x) + ' ' + (YM + 104) + 'v4', 'axis'); });
    api.P(s, 'M' + X0 + ' ' + (YM + 104) + 'H' + X1, 'axis'); api.T(s, X1 + 6, YM + 108, 'ka', 'lab');
    [[0, 'curve-a'], [3, 'curve-b']].forEach(function (q) {
      var pts = []; for (var i = 0; i <= 320; i++) { var x = XM * i / 320; pts.push([X(x), Y(J(q[0], x))]); }
      api.P(s, line(pts), q[1]);
    });
    Z[0].forEach(function (z, i) { api.el('circle', { cx: X(z), cy: YM, r: i === 0 || i === 4 ? 4.5 : 3, class: 'dot dot-a' }, s); });
    Z[3].forEach(function (z, i) { if (z < XM) api.el('circle', { cx: X(z), cy: YM, r: i === 0 ? 4.5 : 3, class: 'dot dot-b' }, s); });
    M(api, s, X(A.ka), YM - 14, fix(A.ka, 3), 'sm hl', 'middle');
    M(api, s, X(B.ka), YM + 26, fix(B.ka, 3), 'sm c2', 'middle');
    M(api, s, X(C.ka), YM - 14, fix(C.ka, 2), 'sm hl', 'middle');
    var RX = 446;
    M(api, s, RX, 60, 'm = 0', 'md hl'); M(api, s, RX, 96, 'm = 3', 'md c2');
    api.T(s, RX, 150, '點：零點', 'lab'); api.T(s, RX, 170, '第 n 個零點，n 圈', 'lab'); api.T(s, RX, 190, 'E = (ka)²', 'lab');
    return { node: s, set: function () {} };
  } };

  // the corral at E_F: density of J₀(kρ) with ka = 14.93 inside 48 atoms
  var corralFig = { title: 'Fig · 量子圍欄：費米能量那個態', make: function (api) {
    var s = api.svg('corral', W, H), CX = 150, CY = 135, R = 108, NB = 110;
    var vals = []; for (var i = 0; i < NB; i++) vals.push(Math.abs(J(0, C.ka * (i + 0.5) / NB)));
    for (i = 0; i < NB; i++) { var p = api.P(s, annulus(CX, CY, R * i / NB, R * (i + 1) / NB + 0.3), 'shade-a'); api.set(p, 'fill-opacity', (0.03 + 0.75 * vals[i]).toFixed(2)); }
    for (i = 0; i < 48; i++) { var a = TAU * i / 48; api.el('circle', { cx: (CX + (R + 6) * Math.cos(a)).toFixed(1), cy: (CY - (R + 6) * Math.sin(a)).toFixed(1), r: 3.2, class: 'dot dot-z' }, s); }
    var RX = 300;
    M(api, s, RX, 44, 'ka = ' + fix(C.ka, 2), 'md hl'); M(api, s, RX, 78, 'm = 0，5 圈');
    M(api, s, RX, 108, 'E = ' + fix(C.meV, 1) + ' meV');
    M(api, s, RX, 150, '原子間距 ' + fix(SPACING, 1) + ' Å', 'sm'); M(api, s, RX, 176, '電子波長 ' + fix(LAMBDA, 1) + ' Å', 'sm');
    api.T(s, RX, 214, '灰點：48 個鐵原子，半徑 71.3 Å', 'lab'); api.T(s, RX, 234, '理想的硬牆圓盒子；深淺跟著 |ψ|', 'lab');
    return { node: s, set: function () {} };
  } };

  // exposed for the build-time check (node) and the console; not used by the page
  window.__round = { Z: Z, A: A, B: B, C: C, UNIT: UNIT, KA_EF: KA_EF, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { ph: ph, mm: mm },
    figs: { spin: spinFig, wall: wallFig, bessel: besselFig, corral: corralFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
