/* /lab/hydrogen-levels-derivation/ — hydrogen, topic 2 (Shankar §13.1), one equation at a time (engine: mathwalk.js):
   shooting from the nucleus, the far tail e^{−r/λ_B}, the near power r^{ℓ+1}, the series and its recursion (13.1.11),
   why it must stop, E_n = −1/n² and the n² states per level, and the lab: trapping the 2p level.
   Units: lengths in a₀, energies in Ry, ħ²/2m = 1, e² = 2, so U″ = [ℓ(ℓ+1)/r² − 2/r − E] U and λ = 2/√W.
   Worked examples, all ℓ = 0: A guesses E = −1, B E = −1/4, C E = −1/2; C's series never stops. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function lerpEv(st, key, dflt) { if (!st.ev) return dflt; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }

  // ---------- shooting: RK4 from r0 with U = r^{ℓ+1} ----------
  function shoot(l, E, RM, h) {
    var L = l * (l + 1), r = 1e-4, u = Math.pow(r, l + 1), p = (l + 1) * Math.pow(r, l), out = [];
    function f(rr, uu) { return (L / (rr * rr) - 2 / rr - E) * uu; }
    while (r < RM) {
      var k1u = p, k1p = f(r, u);
      var k2u = p + h / 2 * k1p, k2p = f(r + h / 2, u + h / 2 * k1u);
      var k3u = p + h / 2 * k2p, k3p = f(r + h / 2, u + h / 2 * k2u);
      var k4u = p + h * k3p, k4p = f(r + h, u + h * k3u);
      u += h / 6 * (k1u + 2 * k2u + 2 * k3u + k4u); p += h / 6 * (k1p + 2 * k2p + 2 * k3p + k4p); r += h;
      out.push([r, u]);
    }
    return out;
  }
  // nodes inside the classically allowed region (where V_eff < E), and where the tail goes
  function inspect(l, E, pts) {
    var L = l * (l + 1), nodes = 0, last = 0;
    for (var i = 1; i < pts.length; i++) {
      var r = pts[i][0], allowed = L / (r * r) - 2 / r < E;
      if (allowed && pts[i][1] * pts[i - 1][1] < 0) nodes++;
      if (allowed) last = i;
    }
    return { nodes: nodes, up: pts[pts.length - 1][1] > 0 };
  }

  // ---------- the worked examples ----------
  var EX = [{ key: 'A', E: -1, Es: '−1' }, { key: 'B', E: -0.25, Es: '−1/4' }, { key: 'C', E: -0.5, Es: '−1/2' }];
  EX.forEach(function (x) {
    x.W = -x.E; x.lb = 1 / Math.sqrt(x.W); x.lam = 2 / Math.sqrt(x.W);
    x.ratio = function (k) { return (2 * (k + 1) - x.lam) / ((k + 2) * (k + 1)); };
    x.r1 = x.ratio(0);
    x.stop = null;
    for (var k = 0; k < 50; k++) if (Math.abs(2 * (k + 1) - x.lam) < 1e-9) { x.stop = k; break; }
  });
  var C20 = EX[2].ratio(20);

  var columns = EX.map(function (x) {
    var v = {
      3: '衰減長度 ' + fix(x.lb, 3),
      6: '第一個比值 ' + fix(x.r1, 3),
      7: x.stop != null ? 'λ = ' + fix(x.lam, 0) + '：停在 k = ' + x.stop : 'λ = ' + fix(x.lam, 2) + '：停不下來',
      8: x.stop != null ? 'n = ' + (x.stop + 1) + '，E = ' + x.Es : '不是能階'
    };
    if (x.stop != null) v[9] = Math.pow(x.stop + 1, 2) + ' 個態';
    return { name: x.key + '：E = ' + x.Es, values: v, mark: x.stop == null ? [7] : [] };
  });

  // ---------- traces ----------
  var Es = []; for (var i = 0; i <= 12; i++) Es.push({ vars: { E: -1.3 + 0.05 * i } });
  var hunt = []; for (i = 0; i <= 10; i++) hunt.push({ vars: { E: -0.30 + 0.01 * i } });
  var ns = [1, 2, 3, 4, 5].map(function (n) { return { vars: { n: n } }; });

  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'shoot', n: '01', name: '打靶', rows: [1, 1] },
    { id: 'far', n: '02', name: '遠處', rows: [2, 3] },
    { id: 'near', n: '03', name: '近處', rows: [4, 4] },
    { id: 'series', n: '04', name: '級數', rows: [5, 7] },
    { id: 'levels', n: '05', name: '能階', rows: [8, 9] },
    { id: 'run', n: '06', name: '代入三個例子', rows: [3, 9], bracket: false },
    { id: 'end', n: '07', name: '回顧' }
  ];
  function tailWord(up) { return up ? '尾巴往上跑' : '尾巴往下跑'; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 9] }, h: 1.5 },
    { id: 'shoot', ch: 'shoot', eq: 'full', hot: ['E'],
      notes: [['E', function (st) { var E = st.ev ? st.ev.vars.E : -1; return 'E = ' + fix(E, 2); }, 'hot'], ['w', 'ℓ = 0：沒有牆']],
      fig: 'shoot', figMode: 'l0', scrub: { trace: 'Es' }, h: 2.8 },
    { id: 'far', ch: 'far', eq: 'far', from: 'full', say: '#s-far', hot: ['W'], notes: [['W', '#n-W', 'hot']], h: 1.3 },
    { id: 'dec', ch: 'far', eq: 'dec', from: 'far', say: '#s-dec', hot: ['d'], hot2: ['g'],
      notes: [['d', '留下：可以歸一化', 'hot'], ['g', '不能有：會跑掉', 'hot2'], ['lb', '#n-lb']],
      fig: 'shoot', figMode: 'l0', figEvent: 6, h: 1.4 },
    { id: 'near', ch: 'near', eq: 'near', from: 'full', say: '#s-near', hot: ['w'], notes: [['w', '1/r² 比 1/r 和 E 都大', 'hot']], h: 1.3 },
    { id: 'pow', ch: 'near', eq: 'pow', from: 'near', say: '#s-pow', hot: ['u'], notes: [['s', '#n-s'], ['u', '#n-keep', 'hot']],
      fig: 'ends', h: 1.5 },
    { id: 'ans', ch: 'series', eq: 'ans', from: 'pow', say: '#s-ans', hot: ['sum'], notes: [['sum', '#n-sum', 'hot']], h: 1.3 },
    { id: 'rec', ch: 'series', eq: 'rec', from: 'ans', say: '#s-rec', hot: ['num'],
      notes: [['num', '分子是 0 就停', 'hot'], ['lam', '#n-lam']], h: 1.4 },
    { id: 'big', ch: 'series', eq: 'big', from: 'rec', say: '#s-big', hot: ['bad'], hot2: ['two'],
      notes: [['two', 'C，k = 20：' + fix(C20, 3), 'hot2'], ['bad', '尾巴又跑掉', 'hot']], h: 1.3 },
    { id: 'stop', ch: 'series', eq: 'stop', from: 'big', say: '#s-stop', hot: ['lam'],
      notes: [['lam', '#n-stop', 'hot'], ['den', '#n-n']], h: 1.3 },
    { id: 'En', ch: 'levels', eq: 'En', from: 'stop', say: '#s-En', hot: ['n2'],
      notes: [['Ry', 'Ry = 13.6 eV'], ['n2', 'n = 1, 2, 3：−13.6, −3.40, −1.51 eV', 'hot'], ['C', '#n-a0']], h: 1.4 },
    { id: 'qn', ch: 'levels', eq: 'qn', from: 'En', say: '#s-qn', hot: ['l'],
      notes: [['l', function (st) { var n = st.ev ? st.ev.vars.n : 3; return 'n = ' + n + '：ℓ = 0…' + (n - 1) + '，' + n * n + ' 個態'; }, 'hot']],
      fig: 'levels', scrub: { trace: 'ns' }, h: 2.6 },
    { id: 'hunt', ch: 'levels', eq: 'hunt', from: 'qn', say: 'ℓ = 1：把 2p 夾出來', hot: ['E'],
      notes: [['E', function (st) { var E = st.ev ? st.ev.vars.E : -0.25; return '猜 ' + fix(E, 2) + '：' + tailWord(inspect(1, E, shootCache(1, E)).up); }, 'hot']],
      fig: 'shoot', figMode: 'l1', scrub: { trace: 'hunt' }, h: 2.6 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [3, 9] }, h: 3 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 9] }, h: 1.3 }
  ];

  // shooting results, computed once per energy on the two traces
  var CACHE = {};
  function shootCache(l, E) {
    var key = l + ':' + E.toFixed(4);
    if (!CACHE[key]) CACHE[key] = shoot(l, E, l ? 22 : 11, l ? 0.01 : 0.005);
    return CACHE[key];
  }
  Es.forEach(function (e) { shootCache(0, e.vars.E); });
  hunt.forEach(function (e) { shootCache(1, e.vars.E); });

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }

  // U(r) shot outward at the trace's energy; the curve is scaled by its size inside the valley and clipped at the frame
  var shootFig = { title: 'Fig · 從原子核往外積分', make: function (api) {
    var s = api.svg('shoot', W, H), X0 = 40, X1 = 420, YM = 135, AMP = 85;
    var defs = s.firstChild, clip = api.el('clipPath', { id: 'shoot-clip' }, defs);
    api.el('rect', { x: X0, y: 20, width: X1 - X0, height: 230 }, clip);
    var band = api.R(s, 0, 20, 0, 230, 'shade-z');
    api.P(s, 'M' + X0 + ' ' + YM + 'H' + X1, 'axis'); api.P(s, 'M' + X0 + ' 20V250', 'axis');
    var g = api.el('g', { 'clip-path': 'url(#shoot-clip)' }, s), cur = api.P(g, 'M0 0', 'curve-a');
    var ticks = [], tl = [];
    for (var j = 0; j < 4; j++) { tl.push(M(api, s, 0, YM + 20, '', 'sm', 'middle')); }
    M(api, s, X1 + 6, YM + 5, 'r', 'sm');
    var RX = 445;
    var r0 = M(api, s, RX, 50, '', 'md'), r1 = M(api, s, RX, 86, '', 'hl'), r2 = M(api, s, RX, 118, ''), r3 = M(api, s, RX, 150, '');
    api.T(s, RX, 210, '灰底：古典允許區', 'lab'); api.T(s, RX, 230, '橘：U(r)', 'lab');
    function scaleOf(pts, l, E) {
      var L = l * (l + 1), m = 1e-12;
      for (var i = 0; i < pts.length; i++) { var r = pts[i][0]; if (L / (r * r) - 2 / r < E || r < 1) m = Math.max(m, Math.abs(pts[i][1])); }
      return m;
    }
    return { node: s, set: function (st) {
      var l = st.mode === 'l1' ? 1 : 0, RM = l ? 22 : 11, tr = l ? hunt : Es;
      var X = function (r) { return X0 + (X1 - X0) * r / RM; };
      var ev = st.ev || tr[l ? 5 : 6], nx = st.next || ev, f = st.frac || 0;
      var a = shootCache(l, ev.vars.E), b = shootCache(l, nx.vars.E), sa = scaleOf(a, l, ev.vars.E), sb = scaleOf(b, l, nx.vars.E);
      var d = '', stepN = l ? 4 : 4;
      for (var i = 0; i < a.length; i += stepN) {
        var u = (a[i][1] / sa) * (1 - f) + (b[Math.min(i, b.length - 1)][1] / sb) * f;
        var y = YM - AMP * Math.max(-2, Math.min(2, u));
        d += (d ? 'L' : 'M') + X(a[i][0]).toFixed(1) + ' ' + y.toFixed(1);
      }
      api.set(cur, 'd', d);
      var E = ev.vars.E, L = l * (l + 1), D = 1 + E * L, rin = L ? (1 - Math.sqrt(Math.max(0, D))) / -E : 0, rout = L ? (1 + Math.sqrt(Math.max(0, D))) / -E : 2 / -E;
      api.set(band, 'x', X(rin).toFixed(1)); api.set(band, 'width', Math.max(0, X(Math.min(RM, rout)) - X(rin)).toFixed(1));
      var tk = l ? [5, 10, 15, 20] : [2, 4, 6, 8, 10].slice(0, 4);
      tl.forEach(function (t, j) { api.set(t, 'x', X(tk[j]).toFixed(1)); api.txt(t, String(tk[j])); });
      var info = inspect(l, E, a);
      api.txt(r0, 'ℓ = ' + l + '，E = ' + fix(E, 2));
      api.txt(r1, Math.abs(E - (l ? -0.25 : -1)) < 1e-6 ? '允許：尾巴不跑' : tailWord(info.up));
      api.txt(r2, '節點 k = ' + info.nodes);
      api.txt(r3, '衰減長度 ' + fix(1 / Math.sqrt(-E), 2));
    } };
  } };

  // n = 3: the three exact U_3ℓ, near the nucleus (left) and |U| on a log scale far out (right)
  function U3(l, r) {
    var x = r / 3, e = Math.exp(-x);
    if (l === 0) return r * (1 - 2 * r / 3 + 2 * r * r / 27) * e;
    if (l === 1) return r * r * (1 - r / 6) * e;
    return r * r * r * e;
  }
  var NORM = [0, 1, 2].map(function (l) { var s = 0, h = 0.01; for (var r = h; r < 80; r += h) s += U3(l, r) * U3(l, r) * h; return 1 / Math.sqrt(s); });
  var endsFig = { title: 'Fig · 兩端：近處的冪次與遠處的直線', make: function (api) {
    var s = api.svg('ends', W, H);
    // left: |U| for r < 1.2, normalized at r = 1.2 so the three powers fan out
    var LX0 = 40, LX1 = 260, LY0 = 30, LY1 = 230;
    api.P(s, 'M' + LX0 + ' ' + LY1 + 'H' + LX1, 'axis'); api.P(s, 'M' + LX0 + ' ' + LY0 + 'V' + LY1, 'axis');
    var cls = ['curve-a', 'curve', 'curve-b'];
    [0, 1, 2].forEach(function (l) {
      var top = 0, d = '', r;
      for (r = 0; r <= 1.2001; r += 0.02) top = Math.max(top, Math.abs(U3(l, r)));
      for (r = 0; r <= 1.2001; r += 0.02) d += (d ? 'L' : 'M') + (LX0 + (LX1 - LX0) * r / 1.2).toFixed(1) + ' ' + (LY1 - (LY1 - LY0) * Math.abs(U3(l, r)) / top).toFixed(1);
      api.P(s, d, cls[l]);
    });
    M(api, s, LX0 + 40, LY0 + 30, 'r', 'hl', 'end'); M(api, s, LX1 - 40, 120, 'r²', '', 'end'); M(api, s, LX1 - 8, 196, 'r³', 'c2', 'end');
    M(api, s, LX0, LY1 + 22, '0', 'sm', 'middle'); M(api, s, LX1, LY1 + 22, '1.2', 'sm', 'middle');
    // right: log10 |U| out to 40
    var RX0 = 320, RX1 = 585, RY0 = 30, RY1 = 230, RMX = 60, LMAX = -0.5, LMIN = 0;
    function lg(l, r) { return Math.log(Math.max(1e-14, Math.abs(U3(l, r) * NORM[l]))) / Math.LN10; }
    [0, 1, 2].forEach(function (l) { LMIN = Math.min(LMIN, lg(l, RMX)); });
    LMIN = Math.floor(LMIN) - 0.2;
    api.P(s, 'M' + RX0 + ' ' + RY1 + 'H' + RX1, 'axis'); api.P(s, 'M' + RX0 + ' ' + RY0 + 'V' + RY1, 'axis');
    [0, 1, 2].forEach(function (l) {
      var d = '';
      for (var r = 0.2; r <= RMX; r += 0.1) {
        var v = lg(l, r);
        d += (d ? 'L' : 'M') + (RX0 + (RX1 - RX0) * r / RMX).toFixed(1) + ' ' + (RY0 + (RY1 - RY0) * (LMAX - Math.max(LMIN, v)) / (LMAX - LMIN)).toFixed(1);
      }
      api.P(s, d, cls[l]);
    });
    M(api, s, RX0, RY1 + 22, '0', 'sm', 'middle'); M(api, s, RX1, RY1 + 22, String(RMX), 'sm', 'middle');
    api.T(s, RX1, RY0 - 8, '對數尺度：三條平行', 'lab', 'end');
    api.T(s, LX0 + 6, RY0 - 8, '前 1.2 a₀', 'lab');
    api.T(s, 330, 262, '橘 ℓ = 0　黑 ℓ = 1　藍 ℓ = 2', 'lab');
    return { node: s, set: function () {} };
  } };

  // the levels: one bar per (n, ℓ) up to the trace's n; k above, 2ℓ + 1 dots below
  var levelsFig = { title: 'Fig · 每一階有幾個態', trace: 'ns', make: function (api) {
    var s = api.svg('levels', W, H), X0 = 70, DX = 82, bars = [];
    function Y(n) { return 240 - (n - 1) * 46; }
    for (var n = 1; n <= 5; n++) {
      M(api, s, X0 - 16, Y(n) + 5, 'n = ' + n, 'sm', 'end');
      for (var l = 0; l < n; l++) {
        var g = api.el('g', {}, s), x = X0 + DX * l;
        api.P(g, 'M' + x + ' ' + Y(n) + 'h' + (DX - 18), 'curve');
        M(api, g, x + (DX - 18) / 2, Y(n) - 8, String(n - l - 1), 'sm hl', 'middle');
        for (var q = 0; q < 2 * l + 1; q++) api.el('circle', { cx: (x + 4 + q * 7).toFixed(1), cy: Y(n) + 9, r: 2.4, class: 'dot dot-b' }, g);
        bars.push({ g: g, n: n });
      }
    }
    ['s', 'p', 'd', 'f', 'g'].forEach(function (c, l) { M(api, s, X0 + DX * l + (DX - 18) / 2, 22, 'ℓ = ' + l, 'sm', 'middle'); });
    var r0 = M(api, s, 585, 66, '', 'md hl', 'end');
    api.T(s, 585, 100, '橘數字：節點 k', 'lab', 'end'); api.T(s, 585, 118, '藍點：2ℓ + 1 個 m', 'lab', 'end');
    return { node: s, set: function (st) {
      var nE = st.ev ? st.ev.vars.n : 3;
      bars.forEach(function (b) { api.sop(b.g, b.n <= nE ? 1 : 0.12); });
      api.txt(r0, 'n = ' + nE + '：' + nE * nE + ' 個態');
    } };
  } };

  window.__h2 = { EX: EX, C20: C20, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { Es: Es, hunt: hunt, ns: ns },
    figs: { shoot: shootFig, ends: endsFig, levels: levelsFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
