/* /lab/hydrogen-virial-spectra-derivation/ — hydrogen, topic 4 (Shankar §13.1 eqs. 13.1.32–13.1.37, Ex. 13.1.5, §13.3),
   one equation at a time (engine: mathwalk.js): squeezing the ground state, the virial theorem (scaling and Ehrenfest),
   E = −⟨T⟩ and ⟨1/r⟩ = 1/n²a₀, a₀ and Ry from ħc and α, photon energies and wavelengths, and the reduced mass.
   Worked examples: A hydrogen 2 → 1, B hydrogen 3 → 2, C deuterium 3 → 2; A's line is ultraviolet. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function lerpEv(st, key, dflt) { if (!st.ev) return dflt; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }

  // ---------- constants ----------
  var RY = 13.605693122994, HC = 1239.84198, HBARC = 1973.27, ME = 0.51099895e6, MP = 938.27208816e6, MD = 1875.61294257e6, ALPHA = 1 / 137.035999;
  var muH = 1 / (1 + ME / MP), muD = 1 / (1 + ME / MD);
  var A0 = HBARC / ME / ALPHA, RYe = 0.5 * ME * ALPHA * ALPHA;
  function photon(mu, n, np) { return RY * mu * (1 / (np * np) - 1 / (n * n)); }
  function kind(lam) { return lam < 400 ? '紫外' : lam > 700 ? '紅外' : '可見'; }

  var EX = [
    { key: 'A', name: 'H 2→1', mu: muH, n: 2, np: 1 },
    { key: 'B', name: 'H 3→2', mu: muH, n: 3, np: 2 },
    { key: 'C', name: 'D 3→2', mu: muD, n: 3, np: 2 }
  ];
  EX.forEach(function (x) {
    x.En = -RY * x.mu / (x.n * x.n); x.T = -x.En; x.V = 2 * x.En;
    x.E = photon(x.mu, x.n, x.np); x.lam = HC / x.E;
  });
  var shiftRel = 1 - muH / muD, shiftNm = EX[1].lam - EX[2].lam;

  var columns = EX.map(function (x) {
    return {
      name: x.key + '：' + x.name,
      values: {
        4: '⟨T⟩ = ' + fix(x.T, 4) + ' eV',
        5: '1/' + (x.n * x.n) + ' a₀',
        8: fix(x.E, 4) + ' eV',
        9: fix(x.lam, 2) + ' nm，' + kind(x.lam),
        10: 'μ/m = ' + fix(x.mu, 6)
      },
      mark: x.lam < 400 ? [9] : []
    };
  });

  // ---------- the virial lab: ground state of −U″ + V U = E U, ℓ = 0, by shooting + bisection ----------
  var POTS = [
    { a: -1, name: '−2/r', V: function (r) { return -2 / r; }, RM: 14, lo: -3, hi: -0.5 },
    { a: 1, name: 'r', V: function (r) { return r; }, RM: 9, lo: 0.1, hi: 3.5 },
    { a: 2, name: 'r²', V: function (r) { return r * r; }, RM: 6, lo: 0.1, hi: 5 },
    { a: 4, name: 'r⁴', V: function (r) { return r * r * r * r; }, RM: 4, lo: 0.1, hi: 8 }
  ];
  function shoot(V, E, RM, h, keep) {
    var r = 1e-5, u = r, p = 1, out = keep ? [] : null;
    function f(rr, uu) { return (V(rr) - E) * uu; }
    while (r < RM) {
      var k1u = p, k1p = f(r, u), k2u = p + h / 2 * k1p, k2p = f(r + h / 2, u + h / 2 * k1u);
      var k3u = p + h / 2 * k2p, k3p = f(r + h / 2, u + h / 2 * k2u), k4u = p + h * k3p, k4p = f(r + h, u + h * k3u);
      u += h / 6 * (k1u + 2 * k2u + 2 * k3u + k4u); p += h / 6 * (k1p + 2 * k2p + 2 * k3p + k4p); r += h;
      if (keep) out.push([r, u]);
    }
    return keep ? out : u;
  }
  POTS.forEach(function (P) {
    var lo = P.lo, hi = P.hi, h = 0.004, s0 = shoot(P.V, lo, P.RM, h) > 0;
    for (var it = 0; it < 50; it++) { var mid = (lo + hi) / 2; if ((shoot(P.V, mid, P.RM, h) > 0) === s0) lo = mid; else hi = mid; }
    P.E = (lo + hi) / 2;
    // measure ⟨V⟩ on the solution, up to where it is still small (before the tail runs away)
    var pts = shoot(P.V, P.E, P.RM, h, true), num = 0, den = 0, cut = pts.length;
    var mx = 0; pts.forEach(function (q) { mx = Math.max(mx, Math.abs(q[1])); });
    for (var i = Math.floor(pts.length / 3); i < pts.length; i++) if (Math.abs(pts[i][1]) < 1e-3 * mx) { cut = i; break; }
    for (i = 0; i < cut; i++) { var w = pts[i][1] * pts[i][1]; num += P.V(pts[i][0]) * w; den += w; }
    P.Vm = num / den; P.Tm = P.E - P.Vm; P.ratio = P.Tm / P.Vm;
    P.pts = pts.slice(0, cut); P.mx = mx;
  });

  // ---------- traces ----------
  var ss = []; for (var i = 0; i <= 16; i++) ss.push({ vars: { s: 0.4 + 0.1 * i } });
  var pots = POTS.map(function (P, k) { return { vars: { k: k } }; });
  var lyman = [2, 3, 4, 5, 6, 8].map(function (n) { return { vars: { n: n, np: 1 } }; });
  var balmer = [3, 4, 5, 6].map(function (n) { return { vars: { n: n, np: 2 } }; });

  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'sq', n: '01', name: '把原子壓扁', rows: [1, 1] },
    { id: 'vir', n: '02', name: 'virial 定理', rows: [2, 3] },
    { id: 'coul', n: '03', name: '庫侖', rows: [4, 5] },
    { id: 'num', n: '04', name: '數字', rows: [6, 7] },
    { id: 'spec', n: '05', name: '光譜', rows: [8, 9] },
    { id: 'mu', n: '06', name: '約化質量', rows: [10, 10] },
    { id: 'run', n: '07', name: '代入三個例子', rows: [4, 10], bracket: false },
    { id: 'end', n: '08', name: '回顧' }
  ];
  function lineNote(st, np) { var n = st.ev ? st.ev.vars.n : np + 1, lam = HC / photon(muH, n, np); return n + ' → ' + np + '：' + fix(lam, 1) + ' nm'; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 10] }, h: 1.5 },
    { id: 'sq', ch: 'sq', eq: 'sq', hot: ['T'], hot2: ['V'],
      notes: [['T', function (st) { var s = st.ev ? st.ev.vars.s : 1; return '動能 ' + fix(s * s, 2); }, 'hot'],
              ['V', function (st) { var s = st.ev ? st.ev.vars.s : 1; return '位能 ' + fix(-2 * s, 2); }, 'hot2']],
      fig: 'squeeze', scrub: { trace: 'ss' }, h: 2.8 },
    { id: 'min', ch: 'sq', eq: 'min', from: 'sq', say: '#s-min', hot: ['m'], notes: [['m', '#n-min', 'hot']], fig: 'squeeze', figEvent: 6, h: 1.3 },
    { id: 'al', ch: 'vir', eq: 'al', from: 'min', say: '#s-al', hot: ['V'], notes: [['V', '#n-a', 'hot']], h: 1.3 },
    { id: 'ehr', ch: 'vir', eq: 'ehr', from: 'al', say: '#s-ehr', hot: ['rv'], notes: [['d', '#n-ehr'], ['rv', '#n-rv', 'hot']], h: 1.4 },
    { id: 'vir', ch: 'vir', eq: 'vir', from: 'ehr', say: '#s-vir', hot: ['h'],
      notes: [['h', function (st) { var P = POTS[st.ev ? st.ev.vars.k : 0]; return 'V = ' + P.name + '：量到 ' + fix(P.ratio, 3) + '，α/2 = ' + fix(P.a / 2, 3); }, 'hot']],
      fig: 'lab', scrub: { trace: 'pots' }, h: 2.6 },
    { id: 'coul', ch: 'coul', eq: 'coul', from: 'vir', say: '#s-coul', hot: ['E'], notes: [['E', '#n-E', 'hot']], h: 1.3 },
    { id: 'inv', ch: 'coul', eq: 'inv', from: 'coul', say: '#s-inv', hot: ['v'], notes: [['v', '#n-inv', 'hot']], h: 1.3 },
    { id: 'a0', ch: 'num', eq: 'a0', from: 'inv', say: '#s-a0', hot: ['al'], notes: [['c', '#n-hc'], ['al', '#n-al', 'hot']], h: 1.4 },
    { id: 'Ry', ch: 'num', eq: 'Ry', from: 'a0', say: '#s-Ry', hot: ['r'], notes: [['r', '0.511 MeV / 2 / 137² = ' + fix(RYe, 2) + ' eV', 'hot'], ['b', '#n-beta']], h: 1.3 },
    { id: 'ph', ch: 'spec', eq: 'ph', from: 'Ry', say: '#s-ph', hot: ['lo'], hot2: ['hi'],
      notes: [['lo', '下面那一階 n′', 'hot'], ['hi', '上面那一階 n', 'hot2']], fig: 'levels', h: 1.4 },
    { id: 'ly', ch: 'spec', eq: 'ly', from: 'ph', say: '#s-ly', hot: ['l'],
      notes: [['l', function (st) { return lineNote(st, 1); }, 'hot']], fig: 'spectrum', figMode: 'ly', scrub: { trace: 'lyman' }, h: 2.6 },
    { id: 'ba', ch: 'spec', eq: 'ba', from: 'ly', say: '#s-ba', hot: ['n'],
      notes: [['n', function (st) { return lineNote(st, 2); }, 'hot']], fig: 'spectrum', figMode: 'ba', scrub: { trace: 'balmer' }, h: 2.6 },
    { id: 'mu', ch: 'mu', eq: 'mu', from: 'ba', say: '#s-mu', hot: ['mu'],
      notes: [['mu', '#n-mu', 'hot'], ['mu', 'D 比 H 藍 ' + fix(shiftNm, 2) + ' nm']], h: 1.4 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [4, 10] }, h: 3 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 10] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }

  // squeezing: left the cloud 4r²e^{−2sr}·s³ (the squeezed P(r)), true ground state dashed; right E(s) with its parts
  var squeezeFig = { title: 'Fig · 把基態壓扁', trace: 'ss', make: function (api) {
    var s = api.svg('squeeze', W, H), LX0 = 30, LX1 = 260, Y1 = 230, Y0 = 40;
    function LX(r) { return LX0 + (LX1 - LX0) * r / 4; }
    function P(r, k) { return 4 * k * k * k * r * r * Math.exp(-2 * k * r); }
    function LY(v) { return Y1 - (Y1 - Y0) * Math.min(v, 1.2) / 1.2; }
    function cloud(k) { var d = ''; for (var r = 0; r <= 4; r += 0.02) d += (d ? 'L' : 'M') + LX(r).toFixed(1) + ' ' + LY(P(r, k)).toFixed(1); return d; }
    api.P(s, 'M' + LX0 + ' ' + Y1 + 'H' + LX1, 'axis');
    [1, 2, 3, 4].forEach(function (r) { M(api, s, LX(r), Y1 + 20, String(r), 'sm', 'middle'); });
    api.P(s, cloud(1), 'curve ghost');
    var cl = api.P(s, 'M0 0', 'curve');
    api.T(s, LX0, 26, '距離分布：虛線是真正的基態', 'lab');
    // right: E(s)
    var RX0 = 320, RX1 = 585, SM = 2.2, EMIN = -4.6, EMAX = 4.9;
    function RX(v) { return RX0 + (RX1 - RX0) * v / SM; }
    function RY(v) { return Y0 + (Y1 - Y0) * (EMAX - v) / (EMAX - EMIN); }
    function fn(f) { var d = ''; for (var v = 0; v <= SM; v += 0.02) d += (d ? 'L' : 'M') + RX(v).toFixed(1) + ' ' + RY(f(v)).toFixed(1); return d; }
    api.P(s, 'M' + RX0 + ' ' + RY(0).toFixed(1) + 'H' + RX1, 'axis'); api.P(s, 'M' + RX0 + ' ' + Y0 + 'V' + Y1, 'axis');
    [1, 2].forEach(function (v) { M(api, s, RX(v), RY(0) + 18, String(v), 'sm', 'middle'); });
    M(api, s, RX1 + 4, RY(0) + 18, 's', 'sm', 'end');
    api.P(s, fn(function (v) { return v * v; }), 'curve-a');
    api.P(s, fn(function (v) { return -2 * v; }), 'curve-b');
    api.P(s, fn(function (v) { return v * v - 2 * v; }), 'curve');
    var dT = api.el('circle', { r: 4.5, class: 'dot dot-a' }, s), dV = api.el('circle', { r: 4.5, class: 'dot dot-b' }, s), dE = api.el('circle', { r: 5.5, class: 'dot dot-z' }, s);
    var lab = M(api, s, RX0 + 10, 30, '', 'md');
    api.T(s, RX1, Y1 + 34, '橘 動能　藍 位能　黑 總和', 'lab', 'end');
    return { node: s, set: function (st) {
      var k = lerpEv(st, 's', 1), kE = st.ev ? st.ev.vars.s : 1;
      api.set(cl, 'd', cloud(k));
      api.set(dT, 'cx', RX(k).toFixed(1)); api.set(dT, 'cy', RY(k * k).toFixed(1));
      api.set(dV, 'cx', RX(k).toFixed(1)); api.set(dV, 'cy', RY(-2 * k).toFixed(1));
      api.set(dE, 'cx', RX(k).toFixed(1)); api.set(dE, 'cy', RY(k * k - 2 * k).toFixed(1));
      api.txt(lab, 's = ' + fix(kE, 1) + '，E = ' + fix(kE * kE - 2 * kE, 2));
    } };
  } };

  // the virial lab: U(r)² for each potential, the potential, and bars for ⟨T⟩, ⟨V⟩, E
  var labFig = { title: 'Fig · 實驗課：四種位能的基態', trace: 'pots', make: function (api) {
    var s = api.svg('lab', W, H), X0 = 30, X1 = 300, Y0 = 40, Y1 = 230;
    var vcur = api.P(s, 'M0 0', 'curve ghost'), ucur = api.P(s, 'M0 0', 'curve');
    api.P(s, 'M' + X0 + ' ' + Y1 + 'H' + X1, 'axis');
    var tick = M(api, s, X1, Y1 + 20, '', 'sm', 'end');
    var BX = 360, BW = 52, B0 = 150, SC = 26;
    api.P(s, 'M' + (BX - 10) + ' ' + B0 + 'H' + (BX + 3 * (BW + 18)), 'axis');
    var bT = api.R(s, BX, 0, BW, 0, 'sq-a'), bV = api.R(s, BX + BW + 18, 0, BW, 0, 'sq-b'), bE = api.R(s, BX + 2 * (BW + 18), 0, BW, 0, 'sq');
    var lT = M(api, s, BX + BW / 2, 0, '', 'sm hl', 'middle'), lV = M(api, s, BX + 1.5 * BW + 18, 0, '', 'sm c2', 'middle'), lE = M(api, s, BX + 2.5 * BW + 36, 0, '', 'sm', 'middle');
    api.T(s, BX + BW / 2, 262, '⟨T⟩', 'lab', 'middle'); api.T(s, BX + 1.5 * BW + 18, 262, '⟨V⟩', 'lab', 'middle'); api.T(s, BX + 2.5 * BW + 36, 262, 'E', 'lab', 'middle');
    var name = M(api, s, X0, 28, '', 'md');
    var ratio = M(api, s, 585, 28, '', 'hl', 'end');
    function bar(rect, lab, v) {
      var h = Math.abs(v) * SC, y = v >= 0 ? B0 - h : B0;
      api.set(rect, 'y', y.toFixed(1)); api.set(rect, 'height', h.toFixed(1));
      api.set(lab, 'y', (v >= 0 ? y - 6 : y + h + 16).toFixed(1)); api.txt(lab, fix(v, 2));
    }
    return { node: s, set: function (st) {
      var P = POTS[st.ev ? st.ev.vars.k : 0], RM = P.RM * 0.75, du = '', dv = '', mx = 0;
      P.pts.forEach(function (q) { mx = Math.max(mx, q[1] * q[1]); });
      function X(r) { return X0 + (X1 - X0) * r / RM; }
      for (var i = 0; i < P.pts.length; i += 6) { var q = P.pts[i]; if (q[0] > RM) break; du += (du ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + (Y1 - (Y1 - Y0) * q[1] * q[1] / mx).toFixed(1); }
      for (var r = 0.05; r <= RM; r += 0.05) { var v = P.V(r), y = Y1 - (Y1 - Y0) * (v - (P.a < 0 ? -6 : 0)) / (P.a < 0 ? 6 : P.V(RM)); dv += (dv ? 'L' : 'M') + X(r).toFixed(1) + ' ' + Math.max(Y0 - 10, Math.min(Y1 + 10, y)).toFixed(1); }
      api.set(ucur, 'd', du); api.set(vcur, 'd', dv);
      api.txt(tick, 'r = ' + fix(RM, 1));
      bar(bT, lT, P.Tm); bar(bV, lV, P.Vm); bar(bE, lE, P.E);
      api.txt(name, 'V = ' + P.name + '，α = ' + P.a);
      api.txt(ratio, '⟨T⟩/⟨V⟩ = ' + fix(P.ratio, 3));
    } };
  } };

  // the levels −Ry/n² with the arrows of the three examples
  var levelsFig = { title: 'Fig · 能階與躍遷', make: function (api) {
    var s = api.svg('levels', W, H), X0 = 90, X1 = 420;
    for (var n = 1; n <= 6; n++) {
      var E = -RY / (n * n), y = 240 - 205 * (E + RY) / RY;
      api.P(s, 'M' + X0 + ' ' + y.toFixed(1) + 'H' + X1, 'curve thin');
      if (n <= 3) { M(api, s, X0 - 10, y + 5, 'n = ' + n, 'sm', 'end'); M(api, s, X1 + 8, y + 5, fix(E, 2) + ' eV', 'sm'); }
    }
    function yOf(n) { return 240 - 205 * (-RY / (n * n) + RY) / RY; }
    function arrow(x, n, np, cls) {
      var ya = yOf(n), yb = yOf(np) - 3;
      api.P(s, 'M' + x + ' ' + ya.toFixed(1) + 'V' + yb.toFixed(1), cls);
      api.P(s, 'M' + (x - 4) + ' ' + (yb - 7).toFixed(1) + 'L' + x + ' ' + yb.toFixed(1) + 'L' + (x + 4) + ' ' + (yb - 7).toFixed(1), cls);
    }
    arrow(170, 2, 1, 'curve-a'); arrow(300, 3, 2, 'curve-b');
    M(api, s, 180, 140, fix(EX[0].E, 2) + ' eV', 'sm hl'); M(api, s, 312, ((yOf(2) + yOf(3)) / 2 + 5).toFixed(1), fix(EX[1].E, 2) + ' eV', 'sm c2');
    api.T(s, 590, 200, '橘：Lyman α（A）', 'lab', 'end'); api.T(s, 590, 220, '藍：Balmer α（B、C）', 'lab', 'end');
    return { node: s, set: function () {} };
  } };

  // a series on a log-wavelength axis, 80–2000 nm, with the visible band and the series limit
  var spectrumFig = { title: 'Fig · 一個線系', make: function (api) {
    var s = api.svg('spectrum', W, H), X0 = 30, X1 = 580, L0 = Math.log(80), L1 = Math.log(2000), YB = 190, YT = 70;
    function X(lam) { return X0 + (X1 - X0) * (Math.log(lam) - L0) / (L1 - L0); }
    api.R(s, X(400), YT - 20, X(700) - X(400), YB - YT + 20, 'shade-z');
    api.T(s, (X(400) + X(700)) / 2, YT - 28, '可見光 400–700 nm', 'lab', 'middle');
    api.P(s, 'M' + X0 + ' ' + YB + 'H' + X1, 'axis');
    [100, 200, 400, 700, 1000, 2000].forEach(function (l) { api.P(s, 'M' + X(l).toFixed(1) + ' ' + YB + 'v5', 'axis'); M(api, s, X(l), YB + 22, String(l), 'sm', 'middle'); });
    api.T(s, X1, YB + 42, 'nm（對數尺度）', 'lab', 'end');
    var lines = []; for (var j = 0; j < 14; j++) lines.push(api.P(s, 'M0 0', 'curve thin'));
    var cur = api.P(s, 'M0 0', 'curve-a'), lim = api.P(s, 'M0 0', 'guide');
    var limL = M(api, s, 0, YB - 10, '', 'sm', 'end'), lab = M(api, s, 0, YT - 6, '', 'sm hl', 'middle');
    var big = M(api, s, X0, 246, '', 'md hl'), sub = M(api, s, X0, 266, '', 'sm');
    return { node: s, set: function (st) {
      var np = st.mode === 'ly' ? 1 : 2, nE = st.ev ? st.ev.vars.n : np + 1;
      for (var j = 0; j < lines.length; j++) {
        var n = np + 1 + j, lam = HC / photon(muH, n, np);
        api.set(lines[j], 'd', 'M' + X(lam).toFixed(1) + ' ' + YB + 'V' + (YT + 30));
      }
      var lamE = HC / photon(muH, nE, np), lamL = HC / (RY * muH / (np * np));
      api.set(cur, 'd', 'M' + X(lamE).toFixed(1) + ' ' + YB + 'V' + YT);
      api.set(lim, 'd', 'M' + X(lamL).toFixed(1) + ' ' + YB + 'V' + (YT + 10));
      api.set(limL, 'x', (X(lamL) - 6).toFixed(1)); api.txt(limL, '極限 ' + fix(lamL, 1));
      api.set(lab, 'x', X(lamE).toFixed(1)); api.txt(lab, nE + '→' + np);
      api.txt(big, (np === 1 ? 'Lyman：' : 'Balmer：') + fix(lamE, 1) + ' nm，' + kind(lamE));
      api.txt(sub, 'ħω = ' + fix(photon(muH, nE, np), 3) + ' eV');
    } };
  } };

  window.__h4 = { EX: EX, POTS: POTS, A0: A0, RYe: RYe, shiftRel: shiftRel, shiftNm: shiftNm, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { ss: ss, pots: pots, lyman: lyman, balmer: balmer },
    figs: { squeeze: squeezeFig, lab: labFig, levels: levelsFig, spectrum: spectrumFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
