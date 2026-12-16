/* /lab/hydrogen-transitions-derivation/ — hydrogen, topic 5 (Shankar §13.3–13.4), one equation at a time (engine: mathwalk.js):
   eigenstates only pick up a phase, thermal population N₂/N₁, the field coupling H₁ and the short-time amplitude,
   ⟨f|p|i⟩ ∝ ⟨f|r|i⟩, parity and Δℓ = ±1, lifetimes ∝ 1/ω³|⟨r⟩|², and the periodic table from a mean field.
   Worked examples (m = 0 → 0): A 2p → 1s, B 2s → 1s, C 3d → 2p; B's matrix element vanishes. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function lerpEv(st, key, dflt) { if (!st.ev) return dflt; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }
  function integ(f, a, b, n) { n = n || 20000; var h = (b - a) / n, s = 0; for (var i = 0; i < n; i++) s += f(a + (i + 0.5) * h) * h; return s; }
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '−': '⁻' };
  function sup(n) { return String(n).replace('-', '−').split('').map(function (c) { return SUP[c]; }).join(''); }
  function sciLn(ln) {                                // a number given by its natural log: 5.5 × 10⁻⁹, or 10⁻¹⁷¹ when tiny
    var l10 = ln / Math.LN10, e = Math.floor(l10), m = Math.pow(10, l10 - e);
    if (e < -20) return '10' + sup(Math.round(l10));
    if (e >= -2) return fix(Math.exp(ln), 3);
    return fix(m, 1) + ' × 10' + sup(e);
  }

  // ---------- constants ----------
  var RYH = 13.605693122994 * (1 / (1 + 0.51099895 / 938.27208816)), KB = 8.617333262e-5;
  var ALPHA = 1 / 137.035999, HBAR = 6.582119569e-16, C = 2.99792458e8, A0 = 5.29177210903e-11;
  function En(n) { return -RYH / (n * n); }
  // log of N_n/N_1 (natural), so room temperature does not underflow
  function lnRatio(n, T) { return Math.log(n * n) - (En(n) - En(1)) / (KB * T); }

  // radial functions and the z matrix elements
  var R = {
    10: function (r) { return 2 * Math.exp(-r); },
    20: function (r) { return Math.SQRT1_2 * (1 - r / 2) * Math.exp(-r / 2); },
    21: function (r) { return r * Math.exp(-r / 2) / (2 * Math.sqrt(6)); },
    32: function (r) { return 4 / (81 * Math.sqrt(30)) * r * r * Math.exp(-r / 3); }
  };
  function radial(a, b) { return integ(function (r) { return R[a](r) * R[b](r) * r * r * r; }, 0, 200); }
  function ang(l, m) { return Math.sqrt((l * l - m * m) / ((2 * l + 1) * (2 * l - 1))); }   // ⟨ℓ−1, m|cos θ|ℓ, m⟩
  var I21 = radial(10, 21), I32 = radial(21, 32);
  function lifetime(E, S) { var w = E / HBAR; return 1 / (4 * ALPHA * w * w * w * S * A0 * A0 / (3 * C * C)); }

  var EX = [
    { key: 'A', name: '2p → 1s', n: 2, l: 1, np: 1, lp: 0 },
    { key: 'B', name: '2s → 1s', n: 2, l: 0, np: 1, lp: 0 },
    { key: 'C', name: '3d → 2p', n: 3, l: 2, np: 2, lp: 1 }
  ];
  EX.forEach(function (x) {
    x.E = En(x.n) - En(x.np);
    x.dl = x.lp - x.l;
    x.parity = (x.l + x.lp) % 2 === 1 ? '宇稱相反' : '宇稱相同';
    x.z = x.key === 'A' ? I21 * ang(1, 0) : x.key === 'C' ? I32 * ang(2, 0) : 0;
    // Σ over final m′ of |⟨f|r|i⟩|² for ℓ → ℓ − 1 is I² ℓ/(2ℓ+1)
    x.tau = x.key === 'A' ? lifetime(x.E, I21 * I21 / 3) : x.key === 'C' ? lifetime(x.E, I32 * I32 * 2 / 5) : null;
    x.sunLn = lnRatio(x.n, 5800);
  });

  var columns = EX.map(function (x) {
    return {
      name: x.key + '：' + x.name,
      values: {
        3: '5800 K：' + sciLn(x.sunLn),
        5: 'ħω = ' + fix(x.E, 2) + ' eV',
        6: x.parity,
        7: '|⟨f|z|i⟩| = ' + fix(x.z, 3) + ' a₀',
        8: x.tau ? 'Δℓ = ' + fix(x.dl, 0) + '：' + fix(x.tau * 1e9, 2) + ' ns' : 'Δℓ = 0：禁止'
      },
      mark: x.tau ? [] : [8]
    };
  });

  // ---------- traces ----------
  var temps = [300, 1800, 5800, 10000, 20000].map(function (T, k) { return { vars: { T: T, k: k } }; });
  var tt = []; for (var i = 0; i <= 12; i++) tt.push({ vars: { t: i / 12 } });
  var STATES = [[2, 0], [2, 1], [3, 0], [3, 1], [3, 2]];
  var states = STATES.map(function (s, k) { return { vars: { k: k } }; });
  var Zs = []; for (i = 1; i <= 10; i++) Zs.push({ vars: { Z: i } });

  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'stat', n: '01', name: '定態不會動', rows: [1, 2] },
    { id: 'therm', n: '02', name: '熱', rows: [3, 3] },
    { id: 'coup', n: '03', name: '少了電磁場', rows: [4, 5] },
    { id: 'sel', n: '04', name: '選擇定則', rows: [6, 8] },
    { id: 'table', n: '05', name: '週期表', rows: [9, 9] },
    { id: 'run', n: '06', name: '代入三個例子', rows: [3, 8], bracket: false },
    { id: 'end', n: '07', name: '回顧' }
  ];
  var TNAME = ['室溫', '火焰', '太陽', '熱恆星', '熱恆星'];
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 9] }, h: 1.5 },
    { id: 'stat', ch: 'stat', eq: 'stat', hot: ['ph'], notes: [['ph', '#n-ph', 'hot']], h: 1.3 },
    { id: 'better', ch: 'stat', eq: 'better', from: 'stat', say: '#s-better', hot: ['c'], notes: [['c', '#n-corr', 'hot']], h: 1.3 },
    { id: 'therm', ch: 'therm', eq: 'therm', from: 'better', say: '#s-th', hot: ['b'],
      notes: [['g', '#n-g'], ['b', function (st) { var T = st.ev ? st.ev.vars.T : 5800; return 'T = ' + T + ' K：' + sciLn(lnRatio(2, T)); }, 'hot']],
      fig: 'thermal', scrub: { trace: 'temps' }, h: 2.6 },
    { id: 'EM', ch: 'coup', eq: 'EM', from: 'therm', say: '#s-EM', hot: ['c'], notes: [['c', '#n-H1', 'hot']], h: 1.3 },
    { id: 'H01', ch: 'coup', eq: 'H01', from: 'EM', say: '#s-H01', hot: ['n'], hot2: ['o'],
      notes: [['o', '#n-old', 'hot2'], ['n', '#n-new', 'hot']], h: 1.4 },
    { id: 'amp', ch: 'coup', eq: 'amp', from: 'H01', say: '#s-amp', hot: ['m'],
      notes: [['m', function (st) { var t = st.ev ? st.ev.vars.t : 0; return '1s + 2p：⟨z⟩ = ' + fix(EX[0].z * Math.cos(2 * Math.PI * t), 3) + ' a₀'; }, 'hot']],
      fig: 'swing', scrub: { trace: 'tt' }, h: 2.6 },
    { id: 'pA', ch: 'sel', eq: 'pA', from: 'amp', say: '#s-pA', hot: ['p'], notes: [['p', '#n-pA', 'hot']], h: 1.3 },
    { id: 'par', ch: 'sel', eq: 'par', from: 'pA', say: '#s-par', hot: ['z'], notes: [['z', '#n-par', 'hot']], h: 1.3 },
    { id: 'pr', ch: 'sel', eq: 'pr', from: 'par', say: '#s-pr', hot: ['r'],
      notes: [['w', '#n-comm'], ['r', 'A：' + fix(EX[0].z, 3) + ' a₀；C：' + fix(EX[2].z, 3) + ' a₀', 'hot']], h: 1.3 },
    { id: 'rules', ch: 'sel', eq: 'rules', from: 'pr', say: '#s-rules', hot: ['l'],
      notes: [['l', function (st) { var s = STATES[st.ev ? st.ev.vars.k : 0], d = downs(s); return lab(s) + ' 能掉到：' + (d.length ? d.map(lab).join('、') : '沒有'); }, 'hot']],
      fig: 'jumps', scrub: { trace: 'states' }, h: 2.6 },
    { id: 'life', ch: 'sel', eq: 'life', from: 'rules', say: '#s-life', hot: ['r'], hot2: ['w'],
      notes: [['r', '#n-rate'], ['w', '2p：' + fix(EX[0].tau * 1e9, 2) + ' ns；3d：' + fix(EX[2].tau * 1e9, 1) + ' ns', 'hot2']], h: 1.4 },
    { id: 'HF', ch: 'table', eq: 'HF', from: 'life', say: '#s-HF', hot: ['av'],
      notes: [['av', '#n-HF', 'hot']], fig: 'table', scrub: { trace: 'Zs' }, h: 2.8 },
    { id: 'fill', ch: 'table', eq: 'fill', from: 'HF', say: '#s-fill', hot: ['a'], hot2: ['b'],
      notes: [['a', '2s 鑽進 1s 裡面', 'hot'], ['b', '鉀的第 19 個電子', 'hot2']], fig: 'table', figEvent: 4, h: 1.4 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [3, 8] }, h: 3 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 9] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }

  // log10 of N₂/N₁ against temperature (log axis 200 K – 30000 K)
  var thermalFig = { title: 'Fig · 熱把原子推上去', trace: 'temps', make: function (api) {
    var s = api.svg('thermal', W, H), X0 = 50, X1 = 400, Y0 = 30, Y1 = 230, T0 = Math.log(200), T1 = Math.log(30000), LMIN = -180, LMAX = 0;
    function X(T) { return X0 + (X1 - X0) * (Math.log(T) - T0) / (T1 - T0); }
    function Y(l) { return Y0 + (Y1 - Y0) * (LMAX - Math.max(LMIN, l)) / (LMAX - LMIN); }
    api.P(s, 'M' + X0 + ' ' + Y1 + 'H' + X1, 'axis'); api.P(s, 'M' + X0 + ' ' + Y0 + 'V' + Y1, 'axis');
    [0, -60, -120, -180].forEach(function (l) { M(api, s, X0 - 6, Y(l) + 5, l ? '10' + sup(l) : '1', 'sm', 'end'); });
    [300, 1000, 3000, 10000, 30000].forEach(function (T) { M(api, s, X(T), Y1 + 20, String(T), 'sm', 'middle'); });
    api.T(s, X1, Y1 + 38, 'K（對數尺度）', 'lab', 'end');
    var d = ''; for (var lt = T0; lt <= T1; lt += 0.02) { var T = Math.exp(lt); d += (d ? 'L' : 'M') + X(T).toFixed(1) + ' ' + Y(lnRatio(2, T) / Math.LN10).toFixed(1); }
    api.P(s, d, 'curve');
    var dot = api.el('circle', { r: 6, class: 'dot dot-a' }, s);
    var RX = 430, r0 = M(api, s, RX, 70, '', 'md'), r1 = M(api, s, RX, 104, '', 'hl'), r2 = M(api, s, RX, 136, '');
    api.T(s, RX, 200, 'n = 2 的原子數', 'lab'); api.T(s, RX, 218, '除以 n = 1 的原子數', 'lab');
    return { node: s, set: function (st) {
      var Tl = Math.exp(Math.log(st.ev ? st.ev.vars.T : 5800) * (1 - (st.frac || 0)) + Math.log(st.next ? st.next.vars.T : (st.ev ? st.ev.vars.T : 5800)) * (st.frac || 0));
      api.set(dot, 'cx', X(Tl).toFixed(1)); api.set(dot, 'cy', Y(lnRatio(2, Tl) / Math.LN10).toFixed(1));
      var TE = st.ev ? st.ev.vars.T : 5800, k = st.ev ? st.ev.vars.k : 2;
      api.txt(r0, TNAME[k] + ' ' + TE + ' K');
      api.txt(r1, 'N₂/N₁ = ' + sciLn(lnRatio(2, TE)));
      api.txt(r2, 'kT = ' + fix(KB * TE, 3) + ' eV');
    } };
  } };

  // the charge cloud of (1s + 2p_z e^{−iωt})/√2 and of (1s + 2s e^{−iωt})/√2 in the x-z plane, and ⟨z⟩(t)
  function p1s(x, z) { return Math.exp(-Math.sqrt(x * x + z * z)) / Math.sqrt(Math.PI); }
  function p2s(x, z) { var r = Math.sqrt(x * x + z * z); return (2 - r) * Math.exp(-r / 2) / (4 * Math.sqrt(2 * Math.PI)); }
  function p2p(x, z) { var r = Math.sqrt(x * x + z * z); return z * Math.exp(-r / 2) / (4 * Math.sqrt(2 * Math.PI)); }
  var swingFig = { title: 'Fig · 擺動的電荷雲', trace: 'tt', make: function (api) {
    var s = api.svg('swing', W, H), N = 30, SIZE = 150, half = 6;
    function grid(cx, cy, f2) {
      var cells = [], h = SIZE / N;
      for (var a = 0; a < N; a++) for (var b = 0; b < N; b++) {
        var x = -half + 2 * half * (b + 0.5) / N, z = half - 2 * half * (a + 0.5) / N;
        cells.push({ el: api.R(s, (cx - SIZE / 2 + b * h).toFixed(2), (cy - SIZE / 2 + a * h).toFixed(2), (h + 0.3).toFixed(2), (h + 0.3).toFixed(2), 'shade-a'), a: p1s(x, z), b: f2(x, z) });
      }
      var mx = 0; cells.forEach(function (c) { mx = Math.max(mx, 0.5 * Math.pow(Math.abs(c.a) + Math.abs(c.b), 2)); }); cells.mx = mx;
      return cells;
    }
    var gp = grid(100, 115, p2p), gs = grid(280, 115, p2s);
    var zl = api.P(s, 'M0 0', 'curve-b'), zm = api.el('circle', { r: 4, class: 'dot dot-z' }, s);
    M(api, s, 100, 212, '1s + 2p', '', 'middle'); M(api, s, 280, 212, '1s + 2s', '', 'middle');
    // ⟨z⟩(t)
    var PX0 = 400, PX1 = 585, PY = 115, PA = 70;
    api.P(s, 'M' + PX0 + ' ' + PY + 'H' + PX1, 'axis');
    var d = ''; for (var k = 0; k <= 60; k++) d += (k ? 'L' : 'M') + (PX0 + (PX1 - PX0) * k / 60).toFixed(1) + ' ' + (PY - PA * Math.cos(2 * Math.PI * k / 60)).toFixed(1);
    api.P(s, d, 'curve-a'); api.P(s, 'M' + PX0 + ' ' + PY + 'H' + PX1, 'curve-b');
    var pd = api.el('circle', { r: 5, class: 'dot dot-a' }, s);
    M(api, s, PX0, PY - PA - 10, '⟨z⟩', 'sm'); M(api, s, PX1, PY - PA + 4, '+0.745', 'sm hl', 'end'); M(api, s, PX1, PY + PA + 4, '−0.745', 'sm hl', 'end');
    api.T(s, PX0, 212, '橘：1s + 2p 擺動　藍：1s + 2s 是 0', 'lab');
    api.T(s, 20, 250, '一個週期 4 × 10⁻¹⁶ s；黑點是平均高度 ⟨z⟩', 'lab');
    function paint(cells, c) {
      cells.forEach(function (q) { var v = 0.5 * (q.a * q.a + q.b * q.b + 2 * q.a * q.b * c); api.set(q.el, 'fill-opacity', (0.92 * Math.pow(Math.max(0, v) / cells.mx, 0.6)).toFixed(2)); });
    }
    return { node: s, set: function (st) {
      var t = lerpEv(st, 't', 0), c = Math.cos(2 * Math.PI * t);
      paint(gp, c); paint(gs, c);
      var zz = EX[0].z * c;
      api.set(zm, 'cx', 100); api.set(zm, 'cy', (115 - zz * SIZE / (2 * half)).toFixed(1));
      api.set(zl, 'd', 'M60 ' + (115 - zz * SIZE / (2 * half)).toFixed(1) + 'H140');
      api.set(pd, 'cx', (PX0 + (PX1 - PX0) * t).toFixed(1)); api.set(pd, 'cy', (PY - PA * c).toFixed(1));
    } };
  } };

  // allowed jumps: s, p, d columns, n = 1…3 rows; the chosen state and its exits
  function lab(s) { return s[0] + 'spd'[s[1]]; }
  function downs(s) { var out = []; [[1, 0], [2, 0], [2, 1], [3, 0], [3, 1]].forEach(function (f) { if (f[0] < s[0] && Math.abs(f[1] - s[1]) === 1) out.push(f); }); return out; }
  var jumpsFig = { title: 'Fig · 誰能掉到哪裡', trace: 'states', make: function (api) {
    var s = api.svg('jumps', W, H), XS = [110, 230, 350];
    function Y(n) { return 240 - 95 * (n - 1); }          // evenly spaced: not to scale
    var ALL = [[1, 0], [2, 0], [2, 1], [3, 0], [3, 1], [3, 2]], bars = {};
    ['s', 'p', 'd'].forEach(function (c, l) { M(api, s, XS[l], 24, 'ℓ = ' + l + '（' + c + '）', 'sm', 'middle'); });
    // faint: every allowed jump
    var faint = [];
    ALL.forEach(function (a) { downs(a).forEach(function (b) { faint.push(api.P(s, 'M' + (XS[a[1]] + (b[1] > a[1] ? 30 : -30)) + ' ' + Y(a[0]).toFixed(1) + 'L' + (XS[b[1]] + (b[1] > a[1] ? -30 : 30)) + ' ' + Y(b[0]).toFixed(1), 'guide')); }); });
    ALL.forEach(function (a) {
      bars[a.join()] = api.P(s, 'M' + (XS[a[1]] - 34) + ' ' + Y(a[0]).toFixed(1) + 'h68', 'curve');
      M(api, s, XS[a[1]], Y(a[0]) + 20, lab(a), 'sm', 'middle');
    });
    var arrows = [0, 1].map(function () { return api.P(s, 'M0 0', 'curve-a'); });
    var r0 = M(api, s, 585, 80, '', 'md hl', 'end'), r1 = M(api, s, 585, 112, '', '', 'end');
    api.T(s, 585, 182, '能階間距不按比例', 'lab', 'end'); api.T(s, 585, 200, '虛線：其他允許的躍遷', 'lab', 'end'); api.T(s, 585, 218, '橘：選中的態能去的地方', 'lab', 'end');
    return { node: s, set: function (st) {
      var a = STATES[st.ev ? st.ev.vars.k : 0], d = downs(a);
      Object.keys(bars).forEach(function (k) { api.cls(bars[k], 'curve-a', k === a.join()); api.cls(bars[k], 'curve', k !== a.join()); });
      arrows.forEach(function (ar, j) {
        if (j >= d.length) { api.set(ar, 'd', 'M0 0'); return; }
        var b = d[j], dir = b[1] > a[1] ? 1 : -1, x0 = XS[a[1]] + 30 * dir, y0 = Y(a[0]), x1 = XS[b[1]] - 30 * dir, y1 = Y(b[0]) - 3;
        var ang = Math.atan2(y1 - y0, x1 - x0), hx = 9 * Math.cos(ang), hy = 9 * Math.sin(ang);
        api.set(ar, 'd', 'M' + x0 + ' ' + y0.toFixed(1) + 'L' + x1 + ' ' + y1.toFixed(1) +
          'M' + (x1 - hx - hy * 0.5).toFixed(1) + ' ' + (y1 - hy + hx * 0.5).toFixed(1) + 'L' + x1 + ' ' + y1.toFixed(1) + 'L' + (x1 - hx + hy * 0.5).toFixed(1) + ' ' + (y1 - hy - hx * 0.5).toFixed(1));
      });
      api.txt(r0, lab(a));
      api.txt(r1, d.length ? '能掉到 ' + d.map(lab).join('、') : '沒有單光子的出路');
    } };
  } };

  // filling 1s, 2s, 2p for Z = 1…10 (Hund: the 2p electrons spread out with parallel spins first)
  var ELEM = ['H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne'];
  var tableFig = { title: 'Fig · 從氫到氖', trace: 'Zs', make: function (api) {
    var s = api.svg('table', W, H), BW = 46, BH = 46;
    var boxes = [{ x: 60, y: 190, sub: '1s' }, { x: 60, y: 110, sub: '2s' }, { x: 180, y: 70, sub: '2p' }, { x: 180 + BW + 8, y: 70, sub: '2p' }, { x: 180 + 2 * (BW + 8), y: 70, sub: '2p' }];
    boxes.forEach(function (b) {
      api.R(s, b.x, b.y, BW, BH, 'sq');
      b.up = M(api, s, b.x + 15, b.y + 32, '↑', 'md hl', 'middle'); b.dn = M(api, s, b.x + 31, b.y + 32, '↓', 'md c2', 'middle');
    });
    M(api, s, 60 + BW / 2, 190 + BH + 20, '1s', 'sm', 'middle'); M(api, s, 60 + BW / 2, 110 + BH + 20, '2s', 'sm', 'middle');
    M(api, s, 180 + 1.5 * BW + 8, 70 + BH + 20, '2p', 'sm', 'middle');
    api.T(s, 20, 30, '能量往上：2s 在 2p 下面', 'lab');
    var r0 = M(api, s, 585, 80, '', 'big', 'end'), r1 = M(api, s, 585, 120, '', 'md', 'end'), r2 = M(api, s, 585, 156, '', '', 'end');
    function occ(Z) {                 // electrons in each box: [up, down]
      var o = boxes.map(function () { return [0, 0]; }), left = Z;
      [0, 1].forEach(function (i) { if (left > 0) { o[i][0] = 1; left--; } if (left > 0) { o[i][1] = 1; left--; } });
      for (var i = 2; i < 5 && left > 0; i++) { o[i][0] = 1; left--; }
      for (i = 2; i < 5 && left > 0; i++) { o[i][1] = 1; left--; }
      return o;
    }
    function conf(Z) {
      var a = Math.min(Z, 2), b = Math.min(Math.max(Z - 2, 0), 2), c = Math.max(Z - 4, 0), S = sup;
      return '1s' + S(a) + (b ? ' 2s' + S(b) : '') + (c ? ' 2p' + S(c) : '');
    }
    return { node: s, set: function (st) {
      var Z = st.ev ? st.ev.vars.Z : 5, o = occ(Z);
      boxes.forEach(function (b, i) { api.sop(b.up, o[i][0]); api.sop(b.dn, o[i][1]); });
      api.txt(r0, ELEM[Z - 1] + '（Z = ' + Z + '）');
      api.txt(r1, conf(Z));
      api.txt(r2, Z >= 4 ? '2p 空位 ' + (6 - Math.max(0, Z - 4)) : '');
    } };
  } };

  window.__h5 = { EX: EX, I21: I21, I32: I32, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { temps: temps, tt: tt, states: states, Zs: Zs },
    figs: { thermal: thermalFig, swing: swingFig, jumps: jumpsFig, table: tableFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
