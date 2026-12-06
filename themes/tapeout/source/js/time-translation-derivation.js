/* /lab/time-translation-derivation/ — Shankar §11.3 (time translational invariance → energy conservation), then the
   density operator of a state that does not change in time and the maximum-entropy argument for e^{−H/kT}/Z,
   one equation at a time (engine: mathwalk.js).
   Every number on the stage is computed here at load, with ħ = m = ω = 1 and E_n = n + ½: three worked examples on the
   oscillator — A the superposition (|0⟩ + |1⟩)/√2, B thermal equilibrium at kT = 1, C a packet let go from x = 1 on a
   spring shaken as ω(t) = 1 + 0.1 sin 2t (a Gaussian stays Gaussian, so its first and second moments are integrated
   with RK4). */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }

  // ---------- the worked examples ----------
  // A: (|0⟩ + |1⟩)/√2 on the fixed spring. ⟨H⟩ = 1, ρ₀₁ = ½, ⟨x⟩ = √2 · ½ · x₀₁ · 2 cos t with x₀₁ = 1/√2
  var A = { H: 0.5 * 0.5 + 0.5 * 1.5, r01: 0.5, xAmp: 2 * 0.5 * Math.SQRT1_2, pur: 1, S: 0 };

  // B: thermal, kT = 1, 200 levels
  var KT = 1, NL = 200;
  var B = (function () {
    var w = [], Z = 0, n;
    for (n = 0; n < NL; n++) { w.push(Math.exp(-(n + 0.5) / KT)); Z += w[n]; }
    var P = w.map(function (v) { return v / Z; }), U = 0, S = 0, pur = 0;
    P.forEach(function (p, n) { U += p * (n + 0.5); if (p > 0) S -= p * Math.log(p); pur += p * p; });
    // position density of the thermal oscillator: Gaussian with variance ½ coth(ħω/2kT)
    var vx = 0.5 / Math.tanh(0.5 / KT);
    return { Z: Z, P: P, H: U, S: S, pur: pur, vx: vx, ratio: P[1] / P[0] };
  })();

  // C: shaken spring. H(t) = p²/2 + ω(t)² x²/2. A Gaussian stays Gaussian: integrate ⟨x⟩, ⟨p⟩, var x, cov, var p
  var SH = 0.1, CX0 = 1, TE = 10;
  function om(t, a) { return 1 + a * Math.sin(2 * t); }
  function omd(t, a) { return 2 * a * Math.cos(2 * t); }
  function evolve(a) {
    var dt = 0.001, N = Math.round(TE / dt), y = [CX0, 0, 0.5, 0, 0.5], out = [], i;   // x, p, Vxx, Cxp, Vpp
    function f(t, y) {
      var w2 = Math.pow(om(t, a), 2);
      return [y[1], -w2 * y[0], 2 * y[3], y[4] - w2 * y[2], -2 * w2 * y[3]];
    }
    function rec(t) {
      var w2 = Math.pow(om(t, a), 2), x2 = y[0] * y[0] + y[2];
      out.push({ t: t, x: y[0], v: y[2], H: 0.5 * (y[1] * y[1] + y[4]) + 0.5 * w2 * x2, w: om(t, a) });
    }
    rec(0);
    for (i = 0; i < N; i++) {
      var t = i * dt, k1 = f(t, y), j,
        y2 = y.map(function (v, j) { return v + dt / 2 * k1[j]; }), k2 = f(t + dt / 2, y2),
        y3 = y.map(function (v, j) { return v + dt / 2 * k2[j]; }), k3 = f(t + dt / 2, y3),
        y4 = y.map(function (v, j) { return v + dt * k3[j]; }), k4 = f(t + dt, y4);
      for (j = 0; j < 5; j++) y[j] += dt / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
      if ((i + 1) % 50 === 0) rec((i + 1) * dt);         // every 0.05
    }
    return out;
  }
  var runC = evolve(SH), runF = evolve(0);                // frames every 0.05: index = t / 0.05
  function at(run, t) { var k = t / 0.05, i = Math.min(Math.floor(k), run.length - 2), f = k - i, a = run[i], b = run[i + 1];
    return { x: a.x + (b.x - a.x) * f, v: a.v + (b.v - a.v) * f, H: a.H + (b.H - a.H) * f, w: a.w + (b.w - a.w) * f }; }
  var C = (function () {
    var x2 = CX0 * CX0 + 0.5, x4 = Math.pow(CX0, 4) + 6 * CX0 * CX0 * 0.5 + 3 * 0.25;   // ⟨x²⟩, ⟨x⁴⟩ of the start
    var t2 = Math.PI / 4, dH = 0.5 * (Math.pow(om(t2, SH), 2) - 1);                       // H(t₂) − H(t₁) = dH · X²
    return { H0: runC[0].H, H1: runC[runC.length - 1].H, dHdt: om(0, SH) * omd(0, SH) * x2, w2: om(t2, SH), dHc: dH, dpsi: dH * Math.sqrt(x4) };
  })();

  // three levels E = 0, 1, 2 with U chosen so the maximum sits at kT = 1
  var L3 = (function () {
    var w = [1, Math.exp(-1 / KT), Math.exp(-2 / KT)], z = w[0] + w[1] + w[2], q = w.map(function (v) { return v / z; });
    return { U: q[1] + 2 * q[2], P1: q[1] };
  })();
  function lv(p1) { var p2 = (L3.U - p1) / 2, p0 = 1 - p1 - p2; return [p0, p1, p2]; }
  function ent(P) { return -P.reduce(function (s, p) { return s + (p > 0 ? p * Math.log(p) : 0); }, 0); }

  // ---------- the blackboard ----------
  var columns = [
    { name: 'A 疊加態', values: {
        4: 'δψ = 0', 5: '0', 6: '⟨[H, H]⟩ = 0', 7: '⟨H⟩ = ' + fix(A.H, 2),
        8: 'tr ρ² = ' + fix(A.pur, 2), 9: '非對角 ' + fix(A.r01, 2), 10: '非對角 ' + fix(A.r01, 2),
        11: 'S/k = ' + fix(A.S, 0), 12: '兩格各 0.50' }, mark: [10] },
    { name: 'B 熱平衡', values: {
        4: 'δψ = 0', 5: '0', 6: '⟨[H, H]⟩ = 0', 7: '⟨H⟩ = ' + fix(B.H, 2),
        8: 'tr ρ² = ' + fix(B.pur, 2), 9: '非對角 0', 10: '0',
        11: 'S/k = ' + fix(B.S, 2), 12: '相鄰比 ' + fix(B.ratio, 3), 13: 'Z = ' + fix(B.Z, 3) } },
    { name: 'C 搖晃', values: {
        4: '‖δψ‖/ε = ' + fix(C.dpsi, 2), 5: '⟨∂H/∂t⟩ = ' + fix(C.dHdt, 2), 6: '⟨[H, H]⟩ = 0',
        7: '⟨H⟩ ' + fix(C.H0, 2) + ' → ' + fix(C.H1, 2), 8: 'tr ρ² = 1.00' }, mark: [5, 7] }
  ];

  // ---------- traces ----------
  var time = [], cyc = [], p1s = [], k;
  for (k = 0; k <= 40; k++) time.push({ vars: { t: k / 4 } });
  for (k = 0; k <= 24; k++) cyc.push({ vars: { t: k * Math.PI / 12 } });
  for (k = 0; k <= 21; k++) p1s.push({ vars: { p: L3.P1 + (k - 12) * 0.02 } });
  for (k = 20; k >= 12; k--) p1s.push({ vars: { p: L3.P1 + (k - 12) * 0.02 } });   // past the top, then back to it

  // ---------- chapters and steps ----------
  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'gen', n: '01', name: '生成元', rows: [1, 2] },
    { id: 'twice', n: '02', name: '同一個實驗做兩次', rows: [3, 5] },
    { id: 'cons', n: '03', name: '能量守恆', rows: [6, 7] },
    { id: 'still', n: '04', name: '不隨時間變的態', rows: [8, 10] },
    { id: 'maxent', n: '05', name: '最亂的態', rows: [11, 13] },
    { id: 'run', n: '06', name: '代入三個例子', rows: [4, 13], bracket: false },
    { id: 'end', n: '07', name: '回顧' }
  ];
  function evT(st, d) { return st.ev ? st.ev.vars.t : d; }
  function evP(st) { return st.ev ? st.ev.vars.p : L3.P1; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 13] }, h: 1.5 },
    { id: 'U', ch: 'gen', eq: 'U', hot: ['H'], hot2: ['P'],
      notes: [['H', '生成時間平移', 'hot'], ['P', '生成空間平移', 'hot2']], h: 1.3 },
    { id: 'gen', ch: 'gen', eq: 'gen', from: 'U', say: '對 t 微分，令 t = 0', hot: ['H'],
      notes: [['H', 'A：⟨H⟩ = ' + fix(A.H, 2) + '　B：' + fix(B.H, 2), 'hot'], ['d', 'U(ε) ≈ I − iεH/ħ']], h: 1.3 },
    { id: 'once', ch: 'twice', eq: 'once', from: 'gen', say: '在 t₁ 準備 |ψ₀⟩，走一小段 ε', zoom: 'br', zfrac: 0.55, hot: ['s'],
      notes: [['I', '原地不動'], ['s', '#n-small', 'hot']], h: 1.4 },
    { id: 'twice', ch: 'twice', eq: 'twice', from: 'once', say: '在 t₂ 用同一個 |ψ₀⟩ 再做一次，相減', hot: ['d'],
      notes: [['d', 'C：ω 從 1.00 變 ' + fix(C.w2, 2) + '，‖δψ‖/ε = ' + fix(C.dpsi, 2), 'hot']], h: 1.3 },
    { id: 'dHdt', ch: 'twice', eq: 'dHdt', from: 'twice', say: '|ψ₀⟩、t₁、t₂ 都是任意的', hot: ['d'],
      notes: [['d', 'C：⟨∂H/∂t⟩ = ' + fix(C.dHdt, 2), 'hot']], h: 1.3 },
    { id: 'ehr', ch: 'cons', eq: 'ehr', from: 'dHdt', say: 'Ehrenfest 定理，Ω 取 H', hot: ['p'],
      notes: [['c', '#n-HH'], ['p', 'A、B：0　C：' + fix(C.dHdt, 2), 'hot']], h: 1.3 },
    { id: 'cons', ch: 'cons', eq: 'cons', from: 'ehr', say: '∂H/∂t = 0：第二項也沒了', hot: ['z'],
      notes: [['l', function (st) { return '固定 ⟨H⟩ = ' + fix(at(runF, evT(st, TE)).H, 2); }],
              ['z', function (st) { return '搖晃 ⟨H⟩ = ' + fix(at(runC, evT(st, TE)).H, 2); }, 'hot']],
      fig: 'spring', scrub: { trace: 'time' }, h: 2.8 },
    { id: 'rho', ch: 'still', eq: 'rho', from: 'U', say: '系綜：每個態各自照 U(t) 走', hot: ['U', 'Ud'],
      notes: [['r', 'A：tr ρ² = ' + fix(A.pur, 2) + '　B：' + fix(B.pur, 2)], ['U', 'U 么正：tr ρ² 不變', 'hot']], h: 1.3 },
    { id: 'off', ch: 'still', eq: 'off', from: 'rho', say: '#s-off', hot: ['ph'],
      notes: [['r0', 'B：非對角 = 0'],
              ['ph', function (st) { return 'A：⟨x⟩ = ' + fix(A.xAmp * Math.cos(evT(st, 0)), 2); }, 'hot']],
      fig: 'slosh', scrub: { trace: 'cyc' }, h: 2.6 },
    { id: 'still', ch: 'still', eq: 'still', from: 'off', say: 'iħ dρ/dt = [H, ρ]', hot: ['c'],
      notes: [['c', 'A：非對角 ' + fix(A.r01, 2) + '　B：0', 'hot']], h: 1.3 },
    { id: 'S', ch: 'maxent', eq: 'S', from: 'still', say: 'ρ 對角：只剩每個能階的機率', hot: ['P'],
      notes: [['P', 'A：S = 0　B：S/k = ' + fix(B.S, 2), 'hot']], h: 1.3 },
    { id: 'lag', ch: 'maxent', eq: 'lag', from: 'S', say: '條件 ΣP = 1、ΣPE = U，對每個 P 微分', hot: ['b'],
      notes: [['a', '管 ΣP = 1'],
              ['b', function (st) { var P = lv(evP(st)); return 'P<sub>1</sub>/P<sub>0</sub> = ' + fix(P[1] / P[0], 3) + '，P<sub>2</sub>/P<sub>1</sub> = ' + fix(P[2] / P[1], 3); }, 'hot']],
      fig: 'maxent', scrub: { trace: 'p1s' }, h: 2.8 },
    { id: 'boltz', ch: 'maxent', eq: 'boltz', from: 'lag', say: '解出 P，a 收進分母 Z', hot: ['b'],
      notes: [['b', 'B：kT = 1，P<sub>1</sub>/P<sub>0</sub> = ' + fix(B.ratio, 3), 'hot'], ['Z', '讓總和是 1']], h: 1.3 },
    { id: 'gibbs', ch: 'maxent', eq: 'gibbs', from: 'boltz', say: '#s-gibbs', hot: ['e'],
      notes: [['e', '#n-func', 'hot']], h: 1.3 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [4, 13] }, h: 3.4 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 13] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  function line(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); }
  function curve(f, a, b, n, X, Y) { var p = []; for (var i = 0; i <= n; i++) { var x = a + (b - a) * i / n; p.push([X(x), Y(f(x))]); } return line(p); }
  function clipTo(api, s, id, x, y, w, h) { var c = api.el('clipPath', { id: id }, s.firstChild); api.R(c, x, y, w, h); return api.el('g', { 'clip-path': 'url(#' + id + ')' }, s); }
  function lerpEv(st, key, d) { if (!st.ev) return d; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }
  function gpdf(m, v) { return function (x) { var u = x - m; return Math.exp(-u * u / (2 * v)) / Math.sqrt(2 * Math.PI * v); }; }

  // fixed vs shaken spring: the packet, the well, and ⟨H⟩ against t
  var spring = { title: 'Fig · 固定的彈簧和搖晃的彈簧', trace: 'time', make: function (api) {
    var s = api.svg('spring', W, H), XL = -3.4, XR = 3.4, BASE = 118;
    function X(x) { return 40 + (x - XL) / (XR - XL) * 360; }
    function Yd(v) { return BASE - v * 150; }
    function Yv(v) { return BASE - v * 26; }
    function Xt(t) { return 40 + t / TE * 360; }
    function Yh(h) { return 254 - (h - 0.5) / 2.5 * 96; }
    api.P(s, 'M40 ' + BASE + 'H400', 'axis');
    [-3, -2, -1, 0, 1, 2, 3].forEach(function (x) { api.P(s, 'M' + X(x) + ' ' + BASE + 'v4', 'axis'); });
    api.T(s, 404, BASE + 4, 'x', 'lab');
    var g = clipTo(api, s, 'spring-clip', 40, 4, 360, BASE - 3);
    api.P(g, curve(function (x) { return x * x / 2; }, XL, XR, 120, X, Yv), 'guide');
    var wv = api.P(g, 'M0 0', 'curve-a thin');
    var pf = api.P(g, 'M0 0', 'curve'), pa = api.P(g, 'M0 0', 'area-a'), pc = api.P(g, 'M0 0', 'curve-a');
    // ⟨H⟩ against t
    api.P(s, 'M40 ' + Yh(0.5) + 'H400', 'axis'); api.P(s, 'M40 ' + Yh(0.5) + 'V' + Yh(3), 'axis');
    [1, 2].forEach(function (h) { api.T(s, 34, Yh(h) + 4, fix(h, 0), 'lab', 'end'); api.P(s, 'M40 ' + Yh(h) + 'H400', 'guide'); });
    [0, 5, 10].forEach(function (t) { api.T(s, Xt(t), 268, fix(t, 0), 'lab', 'middle'); });
    api.T(s, 404, Yh(0.5) + 4, 't', 'lab'); api.T(s, 46, Yh(3) + 4, '⟨H⟩', 'lab');
    var cc = api.el('clipPath', { id: 'spring-t' }, s.firstChild), cr = api.R(cc, 38, 140, 0, 120);
    var gt = api.el('g', { 'clip-path': 'url(#spring-t)' }, s);
    api.P(gt, line(runF.map(function (f) { return [Xt(f.t), Yh(f.H)]; })), 'curve');
    api.P(gt, line(runC.map(function (f) { return [Xt(f.t), Yh(f.H)]; })), 'curve-a');
    var q1 = api.el('circle', { r: 4, class: 'dot dot-z' }, s), q2 = api.el('circle', { r: 4.5, class: 'dot dot-a' }, s);
    var RX = 430;
    var r0 = M(api, s, RX, 40, '', 'md'), r1 = M(api, s, RX, 80, ''), r2 = M(api, s, RX, 110, '', 'hl'), r3 = M(api, s, RX, 146, '', 'sm');
    api.T(s, RX, 186, '黑：固定的彈簧', 'lab'); api.T(s, RX, 206, '橘：搖晃的彈簧', 'lab'); api.T(s, RX, 226, '灰線：位能', 'lab');
    return { node: s, set: function (st) {
      var t = lerpEv(st, 't', TE), tE = evT(st, TE), a = at(runF, t), b = at(runC, t);
      api.set(wv, 'd', curve(function (x) { return b.w * b.w * x * x / 2; }, XL, XR, 120, X, Yv));
      api.set(pf, 'd', curve(gpdf(a.x, a.v), XL, XR, 200, X, Yd));
      var d = curve(gpdf(b.x, b.v), XL, XR, 200, X, Yd);
      api.set(pc, 'd', d); api.set(pa, 'd', d + 'L' + X(XR) + ' ' + BASE + 'L' + X(XL) + ' ' + BASE + 'Z');
      api.set(cr, 'width', (Xt(t) - 38 + 2).toFixed(1));
      api.set(q1, 'cx', Xt(t).toFixed(1)); api.set(q1, 'cy', Yh(a.H).toFixed(1));
      api.set(q2, 'cx', Xt(t).toFixed(1)); api.set(q2, 'cy', Yh(b.H).toFixed(1));
      api.txt(r0, 't = ' + fix(tE, 2));
      api.txt(r1, '固定 ⟨H⟩ = ' + fix(at(runF, tE).H, 2));
      api.txt(r2, '搖晃 ⟨H⟩ = ' + fix(at(runC, tE).H, 2));
      api.txt(r3, 'ω = ' + fix(at(runC, tE).w, 2));
    } };
  } };

  // A sloshes, B stays: |ψ(x, t)|² for (|0⟩ + |1⟩)/√2 against the thermal density
  var PI4 = Math.pow(Math.PI, -0.25);
  function phi0(x) { return PI4 * Math.exp(-x * x / 2); }
  function phi1(x) { return Math.SQRT2 * x * phi0(x); }
  function densA(t) { return function (x) { var a = phi0(x), b = phi1(x); return (a * a + b * b + 2 * a * b * Math.cos(t)) / 2; }; }
  var slosh = { title: 'Fig · 疊加態在晃，熱平衡不動', trace: 'cyc', make: function (api) {
    var s = api.svg('slosh', W, H), XL = -3.4, XR = 3.4, BASE = 190;
    function Xa(x) { return 24 + (x - XL) / (XR - XL) * 256; }
    function Xb(x) { return 320 + (x - XL) / (XR - XL) * 256; }
    function Y(v) { return BASE - v * 230; }
    api.T(s, 24, 22, 'A 疊加態', 'lab'); api.T(s, 320, 22, 'B 熱平衡', 'lab');
    [Xa, Xb].forEach(function (X) {
      api.P(s, 'M' + X(XL) + ' ' + BASE + 'H' + X(XR), 'axis');
      [-2, 0, 2].forEach(function (x) { api.P(s, 'M' + X(x) + ' ' + BASE + 'v4', 'axis'); api.T(s, X(x), BASE + 18, fix(x, 0), 'lab', 'middle'); });
    });
    var ga = clipTo(api, s, 'slosh-a', 24, 30, 256, BASE - 30), gb = clipTo(api, s, 'slosh-b', 320, 30, 256, BASE - 30);
    api.P(ga, curve(densA(0), XL, XR, 160, Xa, Y), 'curve ghost');
    var aa = api.P(ga, 'M0 0', 'area-a'), ac = api.P(ga, 'M0 0', 'curve-a');
    var bd = curve(gpdf(0, B.vx), XL, XR, 160, Xb, Y);
    api.P(gb, bd + 'L' + Xb(XR) + ' ' + BASE + 'L' + Xb(XL) + ' ' + BASE + 'Z', 'area-b'); api.P(gb, bd, 'curve');
    var ma = api.el('circle', { r: 4.5, cy: BASE, class: 'dot dot-a' }, s);
    api.el('circle', { r: 4, cx: Xb(0), cy: BASE, class: 'dot dot-z' }, s);
    var r0 = M(api, s, 24, 236, '', 'hl'), r1 = M(api, s, 24, 260, '', 'sm');
    M(api, s, 320, 236, '⟨x⟩ = 0'); M(api, s, 320, 260, '非對角項 0', 'sm');
    var rt = M(api, s, 576, 22, '', 'sm', 'end');
    return { node: s, set: function (st) {
      var t = lerpEv(st, 't', 0), tE = evT(st, 0), d = curve(densA(t), XL, XR, 160, Xa, Y);
      api.set(ac, 'd', d); api.set(aa, 'd', d + 'L' + Xa(XR) + ' ' + BASE + 'L' + Xa(XL) + ' ' + BASE + 'Z');
      api.set(ma, 'cx', Xa(A.xAmp * Math.cos(t)).toFixed(1));
      api.txt(r0, '⟨x⟩ = ' + fix(A.xAmp * Math.cos(tE), 2));
      api.txt(r1, '非對角項 ' + fix(A.r01, 2) + '，轉了 ' + fix(tE / Math.PI, 2) + 'π');
      api.txt(rt, 't = ' + fix(tE / Math.PI, 2) + 'π');
    } };
  } };

  // three levels, mean energy fixed: slide P₁ and find the top of S
  var PMAX = L3.U;
  var maxent = { title: 'Fig · 平均能量固定，找最大的熵', trace: 'p1s', make: function (api) {
    var s = api.svg('maxent', W, H), BB = 214, BH = 190;
    function Xp(p) { return 310 + p / PMAX * 250; }
    function Ys(v) { return 214 - v / 1.0 * 170; }
    api.P(s, 'M30 ' + BB + 'H250', 'axis');
    var bars = [], vals = [];
    [0, 1, 2].forEach(function (n) {
      var x = 50 + n * 70;
      bars.push(api.R(s, x, BB, 46, 0, n === 1 ? 'sq-a' : 'sq'));
      vals.push(M(api, s, x + 23, BB - 6, '', 'sm', 'middle'));
      M(api, s, x + 23, BB + 22, 'E = ' + n, 'sm', 'middle');
    });
    api.T(s, 30, 22, '每個能階的機率', 'lab');
    // S against P₁
    api.P(s, 'M310 ' + Ys(0) + 'H560', 'axis'); api.P(s, 'M310 ' + Ys(0) + 'V' + Ys(1), 'axis');
    [0.5, 1].forEach(function (v) { api.T(s, 304, Ys(v) + 4, fix(v, 1), 'lab', 'end'); });
    api.T(s, 316, 22, '熵 S/k，橫軸是中間那格的機率', 'lab');
    var pts = [];
    for (var i = 0; i <= 160; i++) { var p = PMAX * i / 160; pts.push([Xp(p), Ys(ent(lv(p)))]); }
    api.P(s, line(pts), 'curve');
    api.P(s, 'M' + Xp(L3.P1).toFixed(1) + ' ' + Ys(0) + 'V' + Ys(1), 'guide');
    M(api, s, Xp(L3.P1), BB + 22, fix(L3.P1, 3), 'sm', 'middle');
    M(api, s, Xp(0), BB + 22, '0', 'sm', 'middle'); M(api, s, Xp(PMAX), BB + 22, fix(PMAX, 3), 'sm', 'middle');
    var dot = api.el('circle', { r: 5, class: 'dot dot-a' }, s);
    var r0 = M(api, s, 316, 254, '', 'hl'), r1 = M(api, s, 30, 254, '', 'sm');
    return { node: s, set: function (st) {
      var p = lerpEv(st, 'p', L3.P1), P = lv(p), pE = evP(st), PE = lv(pE);
      P.forEach(function (v, n) { api.set(bars[n], 'y', (BB - v * BH).toFixed(1)); api.set(bars[n], 'height', (v * BH).toFixed(1)); api.set(vals[n], 'y', (BB - v * BH - 6).toFixed(1)); });
      PE.forEach(function (v, n) { api.txt(vals[n], fix(v, 3)); });
      api.set(dot, 'cx', Xp(p).toFixed(1)); api.set(dot, 'cy', Ys(ent(P)).toFixed(1));
      api.txt(r0, 'S/k = ' + fix(ent(PE), 3));
      api.txt(r1, '平均能量固定 ' + fix(L3.U, 3));
    } };
  } };

  // exposed for the build-time check (node) and the console; not used by the page
  window.__timeTranslation = { A: A, B: B, C: C, L3: L3, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { time: time, cyc: cyc, p1s: p1s },
    figs: { spring: spring, slosh: slosh, maxent: maxent },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
