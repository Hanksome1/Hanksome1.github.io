/* /lab/identical-particles/ — Shankar Ch. 10: the two-particle space, exchange symmetry and what it does to two particles
   in a box, one equation at a time (engine: mathwalk.js). The equations are KaTeX rendered at build time in the layout;
   every number on the stage is computed here at load from the box (L = 1, φ_n(x) = √2 sin nπx) and the three examples.
   Colour rule: blue (--c2) = bosons, the + sign; orange (--accent) = fermions, the − sign. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  // ---------- the box and the worked examples: every number on the page is computed from these ----------
  var PI = Math.PI;
  function phi(n, x) { return Math.SQRT2 * Math.sin(n * PI * x); }
  function integ(f, lo, hi, n) {   // midpoint rule
    n = n || 2000;
    var h = (hi - lo) / n, s = 0;
    for (var i = 0; i < n; i++) s += f(lo + (i + 0.5) * h);
    return s * h;
  }
  function mel(a, b, g, lo, hi) { return integ(function (x) { return phi(a, x) * g(x) * phi(b, x); }, lo || 0, hi == null ? 1 : hi); }
  function one() { return 1; }
  function xx(x) { return x; }
  function sq(x) { return x * x; }
  function fix(v, d) { return v.toFixed(d).replace('-', '−'); }

  var EX = [
    { name: '玻色子 · 1, 2', s: 1, a: 1, b: 2 },
    { name: '費米子 · 1, 2', s: -1, a: 1, b: 2 },
    { name: '費米子 · 1, 1', s: -1, a: 1, b: 1 }
  ];
  function info(e) {
    var ov = mel(e.a, e.b, one), n2 = 2 + 2 * e.s * ov * ov;   // ‖|ab⟩ ± |ba⟩‖² = 2 ± 2|⟨a|b⟩|²
    var r = { E: e.a * e.a + e.b * e.b, n2: n2, dead: n2 < 1e-6 };
    if (r.dead || e.a === e.b) return r;
    var xab = mel(e.a, e.b, xx);
    r.xab = xab;
    r.cl = mel(e.a, e.a, sq) + mel(e.b, e.b, sq) - 2 * mel(e.a, e.a, xx) * mel(e.b, e.b, xx);   // classical ⟨(x₁−x₂)²⟩
    r.sep = r.cl - 2 * e.s * xab * xab;
    // both particles in the same half of the box: the bracket gives the classical value, the interference term adds ±(f_L² + f_R²)
    var pa = mel(e.a, e.a, one, 0, 0.5), pb = mel(e.b, e.b, one, 0, 0.5), fL = mel(e.a, e.b, one, 0, 0.5), fR = mel(e.a, e.b, one, 0.5, 1);
    r.halfC = pa * pb + (1 - pa) * (1 - pb);
    r.half = r.halfC + e.s * (fL * fL + fR * fR);
    return r;
  }
  var S = EX.map(info), BO = S[0], FE = S[1];
  function Pc(x1, x2) { var a = phi(1, x1), b = phi(2, x2); return a * a * b * b; }
  function fab(x) { return phi(1, x) * phi(2, x); }
  function Psa(s) { return function (x1, x2) { return 0.5 * (Pc(x1, x2) + Pc(x2, x1)) + s * fab(x1) * fab(x2); }; }
  var PS = Psa(1), PA = Psa(-1), X25 = 0.25, PC25 = Pc(X25, X25);

  // the blackboard's columns: each cell is the number that row introduces for that example
  var columns = EX.map(function (e, i) {
    var r = S[i], v = { 2: 'E = ' + r.E + 'E₁', 5: 'α = ' + (e.s > 0 ? '+1' : '−1'), 6: '長度² = ' + Math.round(r.n2) };
    if (r.dead) { v[7] = '沒有這個態'; v[10] = v[12] = v[13] = '—'; }
    else { v[10] = '同半邊 ' + fix(r.half, 3); v[12] = e.s > 0 ? '1 + 1 = 2' : '1 − 1 = 0'; v[13] = fix(r.sep, 3); }
    return { name: e.name, values: v, mark: r.dead ? [6, 7] : [] };
  });

  // traces: ψ's angle in the |ab⟩, |ba⟩ plane; the second particle's state turning from |2⟩ to |1⟩; the size n of the one-particle space
  var rot = [], merge = [], ns = [], k;
  for (k = 0; k <= 36; k++) rot.push({ vars: { th: k * 5 } });
  for (k = 0; k <= 18; k++) merge.push({ vars: { tb: k * 5, s: Math.pow(Math.sin(k * 5 * PI / 180), 2) } });
  for (k = 1; k <= 6; k++) ns.push({ vars: { n: k } });
  function nOf(st) { return st.ev ? st.ev.vars.n : 3; }

  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'two', n: '01', name: '兩個粒子', rows: [1, 2] },
    { id: 'swap', n: '02', name: '交換', rows: [3, 5] },
    { id: 'sa', n: '03', name: '對稱與反對稱', rows: [6, 8] },
    { id: 'box', n: '04', name: '位置分布', rows: [9, 12] },
    { id: 'force', n: '05', name: '交換力', rows: [13, 13] },
    { id: 'run', n: '06', name: '代入三組', rows: [2, 13], bracket: false },
    { id: 'end', n: '07', name: '回顧' }
  ];
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 13] }, h: 1.5 },
    { id: 'prod', ch: 'two', eq: 'prod', hot: ['ot'],
      notes: [['k1', '#n-k1'], ['ot', '直積', 'hot'], ['k2', '#n-k2']], fig: 'map', figMode: 'c', h: 1.3 },
    { id: 'sep', ch: 'two', eq: 'sep', from: 'prod', say: '沒有交互作用：H 拆成各管各的兩塊', hot: ['E'],
      notes: [['ab', '#n-ab'], ['E', '#n-E', 'hot']], fig: 'map', figMode: 'mirror', h: 1.3 },
    { id: 'mix', ch: 'swap', eq: 'mix', from: 'sep', say: '量到一個在 a、一個在 b，不知道哪個是哪個', hot: ['b', 'g'],
      notes: [['ab', '粒子 1 在 a、粒子 2 在 b'], ['ba', '反過來']], fig: 'vec', figMode: 'plane', h: 1.3 },
    { id: 'swap', ch: 'swap', eq: 'swap', from: 'mix', say: '對調兩個粒子的標籤', hot: ['sw'],
      notes: [['sw', 'β、γ 換了位置', 'hot'], ['al', '同一個態只能差一個數']], fig: 'vec', figMode: 'swap', scrub: { trace: 'rot' }, h: 2.8 },
    { id: 'alpha', ch: 'swap', eq: 'alpha', from: 'swap', say: '#s-coef', hot: ['m'], hot2: ['p'],
      notes: [['a2', '對調兩次 = 沒對調'], ['p', '玻色子', 'hot2'], ['m', '費米子', 'hot']], fig: 'vec', figMode: 'eig', h: 1.3 },
    { id: 'sa', ch: 'sa', eq: 'sa', from: 'alpha', say: 'β = ±γ，再歸一化', hot: ['A'], hot2: ['S'],
      notes: [['S', '#n-S', 'hot2'], ['A', '#n-A', 'hot']], fig: 'vec', figMode: 'norm', h: 1.3 },
    { id: 'pauli', ch: 'sa', eq: 'pauli', from: 'sa', say: '兩個粒子放進同一個態：a = b = ω', hot: ['z'],
      notes: [['z', '沒有這個態', 'hot']], fig: 'vec', figMode: 'close', scrub: { trace: 'merge' }, h: 2.6 },
    { id: 'count', ch: 'sa', eq: 'count', from: 'sa', say: '數一數：單粒子空間有 n 維', hot: ['a'], hot2: ['s'],
      notes: [['all', function (st) { var n = nOf(st); return 'n = ' + n + '：' + n * n + ' 個'; }],
              ['s', function (st) { var n = nOf(st); return n * (n + 1) / 2 + ' 個對稱'; }, 'hot2'],
              ['a', function (st) { var n = nOf(st); return n * (n - 1) / 2 + ' 個反對稱'; }, 'hot']],
      fig: 'grid', scrub: { trace: 'ns' }, h: 2.4 },
    { id: 'psi', ch: 'box', eq: 'psi', from: 'sa', say: '#s-proj', hot: ['e'],
      notes: [['d', '原本的乘積'], ['e', '#n-e', 'hot']], fig: 'map', figMode: 'sa', h: 1.3 },
    { id: 'prob', ch: 'box', eq: 'prob', from: 'psi', say: '平方；φ 是實數', zoom: 'i', zfrac: 0.5,
      notes: [['i1', '#n-i1'], ['i2', '#n-i2']], fig: 'map', figMode: 'morph', h: 1.5 },
    { id: 'diag', ch: 'box', eq: 'diag', from: 'prob', say: '#s-diag', hot: ['a'], hot2: ['s'],
      notes: [['s', 'x = ' + X25 + '：2 × ' + fix(PC25, 0) + ' = ' + fix(2 * PC25, 0), 'hot2'], ['a', '永遠不在同一點', 'hot']], fig: 'diag', h: 1.3 },
    { id: 'force', ch: 'force', eq: 'force', from: 'prob', say: '#s-force', hot: ['x'],
      notes: [['c', '古典 ' + fix(BO.cl, 3)], ['x', '2 × ' + fix(Math.abs(BO.xab), 3) + '² = ' + fix(2 * BO.xab * BO.xab, 4), 'hot']], fig: 'sep', h: 1.4 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [2, 13] }, h: 3.4 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 13] }, h: 1.3 }
  ];

  // ---------- figure helpers ----------
  var W = 600, H = 270;
  function rr(v) { return Math.round(v * 10) / 10; }
  // text with one-character subscripts written as _1: STIX on the baseline, the subscript a smaller tspan (no ₁ glyphs)
  function MS(api, g, x, y, str, cls, anchor) {
    var t = api.T(g, x, y, '', cls, anchor), parts = String(str).split(/_(\S)/), low = false;
    parts.forEach(function (p, i) {
      var sub = i % 2 === 1;
      if (!p) return;
      var dy = sub ? (low ? 0 : 4) : (low ? -4 : 0);
      api.el('tspan', { class: sub ? 'sub' : null, dy: dy || null }, t, p);
      low = sub;
    });
    return t;
  }
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  // an arrow drawn as a line plus a filled head, so the head takes the line's colour
  function arrow(api, g, line, head) {
    var ln = api.P(g, 'M0 0', line), hd = api.P(g, 'M0 0', head);
    return function (x0, y0, x1, y1) {
      var dx = x1 - x0, dy = y1 - y0, L = Math.sqrt(dx * dx + dy * dy), HL = 11;
      api.sop(ln, L < 3 ? 0 : 1); api.sop(hd, L < 3 ? 0 : 1);
      if (L < 3) return;
      var ux = dx / L, uy = dy / L, hl = Math.min(HL, L * 0.6), bx = x1 - ux * hl, by = y1 - uy * hl, hw = hl * 0.45;
      api.set(ln, 'd', 'M' + rr(x0) + ' ' + rr(y0) + 'L' + rr(bx + ux) + ' ' + rr(by + uy));
      api.set(hd, 'd', 'M' + rr(x1) + ' ' + rr(y1) + 'L' + rr(bx - uy * hw) + ' ' + rr(by + ux * hw) + 'L' + rr(bx + uy * hw) + ' ' + rr(by - ux * hw) + 'Z');
    };
  }
  function line(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + rr(p[0]) + ' ' + rr(p[1]); }).join(''); }

  // ---------- Fig: the position map P(x₁, x₂) ----------
  // Each map is a luminance mask (a small canvas image of P) over a rect whose fill is a CSS colour, so dark mode works.
  var MAPS = { c12: Pc, c21: function (a, b) { return Pc(b, a); }, sym: function (a, b) { return 0.5 * (Pc(a, b) + Pc(b, a)); }, S: PS, A: PA };
  var mapFig = { title: 'Fig · 兩個粒子的位置地圖', make: function (api) {
    var s = api.svg('map', W, H), defs = s.firstChild, G = 120, SZ = 190, Y0 = 26, XL = 52, XR = 340;
    var vmax = 0, vals = {};
    Object.keys(MAPS).forEach(function (key) {
      var f = MAPS[key], a = new Float32Array(G * G);
      for (var j = 0; j < G; j++) for (var i = 0; i < G; i++) {
        var v = f((i + 0.5) / G, 1 - (j + 0.5) / G);
        a[j * G + i] = v; if (v > vmax) vmax = v;
      }
      vals[key] = a;
    });
    function png(key) {
      var c = document.createElement('canvas'); c.width = c.height = G;
      var cx = c.getContext('2d'), im = cx.createImageData(G, G), a = vals[key];
      for (var q = 0; q < G * G; q++) {
        var l = Math.round(255 * 0.94 * Math.pow(Math.max(0, a[q]) / vmax, 0.8));
        im.data[4 * q] = im.data[4 * q + 1] = im.data[4 * q + 2] = l; im.data[4 * q + 3] = 255;
      }
      cx.putImageData(im, 0, 0);
      return c.toDataURL('image/png');
    }
    var urls = {};
    Object.keys(MAPS).forEach(function (key) { urls[key] = png(key); });
    function layer(x, key, cls) {
      var id = 'ip-m-' + key + '-' + x;
      var m = api.el('mask', { id: id, maskUnits: 'userSpaceOnUse', x: x, y: Y0, width: SZ, height: SZ }, defs);
      api.el('image', { href: urls[key], x: x, y: Y0, width: SZ, height: SZ, preserveAspectRatio: 'none' }, m);
      var rc = api.R(s, x, Y0, SZ, SZ, cls);
      rc.setAttribute('mask', 'url(#' + id + ')');
      return rc;
    }
    function frame(x) {
      var g = api.el('g', {}, s);
      api.R(g, x, Y0, SZ, SZ, 'frame');
      var diag = api.P(g, 'M' + x + ' ' + (Y0 + SZ) + 'L' + (x + SZ) + ' ' + Y0, 'guide');
      var half = api.P(g, 'M' + (x + SZ / 2) + ' ' + Y0 + 'V' + (Y0 + SZ) + 'M' + x + ' ' + (Y0 + SZ / 2) + 'H' + (x + SZ), 'guide');
      api.T(g, x - 4, Y0 + SZ + 13, '0', 'lab', 'end');
      api.T(g, x + SZ, Y0 + SZ + 13, '1', 'lab', 'middle');
      api.T(g, x - 6, Y0 + 5, '1', 'lab', 'end');
      MS(api, g, x + SZ / 2, Y0 + SZ + 18, 'x_1 →', 'mx sm', 'middle');
      MS(api, g, x - 10, Y0 + SZ / 2 + 5, 'x_2', 'mx sm', 'end');
      return { g: g, diag: diag, half: half };
    }
    // left slot: |12⟩, the symmetrised bracket, bosons; right slot: |21⟩, the bracket, fermions
    var L = { c12: layer(XL, 'c12', 'heat-z'), sym: layer(XL, 'sym', 'heat-z'), S: layer(XL, 'S', 'heat-b') };
    var R = { c21: layer(XR, 'c21', 'heat-z'), sym: layer(XR, 'sym', 'heat-z'), A: layer(XR, 'A', 'heat-a') };
    var fL = frame(XL), fR = frame(XR);
    // the most likely configurations of |12⟩
    var pk = [0.25, 0.75].map(function (y) { return api.el('circle', { cx: XL + SZ * 0.5, cy: Y0 + SZ * (1 - y), r: 4.5, class: 'dot dot-z' }, s); });
    var pkl = [0.25, 0.75].map(function (y) {
      var g = api.el('g', {}, s), yy = Y0 + SZ * (1 - y);
      api.P(g, 'M' + (XL + SZ * 0.5 + 7) + ' ' + yy + 'H' + (XL + SZ + 6), 'guide');
      M(api, g, XL + SZ + 10, yy + 5, '(0.5, ' + y + ')', 'sm');
      return g;
    });
    // labels above each map, one set per mode
    function head(x, str, cls) { return MS(api, s, x + SZ / 2, Y0 - 8, str, cls, 'middle'); }
    var hd = {
      c: head(XL, 'ψ = φ_1(x_1) φ_2(x_2)', 'mx'),
      m1: head(XL, '|12⟩：能量 5E_1', 'mx'), m2: head(XR, '|21⟩：能量 5E_1', 'mx'),
      sb: head(XL, '玻色子 |ψ_S|²', 'mx c2'), sa: head(XR, '費米子 |ψ_A|²', 'mx hl'),
      y1: head(XL, '½ [P_c + 鏡像]', 'mx'), y2: head(XR, '½ [P_c + 鏡像]', 'mx')
    };
    // right-hand text for the first map, and the same-half numbers for the morph
    var side = api.el('g', {}, s);
    api.T(side, XR + 24, 74, '橫軸：粒子 1 的位置', 'lab');
    api.T(side, XR + 24, 100, '縱軸：粒子 2 的位置', 'lab');
    api.T(side, XR + 24, 136, '一個點 = 一種配置', 'lab');
    api.T(side, XR + 24, 162, '顏色越深，越可能在那裡', 'lab');
    api.T(side, XR + 24, 182, '同時抓到這兩個粒子', 'lab');
    var hb = M(api, s, XL + SZ / 2, Y0 + SZ + 42, '', 'sm', 'middle'), ha = M(api, s, XR + SZ / 2, Y0 + SZ + 42, '', 'sm', 'middle');
    var mid = MS(api, s, (XL + SZ + XR) / 2, Y0 + SZ / 2 + 6, '↔', 'mx md', 'middle');
    return { node: s, set: function (st) {
      var m = st.mode, km = m === 'morph' ? api.ease(api.seg(st.t, 0.3, 0.72)) : 0;
      api.sop(L.c12, m === 'c' || m === 'mirror' ? 1 : 0);
      api.sop(R.c21, m === 'mirror' ? 1 : 0);
      api.sop(L.sym, m === 'morph' ? 1 - km : 0); api.sop(R.sym, m === 'morph' ? 1 - km : 0);
      api.sop(L.S, m === 'sa' ? 1 : m === 'morph' ? km : 0); api.sop(R.A, m === 'sa' ? 1 : m === 'morph' ? km : 0);
      api.sop(fR.g, m === 'c' ? 0 : 1); api.sop(side, m === 'c' ? 1 : 0);
      api.sop(fL.half, m === 'morph' ? 1 : 0); api.sop(fR.half, m === 'morph' ? 1 : 0);
      api.sop(fL.diag, m === 'c' ? 0 : 1);
      pk.concat(pkl).forEach(function (e) { api.sop(e, m === 'c' ? 1 : 0); });
      api.sop(hd.c, m === 'c' ? 1 : 0); api.sop(hd.m1, m === 'mirror' ? 1 : 0); api.sop(hd.m2, m === 'mirror' ? 1 : 0);
      api.sop(mid, m === 'mirror' ? 1 : 0);
      var kin = m === 'sa' ? 1 : m === 'morph' ? api.seg(km, 0.5, 1) : 0, kout = m === 'morph' ? 1 - api.seg(km, 0, 0.5) : 0;
      api.sop(hd.sb, kin); api.sop(hd.sa, kin); api.sop(hd.y1, kout); api.sop(hd.y2, kout);
      var after = km > 0.5;
      api.txt(hb, '同一半邊 ' + fix(after ? BO.half : BO.halfC, 3)); api.txt(ha, '同一半邊 ' + fix(after ? FE.half : FE.halfC, 3));
      api.cls(hb, 'c2', after); api.cls(ha, 'hl', after);
      api.sop(hb, m === 'morph' ? 1 : 0); api.sop(ha, m === 'morph' ? 1 : 0);
    } };
  } };

  // ---------- Fig: the plane spanned by |ab⟩ and |ba⟩ ----------
  var vecFig = { title: 'Fig · 兩個基底張成的平面', trace: 'rot', make: function (api) {
    var s = api.svg('vec', W, H);
    // modes plane / swap / eig / norm: |ab⟩ to the right, |ba⟩ up, centre (OX, OY)
    var OX = 170, OY = 136, U = 98, g1 = api.el('g', {}, s);
    function px(a, b) { return [OX + a * U, OY - b * U]; }
    api.P(g1, 'M' + (OX - 1.2 * U) + ' ' + OY + 'H' + (OX + 1.25 * U) + 'M' + OX + ' ' + (OY - 1.2 * U) + 'V' + (OY + 1.2 * U), 'axis');
    api.el('circle', { cx: OX, cy: OY, r: U, class: 'guide' }, g1);
    var mir = api.P(g1, line([px(-1.12, -1.12), px(1.18, 1.18)]), 'guide');
    var mirL = api.T(g1, px(1.18, 1.18)[0] + 6, px(1.18, 1.18)[1] + 4, '對調 = 對這條線鏡射', 'lab');
    var axA = arrow(api, g1, 'vec thin', 'head thin'), axB = arrow(api, g1, 'vec thin', 'head thin');
    axA(OX, OY, OX + U, OY); axB(OX, OY, OX, OY - U);
    M(api, g1, OX + U + 6, OY + 18, '|ab⟩', 'sm');
    M(api, g1, OX + 8, OY - U - 4, '|ba⟩', 'sm');
    // plane: ψ at 30° with its two components
    var gp = api.el('g', {}, s), c30 = Math.cos(PI / 6), s30 = Math.sin(PI / 6);
    api.P(gp, 'M' + px(c30, s30)[0] + ' ' + px(c30, s30)[1] + 'V' + OY + 'M' + px(c30, s30)[0] + ' ' + px(c30, s30)[1] + 'H' + OX, 'guide');
    arrow(api, gp, 'vec', 'head')(OX, OY, px(c30, s30)[0], px(c30, s30)[1]);
    M(api, gp, px(c30, s30)[0] + 6, px(c30, s30)[1] - 4, 'ψ', 'md');
    M(api, gp, px(c30 / 2, 0)[0], OY + 18, 'β', '', 'middle');
    M(api, gp, OX - 8, px(0, s30 / 2)[1] + 6, 'γ', '', 'end');
    var tp = api.el('g', {}, s);
    M(api, tp, 360, 92, 'ψ = β|ab⟩ + γ|ba⟩', 'md');
    api.T(tp, 360, 128, '可以分辨的粒子：β、γ 是什麼都行', 'lab');
    api.T(tp, 360, 150, '全同粒子：還要再看對調', 'lab');
    // swap: ψ = cos θ |ab⟩ + sin θ |ba⟩ and its mirror image sin θ |ab⟩ + cos θ |ba⟩
    var gs = api.el('g', {}, s);
    var psiS = { z: arrow(api, gs, 'vec', 'head'), b: arrow(api, gs, 'vec-b', 'head-b'), a: arrow(api, gs, 'vec-a', 'head-a') };
    var img = arrow(api, gs, 'vec ghost', 'head ghost');
    var psiL = M(api, gs, 0, 0, 'ψ', 'md'), imgL = api.T(gs, 0, 0, '對調後', 'lab');
    var ts = api.el('g', {}, s), t1 = M(api, ts, 360, 70, '', 'md'), t2 = M(api, ts, 360, 104, ''), t3 = M(api, ts, 360, 138, '', 'md');
    var t4 = api.T(ts, 360, 172, '', 'lab');
    // eig and norm: the two directions that survive the swap
    var ge = api.el('g', {}, s), eS = arrow(api, ge, 'vec-b', 'head-b'), eA = arrow(api, ge, 'vec-a', 'head-a');
    var par = api.P(ge, 'M0 0', 'guide');
    var lS = M(api, ge, 0, 0, '', 'c2'), lA = M(api, ge, 0, 0, '', 'hl');
    var te = api.el('g', {}, s), e1 = M(api, te, 360, 80, '', 'c2'), e2 = M(api, te, 360, 112, '', 'hl'), e3 = api.T(te, 360, 150, '', 'lab'), e4 = api.T(te, 360, 172, '', 'lab');
    var e5 = M(api, te, 360, 152, '', 'sm');
    // close: |ba⟩ leans onto |ab⟩ as b turns toward a (cos φ = |⟨a|b⟩|²); the sum grows to length 2, the difference shrinks to 0
    var OX2 = 78, OY2 = 136, U2 = 92, gc = api.el('g', {}, s);
    api.P(gc, 'M' + (OX2 - 10) + ' ' + OY2 + 'H' + (OX2 + 2.15 * U2), 'axis');
    var cA = arrow(api, gc, 'vec thin', 'head thin'), cB = arrow(api, gc, 'vec thin', 'head thin');
    var cS = arrow(api, gc, 'vec-b', 'head-b'), cD = arrow(api, gc, 'vec-a', 'head-a');
    var cpar = api.P(gc, 'M0 0', 'guide'), cz = api.el('circle', { cx: OX2, cy: OY2, r: 5, class: 'dot dot-a' }, gc);
    var cla = M(api, gc, OX2 + U2 - 8, OY2 + 20, '|ab⟩', 'sm', 'middle'), clb = M(api, gc, 0, 0, '|ba⟩', 'sm');
    function P2(a, b) { return [OX2 + a * U2, OY2 - b * U2]; }
    var tc = api.el('g', {}, s), c1 = M(api, tc, 330, 70, '', 'md'), c2 = M(api, tc, 330, 108, '', 'c2'), c3 = M(api, tc, 330, 140, '', 'hl'), c4 = api.T(tc, 330, 180, '', 'lab');
    return { node: s, set: function (st) {
      var m = st.mode, ab = m !== 'close';
      api.sop(g1, ab ? 1 : 0); api.sop(gp, m === 'plane' ? 1 : 0); api.sop(tp, m === 'plane' ? 1 : 0);
      api.sop(gs, m === 'swap' ? 1 : 0); api.sop(ts, m === 'swap' ? 1 : 0);
      api.sop(ge, m === 'eig' || m === 'norm' ? 1 : 0); api.sop(te, m === 'eig' || m === 'norm' ? 1 : 0);
      api.sop(gc, m === 'close' ? 1 : 0); api.sop(tc, m === 'close' ? 1 : 0);
      api.sop(mir, m === 'close' ? 0 : 1); api.sop(mirL, m === 'swap' || m === 'plane' ? 1 : 0);
      if (m === 'swap') {
        var th = st.ev ? st.ev.vars.th : 30, thg = st.ev ? api.lerp(th, st.next.vars.th, st.frac) : th, r = thg * PI / 180;
        var p = px(Math.cos(r), Math.sin(r)), q = px(Math.sin(r), Math.cos(r));
        var kind = th === 45 ? 'b' : th === 135 ? 'a' : 'z';
        ['z', 'b', 'a'].forEach(function (key) { psiS[key](OX, OY, key === kind ? p[0] : OX, key === kind ? p[1] : OY); });
        img(OX, OY, q[0], q[1]);
        api.set(psiL, 'x', rr(p[0] + (p[0] < OX ? -16 : 6))); api.set(psiL, 'y', rr(p[1] - 6));
        api.set(imgL, 'x', rr(q[0] + 6)); api.set(imgL, 'y', rr(q[1] + (q[1] > OY ? 16 : -6)));
        api.sop(imgL, kind === 'z' ? 1 : 0);
        var ang = Math.round(Math.acos(Math.min(1, Math.abs(Math.sin(2 * th * PI / 180)))) * 180 / PI);
        api.txt(t1, 'θ = ' + th + '°');
        api.txt(t2, '鏡像和 ψ 差 ' + ang + '°');
        api.txt(t3, kind === 'b' ? 'α = +1' : kind === 'a' ? 'α = −1' : '');
        api.cls(t3, 'c2', kind === 'b'); api.cls(t3, 'hl', kind === 'a');
        api.txt(t4, kind === 'z' ? '不在同一條線上：對調後是另一個態' : '同一條線：對調後還是同一個態');
      }
      if (m === 'eig' || m === 'norm') {
        var kn = m === 'norm' ? api.ease(api.seg(st.t, 0.35, 0.8)) : 1, len = m === 'norm' ? api.lerp(Math.SQRT2, 1, kn) : 1;
        var a = len / Math.SQRT2, ps = px(a, a), pa = px(a, -a);
        eS(OX, OY, ps[0], ps[1]); eA(OX, OY, pa[0], pa[1]);
        api.set(par, 'd', m === 'norm' ? line([px(1, 0), px(1, 1), px(0, 1)]) + line([px(1, 0), px(1, -1), px(0, -1)]) : 'M0 0');
        api.sop(par, m === 'norm' ? 1 - kn : 0);
        api.set(lS, 'x', rr(ps[0] + 8)); api.set(lS, 'y', rr(ps[1] - 4)); api.set(lA, 'x', rr(pa[0] + 8)); api.set(lA, 'y', rr(pa[1] + 14));
        api.txt(lS, m === 'norm' ? '|ab, S⟩' : 'β = γ'); api.txt(lA, m === 'norm' ? '|ab, A⟩' : 'β = −γ');
        if (m === 'eig') {
          api.txt(e1, 'α = +1：β = γ'); api.txt(e2, 'α = −1：β = −γ');
          api.txt(e3, '只有這兩個方向，對調後'); api.txt(e4, '還留在同一條線上'); api.txt(e5, '');
        } else {
          api.txt(e1, '|ab⟩ + |ba⟩：長度² = 2'); api.txt(e2, '|ab⟩ − |ba⟩：長度² = 2');
          api.txt(e3, ''); api.txt(e4, '');
          api.txt(e5, kn < 0.5 ? '兩個垂直的單位向量相加減' : '除以 √2，變成單位向量');
        }
      }
      if (m === 'close') {
        var ev = st.ev || merge[0], sv = ev.vars.s, sg = st.ev ? api.lerp(sv, st.next.vars.s, st.frac) : sv;
        var ph = Math.acos(sg), cxp = Math.cos(ph), syp = Math.sin(ph);
        var pb = P2(cxp, syp), sum = P2(1 + cxp, syp), dif = P2(1 - cxp, -syp);
        cA(OX2, OY2, OX2 + U2, OY2); cB(OX2, OY2, pb[0], pb[1]);
        cS(OX2, OY2, sum[0], sum[1]); cD(OX2, OY2, dif[0], dif[1]);
        api.set(cpar, 'd', line([pb, sum, P2(1, 0)]) + line([P2(1, 0), dif]));
        api.set(clb, 'x', rr(pb[0] - 10)); api.set(clb, 'y', rr(pb[1] - 8));
        api.sop(cz, 1 - sg > 0.03 ? 0 : 1); api.sop(cla, sg > 0.9 ? 0 : 1);
        api.txt(c1, '|⟨a|b⟩|² = ' + fix(sv, 2));
        api.txt(c2, '相加：長度² = ' + fix(2 + 2 * sv, 2));
        api.txt(c3, '相減：長度² = ' + fix(2 - 2 * sv, 2));
        api.txt(c4, ev.vars.tb === 90 ? 'b = a：相減剩 0，沒有這個態' : 'b 從 |2⟩ 轉向 |1⟩');
      }
    } };
  } };

  // ---------- Fig: n × n kets |ij⟩, split into symmetric and antisymmetric ----------
  var gridFig = { title: 'Fig · 兩個粒子的態，數一數', trace: 'ns', make: function (api) {
    var s = api.svg('grid', W, H), C = 27, GX = 74, GY = 34, cells = [];
    for (var j = 1; j <= 6; j++) {
      api.T(s, GX + (j - 0.5) * C, GY - 8, String(j), 'num no', 'middle');
      api.T(s, GX - 8, GY + (j - 0.5) * C + 4, String(j), 'num no', 'end');
    }
    for (var i = 1; i <= 6; i++) for (j = 1; j <= 6; j++) {
      var x = GX + (i - 1) * C, y = GY + (j - 1) * C, g = api.el('g', {}, s);
      api.R(g, x, y, C, C, 'cell');
      if (i === j) api.R(g, x + 1, y + 1, C - 2, C - 2, 'tri-b');
      else if (i > j) {   // above the diagonal: the pair {i, j} gives one symmetric and one antisymmetric state
        api.P(g, 'M' + (x + 1) + ' ' + (y + 1) + 'H' + (x + C - 1) + 'L' + (x + 1) + ' ' + (y + C - 1) + 'Z', 'tri-b');
        api.P(g, 'M' + (x + C - 1) + ' ' + (y + 1) + 'V' + (y + C - 1) + 'H' + (x + 1) + 'Z', 'tri-a');
      }
      cells.push({ g: g, n: Math.max(i, j) });
    }
    api.T(s, GX, GY + 6 * C + 22, '橫：粒子 1 的態，縱：粒子 2 的態', 'lab');
    api.T(s, GX, GY + 6 * C + 42, '對角線以下的格子跟以上的是同一對', 'lab');
    var t1 = M(api, s, 300, 62, '', 'md'), t2 = M(api, s, 300, 96, ''), t3 = M(api, s, 300, 128, '', 'c2'), t4 = M(api, s, 300, 160, '', 'hl');
    api.T(s, 300, 196, '對角線 |ii⟩ 只能是對稱的', 'lab');
    api.T(s, 300, 218, '每一對 i ≠ j：一個對稱、一個反對稱', 'lab');
    return { node: s, set: function (st) {
      var n = st.ev ? st.ev.vars.n : 3, nn = st.ev && st.next ? st.next.vars.n : n, f = api.ease(api.seg(st.frac || 0, 0.5, 1));
      cells.forEach(function (c) { api.sop(c.g, c.n <= n ? 1 : c.n <= nn ? f : 0); });
      api.txt(t1, 'n = ' + n);
      api.txt(t2, 'n² = ' + n * n + ' 個 |ij⟩');
      api.txt(t3, '對稱：' + n + ' + ' + n * (n - 1) / 2 + ' = ' + n * (n + 1) / 2);
      api.txt(t4, '反對稱：' + n * (n - 1) / 2);
    } };
  } };

  // ---------- Fig: P along the diagonal x₁ = x₂ = x ----------
  var diagFig = { title: 'Fig · 沿著對角線看', make: function (api) {
    var s = api.svg('diag', W, H), X0 = 52, X1 = 392, YB = 226, YT = 30, VM = 5;
    function fx(x) { return X0 + x * (X1 - X0); }
    function fy(v) { return YB - v / VM * (YB - YT); }
    api.P(s, 'M' + X0 + ' ' + YB + 'H' + X1 + 'M' + X0 + ' ' + YB + 'V' + YT, 'axis');
    [0, 2, 4].forEach(function (v) { api.T(s, X0 - 7, fy(v) + 4, String(v), 'lab', 'end'); });
    [0, 0.25, 0.5, 0.75, 1].forEach(function (x) { api.T(s, fx(x), YB + 16, String(x), 'lab', 'middle'); });
    MS(api, s, X1 + 6, YB + 4, 'x', 'mx sm');
    var clip = api.el('clipPath', { id: 'ip-diag-clip' }, s.firstChild), cr = api.R(clip, X0 - 4, 0, 0, H);
    var g = api.el('g', { 'clip-path': 'url(#ip-diag-clip)' }, s), pc = [], pb = [];
    for (var i = 0; i <= 200; i++) { var x = i / 200, v = Pc(x, x); pc.push([fx(x), fy(v)]); pb.push([fx(x), fy(2 * v)]); }
    api.P(g, line(pc), 'curve ghost'); api.P(g, line(pb), 'curve-b');
    api.P(g, 'M' + X0 + ' ' + (YB - 1.5) + 'H' + X1, 'zero');
    var mk = api.el('g', {}, s);
    api.P(mk, 'M' + fx(X25) + ' ' + YB + 'V' + fy(2 * PC25 + 0.5), 'guide');
    api.el('circle', { cx: fx(X25), cy: fy(PC25), r: 4.5, class: 'dot dot-z' }, mk);
    api.el('circle', { cx: fx(X25), cy: fy(2 * PC25), r: 5, class: 'dot dot-b' }, mk);
    api.el('circle', { cx: fx(X25), cy: YB - 1.5, r: 5, class: 'dot dot-a' }, mk);
    M(api, mk, fx(X25) - 10, fy(PC25) + 5, fix(PC25, 0), '', 'end');
    M(api, mk, fx(X25) - 10, fy(2 * PC25) + 5, fix(2 * PC25, 0), 'c2', 'end');
    M(api, mk, fx(X25) - 10, YB - 8, '0', 'hl', 'end');
    var LX = 420, lg = api.el('g', {}, s);
    api.P(lg, 'M' + LX + ' 70h26', 'curve ghost'); MS(api, lg, LX + 34, 75, '古典 P_c(x, x)', 'mx sm');
    api.P(lg, 'M' + LX + ' 104h26', 'curve-b'); MS(api, lg, LX + 34, 109, '玻色子 2P_c', 'mx c2');
    api.P(lg, 'M' + LX + ' 138h26', 'zero'); MS(api, lg, LX + 34, 143, '費米子 0', 'mx hl');
    api.T(lg, LX, 184, '兩個粒子在同一點', 'lab');
    return { node: s, set: function (st) {
      var k = api.ease(api.seg(st.t, 0.1, 0.6));
      api.set(cr, 'width', rr(k * (X1 - X0) + 8));
      api.sop(mk, api.seg(st.t, 0.45, 0.65));
    } };
  } };

  // ---------- Fig: how far apart, r = x₁ − x₂ ----------
  var sepFig = { title: 'Fig · 兩個粒子相距多遠', make: function (api) {
    var s = api.svg('sep', W, H), X0 = 40, X1 = 380, YB = 226, YT = 34, NR = 160;
    function dens(P) {   // p(r) = ∫ P(x, x − r) dx over the box
      var out = [];
      for (var i = 0; i <= NR; i++) {
        var r = -1 + 2 * i / NR, lo = Math.max(0, r), hi = Math.min(1, 1 + r);
        out.push(hi > lo ? integ(function (x) { return P(x, x - r); }, lo, hi, 300) : 0);
      }
      return out;
    }
    var D = { c: dens(Pc), b: dens(PS), a: dens(PA) }, vm = 0;
    Object.keys(D).forEach(function (key) { D[key].forEach(function (v) { vm = Math.max(vm, v); }); });
    vm *= 1.08;
    function fx(r) { return X0 + (r + 1) / 2 * (X1 - X0); }
    function fy(v) { return YB - v / vm * (YB - YT); }
    function path(d) { return line(d.map(function (v, i) { return [fx(-1 + 2 * i / NR), fy(v)]; })); }
    api.P(s, 'M' + X0 + ' ' + YB + 'H' + X1, 'axis');
    [-1, -0.5, 0, 0.5, 1].forEach(function (r) { api.T(s, fx(r), YB + 16, String(r).replace('-', '−'), 'lab', 'middle'); });
    MS(api, s, X1 + 4, YB + 4, 'x_1 − x_2', 'mx sm');
    var pc = api.P(s, path(D.c), 'curve ghost'), pb = api.P(s, path(D.b), 'curve-b'), pa = api.P(s, path(D.a), 'curve-a');
    var LX = 420;
    api.T(s, LX, 56, '平均距離（rms）', 'lab');
    var l1 = M(api, s, LX, 88, '古典 ' + fix(Math.sqrt(BO.cl), 3)), l2 = M(api, s, LX, 120, '玻色子 ' + fix(Math.sqrt(BO.sep), 3), 'c2'), l3 = M(api, s, LX, 152, '費米子 ' + fix(Math.sqrt(FE.sep), 3), 'hl');
    api.T(s, LX, 192, '沒有任何位能，', 'lab');
    api.T(s, LX, 212, '差別全來自干涉項', 'lab');
    return { node: s, set: function (st) {
      var a = api.seg(st.t, 0.05, 0.2), b = api.seg(st.t, 0.2, 0.35), c = api.seg(st.t, 0.35, 0.5);
      api.sop(pc, a); api.sop(l1, a); api.sop(pb, b); api.sop(l2, b); api.sop(pa, c); api.sop(l3, c);
    } };
  } };

  MathWalk({
    chapters: chapters, steps: steps, traces: { rot: rot, merge: merge, ns: ns },
    figs: { map: mapFig, vec: vecFig, grid: gridFig, diag: diagFig, sep: sepFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
