/* /lab/spherical-harmonics-derivation/ — Shankar §12.5–12.6, one equation at a time (engine: mathwalk.js):
   L_z(x + iy) = ħ(x + iy), the ℓ = 1 harmonics and Y_ℓm, T = T_r + L²/2μr², the radial equation with its centrifugal
   wall, the 2ℓ + 1 degeneracy, the rigid rotor and the CO comb, and p_r in curved coordinates.
   Every number on the stage is computed here at load: A is ¹²C¹⁶O and B ¹³C¹⁶O (B fixed by the measured 115.2712 GHz
   line, the same bond length for both), C the hydrogen ground state e^{−r} with ħ = μ = 1 and r in Bohr radii. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }

  // ---------- constants and the worked examples ----------
  var h = 6.62607015e-34, kB = 1.380649e-23, u = 1.66053906660e-27;
  var mC12 = 12, mC13 = 13.00335484, mO16 = 15.99491462;
  var NU01 = 115.2712018e9, MEAS12 = [115.2712, 230.5380, 345.7960], MEAS13 = 110.2014;
  function mu(a, b) { return a * b / (a + b); }
  var A = { mu: mu(mC12, mO16) }, B = { mu: mu(mC13, mO16) };
  A.B = NU01 / 2;                                                       // Hz
  A.I = h / (8 * Math.PI * Math.PI * A.B);
  A.r0 = Math.sqrt(A.I / (A.mu * u)) * 1e10;                            // Å
  B.B = A.B * A.mu / B.mu; B.r0 = A.r0;
  [A, B].forEach(function (e) {
    e.Bg = e.B / 1e9;
    e.lines = [0, 1, 2].map(function (l) { return 2 * e.Bg * (l + 1); });
  });
  var TK = h * A.B / kB;                                                // hB/k in kelvin
  var shrink = 1 - B.B / A.B;
  // C: ψ = e^{−r}; ∫ r²ψψ′ dr, ∫ r²ψ² dr and ∫ r ψ² dr by Simpson on [0, 30]
  function simpson(f, a, b, n) { var hh = (b - a) / n, s = f(a) + f(b); for (var i = 1; i < n; i++) s += f(a + i * hh) * (i % 2 ? 4 : 2); return s * hh / 3; }
  var C = {
    num: simpson(function (r) { return -r * r * Math.exp(-2 * r); }, 0, 30, 600),
    den: simpson(function (r) { return r * r * Math.exp(-2 * r); }, 0, 30, 600),
    inv: simpson(function (r) { return r * Math.exp(-2 * r); }, 0, 30, 600)
  };
  C.bad = -C.num / C.den;              // ⟨−i∂r⟩ = −i × (num/den) = +i × this … stored as the coefficient of iħ
  C.fix = -C.inv / C.den;              // the extra −iħ⟨1/r⟩, as the coefficient of iħ

  // ---------- the blackboard ----------
  var columns = [
    { name: 'A：¹²CO', values: { 5: '鍵長 ' + fix(A.r0, 3) + ' Å', 7: 'ℓ = 1：' + fix(A.lines[0], 2) + ' GHz',
        8: A.lines.map(function (v) { return fix(v, 2); }).join('、'), 9: fix(A.Bg, 2) + ' GHz' } },
    { name: 'B：¹³CO', values: { 5: '鍵長 ' + fix(B.r0, 3) + ' Å', 7: 'ℓ = 1：' + fix(B.lines[0], 2) + ' GHz',
        8: B.lines.map(function (v) { return fix(v, 2); }).join('、'), 9: fix(B.Bg, 2) + ' GHz' } },
    { name: 'C：氫的基態', values: { 5: 'ℓ = 0，R = 2 exp(−r)', 6: 'ℓ = 0：沒有牆',
        10: '只用 ∂r：' + (C.bad > 0 ? '+' : '−') + fix(Math.abs(C.bad), 2) + ' iħ', 11: fix(C.bad, 0) + ' + (' + fix(C.fix, 0) + ') = 0' }, mark: [10] }
  ];

  // ---------- spherical harmonics (real part), by recursion ----------
  function Plm(l, m, x) {           // associated Legendre, Condon–Shortley phase dropped (only the shape is drawn)
    var pmm = 1, s = Math.sqrt(Math.max(0, 1 - x * x)), i;
    for (i = 1; i <= m; i++) pmm *= (2 * i - 1) * s;
    if (l === m) return pmm;
    var pm1 = x * (2 * m + 1) * pmm; if (l === m + 1) return pm1;
    var pll = 0; for (var ll = m + 2; ll <= l; ll++) { pll = (x * (2 * ll - 1) * pm1 - (ll + m - 1) * pmm) / (ll - m); pmm = pm1; pm1 = pll; }
    return pll;
  }
  var LM = [[0, 0], [1, 0], [1, 1], [2, 0], [2, 1], [2, 2], [3, 0], [3, 2]];
  var harm = LM.map(function (p) { return { vars: { l: p[0], m: p[1] } }; });
  var walls = [0, 1, 2, 3].map(function (l) { return { vars: { l: l } }; });
  var temps = [5, 10, 20, 40, 60].map(function (T) { return { vars: { T: T } }; });

  // ---------- chapters and steps ----------
  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'xyz', n: '01', name: '最簡單的函數', rows: [1, 2] },
    { id: 'ylm', n: '02', name: '球諧函數', rows: [3, 3] },
    { id: 'rad', n: '03', name: '徑向方程', rows: [4, 6] },
    { id: 'rot', n: '04', name: '剛性轉子', rows: [7, 9] },
    { id: 'curv', n: '05', name: '曲線座標', rows: [10, 11] },
    { id: 'run', n: '06', name: '代入三個例子', rows: [5, 11], bracket: false },
    { id: 'end', n: '07', name: '回顧' }
  ];
  function evL(st) { return st.ev ? st.ev.vars.l : 1; }
  function peak(T) { var best = 0, bv = -1; for (var l = 0; l < 30; l++) { var p = (2 * l + 1) * Math.exp(-l * (l + 1) * TK / T); if (p > bv) { bv = p; best = l; } } return best; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 11] }, h: 1.5 },
    { id: 'xy', ch: 'xyz', eq: 'xy', hot: ['r'], notes: [['r', '#n-xy', 'hot']], h: 1.3 },
    { id: 'Y1', ch: 'xyz', eq: 'Y1', from: 'xy', say: '#s-Y1', hot: ['a'], hot2: ['b'],
      notes: [['a', '跟著 e^(±iφ) 繞 z 軸', 'hot'], ['b', '#n-z', 'hot2']], fig: 'sphere', figEvent: 1, h: 1.4 },
    { id: 'Ylm', ch: 'ylm', eq: 'Ylm', from: 'Y1', say: '#s-Ylm', hot: ['e'], hot2: ['P'],
      notes: [['e', '#n-phi', 'hot'], ['P', '#n-P', 'hot2']], fig: 'sphere', scrub: { trace: 'harm' }, h: 2.8 },
    { id: 'T', ch: 'rad', eq: 'T', from: 'Ylm', say: '#s-T', hot: ['ang'], notes: [['ang', '#n-L2', 'hot']], h: 1.4 },
    { id: 'sep', ch: 'rad', eq: 'sep', from: 'T', say: '#s-sep', hot: ['R'], hot2: ['Y'],
      notes: [['R', '只跟 r 有關', 'hot'], ['Y', '上一頁的梯子', 'hot2']], h: 1.3 },
    { id: 'rad', ch: 'rad', eq: 'rad', from: 'sep', say: '#s-rad', hot: ['w'],
      notes: [['w', '#n-wall', 'hot'], ['w', function (st) { var l = evL(st); return l === 0 ? 'ℓ = 0：沒有牆' : 'ℓ = ' + l + '：井底在 r = ' + l * (l + 1); }]],
      fig: 'veff', scrub: { trace: 'walls' }, h: 2.6 },
    { id: 'deg', ch: 'rad', eq: 'deg', from: 'rad', say: '#s-deg', hot: ['d'], notes: [['d', '#n-deg', 'hot']], h: 1.3 },
    { id: 'rot', ch: 'rot', eq: 'rot', from: 'deg', say: '#s-rot', hot: ['I'], hot2: ['E'],
      notes: [['I', '#n-I', 'hot'], ['E', 'A：ℓ = 1 在 ' + fix(A.lines[0], 2) + ' GHz', 'hot2']], fig: 'levels', h: 1.4 },
    { id: 'line', ch: 'rot', eq: 'line', from: 'rot', say: '#s-line', hot: ['n'],
      notes: [['n', '等間距：一把梳子', 'hot'], ['B', '#n-B']], fig: 'comb', scrub: { trace: 'temps' }, h: 2.6 },
    { id: 'pr0', ch: 'curv', eq: 'pr0', from: 'line', say: '#s-pr0', hot: ['bad'], notes: [['bad', '#n-bad', 'hot']],
      fig: 'integ', figMode: 'bad', h: 1.4 },
    { id: 'g', ch: 'curv', eq: 'g', from: 'pr0', say: '#s-g', hot: ['g'], hot2: ['A'],
      notes: [['g', '#n-g', 'hot'], ['A', '厄米性要的修正', 'hot2']], h: 1.4 },
    { id: 'pr', ch: 'curv', eq: 'pr', from: 'g', say: '#s-pr', hot: ['r'], notes: [['r', '#n-pr', 'hot']],
      fig: 'integ', figMode: 'good', h: 1.4 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [5, 11] }, h: 3 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 11] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  function lerpEv(st, key, dflt) { if (!st.ev) return dflt; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }

  // the sphere, painted by the sign of Re Y_ℓm (accent +, blue −), opacity = |Re Y| / max
  var sphereFig = { title: 'Fig · 球面上的正負', trace: 'harm', make: function (api) {
    var s = api.svg('sphere', W, H), CX = 180, CY = 135, RR = 112, NT = 18, NP = 36;
    var el = 22 * Math.PI / 180, az = -35 * Math.PI / 180;
    var vv = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
    var uu = [-Math.sin(az), Math.cos(az), 0], ww = [-Math.sin(el) * Math.cos(az), -Math.sin(el) * Math.sin(az), Math.cos(el)];
    function pt(th, ph) { var p = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
      return { x: CX + RR * (p[0] * uu[0] + p[1] * uu[1] + p[2] * uu[2]), y: CY - RR * (p[0] * ww[0] + p[1] * ww[1] + p[2] * ww[2]), d: p[0] * vv[0] + p[1] * vv[1] + p[2] * vv[2] }; }
    var cells = [];
    for (var i = 0; i < NT; i++) for (var j = 0; j < NP; j++) {
      var t0 = Math.PI * i / NT, t1 = Math.PI * (i + 1) / NT, p0 = 2 * Math.PI * j / NP, p1 = 2 * Math.PI * (j + 1) / NP;
      var c = pt((t0 + t1) / 2, (p0 + p1) / 2); if (c.d < 0.02) continue;
      var q = [pt(t0, p0), pt(t0, p1), pt(t1, p1), pt(t1, p0)];
      var d = 'M' + q.map(function (o) { return o.x.toFixed(1) + ' ' + o.y.toFixed(1); }).join('L') + 'Z';
      var node = api.P(s, d, 'shade-a');
      cells.push({ node: node, th: (t0 + t1) / 2, ph: (p0 + p1) / 2 });
    }
    // values of each state at each cell, normalised by its max
    var vals = LM.map(function (p) {
      var v = cells.map(function (c) { return Plm(p[0], p[1], Math.cos(c.th)) * Math.cos(p[1] * c.ph); });
      var mx = Math.max.apply(null, v.map(Math.abs)) || 1; return v.map(function (x) { return x / mx; });
    });
    api.el('circle', { cx: CX, cy: CY, r: RR, class: 'curve thin', fill: 'none' }, s);
    var eq = '', pen = false, k; for (k = 0; k <= 72; k++) { var e = pt(Math.PI / 2, 2 * Math.PI * k / 72); if (e.d < 0) { pen = false; continue; } eq += (pen ? 'L' : 'M') + e.x.toFixed(1) + ' ' + e.y.toFixed(1); pen = true; }
    api.P(s, eq, 'guide');
    var np = pt(0, 0); api.P(s, 'M' + CX + ' ' + CY + 'L' + np.x.toFixed(1) + ' ' + (np.y - 18).toFixed(1), 'axis');
    M(api, s, np.x + 6, np.y - 16, 'z', 'sm');
    var RX = 360;
    var r0 = M(api, s, RX, 60, '', 'md hl'), r1 = M(api, s, RX, 98, ''), r2 = M(api, s, RX, 128, '');
    api.T(s, RX, 186, '橘：實部為正', 'lab'); api.T(s, RX, 206, '藍：實部為負', 'lab'); api.T(s, RX, 226, '顏色越深，絕對值越大', 'lab');
    return { node: s, set: function (st) {
      var kE = st.ev ? harm.indexOf(st.ev) : 1, kN = st.next ? harm.indexOf(st.next) : kE, f = st.frac || 0;
      f = Math.max(0, Math.min(1, (f - 0.35) / 0.3));
      cells.forEach(function (c, i) {
        var v = vals[kE][i] * (1 - f) + vals[kN][i] * f;
        api.cls(c.node, 'shade-a', v >= 0); api.cls(c.node, 'shade-b', v < 0);
        api.set(c.node, 'fill-opacity', (0.08 + 0.85 * Math.abs(v)).toFixed(2));
      });
      var l = LM[kE][0], m = LM[kE][1];
      api.txt(r0, 'ℓ = ' + l + '，m = ' + m);
      api.txt(r1, '經線上換號：' + m + ' 條');
      api.txt(r2, '緯線上換號：' + (l - m) + ' 條');
    } };
  } };

  // V_eff = −1/r + ℓ(ℓ+1)/2r²
  var veffFig = { title: 'Fig · 離心牆加上吸引', trace: 'walls', make: function (api) {
    var s = api.svg('veff', W, H), X0 = 50, X1 = 400, Y0 = 20, Y1 = 250, RM = 15, VLO = -0.55, VHI = 0.35;
    function X(r) { return X0 + (X1 - X0) * r / RM; }
    function Y(v) { return Y0 + (Y1 - Y0) * (VHI - Math.max(VLO, Math.min(VHI, v))) / (VHI - VLO); }
    function path(fn) { var d = '', r; for (r = 0.15; r <= RM; r += 0.05) d += (d ? 'L' : 'M') + X(r).toFixed(1) + ' ' + Y(fn(r)).toFixed(1); return d; }
    api.P(s, 'M' + X0 + ' ' + Y(0) + 'H' + X1, 'axis'); api.P(s, 'M' + X0 + ' ' + Y0 + 'V' + Y1, 'axis');
    M(api, s, X1 + 6, Y(0) + 5, 'r', 'sm'); M(api, s, X0 - 8, Y(0) + 5, '0', 'sm', 'end');
    [5, 10, 15].forEach(function (r) { M(api, s, X(r), Y(0) + 18, String(r), 'sm', 'middle'); });
    api.P(s, path(function (r) { return -1 / r; }), 'curve ghost');
    var wall = api.P(s, 'M0 0', 'curve-b'), tot = api.P(s, 'M0 0', 'curve-a'), dot = api.el('circle', { r: 6, class: 'dot dot-a' }, s);
    var RX = 430;
    var r0 = M(api, s, RX, 56, '', 'md hl'), r1 = M(api, s, RX, 94, ''), r2 = M(api, s, RX, 126, '');
    api.T(s, RX, 180, '灰：−1/r', 'lab'); api.T(s, RX, 200, '藍：離心牆', 'lab'); api.T(s, RX, 220, '橘：兩者相加', 'lab');
    return { node: s, set: function (st) {
      var lf = lerpEv(st, 'l', 1), L = lf * (lf + 1), lE = evL(st), LE = lE * (lE + 1);
      api.set(wall, 'd', L > 1e-3 ? path(function (r) { return L / (2 * r * r); }) : 'M0 0');
      api.set(tot, 'd', path(function (r) { return -1 / r + L / (2 * r * r); }));
      if (L > 1e-3) { api.set(dot, 'cx', X(L).toFixed(1)); api.set(dot, 'cy', Y(-1 / (2 * L)).toFixed(1)); api.sop(dot, L <= RM ? 1 : 0); } else api.sop(dot, 0);
      api.txt(r0, 'ℓ = ' + lE);
      api.txt(r1, lE === 0 ? '沒有牆' : '井底 r = ' + LE);
      api.txt(r2, lE === 0 ? '一路掉到中心' : '深 ' + fix(-1 / (2 * LE), 3));
    } };
  } };

  // the rotor levels of ¹²CO: E/h = B ℓ(ℓ+1), 2ℓ + 1 dots each, and the absorption arrows
  var levelsFig = { title: 'Fig · 一氧化碳的轉動能階', make: function (api) {
    var s = api.svg('levels', W, H), X0 = 80, X1 = 300;
    function Y(E) { return 248 - E * 0.19; }
    for (var l = 0; l <= 4; l++) {
      var E = A.Bg * l * (l + 1), y = Y(E);
      api.P(s, 'M' + X0 + ' ' + y.toFixed(1) + 'H' + X1, 'curve');
      M(api, s, X0 - 10, y + 5, 'ℓ = ' + l, 'sm', 'end');
      M(api, s, X1 + 10, y + 5, fix(E, 1), 'sm');
      for (var q = 0; q < 2 * l + 1; q++) api.el('circle', { cx: (X0 + 14 + q * 13).toFixed(1), cy: (y - 7).toFixed(1), r: 3.4, class: 'dot dot-b' }, s);
      if (l < 4) {
        var xa = 200 + l * 22, ya = Y(E) - 2, yb = Y(A.Bg * (l + 1) * (l + 2)) + 4;
        api.P(s, 'M' + xa + ' ' + ya.toFixed(1) + 'V' + yb.toFixed(1), 'curve-a');
        api.P(s, 'M' + (xa - 4) + ' ' + (yb + 7).toFixed(1) + 'L' + xa + ' ' + yb.toFixed(1) + 'L' + (xa + 4) + ' ' + (yb + 7).toFixed(1), 'curve-a');
      }
    }
    api.T(s, X1 + 10, 16, 'E/h (GHz)', 'lab');
    var RX = 420;
    M(api, s, RX, 60, '能階不等距', 'md');
    M(api, s, RX, 96, '躍遷：' + fix(A.lines[0], 0) + '、' + fix(A.lines[1], 0) + '、…', 'hl');
    api.T(s, RX, 170, '藍點：2ℓ + 1 個態', 'lab'); api.T(s, RX, 190, '橘：吸收一個光子', 'lab'); api.T(s, RX, 210, 'ℓ 只升一階', 'lab');
    return { node: s, set: function () {} };
  } };

  // the absorption comb at temperature T: line ℓ → ℓ+1 at 2B(ℓ+1), height = the share of molecules in ℓ
  var combFig = { title: 'Fig · 吸收譜', trace: 'temps', make: function (api) {
    var s = api.svg('comb', W, H), X0 = 40, X1 = 560, BASE = 200, TOP = 50, FMAX = 1250, NL = 10;
    function X(f) { return X0 + (X1 - X0) * f / FMAX; }
    api.P(s, 'M' + X0 + ' ' + BASE + 'H' + X1, 'axis');
    [0, 250, 500, 750, 1000].forEach(function (f) { M(api, s, X(f), BASE + 20, String(f), 'sm', 'middle'); });
    api.T(s, X1, BASE + 40, 'GHz', 'lab', 'end');
    var bars = [];
    for (var l = 0; l < NL; l++) {
      bars.push(api.R(s, X(A.lines[0] * (l + 1)) - 4, BASE, 8, 0, 'sq-a'));
      api.P(s, 'M' + X(2 * B.Bg * (l + 1)).toFixed(1) + ' ' + (BASE + 2) + 'v6', 'curve-b');
    }
    var r0 = M(api, s, X0 + 4, 30, '', 'md'), r1 = M(api, s, X0 + 120, 30, '', 'hl');
    api.T(s, X1, 30, '藍刻度：¹³CO 的位置', 'lab', 'end');
    function pops(T) { var p = [], z = 0, l; for (l = 0; l < 40; l++) { var w = (2 * l + 1) * Math.exp(-l * (l + 1) * TK / T); z += w; if (l < NL) p.push(w); } return p.map(function (w) { return w / z; }); }
    var PMAX = Math.max.apply(null, pops(5));
    return { node: s, set: function (st) {
      var T = lerpEv(st, 'T', 20), TE = st.ev ? st.ev.vars.T : 20, p = pops(T);
      bars.forEach(function (b, l) { var hh = (BASE - TOP) * p[l] / PMAX; api.set(b, 'y', (BASE - hh).toFixed(1)); api.set(b, 'height', hh.toFixed(1)); });
      api.txt(r0, 'T = ' + TE + ' K'); api.txt(r1, '最多的分子在 ℓ = ' + peak(TE));
    } };
  } };

  // C: the integrands of ⟨−iħ∂r⟩ and of the extra −iħ⟨1/r⟩, with r² dr
  var integFig = { title: 'Fig · 氫的基態，兩塊面積', make: function (api) {
    var s = api.svg('integ', W, H), X0 = 50, X1 = 380, RM = 6, Y0 = 135, SC = 520;
    function X(r) { return X0 + (X1 - X0) * r / RM; }
    function path(fn) { var d = 'M' + X0 + ' ' + Y0, r; for (r = 0; r <= RM; r += 0.04) d += 'L' + X(r).toFixed(1) + ' ' + (Y0 - SC * fn(r)).toFixed(1); return d + 'L' + X1 + ' ' + Y0 + 'Z'; }
    var fa = api.P(s, path(function (r) { return -r * r * Math.exp(-2 * r); }), 'area-a');
    var fb = api.P(s, path(function (r) { return r * Math.exp(-2 * r); }), 'area-b');
    api.P(s, 'M' + X0 + ' ' + Y0 + 'H' + (X1 + 10), 'axis'); M(api, s, X1 + 14, Y0 + 5, 'r', 'sm');
    [2, 4, 6].forEach(function (r) { M(api, s, X(r), Y0 + 20, String(r), 'sm', 'middle'); });
    var la = M(api, s, X(1.2), Y0 + 70, fix(C.num, 2), 'sm hl', 'middle'), lb = M(api, s, X(0.6), Y0 - 70, '+' + fix(C.inv, 2), 'sm c2', 'middle');
    var RX = 420;
    var r0 = M(api, s, RX, 60, '', 'md'), r1 = M(api, s, RX, 96, '', 'hl'), r2 = M(api, s, RX, 128, '', 'c2'), r3 = M(api, s, RX, 160, '');
    var n0 = M(api, s, RX, 204, '', 'sm'), n1 = M(api, s, RX, 226, '', 'sm');
    return { node: s, set: function (st) {
      var good = st.mode === 'good';
      api.sop(fb, good ? 1 : 0); api.sop(lb, good ? 1 : 0); api.sop(la, 1);
      api.txt(r0, '分母 ' + fix(C.den, 2));
      api.txt(r1, '∂r 那塊 ' + fix(C.num, 2));
      api.txt(r2, good ? '1/r 那塊 +' + fix(C.inv, 2) : '');
      api.txt(r3, good ? '⟨pr⟩ = 0' : '⟨−iħ∂r⟩ = +' + fix(C.bad, 0) + ' iħ');
      api.txt(n0, '橘：r² ψ ψ′'); api.txt(n1, good ? '藍：r² ψ² / r' : '除以分母，乘上 −iħ');
    } };
  } };

  window.__sph = { A: A, B: B, C: C, TK: TK, shrink: shrink, meas: { m12: MEAS12, m13: MEAS13 }, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { harm: harm, walls: walls, temps: temps },
    figs: { sphere: sphereFig, veff: veffFig, levels: levelsFig, comb: combFig, integ: integFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
