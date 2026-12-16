/* /lab/hydrogen-orbitals-derivation/ — hydrogen, topic 3 (Shankar §13.1, eqs. 13.1.24–13.1.31), one equation at a time
   (engine: mathwalk.js): density against distance, P(r) = |U|², λ_B = n a₀, r* = n²a₀ for ℓ = n − 1, ⟨r⟩, the chance to be
   inside a₀, and the nodes: k + ℓ = n − 1.
   Units: lengths in a₀. Worked examples: A 1s, B 2p, C 2s; C's peak is not at n²a₀. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function lerpEv(st, key, dflt) { if (!st.ev) return dflt; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }
  function integ(f, a, b) { var n = 4000, h = (b - a) / n, s = 0; for (var i = 0; i < n; i++) s += f(a + (i + 0.5) * h) * h; return s; }
  function fact(n) { var f = 1; for (var i = 2; i <= n; i++) f *= i; return f; }

  // ---------- radial functions (normalized) ----------
  var R = {
    '1s': function (r) { return 2 * Math.exp(-r); },
    '2s': function (r) { return Math.SQRT1_2 * (1 - r / 2) * Math.exp(-r / 2); },
    '2p': function (r) { return r * Math.exp(-r / 2) / (2 * Math.sqrt(6)); }
  };
  // ℓ = n − 1: R ∝ r^{n−1} e^{−r/n}; normalised so that ∫ R² r² dr = 1
  function Rmax(n) { var c = Math.pow(2 / n, n) * Math.sqrt(2 / (n * fact(2 * n))); return function (r) { return c * Math.pow(r, n - 1) * Math.exp(-r / n); }; }

  var EX = [
    { key: 'A', name: '1s', n: 1, l: 0 },
    { key: 'B', name: '2p', n: 2, l: 1 },
    { key: 'C', name: '2s', n: 2, l: 0 }
  ];
  EX.forEach(function (x) {
    var f = R[x.name];
    x.P = function (r) { var v = f(r) * r; return v * v; };
    x.norm = integ(x.P, 0, 80);
    x.avg = integ(function (r) { return r * x.P(r); }, 0, 80);
    x.avgF = 0.5 * (3 * x.n * x.n - x.l * (x.l + 1));
    x.inside = integ(x.P, 0, 1);
    x.lb = x.n;
    x.bohr = x.n * x.n;
    // the highest peak of P(r), on a grid
    var best = 0, bv = -1; for (var r = 0.001; r < 30; r += 0.001) { var p = x.P(r); if (p > bv) { bv = p; best = r; } }
    x.peak = best;
    x.k = x.n - x.l - 1;
  });

  var columns = EX.map(function (x) {
    var ok = x.l === x.n - 1;
    return {
      name: x.key + '：' + x.name,
      values: {
        3: '衰減長度 ' + x.lb,
        5: ok ? '峰在 ' + fix(x.peak, 2) : 'n²a₀ = ' + x.bohr + '，峰在 ' + fix(x.peak, 2),
        6: fix(x.avg, 2),
        7: fix(x.inside, 4),
        8: 'k = ' + x.k,
        9: (x.k + x.l) + ' 個節點'
      },
      mark: ok ? [] : [5]
    };
  });

  // ---------- traces ----------
  var shellR = []; for (var i = 0; i <= 16; i++) shellR.push({ vars: { r: 0.25 * i } });
  var ns = [1, 2, 3, 4].map(function (n) { return { vars: { n: n } }; });
  var exs = EX.map(function (x, k) { return { vars: { k: k } }; });

  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'dist', n: '01', name: '密度與距離', rows: [1, 2] },
    { id: 'lb', n: '02', name: '衰減長度', rows: [3, 3] },
    { id: 'bohr', n: '03', name: '最可能的距離', rows: [4, 5] },
    { id: 'avg', n: '04', name: '平均與機率', rows: [6, 7] },
    { id: 'nodes', n: '05', name: '節點', rows: [8, 9] },
    { id: 'run', n: '06', name: '代入三個例子', rows: [3, 9], bracket: false },
    { id: 'end', n: '07', name: '回顧' }
  ];
  function exOf(st) { return EX[st.ev ? st.ev.vars.k : 0]; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 9] }, h: 1.5 },
    { id: 'puzzle', ch: 'dist', eq: 'puz', hot: ['e'], notes: [['e', '#n-max', 'hot']], fig: 'shell', figMode: 'dens', h: 1.4 },
    { id: 'vol', ch: 'dist', eq: 'vol', from: 'puz', say: '#s-vol', hot: ['r2'],
      notes: [['r2', function (st) { var r = st.ev ? st.ev.vars.r : 1; return 'r = ' + fix(r, 2) + '：r² = ' + fix(r * r, 2); }, 'hot']],
      fig: 'shell', figMode: 'all', scrub: { trace: 'shellR' }, h: 2.8 },
    { id: 'Pr', ch: 'dist', eq: 'Pr', from: 'vol', say: '#s-Pr', hot: ['U'], notes: [['U', '#n-U', 'hot']], fig: 'shell', figMode: 'peak', h: 1.3 },
    { id: 'lb', ch: 'lb', eq: 'lb', from: 'Pr', say: '#s-lb', hot: ['r'], notes: [['r', '#n-lb', 'hot']], h: 1.3 },
    { id: 'psi', ch: 'bohr', eq: 'psi', from: 'lb', say: '#s-psi', hot: ['t'], hot2: ['p'],
      notes: [['t', '遠處的衰減', 'hot'], ['p', '近處的 r^ℓ', 'hot2']], h: 1.3 },
    { id: 'P', ch: 'bohr', eq: 'P', from: 'psi', say: '#s-P', hot: ['b'], notes: [['b', '2p：4/r − 1 = 0', 'hot']], h: 1.3 },
    { id: 'rs', ch: 'bohr', eq: 'rs', from: 'P', say: '#s-rs', hot: ['r'],
      notes: [['r', function (st) { var n = st.ev ? st.ev.vars.n : 2; return 'n = ' + n + '：峰在 ' + n * n + ' a₀'; }, 'hot']],
      fig: 'bohr', scrub: { trace: 'ns' }, h: 2.6 },
    { id: 'avg', ch: 'avg', eq: 'avg', from: 'rs', say: '#s-avg', hot: ['l'],
      notes: [['n', '#n-avg'], ['l', function (st) { var x = exOf(st); return x.key + '：' + x.name + '，⟨r⟩ = ' + fix(x.avgF, 2); }, 'hot']],
      fig: 'explore', scrub: { trace: 'exs' }, h: 2.6 },
    { id: 'in', ch: 'avg', eq: 'in', from: 'avg', say: '#s-in', hot: ['U'],
      notes: [['U', function (st) { var x = exOf(st); return x.key + '：' + fix(x.inside, 4); }, 'hot']],
      fig: 'explore', scrub: { trace: 'exs' }, h: 2.6 },
    { id: 'wf', ch: 'nodes', eq: 'wf', from: 'in', say: '#s-wf', hot: ['a'], hot2: ['b'],
      notes: [['a', '#n-2s', 'hot'], ['b', '#n-2p', 'hot2']], fig: 'cuts', h: 1.5 },
    { id: 'cnt', ch: 'nodes', eq: 'cnt', from: 'wf', say: '#s-cnt', hot: ['k'], hot2: ['l'],
      notes: [['k', '徑向：球面', 'hot'], ['l', '角向：穿過原子核的面', 'hot2']], fig: 'cuts', h: 1.4 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [3, 9] }, h: 3 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 9] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }

  // the ground state: density |R|² = 4e^{−2r} (blue), room r² (gray, dashed), product (accent); a shell at r
  var shellFig = { title: 'Fig · 球殼上的密度與空間', make: function (api) {
    var s = api.svg('shell', W, H), X0 = 40, X1 = 380, Y0 = 30, Y1 = 240, RM = 4, VM = 4.2;
    function X(r) { return X0 + (X1 - X0) * r / RM; }
    function Y(v) { return Y1 - (Y1 - Y0) * Math.min(v, VM) / VM; }
    function path(fn) { var d = ''; for (var r = 0; r <= RM + 1e-9; r += 0.02) d += (d ? 'L' : 'M') + X(r).toFixed(1) + ' ' + Y(fn(r)).toFixed(1); return d; }
    api.P(s, 'M' + X0 + ' ' + Y1 + 'H' + X1, 'axis'); api.P(s, 'M' + X0 + ' ' + Y0 + 'V' + Y1, 'axis');
    [1, 2, 3, 4].forEach(function (r) { M(api, s, X(r), Y1 + 20, String(r), 'sm', 'middle'); });
    M(api, s, X1 + 8, Y1 + 5, 'r', 'sm');
    var dens = api.P(s, path(function (r) { return 4 * Math.exp(-2 * r); }), 'curve-b');
    var room = api.P(s, path(function (r) { return r * r; }), 'curve ghost');
    var prod = api.P(s, path(function (r) { return 4 * r * r * Math.exp(-2 * r) * 4; }), 'curve-a');
    var bar = api.P(s, 'M0 0', 'guide');
    // the atom with its shell
    var CX = 490, CY = 120;
    api.el('circle', { cx: CX, cy: CY, r: 4, class: 'dot dot-z' }, s);
    var ring = api.el('circle', { cx: CX, cy: CY, r: 10, fill: 'none', class: 'curve-a' }, s);
    var t0 = M(api, s, 410, 222, '', 'sm c2'), t1 = M(api, s, 410, 242, '', 'sm'), t2 = M(api, s, 410, 262, '', 'sm hl');
    api.T(s, X0 + 8, Y0 - 10, '藍：密度 |R|²　灰：r²　橘：乘積 ×4', 'lab');
    return { node: s, set: function (st) {
      var mode = st.mode, r = mode === 'all' ? lerpEv(st, 'r', 1) : 1, rE = mode === 'all' ? (st.ev ? st.ev.vars.r : 1) : 1;
      api.sop(room, mode === 'dens' ? 0 : 1); api.sop(prod, mode === 'dens' ? 0 : 1);
      api.set(bar, 'd', mode === 'dens' ? 'M0 0' : 'M' + X(r).toFixed(1) + ' ' + Y0 + 'V' + Y1);
      api.set(ring, 'r', (6 + 14 * r).toFixed(1)); api.sop(ring, mode === 'dens' ? 0 : 1);
      var d = 4 * Math.exp(-2 * rE);
      api.txt(t0, '密度 ' + fix(d, 3));
      api.txt(t1, mode === 'dens' ? '' : 'r² = ' + fix(rE * rE, 3));
      api.txt(t2, mode === 'dens' ? '' : '乘積 ' + fix(d * rE * rE, 3));
    } };
  } };

  // P(r) for ℓ = n − 1, n = 1…4: the trace's n in accent, the lower ones gray, Bohr's n²a₀ as a dashed line
  var bohrFig = { title: 'Fig · ℓ = n − 1 的距離分布', trace: 'ns', make: function (api) {
    var s = api.svg('bohr', W, H), X0 = 40, X1 = 470, Y0 = 30, Y1 = 235, RM = 32, PM = 0.56;
    function X(r) { return X0 + (X1 - X0) * r / RM; }
    function Y(v) { return Y1 - (Y1 - Y0) * v / PM; }
    api.P(s, 'M' + X0 + ' ' + Y1 + 'H' + X1, 'axis');
    [0, 4, 8, 16, 24, 32].forEach(function (r) { M(api, s, X(r), Y1 + 20, String(r), 'sm', 'middle'); });
    var curves = [1, 2, 3, 4].map(function (n) {
      var f = Rmax(n), d = '';
      for (var r = 0; r <= RM; r += 0.1) { var u = f(r) * r; d += (d ? 'L' : 'M') + X(r).toFixed(1) + ' ' + Y(u * u).toFixed(1); }
      return api.P(s, d, 'curve thin');
    });
    var line = api.P(s, 'M0 0', 'guide'), lab = M(api, s, 0, Y0 + 4, '', 'sm hl', 'middle');
    var r0 = M(api, s, 585, 70, '', 'md hl', 'end'), r1 = M(api, s, 585, 104, '', '', 'end');
    api.T(s, 585, 200, '虛線：Bohr 的 n²a₀', 'lab', 'end'); api.T(s, 585, 220, '灰：比較小的 n', 'lab', 'end');
    return { node: s, set: function (st) {
      var nE = st.ev ? st.ev.vars.n : 2;
      curves.forEach(function (c, j) { var n = j + 1; api.cls(c, 'curve-a', n === nE); api.cls(c, 'curve', n !== nE); api.sop(c, n <= nE ? 1 : 0); });
      api.set(line, 'd', 'M' + X(nE * nE).toFixed(1) + ' ' + (Y0 + 10) + 'V' + Y1);
      api.set(lab, 'x', X(nE * nE).toFixed(1)); api.txt(lab, String(nE * nE));
      api.txt(r0, 'n = ' + nE + '，峰在 ' + nE * nE);
      api.txt(r1, '寬度跟著 n 長');
    } };
  } };

  // a cut through |ψ|² (or ψ) in the x-z plane, as a grid of cells
  function cutGrid(api, g, cx, cy, size, N) {
    var cells = [], h = size / N;
    for (var a = 0; a < N; a++) for (var b = 0; b < N; b++) {
      var rect = api.R(g, (cx - size / 2 + b * h).toFixed(2), (cy - size / 2 + a * h).toFixed(2), (h + 0.3).toFixed(2), (h + 0.3).toFixed(2), 'shade-a');
      cells.push({ el: rect, x: -10 + 20 * (b + 0.5) / N, z: 10 - 20 * (a + 0.5) / N });
    }
    return cells;
  }
  function psi(name, x, z) {
    var r = Math.sqrt(x * x + z * z);
    if (name === '1s') return Math.exp(-r);
    if (name === '2s') return (2 - r) * Math.exp(-r / 2) / Math.sqrt(8);
    if (name === '2pz' || name === '2p') return z * Math.exp(-r / 2) / Math.sqrt(8);
    return x * Math.exp(-r / 2) / Math.sqrt(8);
  }
  function paint(api, cells, name, signed) {
    var vals = cells.map(function (c) { return psi(name, c.x, c.z); }), mx = 0;
    vals.forEach(function (v) { mx = Math.max(mx, Math.abs(v)); });
    cells.forEach(function (c, i) {
      var v = vals[i] / mx, a = Math.pow(Math.abs(v), signed ? 0.5 : 0.7);
      api.cls(c.el, 'shade-a', !signed || v >= 0); api.cls(c.el, 'shade-b', signed && v < 0);
      api.set(c.el, 'fill-opacity', (0.9 * a).toFixed(2));
    });
  }

  // the orbital explorer: P(r) with the inside-a₀ part shaded, r* and ⟨r⟩; a cut through |ψ|² on the right
  var exploreFig = { title: 'Fig · 軌域瀏覽器', trace: 'exs', make: function (api) {
    var s = api.svg('explore', W, H), X0 = 30, X1 = 330, Y0 = 40, Y1 = 215, RM = 14, PM = 0.56;
    function X(r) { return X0 + (X1 - X0) * r / RM; }
    function Y(v) { return Y1 - (Y1 - Y0) * v / PM; }
    var inside = api.P(s, 'M0 0', 'shade-z');
    api.P(s, 'M' + X0 + ' ' + Y1 + 'H' + X1, 'axis');
    [0, 4, 8, 12].forEach(function (r) { M(api, s, X(r), Y1 + 20, String(r), 'sm', 'middle'); });
    var cur = api.P(s, 'M0 0', 'curve-a'), avg = api.P(s, 'M0 0', 'guide'), dot = api.el('circle', { r: 5, class: 'dot dot-z' }, s);
    var avgL = M(api, s, 0, Y0 - 8, '', 'sm', 'middle');
    var cells = cutGrid(api, s, 480, 125, 150, 36);
    api.T(s, 480, 222, 'x-z 切面，寬 20 a₀', 'lab', 'middle');
    var r0 = M(api, s, 480, 26, '', 'md hl', 'middle');
    api.T(s, X0, 262, '灰底：r < a₀　虛線：⟨r⟩　黑點：最高的峰', 'lab');
    return { node: s, set: function (st) {
      var x = exOf(st), d = '', ins = 'M' + X(0) + ' ' + Y1;
      for (var r = 0; r <= RM; r += 0.05) { d += (d ? 'L' : 'M') + X(r).toFixed(1) + ' ' + Y(x.P(r)).toFixed(1); if (r <= 1.0001) ins += 'L' + X(r).toFixed(1) + ' ' + Y(x.P(r)).toFixed(1); }
      api.set(cur, 'd', d); api.set(inside, 'd', ins + 'L' + X(1) + ' ' + Y1 + 'Z');
      api.set(avg, 'd', 'M' + X(x.avg).toFixed(1) + ' ' + Y0 + 'V' + Y1);
      api.set(avgL, 'x', X(x.avg).toFixed(1)); api.txt(avgL, '⟨r⟩ = ' + fix(x.avg, 1));
      api.set(dot, 'cx', X(x.peak).toFixed(1)); api.set(dot, 'cy', Y(x.P(x.peak)).toFixed(1));
      if (cells._name !== x.name) { cells._name = x.name; paint(api, cells, x.name === '2p' ? '2pz' : x.name, false); }
      api.txt(r0, x.key + '：' + x.name);
    } };
  } };

  // four cuts through ψ (signed): 1s, 2s, 2p_z, 2p_x
  var cutsFig = { title: 'Fig · 正負與節點', make: function (api) {
    var s = api.svg('cuts', W, H), names = ['1s', '2s', '2pz', '2px'], labs = ['1s', '2s', '2p_z', '2p_x'];
    names.forEach(function (nm, j) {
      var cx = 80 + 146 * j, cells = cutGrid(api, s, cx, 120, 128, 32);
      paint(api, cells, nm, true);
      M(api, s, cx, 214, labs[j].replace('_', ' '), '', 'middle');
      M(api, s, cx, 240, (nm === '1s' ? 0 : 1) + ' 個節點', 'sm', 'middle');
    });
    api.T(s, 20, 262, '橘：ψ > 0　藍：ψ < 0　中間的白色是節點', 'lab');
    return { node: s, set: function () {} };
  } };

  window.__h3 = { EX: EX, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { shellR: shellR, ns: ns, exs: exs },
    figs: { shell: shellFig, bohr: bohrFig, explore: exploreFig, cuts: cutsFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
