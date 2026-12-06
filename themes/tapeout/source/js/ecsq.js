// Entropy-constrained scalar quantizer (ECSQ) for a Gaussian source N(0, 1), squared error.
// Rate is the ideal code length l_i = -log2 p_i (what an arithmetic coder approaches).
// Every number on screen is computed below; nothing is typed in by hand.
(function () {
  'use strict';

  // ---------- Gaussian cell integrals (closed form) ----------
  function erf(x) {
    var s = x < 0 ? -1 : 1; x = Math.abs(x);
    var t = 1 / (1 + 0.3275911 * x);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  }
  function Phi(x) { return x === Infinity ? 1 : x === -Infinity ? 0 : 0.5 * (1 + erf(x / Math.SQRT2)); }
  function pdf(x) { return isFinite(x) ? Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) : 0; }
  function xpdf(x) { return isFinite(x) ? x * pdf(x) : 0; }
  // probability, centroid and squared error of reconstructing [a, b) as y
  function cell(a, b, y) {
    var P = Phi(b) - Phi(a), m1 = pdf(a) - pdf(b), m2 = P + xpdf(a) - xpdf(b);
    return { P: P, c: P > 1e-15 ? m1 / P : y, d: m2 - 2 * y * m1 + y * y * P };
  }

  // Encoder rule: pick i minimizing (x - y_i)^2 + lam * l_i. The cells are the pieces of the lower
  // envelope of those parabolas; a level whose parabola never touches the envelope is dropped.
  function envelope(y, l, lam) {
    y = y.slice(); l = l.slice();
    for (;;) {
      var b = [-Infinity], i, k = -1;
      for (i = 0; i < y.length - 1; i++) b.push((y[i] + y[i + 1]) / 2 + lam * (l[i + 1] - l[i]) / (2 * (y[i + 1] - y[i])));
      b.push(Infinity);
      for (i = 0; i < y.length; i++) if (b[i] >= b[i + 1]) { k = i; break; }
      if (k < 0) return { y: y, l: l, b: b };
      y.splice(k, 1); l.splice(k, 1);
    }
  }
  // D, rate with the given code lengths R = sum p l, entropy H
  function measure(y, b, l) {
    var D = 0, R = 0, H = 0, ps = [];
    for (var i = 0; i < y.length; i++) {
      var c = cell(b[i], b[i + 1], y[i]);
      D += c.d; R += c.P * l[i]; if (c.P > 0) H -= c.P * Math.log2(c.P); ps.push(c.P);
    }
    return { D: D, R: R, H: H, ps: ps };
  }
  // decoder + code update: centroids and -log2 p of the non-empty cells
  function update(y, b) {
    var ny = [], nl = [];
    for (var i = 0; i < y.length; i++) {
      var c = cell(b[i], b[i + 1], y[i]);
      if (c.P < 1e-13) continue;
      ny.push(c.c); nl.push(-Math.log2(c.P));
    }
    return { y: ny, l: nl };
  }
  function lloyd(N) {
    var y = [], b, i, it;
    for (i = 0; i < N; i++) y.push(-2 + 4 * (i + 0.5) / N);
    for (it = 0; it <= 1500; it++) {
      b = [-Infinity]; for (i = 0; i < N - 1; i++) b.push((y[i] + y[i + 1]) / 2); b.push(Infinity);
      if (it < 1500) y = update(y, b).y;
    }
    var m = measure(y, b, y.map(function () { return Math.log2(N); }));
    return { y: y, b: b, D: m.D, H: m.H, ps: m.ps, l: m.ps.map(function (p) { return -Math.log2(p); }) };
  }
  // ECSQ design (Chou, Lookabaugh & Gray): start fine, alternate envelope / centroid / lengths
  function solve(lam) {
    var y = [], l = [], e, u, k;
    for (k = -30; k <= 30; k++) { y.push(k * 0.2); l.push(0); }
    for (k = 0; k < 220; k++) { e = envelope(y, l, lam); u = update(e.y, e.b); y = u.y; l = u.l; }
    e = envelope(y, l, lam);
    var m = measure(e.y, e.b, e.l);
    return { lam: lam, y: e.y, l: e.l, b: e.b, D: m.D, R: m.H, ps: m.ps };
  }
  function bisect(f, lo, hi) { for (var i = 0; i < 40; i++) { var m = (lo + hi) / 2; if (f(m)) lo = m; else hi = m; } return (lo + hi) / 2; }

  // ---------- the numbers this page is built on ----------
  var LM4 = lloyd(4), LM2 = lloyd(2), LM8 = lloyd(8);
  var D_REF = LM4.D;                                                   // compare everything at Lloyd-Max 4's distortion
  var LAM_STAR = bisect(function (lam) { return solve(lam).D < D_REF; }, 0.1, 0.3);
  var STAR = solve(LAM_STAR);
  var R_SHANNON = 0.5 * Math.log2(1 / D_REF);
  var GAP = 0.5 * Math.log2(Math.PI * Math.E / 6);                     // Gish-Pierce high-rate gap
  var LAM_COST = 0.4, FEAT = 1.05;                                     // stop 03: lambda sweep, featured sample
  var FLIP = ((FEAT - LM4.y[3]) * (FEAT - LM4.y[3]) - (FEAT - LM4.y[2]) * (FEAT - LM4.y[2])) / (LM4.l[2] - LM4.l[3]);
  var LAM_IT = 0.15, IT_N = 40;
  var IT = (function () {                                              // stop 04: 17 levels, step 0.5, fixed 4.09-bit code
    var y = [], l = [], out = [], k;
    for (k = -8; k <= 8; k++) { y.push(k * 0.5); l.push(Math.log2(17)); }
    for (k = 0; k <= IT_N; k++) {
      var e = envelope(y, l, LAM_IT), m = measure(e.y, e.b, e.l), u = update(e.y, e.b);
      out.push({ y: e.y, l: e.l, b: e.b, D: m.D, R: m.R, J: m.D + LAM_IT * m.R, ny: u.y, nl: u.l });
      y = u.y; l = u.l;
    }
    return out;
  })();
  var SW = [], SW_HI = 0.9, SW_LO = 0.03, SW_N = 96;                  // stop 05: lambda grid
  for (var g0 = 0; g0 < SW_N; g0++) SW.push(solve(Math.exp(Math.log(1.0) + (Math.log(0.025) - Math.log(1.0)) * g0 / (SW_N - 1))));
  var SW_CURVE = SW.slice().sort(function (a, b) { return a.R - b.R; });

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LM2: LM2, LM4: LM4, LM8: LM8, STAR: STAR, LAM_STAR: LAM_STAR, R_SHANNON: R_SHANNON, GAP: GAP, FLIP: FLIP, IT: IT, SW: SW };
    return;
  }

  var root = document.querySelector('[data-explainer]');
  if (!root || !window.Explainer) return;

  var BEATS = [['intro', 1.4], ['fixed', 1.6], ['entropy', 1.8], ['cost', 2.6], ['iterate', 3], ['sweep', 3], ['result', 2.2]];
  var SHOTS = [
    ['intro', 0, 500, -60, 1150], ['intro', 1, 500, -40, 1100],
    ['fixed', 0.2, 500, -10, 1060], ['fixed', 1, 500, -10, 1060],
    ['entropy', 0.2, 500, -10, 1060], ['entropy', 1, 500, -10, 1060],
    ['cost', 0.15, 500, -330, 1150], ['cost', 1, 500, -330, 1150],
    ['iterate', 0.08, 500, -255, 1450], ['iterate', 1, 500, -255, 1450],
    ['sweep', 0.12, 500, -345, 1250], ['sweep', 1, 500, -345, 1250],
    ['result', 0.12, 690, -455, 720], ['result', 0.75, 690, -455, 720], ['result', 1, 500, -345, 1250]
  ];
  root.style.setProperty('--ex-weight', BEATS.reduce(function (s, b) { return s + b[1]; }, 0));
  root.style.setProperty('--ex-stops', BEATS.length - 1);

  Explainer.mount(root, {
    beats: BEATS, shots: SHOTS, hold: 0.35, narrowZoom: 0.75,
    regionFade: function () { return 1; },
    build: build
  }, Explainer.scrollDriver({ track: '.ex-track', stage: '.ex-stage', panel: '.ex-panel', autoplayMs: 80000 }));

  function build(api) {
    var seg = api.seg, ease = api.ease, lerp = api.lerp, r1 = api.r1, el = api.el, T = api.T, set = api.set, show = api.show;
    var text = api.text, wire = api.wire, draw = api.draw, hide = api.hide, live = api.live;

    function num(v, d) { var s = v.toFixed(d == null ? 3 : d); if (Number(s) === 0) s = s.replace('-', ''); return s.replace('-', '−'); }
    function db(D) { return -10 * Math.log10(D); }
    function lerpArr(a, b, k) { return a.map(function (v, i) { return isFinite(v) ? lerp(v, b[i], k) : v; }); }

    // ---------- world geometry ----------
    var XMIN = -4.2, XMAX = 4.2, XS = 105;                    // x -> world X
    function X(x) { return 500 + x * XS; }
    var PS = 560;                                             // pdf height scale
    var CBASE = -350, CS = 120, CMAX = 2.2;                   // cost panel
    function CY(c) { return CBASE - c * CS; }
    var BIT_Y = 36, BIT = 22, BIT_GAP = 26, BIT_MAX = 6;      // code-length squares under each level
    var KX = 140, KY = -360, RS = 235, DS = 360, RMAX = 3.4;  // D-R chart (takes the cost panel's place from stop 05)
    function KXr(R) { return KX + R * RS; }
    function KYd(D) { return KY - D * DS; }
    var POOL = 64;

    var g = api.region({ cy: 0 });

    // ---- cost panel (stop 03 on) ----
    var costG = hide(el('g', {}, g));
    el('line', { x1: 60, y1: CBASE, x2: 940, y2: CBASE, class: 'axis' }, costG);
    var eq = T(costG, 70, -652, '', 'eq');
    el('tspan', {}, eq, '代價ᵢ(x) = ');
    var eqD = el('tspan', { class: 'c-ink' }, eq, '(x − yᵢ)²');
    el('tspan', {}, eq, ' + ');
    var eqR = el('tspan', { class: 'c-a' }, eq, 'λ·ℓᵢ');
    T(costG, 948, CBASE + 5, '0', 't-s');
    var lamLab = T(costG, 652, -652, 'λ', 't-h end');
    var lamBar = el('rect', { x: 662, y: -664, width: 0, height: 13, class: 'lam-bar' }, costG);
    var lamVal = T(costG, 670, -652, '', 't-h');
    var parG = el('g', {}, costG), liftG = el('g', {}, costG);
    var pars = [], lifts = [];
    for (var i = 0; i < POOL; i++) {
      pars.push(hide(el('path', { class: 'para' }, parG)));
      lifts.push(hide(el('line', { class: 'lift' }, liftG)));
    }
    var env = el('path', { class: 'envelope' }, costG);
    // featured sample x = 1.05 in the cost panel
    var featG = hide(el('g', {}, g));
    var featLine = el('line', { x1: X(FEAT), x2: X(FEAT), y1: 0, y2: CY(CMAX), class: 'guide' }, featG);
    var featC = [el('circle', { r: 6, cx: X(FEAT), class: 'cdot' }, featG), el('circle', { r: 6, cx: X(FEAT), class: 'cdot' }, featG)];
    var featLab = T(featG, X(FEAT) + 8, CY(CMAX) - 12, '', 't-b halo');
    // iteration strip (stop 04)
    var itG = hide(el('g', {}, g));
    var itStrip = T(itG, 70, -700, '', 'eq small');
    var itSteps = [['① yᵢ ← 格子的質心', 1], ['② ℓᵢ ← −log₂ pᵢ', 2], ['③ 邊界 ← 下包絡', 3]].map(function (s, k) {
      if (k) el('tspan', {}, itStrip, '　→　');
      return el('tspan', {}, itStrip, s[0]);
    });
    var itCount = T(itG, 930, -700, '', 't-b end');

    // ---- pdf panel ----
    var pdfG = el('g', {}, g);
    var bandG = el('g', {}, pdfG), bands = [];
    for (i = 0; i < POOL; i++) bands.push(hide(el('path', { class: 'band' + (i % 2 ? ' alt' : '') }, bandG)));
    var curve = (function () {
      var d = '';
      for (var x = XMIN; x <= XMAX + 1e-9; x += 0.05) d += (d ? 'L' : 'M') + r1(X(x)) + ' ' + r1(-pdf(x) * PS);
      return wire(pdfG, d, 'pdf');
    })();
    var axisG = hide(el('g', {}, pdfG));
    el('line', { x1: 60, y1: 0, x2: 940, y2: 0, class: 'axis' }, axisG);
    [-4, -3, -2, -1, 0, 1, 2, 3, 4].forEach(function (v) {
      el('line', { x1: X(v), x2: X(v), y1: 0, y2: 5, class: 'axis' }, axisG);
      T(axisG, X(v), 22, num(v, 0), 't-s mid');
    });
    T(axisG, 952, 5, 'x', 't-s');
    var bndG = el('g', {}, g), bnds = [];
    for (i = 0; i < POOL; i++) bnds.push(hide(el('line', { class: 'bnd' }, bndG)));
    var dotG = el('g', {}, g), dots = [], plabs = [];
    for (i = 0; i < POOL; i++) {
      dots.push(hide(el('circle', { r: 5, cy: 0, class: 'lvl' }, dotG)));
      plabs.push(hide(T(dotG, 0, -24, '', 't-s mid halo')));
    }
    var deadLab = hide(T(g, 500, -150, '死區：大多數樣本直接送 0', 't-h mid halo'));
    // readouts (on the picture, so narrow screens see them)
    var rD = hide(T(g, 70, -290, '', 't-b')), rR = hide(T(g, 70, -264, '', 't-b'));
    var rL = hide(T(g, 930, -290, '', 't-h end')), rN = hide(T(g, 930, -264, '', 't-s end'));

    // ---- samples (intro) ----
    var rnd = api.mulberry32(11), SAMP = [];
    while (SAMP.length < 12) {
      var u1 = rnd(), u2 = rnd(), z = Math.sqrt(-2 * Math.log(u1 + 1e-12)) * Math.cos(2 * Math.PI * u2);
      if (Math.abs(z) < 3.6) SAMP.push(z);
    }
    SAMP.push(FEAT);
    var sampG = el('g', {}, g), samps = SAMP.map(function () { return hide(el('circle', { r: 6, class: 'samp' }, sampG)); });
    var sampLab = hide(T(g, X(FEAT) + 14, -78, '', 't-b halo'));
    var featDot = hide(el('circle', { r: 7, cx: X(FEAT), cy: -10, class: 'samp feat' }, g));

    // ---- code-length squares ----
    var bitG = hide(el('g', {}, g)), bits = [];
    for (i = 0; i < POOL; i++) {
      var sq = [];
      for (var j = 0; j < BIT_MAX; j++) sq.push(hide(el('rect', { y: BIT_Y + j * BIT_GAP, height: 0, class: 'bit' }, bitG)));
      bits.push({ sq: sq, lab: hide(T(bitG, 0, 0, '', 't-s mid')) });
    }
    T(bitG, 60, BIT_Y + BIT_MAX * BIT_GAP + 30, '每格的碼長 ℓᵢ（一格方塊 = 1 bit）', 't-s');

    // ---- D-R chart (stop 05 on) ----
    var chartG = hide(el('g', {}, g));
    var clip = el('clipPath', { id: 'ecsq-clip' }, chartG);
    el('rect', { x: KX, y: KYd(1), width: RMAX * RS, height: DS }, clip);
    el('line', { x1: KX, y1: KY, x2: KXr(RMAX), y2: KY, class: 'axis' }, chartG);
    el('line', { x1: KX, y1: KY, x2: KX, y2: KYd(1.02), class: 'axis' }, chartG);
    [0, 1, 2, 3].forEach(function (r) { el('line', { x1: KXr(r), x2: KXr(r), y1: KY, y2: KY + 5, class: 'axis' }, chartG); T(chartG, KXr(r), KY + 22, String(r), 't-s mid'); });
    [0.25, 0.5, 0.75, 1].forEach(function (d) { el('line', { x1: KX - 5, x2: KX, y1: KYd(d), y2: KYd(d), class: 'axis' }, chartG); T(chartG, KX - 10, KYd(d) + 5, num(d, 2), 't-s end'); });
    T(chartG, KXr(RMAX) + 8, KY + 5, 'R', 't-b');
    T(chartG, KX + 10, KYd(1.02) + 4, 'D', 't-b');
    var shannon = (function () {
      var d = '';
      for (var r = 0; r <= RMAX + 1e-9; r += 0.05) d += (d ? 'L' : 'M') + r1(KXr(r)) + ' ' + r1(KYd(Math.pow(2, -2 * r)));
      return wire(chartG, d, 'shannon');
    })();
    var ecCurve = wire(chartG, SW_CURVE.filter(function (s) { return s.R <= RMAX; }).map(function (s, k) {
      return (k ? 'L' : 'M') + r1(KXr(s.R)) + ' ' + r1(KYd(s.D));
    }).join(''), 'ec-curve');
    var lmG = hide(el('g', {}, chartG));
    [[LM2, 1, '2 格'], [LM4, 2, '4 格'], [LM8, 3, '8 格']].forEach(function (q) {
      el('circle', { cx: r1(KXr(q[1])), cy: r1(KYd(q[0].D)), r: 6, class: 'lm' }, lmG);
      if (q[1] > 1) el('circle', { cx: r1(KXr(q[0].H)), cy: r1(KYd(q[0].D)), r: 5, class: 'lm hollow' }, lmG);
      T(lmG, r1(KXr(q[1]) + 9), r1(KYd(q[0].D) + 20), q[2], 't-n halo');
    });
    var tanG = el('g', { 'clip-path': 'url(#ecsq-clip)' }, chartG);
    var tan = hide(el('line', { class: 'tangent' }, tanG));
    // legend (top right of the chart, where the curves never go)
    var LG = KXr(2.2), legG = hide(el('g', {}, chartG));
    function legRow(k, sym, label, cls) {
      var y = KYd(0.965) + k * 25;
      if (sym === 'line') el('line', { x1: LG, x2: LG + 30, y1: y - 5, y2: y - 5, class: cls }, legG);
      else el('circle', { cx: LG + 15, cy: y - 5, r: 5.5, class: cls }, legG);
      return T(legG, LG + 42, y, label, 't-s');
    }
    legRow(0, 'line', 'ECSQ（每個 λ 設計一次）', 'ec-curve');
    legRow(1, 'line', 'Shannon 下界 D = 2^(−2R)', 'shannon');
    legRow(2, 'dot', 'Lloyd-Max 固定碼長', 'lm');
    legRow(3, 'dot', 'Lloyd-Max + 熵編碼', 'lm hollow');
    var tanRow = hide(el('g', {}, legG));
    el('line', { x1: LG, x2: LG + 30, y1: KYd(0.965) + 95, y2: KYd(0.965) + 95, class: 'tangent' }, tanRow);
    var tanLab = T(tanRow, LG + 42, KYd(0.965) + 100, '', 't-h');
    var cur = hide(el('circle', { r: 7, class: 'cur' }, chartG));
    // result overlay: one distortion, four rates
    var resG = hide(el('g', {}, chartG));
    el('line', { x1: KX, x2: KXr(RMAX), y1: r1(KYd(D_REF)), y2: r1(KYd(D_REF)), class: 'dref' }, resG);
    T(resG, KXr(RMAX), r1(KYd(D_REF)) - 8, 'D = ' + num(D_REF, 4), 't-s end halo');
    var RES = [[R_SHANNON, 'Shannon 下界 ', 'sh'], [STAR.R, 'ECSQ ', 'ec'], [LM4.H, 'Lloyd-Max + 熵編碼 ', 'lh'], [2, 'Lloyd-Max 固定碼 ', 'lm']];
    var resItems = RES.map(function (r, k) {
      var x = r1(KXr(r[0])), y = r1(KYd(D_REF)), ly = r1(KYd(0.45) + k * 25), lx = r1(KXr(2.3));
      var ig = hide(el('g', { class: 'res-' + r[2] }, resG));
      el('path', { d: 'M' + x + ' ' + y + 'V' + ly + 'H' + (lx - 6), class: 'leader' }, ig);
      el('circle', { cx: x, cy: y, r: 5, class: 'mk' }, ig);
      T(ig, lx, ly + 5, r[1] + num(r[0], 3) + ' bits', 'halo lab');
      return ig;
    });
    var brace = hide(el('g', {}, resG));
    (function () {
      var a = r1(KXr(R_SHANNON)), b = r1(KXr(STAR.R)), y = r1(KYd(D_REF) + 14);
      el('path', { d: 'M' + a + ' ' + (y - 5) + 'V' + y + 'H' + b + 'V' + (y - 5), class: 'brace' }, brace);
      T(brace, r1((a + b) / 2), y + 18, '差 ' + num(STAR.R - R_SHANNON, 3) + ' bit', 't-h mid halo');
    })();

    // ---------- quantizer state at any scroll position ----------
    function lamCost(t) { return LAM_COST * ease(seg(t, 0.15, 0.8)); }
    function itF(t) {
      var u = seg(t, 0.06, 0.94);
      return u < 0.4 ? u / 0.4 : 1 + (IT_N - 1) * Math.pow((u - 0.4) / 0.6, 1.5);
    }
    function itState(f) {
      var i = Math.min(Math.floor(f), IT_N - 1), fr = Math.min(1, f - i), s = IT[i], n = IT[i + 1];
      var k1 = ease(seg(fr, 0, 1 / 3)), k2 = ease(seg(fr, 1 / 3, 2 / 3)), k3 = ease(seg(fr, 2 / 3, 1));
      var phase = fr <= 0 ? 0 : fr < 1 / 3 ? 1 : fr < 2 / 3 ? 2 : 3, it = fr >= 1 ? i + 1 : i;
      if (s.ny.length !== s.y.length || n.y.length !== s.ny.length) {
        var q = fr < 0.5 ? s : n;
        return { y: q.y, l: q.l, b: q.b, lam: LAM_IT, phase: phase, it: it };
      }
      return { y: lerpArr(s.y, s.ny, k1), l: lerpArr(s.l, s.nl, k2), b: lerpArr(s.b, n.b, k3), lam: LAM_IT, phase: phase, it: it };
    }
    function lamSweep(t) {
      var u = seg(t, 0.06, 0.94), L = Math.log;
      if (u >= 1) return LAM_STAR;
      if (u < 0.3) return Math.exp(lerp(L(LAM_IT), L(SW_HI), ease(u / 0.3)));
      if (u < 0.82) return Math.exp(lerp(L(SW_HI), L(SW_LO), ease((u - 0.3) / 0.52)));
      return Math.exp(lerp(L(SW_LO), L(LAM_STAR), ease((u - 0.82) / 0.18)));
    }
    function nearestSW(lam) {
      if (lam === LAM_STAR) return STAR;
      var best = SW[0];
      SW.forEach(function (s) { if (Math.abs(Math.log(s.lam / lam)) < Math.abs(Math.log(best.lam / lam))) best = s; });
      return best;
    }
    function state(t) {
      if (t.result > 0) return { y: STAR.y, l: STAR.l, b: STAR.b, lam: LAM_STAR, kind: 'sweep' };
      if (t.sweep > 0) { var lam = lamSweep(t.sweep), s = nearestSW(lam); return { y: s.y, l: s.l, b: s.b, lam: lam, kind: 'sweep' }; }
      if (t.iterate > 0) { var q = itState(itF(t.iterate)); q.kind = 'iterate'; return q; }
      if (t.cost > 0) { var lc = lamCost(t.cost), e = envelope(LM4.y, LM4.l, lc); return { y: e.y, l: e.l, b: e.b, lam: lc, kind: 'cost' }; }
      var k = ease(seg(t.entropy, 0.1, 0.7));
      return { y: LM4.y, l: LM4.l.map(function (v) { return lerp(2, v, k); }), b: LM4.b, lam: 0, kind: 'lm' };
    }

    // ---------- drawing ----------
    function bandPath(a, c) {
      var d = 'M' + r1(X(a)) + ' 0', n = Math.max(2, Math.ceil((c - a) / 0.05));
      for (var k = 0; k <= n; k++) { var x = a + (c - a) * k / n; d += 'L' + r1(X(x)) + ' ' + r1(-pdf(x) * PS); }
      return d + 'L' + r1(X(c)) + ' 0Z';
    }
    function drawQuantizer(Q, vis, costVis) {
      var m = Q.y.length, i, j;
      for (i = 0; i < POOL; i++) {
        var on = i < m && vis.cells > 0;
        var a = on ? Math.max(Q.b[i], XMIN) : 0, c = on ? Math.min(Q.b[i + 1], XMAX) : 0;
        var inView = on && c > a + 1e-6;
        set(bands[i], 'd', inView ? bandPath(a, c) : 'M0 0');
        show(bands[i], inView ? vis.cells : 0);
        // boundary to the right of cell i
        var bx = i < m - 1 ? Q.b[i + 1] : NaN, bOn = vis.cells > 0 && bx > XMIN && bx < XMAX;
        set(bnds[i], 'x1', bOn ? r1(X(bx)) : 0); set(bnds[i], 'x2', bOn ? r1(X(bx)) : 0); set(bnds[i], 'y1', 0); set(bnds[i], 'y2', bOn ? r1(lerp(-250, CY(CMAX), costVis)) : 0);
        show(bnds[i], bOn ? vis.cells : 0);
        var lv = i < m && Q.y[i] > XMIN && Q.y[i] < XMAX && vis.cells > 0;
        set(dots[i], 'cx', lv ? r1(X(Q.y[i])) : 0);
        show(dots[i], lv ? vis.cells : 0);
        // probability label
        var P = inView ? Phi(Q.b[i + 1]) - Phi(Q.b[i]) : 0, wpx = inView ? (c - a) * XS : 0;
        var pOn = lv && wpx > 62 && P > 0.005;
        set(plabs[i], 'x', pOn ? r1(X(Q.y[i])) : 0); text(plabs[i], pOn ? num(P, 3) : '');
        show(plabs[i], pOn ? vis.p : 0);
        // code-length squares
        var bOnSq = lv && vis.bits > 0 && wpx > 14, w = Math.min(BIT, wpx - 8);
        for (j = 0; j < BIT_MAX; j++) {
          var sq = bits[i].sq[j], fill = bOnSq ? Math.max(0, Math.min(1, Q.l[i] - j)) : 0;
          set(sq, 'x', fill > 0 ? r1(X(Q.y[i]) - w / 2) : 0); set(sq, 'width', fill > 0 ? r1(w) : 0); set(sq, 'height', fill > 0 ? r1(BIT * fill) : 0);
          show(sq, fill > 0 ? 1 : 0);
        }
        var lOn = bOnSq && wpx > 56;
        set(bits[i].lab, 'x', lOn ? r1(X(Q.y[i])) : 0);
        set(bits[i].lab, 'y', lOn ? r1(BIT_Y + Math.min(BIT_MAX, Math.ceil(Q.l[i] - 1e-9)) * BIT_GAP + 14) : 0);
        text(bits[i].lab, !lOn ? '' : Q.l[i] > BIT_MAX ? num(Q.l[i], 1) : num(Q.l[i], 2));
        show(bits[i].lab, lOn ? 1 : 0);
        // cost parabola + lift
        var pOk = i < m && costVis > 0 && Q.lam * Q.l[i] < CMAX, lOk = false, pd = 'M0 0';
        if (pOk) {
          var h = Q.lam * Q.l[i], half = Math.sqrt(CMAX - h), x0 = Math.max(XMIN, Q.y[i] - half), x1 = Math.min(XMAX, Q.y[i] + half);
          if (x1 > x0) {
            var d = '';
            for (j = 0; j <= 24; j++) { var x = lerp(x0, x1, j / 24); d += (j ? 'L' : 'M') + r1(X(x)) + ' ' + r1(CY((x - Q.y[i]) * (x - Q.y[i]) + h)); }
            pd = d;
          } else pOk = false;
          lOk = Q.y[i] > XMIN && Q.y[i] < XMAX && h > 0.004;
        }
        set(pars[i], 'd', pOk ? pd : 'M0 0');
        set(lifts[i], 'x1', lOk ? r1(X(Q.y[i])) : 0); set(lifts[i], 'x2', lOk ? r1(X(Q.y[i])) : 0); set(lifts[i], 'y1', lOk ? CBASE : 0); set(lifts[i], 'y2', lOk ? r1(CY(Q.lam * Q.l[i])) : 0);
        show(lifts[i], lOk ? 1 : 0);
        show(pars[i], pOk ? 1 : 0);
      }
      if (costVis > 0) {
        var d2 = '', pen = false;
        for (var x2 = XMIN; x2 <= XMAX + 1e-9; x2 += 0.025) {
          var best = Infinity;
          for (i = 0; i < m; i++) { var cc = (x2 - Q.y[i]) * (x2 - Q.y[i]) + Q.lam * Q.l[i]; if (cc < best) best = cc; }
          if (best > CMAX) { pen = false; continue; }
          d2 += (pen ? 'L' : 'M') + r1(X(x2)) + ' ' + r1(CY(best)); pen = true;
        }
        set(env, 'd', d2 || 'M0 0');
      } else set(env, 'd', 'M0 0');
    }

    var noop = function () {};
    return {
      render: { intro: noop, fixed: noop, entropy: noop, cost: noop, iterate: noop, sweep: noop, result: noop },
      frame: function (t, p, beat) {
        var Q = state(t);
        var costVis = ease(seg(t.cost, 0, 0.15)) * (1 - ease(seg(t.sweep, 0, 0.08)));
        var vis = { cells: ease(seg(t.intro, 0.35, 0.6)), p: ease(seg(t.fixed, 0.3, 0.6)), bits: ease(seg(t.fixed, 0.1, 0.4)) * (1 - ease(seg(t.sweep, 0, 0.08))) };
        draw(curve, ease(seg(t.intro, 0, 0.35)));
        show(axisG, ease(seg(t.intro, 0, 0.2)));
        show(bitG, vis.bits);
        show(costG, costVis);
        drawQuantizer(Q, vis, costVis);
        var m = measure(Q.y, Q.b, Q.l);

        // intro: samples fall into cells; the last one is x = 1.05
        var outS = 1 - ease(seg(t.fixed, 0, 0.25));
        samps.forEach(function (s, k) {
          var a = 0.3 + k * 0.045, fall = ease(seg(t.intro, a, a + 0.12));
          set(s, 'cx', r1(X(SAMP[k]))); set(s, 'cy', r1(lerp(-330, -10, fall)));
          s.classList.toggle('feat', k === SAMP.length - 1);
          show(s, (k === SAMP.length - 1 ? 0 : 1) * (fall > 0 ? 1 : 0) * outS);
        });
        var featOn = ease(seg(t.intro, 0.84, 0.96)) * (1 - ease(seg(t.iterate, 0, 0.08)));
        var fFall = ease(seg(t.intro, 0.84, 0.96));
        set(featDot, 'cy', r1(lerp(-330, -10, fFall)));
        show(featDot, fFall > 0 ? featOn : 0);
        show(sampLab, ease(seg(t.intro, 0.92, 1)) * (1 - ease(seg(t.fixed, 0, 0.2))));
        text(sampLab, 'x = ' + num(FEAT, 2) + ' → 第 4 格 → 重建成 ' + num(LM4.y[3], 2));

        // cost panel details
        show(lamLab, 1);
        set(lamBar, 'width', r1(Math.min(1, Q.lam) * 500));
        set(lamVal, 'x', r1(672 + Math.min(1, Q.lam) * 500));
        text(lamVal, num(Q.lam, 2));
        eqR.classList.toggle('is-hot', beat === 'cost' || beat === 'sweep');
        eqD.classList.toggle('is-hot', beat === 'iterate' && Q.phase === 1);
        var fOn = beat === 'cost' ? ease(seg(t.cost, 0.1, 0.25)) : 0;
        show(featG, fOn);
        {
          var c3 = (FEAT - LM4.y[2]) * (FEAT - LM4.y[2]) + Q.lam * LM4.l[2], c4 = (FEAT - LM4.y[3]) * (FEAT - LM4.y[3]) + Q.lam * LM4.l[3];
          set(featC[0], 'cy', r1(CY(c3))); set(featC[1], 'cy', r1(CY(c4)));
          featC[0].classList.toggle('is-win', c3 < c4); featC[1].classList.toggle('is-win', c4 <= c3);
          text(featLab, 'x = ' + num(FEAT, 2) + ' → 選第 ' + (c3 < c4 ? 3 : 4) + ' 格（' + num(c3, 3) + ' vs ' + num(c4, 3) + '）');
        }
        // iteration strip
        var itOn = beat === 'iterate' ? ease(seg(t.iterate, 0, 0.06)) : 0;
        show(itG, itOn);
        itSteps.forEach(function (s, k) { s.classList.toggle('is-hot', beat === 'iterate' && Q.phase === k + 1); });
        text(itCount, beat === 'iterate' ? '第 ' + Q.it + ' 輪' : '');

        // dead zone label
        var ci = Q.y.length % 2 ? (Q.y.length - 1) / 2 : -1;
        var deadW = ci >= 0 ? Q.b[ci + 1] - Q.b[ci] : 0;
        show(deadLab, (beat === 'sweep' && deadW > 3.2) ? 1 : 0);

        // readouts on the picture
        var R = Q.kind === 'sweep' ? m.H : m.R;
        var away = 1 - ease(seg(t.result, 0, 0.1)) * (1 - ease(seg(t.result, 0.88, 1)));   // the result close-up crops these
        show(rD, ease(seg(t.intro, 0.6, 0.8)) * away); show(rR, ease(seg(t.fixed, 0.1, 0.3)) * away);
        text(rD, 'D = ' + num(m.D, 4) + '（' + num(db(m.D), 2) + ' dB）');
        text(rR, 'R = ' + num(R, 3) + ' bits / 樣本' + (Q.lam > 0 ? '　J = D + λR = ' + num(m.D + Q.lam * R, 3) : ''));
        show(rL, Math.max(costVis, ease(seg(t.sweep, 0, 0.1))) * away); text(rL, 'λ = ' + num(Q.lam, 3));
        show(rN, ease(seg(t.intro, 0.6, 0.8)) * away); text(rN, Q.y.length + ' 格');

        // chart
        var chOn = ease(seg(t.sweep, 0.05, 0.12));
        show(chartG, chOn);
        draw(shannon, ease(seg(t.sweep, 0.06, 0.14)));
        draw(ecCurve, ease(seg(t.sweep, 0.08, 0.18)));
        show(legG, ease(seg(t.sweep, 0.1, 0.16)));
        show(lmG, ease(seg(t.sweep, 0.1, 0.18)));
        var curOn = chOn > 0 && (beat === 'sweep' || beat === 'result') ? 1 : 0;
        set(cur, 'cx', r1(KXr(Math.min(R, RMAX)))); set(cur, 'cy', r1(KYd(m.D)));
        show(cur, curOn * ease(seg(t.sweep, 0.06, 0.12)));
        var tanOn = beat === 'sweep' ? ease(seg(t.sweep, 0.06, 0.12)) : (beat === 'result' ? 1 - ease(seg(t.result, 0, 0.12)) : 0);
        var ra = R - 1.6, rb = R + 1.6;
        set(tan, 'x1', r1(KXr(ra))); set(tan, 'y1', r1(KYd(m.D - Q.lam * (ra - R))));
        set(tan, 'x2', r1(KXr(rb))); set(tan, 'y2', r1(KYd(m.D - Q.lam * (rb - R))));
        show(tan, tanOn);
        text(tanLab, '斜率 −λ = −' + num(Q.lam, 3));
        show(tanRow, tanOn);
        show(resG, ease(seg(t.result, 0.08, 0.2)));
        resItems.forEach(function (ig, k) { show(ig, ease(seg(t.result, 0.15 + k * 0.1, 0.27 + k * 0.1))); });
        show(brace, ease(seg(t.result, 0.55, 0.68)));

        // panel numbers that move with the scroll
        var ps = m.ps;
        live.entropy = [['中間兩格', 'p = ' + num(LM4.ps[1], 3) + '，ℓ = ' + num(Q.l[1], 2)], ['外側兩格', 'p = ' + num(LM4.ps[0], 3) + '，ℓ = ' + num(Q.l[0], 2)], ['平均碼長 R', num(m.R, 3) + ' bits', 'hl'], ['失真 D', num(m.D, 4) + '（不變）']];
        live.cost = [['bit 的價錢', 'λ = ' + num(Q.lam, 3), 'hl'], ['第 3｜4 格邊界', num(LM4.b[3], 3) + ' → ' + num(Q.b[Q.b.length - 2], 3)], ['樣本 1.05', '選第 ' + ((FEAT - LM4.y[2]) * (FEAT - LM4.y[2]) + Q.lam * LM4.l[2] < (FEAT - LM4.y[3]) * (FEAT - LM4.y[3]) + Q.lam * LM4.l[3] ? 3 : 4) + ' 格'], ['失真 D', num(m.D, 4)], ['碼率 R', num(m.R, 3) + ' bits']];
        live.iterate = [['輪數', String(Q.it == null ? 0 : Q.it)], ['格數', String(Q.y.length)], ['失真 D', num(m.D, 4)], ['碼率 R', num(m.R, 3) + ' bits'], ['總代價 J', num(m.D + LAM_IT * m.R, 4), 'hl']];
        live.sweep = [['bit 的價錢', 'λ = ' + num(Q.lam, 3), 'hl'], ['格數', String(Q.y.length)], ['碼率 R', num(m.H, 3) + ' bits'], ['失真 D', num(m.D, 4) + '（' + num(db(m.D), 2) + ' dB）'], ['比下界多', num(m.H - Math.max(0, 0.5 * Math.log2(1 / m.D)), 3) + ' bit']];
        void ps;
      },
      facts: {
        intro: [['信源', '高斯，σ = 1'], ['量化器', 'Lloyd-Max 4 格'], ['重建值', LM4.y.map(function (v) { return num(v, 2); }).join('　')]],
        fixed: [['碼長', '每格 2 bits'], ['失真 D', num(LM4.D, 4) + '（' + num(db(LM4.D), 2) + ' dB）'], ['中間兩格', 'p = ' + num(LM4.ps[1], 3), 'hl'], ['外側兩格', 'p = ' + num(LM4.ps[0], 3), 'ng'], ['熵 H', num(LM4.H, 3) + ' bits']],
        result: [['同一個 D', num(D_REF, 4)], ['Lloyd-Max 固定碼', '2.000 bits', 'ng'], ['+ 熵編碼', num(LM4.H, 3) + ' bits'], ['ECSQ', num(STAR.R, 3) + ' bits', 'hl'], ['Shannon 下界', num(R_SHANNON, 3) + ' bits'], ['高碼率差距', num(GAP, 3) + ' bit = ' + num(10 * Math.log10(Math.PI * Math.E / 6), 2) + ' dB']]
      }
    };
  }
})();
