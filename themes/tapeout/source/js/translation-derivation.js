/* /lab/translation-derivation/ — Shankar Ch. 11 (§11.1–11.2): translations in space, their generator P, and why
   translation invariance conserves momentum, one equation at a time (engine: mathwalk.js).
   The equations are KaTeX rendered at build time in the layout. Every number on the stage is computed here at load,
   with ħ = m = 1 and ε = 1.5: three worked examples (a Gaussian packet on flat ground, the kink e^{−|x|}, the same
   packet on the slope V = Fx), the Taylor series of the shift summed term by term, the operator e^{−iεP} applied
   with an FFT, and a two-particle collision split into a free centre of mass and a relative motion stepped with
   the split-operator method. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  // ---------- the worked examples: every number on the page is computed from these ----------
  var EPS = 1.5, X0 = -1, SG = 0.7, P0 = 1.2, F = 0.5;
  var GN = Math.pow(2 * Math.PI * SG * SG, -0.25), GA = 1 / (4 * SG * SG);
  function gauss(x) { var u = x - X0, a = GN * Math.exp(-GA * u * u); return [a * Math.cos(P0 * x), a * Math.sin(P0 * x)]; }
  function kink(x) { return [Math.exp(-Math.abs(x)), 0]; }

  function sig(v, n) { return String(Number(v.toPrecision(n || 3))).replace('-', '−'); }
  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }

  // Taylor partial sums S_0 … S_N of ψ(x − ε) = Σ (−ε)ⁿ/n! ψ⁽ⁿ⁾(x), at one x
  function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function gaussTaylor(x, N, eps) {
    // ψ = GN exp(−GA u² + iP0 x), u = x − X0: ψ⁽ⁿ⁾ = Q_n(u) ψ with Q_{n+1} = Q_n′ + (−2GA u + iP0) Q_n
    var u = x - X0, Q = [[1, 0]], psi = gauss(x), out = [], S = [0, 0], c = 1;
    for (var n = 0; n <= N; n++) {
      var q = [0, 0], pw = 1, k;
      for (k = 0; k < Q.length; k++) { q[0] += Q[k][0] * pw; q[1] += Q[k][1] * pw; pw *= u; }
      var d = cmul(q, psi);
      S = [S[0] + c * d[0], S[1] + c * d[1]]; out.push(S);
      var R = [];
      for (k = 0; k <= Q.length; k++) R.push([0, 0]);
      for (k = 1; k < Q.length; k++) { R[k - 1][0] += k * Q[k][0]; R[k - 1][1] += k * Q[k][1]; }
      for (k = 0; k < Q.length; k++) {
        R[k + 1][0] -= 2 * GA * Q[k][0]; R[k + 1][1] -= 2 * GA * Q[k][1];
        R[k][0] -= P0 * Q[k][1]; R[k][1] += P0 * Q[k][0];
      }
      Q = R; c *= -eps / (n + 1);
    }
    return out;
  }
  // e^{−|x|}: away from 0, ψ⁽ⁿ⁾(x) = (−s)ⁿ e^{−|x|} with s = sign x, so S_n = e^{−|x|} Σ_{k≤n} (sε)ᵏ/k!
  function kinkTaylor(x, N, eps) {
    var s = x > 0 ? 1 : -1, out = [], S = 0, t = 1, e = Math.exp(-Math.abs(x));
    for (var n = 0; n <= N; n++) { S += t; out.push([S * e, 0]); t *= s * eps / (n + 1); }
    return out;
  }

  // midpoint grid for the integrals (the kink and its shift sit on no grid point)
  var GH = 0.005, GL = 14, GX = [];
  for (var gx = -GL + GH / 2; gx < GL; gx += GH) GX.push(gx);
  var NT = 16;   // terms kept in the figures and on the board
  function taylorDist(f, tay) {
    var d = [], n;
    for (n = 0; n <= NT; n++) d.push(0);
    GX.forEach(function (x) {
      var t = f(x - EPS), s = tay(x, NT, EPS);
      for (n = 0; n <= NT; n++) { var a = s[n][0] - t[0], b = s[n][1] - t[1]; d[n] += (a * a + b * b) * GH; }
    });
    return d;
  }
  function moments(f) {
    var n = 0, mx = 0, mp = 0;
    GX.forEach(function (x) {
      var v = f(x), r = v[0] * v[0] + v[1] * v[1], a = f(x + GH), b = f(x - GH);
      n += r * GH; mx += x * r * GH;
      mp += (v[0] * (a[1] - b[1]) - v[1] * (a[0] - b[0])) / (2 * GH) * GH;   // ∫ψ*(−i d/dx)ψ, real part
    });
    return { n: n, x: mx / n, p: mp / n };
  }

  // ---------- FFT, for e^{−iεP} on a grid ----------
  function fft(re, im, inv) {
    var n = re.length, i, j = 0, k, len, t;
    for (i = 1; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (len = 2; len <= n; len <<= 1) {
      var ang = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var cr = 1, ci = 0;
        for (k = 0; k < len / 2; k++) {
          var a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
          t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
    if (inv) for (i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  var FN = 2048, FDX = 0.03, FL = FN * FDX / 2, FK = [];
  for (var fi = 0; fi < FN; fi++) FK.push(2 * Math.PI / (FN * FDX) * (fi < FN / 2 ? fi : fi - FN));
  function fx(i) { return -FL + i * FDX; }
  // apply e^{−iεP} (P = −i d/dx, so P → k): multiply each Fourier component by e^{−ikε}
  function shiftFFT(f, eps) {
    var re = new Float64Array(FN), im = new Float64Array(FN), i;
    for (i = 0; i < FN; i++) { var v = f(fx(i)); re[i] = v[0]; im[i] = v[1]; }
    fft(re, im, false);
    for (i = 0; i < FN; i++) {
      var c = Math.cos(FK[i] * eps), s = -Math.sin(FK[i] * eps), r = re[i] * c - im[i] * s;
      im[i] = re[i] * s + im[i] * c; re[i] = r;
    }
    fft(re, im, true);
    return { re: re, im: im };
  }
  function fftDist(f, eps) {
    var g = shiftFFT(f, eps), d = 0;
    for (var i = 0; i < FN; i++) { var t = f(fx(i) - eps), a = g.re[i] - t[0], b = g.im[i] - t[1]; d += (a * a + b * b) * FDX; }
    return d;
  }

  var EX = [
    { id: 'A', name: 'A 高斯', f: gauss, tay: gaussTaylor, V: 0 },
    { id: 'B', name: 'B 尖角', f: kink, tay: kinkTaylor, V: 0 },
    { id: 'C', name: 'C 斜坡', f: gauss, tay: gaussTaylor, V: F }
  ];
  EX.forEach(function (e) {
    e.m0 = moments(e.f);
    e.m1 = moments(function (x) { return e.f(x - EPS); });
    e.tdist = taylorDist(e.f, e.tay);
    e.fdist = fftDist(e.f, EPS);
    e.dH = e.V * EPS;                 // T†HT − H = V(X + ε) − V(X) = Fε
    e.dP = -e.V;                      // d⟨P⟩/dt = ⟨[P, H]⟩/iħ = −F
  });
  var A = EX[0], B = EX[1], C = EX[2];

  // the blackboard's columns: each cell is the number that row gives for that example
  var columns = EX.map(function (e) {
    var bad = e.tdist[NT] > 1e-3;
    return {
      name: e.name,
      values: {
        2: (e.id === 'B' ? '尖角 ' : '峰 ') + fix(e.m0.x, 0) + ' → ' + fix(e.m1.x, 1),
        3: '總機率 ' + fix(e.m1.n, 3),
        4: '差距 ' + fix(e.tdist[NT], bad ? 2 : 3),
        5: '差距 ' + fix(e.fdist, 3),
        7: '⟨X⟩ = ' + fix(e.m1.x, 2),
        8: '⟨P⟩ = ' + fix(e.m1.p, 2),
        9: e.dH ? '多了 Fε = ' + fix(e.dH, 2) : '多了 0',
        10: e.V ? '−iħF = −' + fix(e.V, 1) + 'i' : '0',
        11: e.dP ? fix(e.dP, 1) : '0'
      },
      mark: (bad ? [4] : []).concat(e.V ? [9, 10, 11] : [])
    };
  });

  // ---------- traces ----------
  var eps = [], nterms = [], time = [], tpair = [], k;
  for (k = 0; k <= 15; k++) eps.push({ vars: { e: k / 10 } });
  for (k = 0; k <= NT; k++) nterms.push({ vars: { n: k } });
  for (k = 0; k <= 30; k++) time.push({ vars: { t: k / 10 } });
  var PT = 4, PF = 32;
  for (k = 0; k <= PF; k++) tpair.push({ vars: { k: k, t: k * PT / PF } });

  // ---------- floor vs slope: a Gaussian in V = Fx keeps its shape; its centre falls, ⟨P⟩ = p₀ − Ft ----------
  function sigT(t, s0, m) { var r = t / (2 * m * s0 * s0); return s0 * Math.sqrt(1 + r * r); }
  function floorAt(t, f) { return { x: X0 + P0 * t - f * t * t / 2, p: P0 - f * t, s: sigT(t, SG, 1) }; }

  // ---------- two particles, V(x₁ − x₂): free centre of mass (M = 2) + relative motion (μ = ½) ----------
  var S2 = 1, X1 = -6, X2 = 0, Q1 = 3, Q2 = 0, V0 = 6, VA = 0.5;
  var pair = (function () {
    var N = 1024, Lr = 80, dr = Lr / N, dt = PT / PF / 10, P = Q1 + Q2, R0 = (X1 + X2) / 2, r0 = X1 - X2, q0 = (Q1 - Q2) / 2;
    var sr = S2 * Math.SQRT2, sR = S2 / Math.SQRT2;          // spreads of r = x₁ − x₂ and R = (x₁ + x₂)/2
    var re = new Float64Array(N), im = new Float64Array(N), V = new Float64Array(N), K = new Float64Array(N), i, j;
    function rr(i) { return -Lr / 2 + i * dr; }
    for (i = 0; i < N; i++) {
      var r = rr(i), a = Math.exp(-(r - r0) * (r - r0) / (4 * sr * sr));
      re[i] = a * Math.cos(q0 * r); im[i] = a * Math.sin(q0 * r);
      V[i] = V0 * Math.exp(-r * r / (2 * VA * VA));
      K[i] = 2 * Math.PI / Lr * (i < N / 2 ? i : i - N);
    }
    function rot(arr, i, ph) { var c = Math.cos(ph), s = Math.sin(ph), x = re[i] * c - im[i] * s; im[i] = re[i] * s + im[i] * c; re[i] = x; }
    var frames = [], fre = new Float64Array(N), fim = new Float64Array(N);
    var XS = [], XLo = -9, XHi = 9, XN = 181;
    for (j = 0; j < XN; j++) XS.push(XLo + j * (XHi - XLo) / (XN - 1));
    for (var f = 0; f <= PF; f++) {
      if (f > 0) for (var st = 0; st < 10; st++) {
        for (i = 0; i < N; i++) rot(null, i, -V[i] * dt / 2);
        fft(re, im, false);
        for (i = 0; i < N; i++) rot(null, i, -K[i] * K[i] * dt);   // q²/(2μ) = q²
        fft(re, im, true);
        for (i = 0; i < N; i++) rot(null, i, -V[i] * dt / 2);
      }
      var nr = 0, mr = 0, rho = new Float64Array(N);
      for (i = 0; i < N; i++) { rho[i] = re[i] * re[i] + im[i] * im[i]; nr += rho[i]; mr += rr(i) * rho[i]; }
      mr /= nr;
      fre.set(re); fim.set(im); fft(fre, fim, false);
      var nq = 0, mq = 0;
      for (i = 0; i < N; i++) { var w = fre[i] * fre[i] + fim[i] * fim[i]; nq += w; mq += K[i] * w; }
      mq /= nq;
      var t = f * PT / PF, mR = R0 + P / 2 * t, sRt = sigT(t, sR, 2);
      // marginals: ρ₁(x) = ∫ dr ρ_R(x − r/2) ρ_r(r), ρ₂(x) = ∫ dr ρ_R(x + r/2) ρ_r(r)
      var d1 = [], d2 = [], cR = 1 / (Math.sqrt(2 * Math.PI) * sRt);
      for (j = 0; j < XN; j++) {
        var x = XS[j], s1 = 0, s2 = 0;
        for (i = 0; i < N; i += 2) {
          if (rho[i] < 1e-7 * nr) continue;
          var u1 = x - rr(i) / 2 - mR, u2 = x + rr(i) / 2 - mR;
          s1 += rho[i] * Math.exp(-u1 * u1 / (2 * sRt * sRt));
          s2 += rho[i] * Math.exp(-u2 * u2 / (2 * sRt * sRt));
        }
        d1.push(s1 * cR * 2 / nr); d2.push(s2 * cR * 2 / nr);
      }
      frames.push({ t: t, p1: P / 2 + mq, p2: P / 2 - mq, x1: mR + mr / 2, x2: mR - mr / 2, d1: d1, d2: d2 });
    }
    return { frames: frames, xs: XS, P: P };
  })();
  var PE = pair.frames[PF];

  // ---------- chapters and steps ----------
  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'def', n: '01', name: '定義平移', rows: [1, 3] },
    { id: 'gen', n: '02', name: '找生成元', rows: [4, 6] },
    { id: 'ev', n: '03', name: '期望值', rows: [7, 8] },
    { id: 'cons', n: '04', name: '對稱與守恆', rows: [9, 11] },
    { id: 'two', n: '05', name: '兩個粒子', rows: [12, 13] },
    { id: 'run', n: '06', name: '代入三個例子', rows: [2, 11], bracket: false },
    { id: 'end', n: '07', name: '回顧' }
  ];
  function evN(st) { return st.ev ? st.ev.vars.n : NT; }
  function evE(st) { return st.ev ? st.ev.vars.e : EPS; }
  function evT(st) { return st.ev ? st.ev.vars.t : 0; }
  function pf(st) { return st.ev ? pair.frames[st.ev.vars.k] : PE; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 13] }, h: 1.5 },
    { id: 'def', ch: 'def', eq: 'def', hot: ['xe'],
      notes: [['x', '粒子在 x = ' + fix(X0, 0)], ['xe', '推完在 ' + fix(X0 + EPS, 1), 'hot']], h: 1.3 },
    { id: 'wave', ch: 'def', eq: 'wave', from: 'def', say: '兩邊取 ⟨x|，對所有位置 x′ 積分', zoom: 'm', zfrac: 0.4, hot: ['m'],
      notes: [['m', '原本在 x − ε 的，現在在 x', 'hot']], fig: 'shift', scrub: { trace: 'eps' }, h: 2.6 },
    { id: 'unit', ch: 'def', eq: 'unit', from: 'def', say: '平移不改總機率', hot: ['Td'],
      notes: [['Td', '= T(−ε)：推回來', 'hot'], ['I', '推完總機率 ' + fix(A.m1.n, 3)]], h: 1.3 },
    { id: 'taylor', ch: 'gen', eq: 'tay', from: 'wave', say: 'ψ(x − ε) 在 x 附近泰勒展開', hot: ['exp'],
      notes: [['c', function (st) { return '加到 n = ' + evN(st); }],
              ['exp', function (st) { return '差距 ' + fix(A.tdist[evN(st)], 3); }, 'hot']],
      fig: 'seriesA', scrub: { trace: 'nterms' }, h: 2.6 },
    { id: 'kink', ch: 'gen', eq: 'tay', hot: ['d'],
      notes: [['d', '#n-kink', 'hot'],
              ['exp', function (st) { return '差距 ' + fix(B.tdist[evN(st)], 2); }]],
      fig: 'seriesB', scrub: { trace: 'nterms' }, h: 2.6 },
    { id: 'gen', ch: 'gen', eq: 'gen', from: 'tay', say: 'd/dx 換成動量算符 P = −iħ d/dx', hot: ['P'],
      notes: [['a', '泰勒級數的指數'], ['P', '動量算符 P', 'hot']], h: 1.3 },
    { id: 'Tp', ch: 'gen', eq: 'Tp', from: 'gen', say: '代回指數 e^(−ε d/dx)', zoom: 'ex', zfrac: 0.5, hot: ['P'],
      notes: [['e', '推多遠：' + fix(EPS, 1)], ['P', '生成元：動量', 'hot'], ['h', 'ħ = 1']], h: 1.4 },
    { id: 'mom', ch: 'gen', eq: 'mom', from: 'Tp', say: '作用在動量本徵態 |p⟩ 上：P 換成數 p', hot: ['ph'],
      notes: [['ph', '只轉相位，大小是 1', 'hot'], ['phi', '#n-phi']],
      fig: 'phase', scrub: { trace: 'eps' }, h: 2.6 },
    { id: 'xs', ch: 'ev', eq: 'xs', from: 'unit', say: '⟨ψ_ε|X|ψ_ε⟩ = ⟨ψ|T†XT|ψ⟩', hot: ['e'],
      notes: [['e', '⟨X⟩：' + fix(A.m0.x, 2) + ' → ' + fix(A.m1.x, 2), 'hot']], h: 1.3 },
    { id: 'ps', ch: 'ev', eq: 'ps', from: 'xs', say: 'T 只由 P 組成，跟 P 對易', hot: ['c'],
      notes: [['r', '⟨P⟩：' + fix(A.m0.p, 2) + ' → ' + fix(A.m1.p, 2)], ['c', '跟 P 對易', 'hot']], h: 1.3 },
    { id: 'inv', ch: 'cons', eq: 'inv', from: 'ps', say: 'H = P²/2m + V(X)，把 X 換成 X + ε', hot: ['V'],
      notes: [['kin', 'P 不變'], ['V', '斜坡：多了 Fε = ' + fix(C.dH, 2), 'hot']], h: 1.3 },
    { id: 'comm', ch: 'cons', eq: 'comm', from: 'inv', say: 'ε 很小：T ≈ I − iεP/ħ，展開到一次', hot: ['c'],
      notes: [['c', '平地 0；斜坡 ' + fix(C.dH, 2), 'hot']], h: 1.3 },
    { id: 'ehr', ch: 'cons', eq: 'ehr', from: 'comm', say: 'Ehrenfest：d⟨Ω⟩/dt = ⟨[Ω, H]⟩/iħ', hot: ['c'],
      notes: [['l', function (st) { return '平地 ⟨P⟩ = ' + fix(floorAt(evT(st), 0).p, 2); }],
              ['c', function (st) { return '斜坡 ⟨P⟩ = ' + fix(floorAt(evT(st), F).p, 2); }, 'hot']],
      fig: 'floor', scrub: { trace: 'time' }, h: 2.6 },
    { id: 'two', ch: 'two', eq: 'two', from: 'Tp', say: '兩個粒子一起推：|x₁, x₂⟩ → |x₁ + ε, x₂ + ε⟩', hot: ['P'],
      notes: [['P', '總動量', 'hot']], h: 1.3 },
    { id: 'pair', ch: 'two', eq: 'pair', from: 'two', say: 'V 只看距離 x₁ − x₂：一起推不變', hot: ['p1'], hot2: ['p2'],
      notes: [['p1', function (st) { return '⟨P<sub>1</sub>⟩ = ' + fix(pf(st).p1, 2); }, 'hot'],
              ['p2', function (st) { return '⟨P<sub>2</sub>⟩ = ' + fix(pf(st).p2, 2); }, 'hot2'],
              ['z', function (st) { return '和 = ' + fix(pf(st).p1 + pf(st).p2, 2); }]],
      fig: 'pair', scrub: { trace: 'tpair' }, h: 2.8 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [2, 11] }, h: 3.4 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 13] }, h: 1.3 }
  ];

  // ---------- figures: make(api) builds the SVG once; set(st) only changes attributes ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  function line(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); }
  function curve(f, a, b, n, X, Y) { var p = []; for (var i = 0; i <= n; i++) { var x = a + (b - a) * i / n; p.push([X(x), Y(f(x))]); } return line(p); }
  function area(f, a, b, n, X, Y) { return curve(f, a, b, n, X, Y) + 'L' + X(b).toFixed(1) + ' ' + Y(0).toFixed(1) + 'L' + X(a).toFixed(1) + ' ' + Y(0).toFixed(1) + 'Z'; }
  function clipTo(api, s, id, x, y, w, h) { var c = api.el('clipPath', { id: id }, s.firstChild); api.R(c, x, y, w, h); return api.el('g', { 'clip-path': 'url(#' + id + ')' }, s); }
  function frac(st, key) { return st.ev ? api_lerp(st.ev.vars[key], st.next ? st.next.vars[key] : st.ev.vars[key], st.frac || 0) : null; }
  function api_lerp(a, b, k) { return a + (b - a) * k; }
  function abs2(v) { return v[0] * v[0] + v[1] * v[1]; }

  // the packet slides right: ψ_ε(x) = ψ(x − ε)
  var shiftFig = { title: 'Fig · 整個波包往右推 ε', trace: 'eps', make: function (api) {
    var s = api.svg('shift', W, H), XL = -4.2, XR = 3.4;
    function X(x) { return 36 + (x - XL) / (XR - XL) * 370; }
    function Y(v) { return 150 - v * 170; }
    api.P(s, 'M36 ' + Y(0) + 'H406', 'axis');
    [-3, -2, -1, 0, 1, 2, 3].forEach(function (x) { api.P(s, 'M' + X(x) + ' ' + Y(0) + 'v4', 'axis'); api.T(s, X(x), 268, fix(x, 0), 'lab', 'middle'); });
    api.T(s, 412, Y(0) + 4, 'x', 'lab');
    var g = clipTo(api, s, 'shift-clip', 36, 6, 370, 248);
    api.P(g, area(function (x) { return abs2(gauss(x)); }, XL, XR, 240, X, Y), 'curve ghost');
    var ar = api.P(g, 'M0 0', 'area-a'), cv = api.P(g, 'M0 0', 'curve-a'), re = api.P(g, 'M0 0', 'curve thin');
    var top = Y(abs2(gauss(X0))) - 14;
    var arr = api.P(s, 'M0 0', 'brk'), d0 = api.el('circle', { r: 4, cx: X(X0), cy: Y(abs2(gauss(X0))), class: 'dot dot-z' }, s);
    var d1 = api.el('circle', { r: 4.5, class: 'dot dot-a' }, s);
    var RX = 432;
    var r0 = M(api, s, RX, 54, '', 'md hl'), r1 = M(api, s, RX, 96, ''), r2 = M(api, s, RX, 126, '');
    api.T(s, RX, 176, '灰：推之前 |ψ|²', 'lab'); api.T(s, RX, 196, '橘：推之後 |ψ|²', 'lab'); api.T(s, RX, 216, '細線：推之後的實部', 'lab');
    return { node: s, set: function (st) {
      var e = st.ev ? frac(st, 'e') : EPS, eE = evE(st);
      function after(x) { return gauss(x - e); }
      api.set(ar, 'd', area(function (x) { return abs2(after(x)); }, XL, XR, 240, X, Y));
      api.set(cv, 'd', curve(function (x) { return abs2(after(x)); }, XL, XR, 240, X, Y));
      api.set(re, 'd', curve(function (x) { return after(x)[0]; }, XL, XR, 360, X, Y));
      api.set(arr, 'd', 'M' + X(X0).toFixed(1) + ' ' + top.toFixed(1) + 'H' + X(X0 + e).toFixed(1));
      api.set(d1, 'cx', X(X0 + e).toFixed(1)); api.set(d1, 'cy', Y(abs2(gauss(X0))).toFixed(1));
      api.txt(r0, 'ε = ' + fix(eE, 1));
      api.txt(r1, '⟨x⟩：' + fix(X0, 0) + ' → ' + fix(X0 + eE, 1));
      api.txt(r2, '⟨p⟩ = ' + fix(A.m1.p, 1) + '，不變');
    } };
  } };

  // the Taylor series of ψ(x − ε), one more term per scroll event
  function seriesFig(ex, id, title, XL, XR, Y, yTop, wrongLab) {
    return { title: title, trace: 'nterms', make: function (api) {
      var s = api.svg(id, W, H), NX = 240, xs = [], S = [], tg = [], i;
      function X(x) { return 36 + (x - XL) / (XR - XL) * 370; }
      for (i = 0; i <= NX; i++) { var x = XL + (XR - XL) * i / NX; xs.push(x); S.push(ex.tay(x, NT, EPS)); tg.push(ex.f(x - EPS)[0]); }
      api.P(s, 'M36 ' + Y(0) + 'H406', 'axis');
      for (var t = Math.ceil(XL); t <= XR; t++) { api.P(s, 'M' + X(t) + ' ' + Y(0) + 'v4', 'axis'); api.T(s, X(t), 268, fix(t, 0), 'lab', 'middle'); }
      api.T(s, 412, Y(0) + 4, 'x', 'lab');
      var g = clipTo(api, s, id + '-clip', 36, yTop, 370, 254 - yTop);
      api.P(g, curve(function (x) { return ex.f(x)[0]; }, XL, XR, NX, X, Y), 'curve ghost');
      api.P(g, line(xs.map(function (x, j) { return [X(x), Y(tg[j])]; })), 'curve-exact');
      var cv = api.P(g, 'M0 0', 'curve-a');
      var wl = wrongLab ? M(api, s, X(0) - 8, yTop + 16, wrongLab, 'sm hl', 'end') : null;
      var RX = 432;
      var r0 = M(api, s, RX, 54, '', 'md'), r1 = M(api, s, RX, 88, '', 'hl');
      api.T(s, RX, 110, '跟目標差多少（∫ 差的平方）', 'lab');
      api.T(s, RX, 170, '灰：ψ(x)', 'lab'); api.T(s, RX, 190, '虛線：目標 ψ(x − ε)', 'lab'); api.T(s, RX, 210, '橘：級數加到第 n 項', 'lab');
      if (ex.f(0.3)[1] !== 0 || ex.id === 'A') api.T(s, RX, 230, '（畫的是實部）', 'lab');
      return { node: s, set: function (st) {
        var nE = evN(st), n0 = Math.min(nE, NT), n1 = st.ev && st.next ? st.next.vars.n : n0, k = st.ev ? st.frac || 0 : 0;
        api.set(cv, 'd', line(xs.map(function (x, j) { return [X(x), Y(api.lerp(S[j][n0][0], S[j][n1][0], k))]; })));
        if (wl) api.sop(wl, nE >= 3 ? 1 : 0);
        api.txt(r0, '加到 n = ' + nE);
        api.txt(r1, '差距 ' + fix(ex.tdist[nE], ex.id === 'B' ? 2 : 3));
      } };
    } };
  }
  var seriesA = seriesFig(A, 'seriesA', 'Fig · 泰勒級數一項一項加：高斯波包', -3.6, 3.6, function (v) { return 134 - v * 100; }, 8, null);
  var seriesB = seriesFig(B, 'seriesB', 'Fig · 同一招用在尖角 e^(−|x|)', -2.6, 4.2, function (v) { return 236 - v * 150; }, 8, '衝到 ' + fix(Math.exp(EPS), 2) + ' →');

  // e^{−iεP} in momentum space: |φ(p)| stays, only the phase turns; back in x the kink moves intact
  var PH = (function () {
    var out = [];
    eps.forEach(function (ev) { out.push(shiftFFT(kink, ev.vars.e)); });
    return out;
  })();
  var phaseDist = eps.map(function (ev) { return fftDist(kink, ev.vars.e); });
  function phiK(p) { return Math.sqrt(2 / Math.PI) / (1 + p * p); }
  var phase = { title: 'Fig · 尖角的動量空間：只有相位在轉', trace: 'eps', make: function (api) {
    var s = api.svg('phase', W, H), PL = -6, PR = 6, XL = -2.4, XR = 3.9;
    function Xp(p) { return 24 + (p - PL) / (PR - PL) * 250; }
    function Yp(v) { return 132 - v * 120; }
    function Xx(x) { return 318 + (x - XL) / (XR - XL) * 266; }
    function Yx(v) { return 226 - v * 170; }
    api.T(s, 24, 18, '動量空間', 'lab'); api.T(s, 318, 18, '位置空間', 'lab');
    api.P(s, 'M24 ' + Yp(0) + 'H274', 'axis'); api.P(s, 'M318 ' + Yx(0) + 'H584', 'axis');
    [-5, 0, 5].forEach(function (p) { api.T(s, Xp(p), Yp(0) + 18, fix(p, 0), 'lab', 'middle'); });
    api.T(s, 280, Yp(0) + 4, 'p', 'lab');
    [-2, 0, 2].forEach(function (x) { api.T(s, Xx(x), Yx(0) + 18, fix(x, 0), 'lab', 'middle'); });
    api.T(s, 588, Yx(0) + 4, 'x', 'lab');
    var gp = clipTo(api, s, 'phase-clip', 24, 26, 250, 220);
    api.P(gp, curve(phiK, PL, PR, 240, Xp, Yp), 'curve');
    api.P(gp, curve(function (p) { return -phiK(p); }, PL, PR, 240, Xp, Yp), 'curve ghost');
    var rp = api.P(gp, 'M0 0', 'curve-a');
    var gx = clipTo(api, s, 'phasex-clip', 318, 26, 266, 210);
    api.P(gx, curve(function (x) { return kink(x)[0]; }, XL, XR, 252, Xx, Yx), 'curve ghost');
    var tg = api.P(gx, 'M0 0', 'curve-exact'), rx = api.P(gx, 'M0 0', 'curve-a');
    var i0 = Math.round((XL + FL) / FDX), i1 = Math.round((XR + FL) / FDX);
    var r0 = M(api, s, 24, 262, '', 'hl'), r1 = M(api, s, 318, 262, '');
    M(api, s, 150, 262, '黑：|φ(p)|，不動', 'sm');
    return { node: s, set: function (st) {
      var e = st.ev ? frac(st, 'e') : EPS, eE = evE(st), j0 = st.ev ? Math.round(eE * 10) : 15, j1 = st.ev && st.next ? Math.round(st.next.vars.e * 10) : j0, k = st.ev ? st.frac || 0 : 0;
      api.set(rp, 'd', curve(function (p) { return phiK(p) * Math.cos(p * e); }, PL, PR, 300, Xp, Yp));
      api.set(tg, 'd', curve(function (x) { return kink(x - e)[0]; }, XL, XR, 252, Xx, Yx));
      var pts = [];
      for (var i = i0; i <= i1; i++) pts.push([Xx(fx(i)), Yx(api.lerp(PH[j0].re[i], PH[j1].re[i], k))]);
      api.set(rx, 'd', line(pts));
      api.txt(r0, 'ε = ' + fix(eE, 1));
      api.txt(r1, '差距 ' + fix(phaseDist[j0], 3));
    } };
  } };

  // flat ground vs the slope V = Fx: same packet, ⟨P⟩ constant vs falling at rate F
  var floor = { title: 'Fig · 平地和斜坡：⟨P⟩ 守不守恆', trace: 'time', make: function (api) {
    var s = api.svg('floor', W, H), XL = -3.2, XR = 5.4, TM = 3;
    function X(x) { return 40 + (x - XL) / (XR - XL) * 360; }
    var B1 = 60, B2 = 132, AMP = 80;
    function Xt(t) { return 40 + t / TM * 360; }
    function Yp(p) { return 252 - (p + 0.5) / 2 * 84; }
    api.P(s, 'M40 ' + B1 + 'H400', 'axis'); api.P(s, 'M40 ' + B2 + 'H400', 'axis');
    api.P(s, 'M' + X(XL) + ' ' + (B2 - 10 - XL * F * 9).toFixed(1) + 'L' + X(XR) + ' ' + (B2 - 10 - XR * F * 9).toFixed(1), 'guide');
    api.T(s, 44, B1 - 44, '平地 V = 0', 'lab'); api.T(s, 44, B2 - 44, '斜坡 V = Fx', 'lab');
    function pk(c, sd) { return function (x) { var u = x - c; return Math.exp(-u * u / (2 * sd * sd)) / (Math.sqrt(2 * Math.PI) * sd); }; }
    var g = clipTo(api, s, 'floor-clip', 40, 4, 360, 140);
    var p1 = api.P(g, 'M0 0', 'curve'), p2a = api.P(g, 'M0 0', 'area-a'), p2 = api.P(g, 'M0 0', 'curve-a');
    // ⟨P⟩ against t
    api.P(s, 'M40 ' + Yp(-0.5) + 'H400', 'axis'); api.P(s, 'M40 ' + Yp(-0.5) + 'V' + Yp(1.5), 'axis');
    [0, 1].forEach(function (p) { api.T(s, 34, Yp(p) + 4, fix(p, 0), 'lab', 'end'); api.P(s, 'M40 ' + Yp(p) + 'H400', 'guide'); });
    api.T(s, 404, Yp(-0.5) + 4, 't', 'lab'); api.T(s, 46, Yp(1.5) + 2, '⟨P⟩', 'lab');
    var gt = api.el('g', {}, s), cc = api.el('clipPath', { id: 'floor-t' }, s.firstChild), cr = api.R(cc, 38, 150, 0, 110);
    api.set(gt, 'clip-path', 'url(#floor-t)');
    api.P(gt, 'M' + Xt(0) + ' ' + Yp(P0) + 'L' + Xt(TM) + ' ' + Yp(P0), 'curve');
    api.P(gt, 'M' + Xt(0) + ' ' + Yp(P0) + 'L' + Xt(TM) + ' ' + Yp(P0 - F * TM), 'curve-a');
    var q1 = api.el('circle', { r: 4, class: 'dot dot-z' }, s), q2 = api.el('circle', { r: 4.5, class: 'dot dot-a' }, s);
    var RX = 430;
    var r0 = M(api, s, RX, 54, '', 'md'), r1 = M(api, s, RX, 96, ''), r2 = M(api, s, RX, 126, '', 'hl'), r3 = M(api, s, RX, 168, '', 'sm');
    api.T(s, RX, 200, '黑：平地  橘：斜坡', 'lab');
    return { node: s, set: function (st) {
      var t = st.ev ? frac(st, 't') : 0, tE = evT(st), a = floorAt(t, 0), b = floorAt(t, F);
      api.set(p1, 'd', curve(function (x) { return B1 - AMP * pk(a.x, a.s)(x); }, XL, XR, 200, X, function (v) { return v; }));
      var f2 = function (x) { return B2 - AMP * pk(b.x, b.s)(x); };
      api.set(p2, 'd', curve(f2, XL, XR, 200, X, function (v) { return v; }));
      api.set(p2a, 'd', curve(f2, XL, XR, 200, X, function (v) { return v; }) + 'L' + X(XR) + ' ' + B2 + 'L' + X(XL) + ' ' + B2 + 'Z');
      api.set(cr, 'width', (Xt(t) - 38 + 2).toFixed(1));
      api.set(q1, 'cx', Xt(t).toFixed(1)); api.set(q1, 'cy', Yp(a.p).toFixed(1));
      api.set(q2, 'cx', Xt(t).toFixed(1)); api.set(q2, 'cy', Yp(b.p).toFixed(1));
      api.txt(r0, 't = ' + fix(tE, 1));
      api.txt(r1, '平地 ⟨P⟩ = ' + fix(floorAt(tE, 0).p, 2));
      api.txt(r2, '斜坡 ⟨P⟩ = ' + fix(floorAt(tE, F).p, 2));
      api.txt(r3, '斜率 −F = ' + fix(-F, 1));
    } };
  } };

  // two particles: ⟨P₁⟩ and ⟨P₂⟩ trade, the sum stays
  var pairFig = { title: 'Fig · 兩個粒子相撞：各自的動量換手', trace: 'tpair', make: function (api) {
    var s = api.svg('pair', W, H), XS = pair.xs, XL = XS[0], XR = XS[XS.length - 1];
    function X(x) { return 40 + (x - XL) / (XR - XL) * 360; }
    var BASE = 108, AMP = 190;
    function Xt(t) { return 40 + t / PT * 360; }
    function Yp(p) { return 254 - (p + 0.5) / 4 * 104; }
    api.P(s, 'M40 ' + BASE + 'H400', 'axis');
    [-6, 0, 6].forEach(function (x) { api.T(s, X(x), BASE + 16, fix(x, 0), 'lab', 'middle'); });
    var g = clipTo(api, s, 'pair-clip', 40, 4, 360, BASE - 3);
    var a1 = api.P(g, 'M0 0', 'area-a'), c1 = api.P(g, 'M0 0', 'curve-a'), a2 = api.P(g, 'M0 0', 'area-b'), c2 = api.P(g, 'M0 0', 'curve-b');
    api.P(s, 'M40 ' + Yp(-0.5) + 'H400', 'axis'); api.P(s, 'M40 ' + Yp(-0.5) + 'V' + Yp(3.5), 'axis');
    [0, 3].forEach(function (p) { api.T(s, 34, Yp(p) + 4, fix(p, 0), 'lab', 'end'); });
    api.T(s, 404, Yp(-0.5) + 4, 't', 'lab');
    var cc = api.el('clipPath', { id: 'pair-t' }, s.firstChild), cr = api.R(cc, 38, 130, 0, 140), gt = api.el('g', { 'clip-path': 'url(#pair-t)' }, s);
    function pl(key) { return line(pair.frames.map(function (f) { return [Xt(f.t), Yp(key === 'z' ? f.p1 + f.p2 : f[key])]; })); }
    api.P(gt, pl('z'), 'curve'); api.P(gt, pl('p1'), 'curve-a'); api.P(gt, pl('p2'), 'curve-b');
    var RX = 430;
    var r0 = M(api, s, RX, 54, '', 'md'), r1 = M(api, s, RX, 92, '', 'hl'), r2 = M(api, s, RX, 120, '', 'c2'), r3 = M(api, s, RX, 156, '');
    api.T(s, RX, 196, '上：兩個粒子的位置分布', 'lab'); api.T(s, RX, 216, '下：各自的 ⟨P⟩ 和總和', 'lab');
    return { node: s, set: function (st) {
      var fE = pf(st), k0 = st.ev ? st.ev.vars.k : PF, k1 = st.ev && st.next ? st.next.vars.k : k0, k = st.ev ? st.frac || 0 : 0;
      var F0 = pair.frames[k0], F1 = pair.frames[k1];
      function dens(key) { return XS.map(function (x, j) { return [X(x), BASE - AMP * api.lerp(F0[key][j], F1[key][j], k)]; }); }
      var d1 = dens('d1'), d2 = dens('d2'), close = 'L' + X(XR) + ' ' + BASE + 'L' + X(XL) + ' ' + BASE + 'Z';
      api.set(c1, 'd', line(d1)); api.set(a1, 'd', line(d1) + close);
      api.set(c2, 'd', line(d2)); api.set(a2, 'd', line(d2) + close);
      api.set(cr, 'width', (Xt(api.lerp(F0.t, F1.t, k)) - 38 + 2).toFixed(1));
      api.txt(r0, 't = ' + fix(fE.t, 2));
      api.txt(r1, '粒子 1：' + fix(fE.p1, 2));
      api.txt(r2, '粒子 2：' + fix(fE.p2, 2));
      api.txt(r3, '總和：' + fix(fE.p1 + fE.p2, 2));
    } };
  } };

  // exposed for the build-time check (node) and the console; not used by the page
  window.__translation = { EX: EX, columns: columns, pair: pair, phaseDist: phaseDist };

  MathWalk({
    chapters: chapters, steps: steps, traces: { eps: eps, nterms: nterms, time: time, tpair: tpair },
    figs: { shift: shiftFig, seriesA: seriesA, seriesB: seriesB, phase: phase, floor: floor, pair: pairFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
