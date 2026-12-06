/* /lab/poincare-derivation/: the page config for mathwalk.js. Every number on the page is computed here from 4×4 matrices. */
(function () {
  // ---------- 4×4 matrices on (ct, x, y, z) ----------
  function eye() { return [0, 1, 2, 3].map(function (i) { return [0, 1, 2, 3].map(function (j) { return i === j ? 1 : 0; }); }); }
  function mul(a, b) { return a.map(function (r, i) { return b[0].map(function (_, j) { var s = 0; for (var k = 0; k < 4; k++) s += a[i][k] * b[k][j]; return s; }); }); }
  // e^{-iθJ_k}: rotation about axis k (1, 2, 3); e^{-iαK_k}: boost along axis k
  function rot(k, th) {
    var m = eye(), a = [[2, 3], [3, 1], [1, 2]][k - 1], c = Math.cos(th), s = Math.sin(th);
    m[a[0]][a[0]] = c; m[a[0]][a[1]] = -s; m[a[1]][a[0]] = s; m[a[1]][a[1]] = c; return m;
  }
  function boost(k, al) {
    var m = eye(), c = Math.cosh(al), s = Math.sinh(al);
    m[0][0] = c; m[0][k] = -s; m[k][0] = -s; m[k][k] = c; return m;
  }
  // the rotation left in a Lorentz matrix L = B·R: B is the pure boost with L's velocity (L·e₀ = B·e₀), R = B⁻¹·L; angle about z
  function leftover(L) {
    var g = L[0][0], u = [L[1][0] / g, L[2][0] / g, L[3][0] / g], b2 = u[0] * u[0] + u[1] * u[1] + u[2] * u[2];
    var Bi = eye(), f = b2 > 0 ? (g - 1) / b2 : 0;   // inverse of the boost that takes (1,0,0,0) to L's first column
    Bi[0][0] = g;
    for (var i = 0; i < 3; i++) {
      Bi[0][i + 1] = -g * u[i]; Bi[i + 1][0] = -g * u[i];
      for (var j = 0; j < 3; j++) Bi[i + 1][j + 1] = (i === j ? 1 : 0) + f * u[i] * u[j];
    }
    var R = mul(Bi, L);
    return Math.atan2(R[2][1], R[1][1]);
  }
  // complex 4×4 generators, for checking the algebra: entries [re, im]
  function cz() { return [0, 1, 2, 3].map(function () { return [0, 1, 2, 3].map(function () { return [0, 0]; }); }); }
  function cmul(a, b) { var r = cz(); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) for (var k = 0; k < 4; k++) { var x = a[i][k], y = b[k][j]; r[i][j][0] += x[0] * y[0] - x[1] * y[1]; r[i][j][1] += x[0] * y[1] + x[1] * y[0]; } return r; }
  function cadd(a, b, f) { return a.map(function (r, i) { return r.map(function (x, j) { return [x[0] + f[0] * b[i][j][0] - f[1] * b[i][j][1], x[1] + f[0] * b[i][j][1] + f[1] * b[i][j][0]]; }); }); }
  function ccom(a, b) { return cadd(cmul(a, b), cmul(b, a), [-1, 0]); }
  function csc(a, f) { return cadd(cz(), a, f); }
  function cdiff(a, b) { var d = 0; a.forEach(function (r, i) { r.forEach(function (x, j) { d = Math.max(d, Math.abs(x[0] - b[i][j][0]), Math.abs(x[1] - b[i][j][1])); }); }); return d; }
  var Jm = [1, 2, 3].map(function (k) { var m = cz(), a = [[2, 3], [3, 1], [1, 2]][k - 1]; m[a[0]][a[1]] = [0, -1]; m[a[1]][a[0]] = [0, 1]; return m; });
  var Km = [1, 2, 3].map(function (k) { var m = cz(); m[0][k] = [0, -1]; m[k][0] = [0, -1]; return m; });
  var Am = [0, 1, 2].map(function (i) { return csc(cadd(Jm[i], Km[i], [0, 1]), [0.5, 0]); });
  var Bm = [0, 1, 2].map(function (i) { return csc(cadd(Jm[i], Km[i], [0, -1]), [0.5, 0]); });
  var EPS = function (i, j, k) { return (i - j) * (j - k) * (k - i) / 2; };
  var worst = 0;
  for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
    var wa = cz(), wb = cz();
    for (var k = 0; k < 3; k++) { wa = cadd(wa, Am[k], [0, EPS(i, j, k)]); wb = cadd(wb, Bm[k], [0, EPS(i, j, k)]); }
    worst = Math.max(worst, cdiff(ccom(Am[i], Am[j]), wa), cdiff(ccom(Bm[i], Bm[j]), wb), cdiff(ccom(Am[i], Bm[j]), cz()));
  }
  if (worst > 1e-12) console.error('poincare: the A/B algebra check failed by ' + worst);
  var A2 = cz(); Am.forEach(function (a) { A2 = cadd(A2, cmul(a, a), [1, 0]); });
  var a2 = A2[0][0][0];

  // ---------- the worked examples: two equal boosts, every number on the page comes from here ----------
  function num(v, d) { return v.toFixed(d == null ? 3 : d).replace('-', '−'); }
  function pair(b) {
    var al = Math.atanh(b), L = mul(boost(2, al), boost(1, al));     // along x first, then along y
    return { b: b, al: al, g: Math.cosh(al), sh: Math.sinh(al), sum: 2 * al, v: Math.tanh(2 * al), th: Math.abs(leftover(L)) * 180 / Math.PI };
  }
  var EX = [0.1, 0.6, 0.9].map(pair), R0 = EX[1];
  var EP = 0.1;
  var loopJ = leftover(mul(rot(2, -EP), mul(rot(1, -EP), mul(rot(2, EP), rot(1, EP)))));   // e^{iεJ2}e^{iεJ1}e^{−iεJ2}e^{−iεJ1}
  var loopK = leftover(mul(boost(2, -EP), mul(boost(1, -EP), mul(boost(2, EP), boost(1, EP)))));
  function sgn(v, d) { return (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d); }

  var columns = EX.map(function (e) {
    return {
      name: '兩次 ' + e.b.toFixed(1) + 'c',
      values: { 1: 'α = ' + num(e.al), 3: 'γ = ' + num(e.g), 4: 'α = ' + num(e.sum), 5: num(e.v), 7: 'θ = ' + num(e.th, 1) + '°' },
      mark: e.b === 0.9 ? [7] : []
    };
  });

  // traces
  var alphaT = [], nT = [], betaT = [];
  for (var q = 0; q <= 30; q++) alphaT.push({ vars: { a: q * 0.05 } });
  [1, 2, 3, 4, 6, 8, 12, 16, 32, 64].forEach(function (n) { nT.push({ vars: { n: n } }); });
  for (q = 0; q <= 19; q++) { var pb = pair(q * 0.05); betaT.push({ vars: { b: q * 0.05, v: pb.v, th: pb.th } }); }

  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'gen', n: '01', name: '生成元', rows: [1, 3] },
    { id: 'comp', n: '02', name: '合成', rows: [4, 8] },
    { id: 'split', n: '03', name: '拆開', rows: [9, 12] },
    { id: 'mirror', n: '04', name: '鏡子', rows: [13, 13] },
    { id: 'run', n: '05', name: '代入三組', rows: [1, 7], bracket: false },
    { id: 'end', n: '06', name: '回顧' }
  ];
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 13] }, h: 1.5 },
    { id: 'lt', ch: 'gen', eq: 'lt', hot: ['g'],
      notes: [['g', 'γ = ' + num(R0.g, 2) + '（v = 0.6c）', 'hot'], ['gb', 'γβ = ' + num(R0.g * R0.b, 2)]], h: 1.2 },
    { id: 'rap', ch: 'gen', eq: 'lam', from: 'lt', say: '令 γ = cosh α、γβ = sinh α', hot: ['ch', 'th'],
      notes: [['ch', 'cosh α = ' + num(R0.g, 2), 'hot'], ['th', 'α = ' + num(R0.al), 'hot']], h: 1.3 },
    { id: 'inv', ch: 'gen', eq: 'inv', from: 'lam', say: 'cosh²α − sinh²α = 1', hot: ['bo'], hot2: ['ro'],
      notes: [['ro', '轉動：沿著圓', 'hot2'], ['bo', 'boost：沿著雙曲線', 'hot']], fig: 'orbit', scrub: { trace: 'alpha' }, h: 2.4 },
    { id: 'gen', ch: 'gen', eq: 'gen', from: 'lam', say: 'α 很小：cosh α ≈ 1、sinh α ≈ α', hot: ['m1', 'm2'],
      notes: [['kl', '對照 Shankar：T(ε) = I − iεP'], ['m1', '兩個 −i：K₁† = −K₁', 'hot']], h: 1.3 },
    { id: 'exp', ch: 'gen', eq: 'exp', from: 'gen', say: '切成 N 段，一段一段乘（Shankar 12.4.12）', hot: ['ex'],
      notes: [['sm', function (st) { var n = (st.ev || nT[nT.length - 1]).vars.n; return '每段 α/N = ' + num(R0.al / n); }],
              ['ex', 'cosh α = ' + num(R0.g, 3), 'hot']], fig: 'steps', scrub: { trace: 'N' }, h: 2.4 },
    { id: 'add', ch: 'comp', eq: 'add', from: 'exp', say: '兩個都沿 x：同一個 K₁，指數相加', hot: ['sum'],
      notes: [['sum', num(R0.al) + ' + ' + num(R0.al) + ' = ' + num(R0.sum), 'hot']], h: 1.3 },
    { id: 'vel', ch: 'comp', eq: 'vel', from: 'add', say: 'tanh 的和角公式', hot: ['v'],
      notes: [['v', function (st) { var v = (st.ev || betaT[12]).vars; return '兩次 ' + num(v.b, 2) + 'c → ' + num(v.v) + 'c'; }, 'hot']],
      fig: 'vel', scrub: { trace: 'beta' }, h: 2.4 },
    { id: 'loop', ch: 'comp', eq: 'loop', from: 'vel', say: '換成不同軸：x、y、−x、−y 各轉 ε', hot2: ['cm'],
      notes: [['lp', 'ε = ' + EP + '：剩下繞 z 轉 ' + sgn(loopJ, 4)], ['cm', '#n-jj', 'hot2']], h: 1.4 },
    { id: 'kcomm', ch: 'comp', eq: 'kcomm', from: 'loop', say: '同一圈換成 boost', hot: ['k1', 'k2'], hot2: ['j3'],
      notes: [['k1', '沿 x 的 boost', 'hot'], ['k2', '沿 y 的 boost', 'hot'], ['j3', 'ε = 0.1：剩下繞 z 轉 ' + sgn(loopK, 4), 'hot2']],
      fig: 'wigner', scrub: { trace: 'beta' }, h: 2.6 },
    { id: 'jk', ch: 'comp', eq: 'jk', from: 'kcomm', say: '轉動對 boost', hot: ['kk'], hot2: ['ji'],
      notes: [['kk', '結果還是 boost：K 是向量', 'hot'], ['ji', '#n-jk']], h: 1.3 },
    { id: 'ab', ch: 'split', eq: 'ab', from: 'jk', say: '換一組變數', hot: ['a', 'b'],
      notes: [['a', 'iK 是 Hermitian', 'hot'], ['b', '反過來 J = A + B']], h: 1.3 },
    { id: 'aa', ch: 'split', eq: 'aa', from: 'ab', say: '代入 A₁、A₂，展開成四個交換子', zoom: 'px', zfrac: 0.7, zmax: 1.7,
      hot: ['t2'], hot2: ['t1', 't4'], notes: [['t1', '#n-t1', 'hot2'], ['t2', '#n-t2', 'hot'], ['t4', '#n-t4', 'hot2']], h: 1.4 },
    { id: 'aa2', ch: 'split', eq: 'aa2', from: 'aa', say: '四項加起來，提出 i', hot: ['r'],
      notes: [['r', '跟 [J₁, J₂] = iJ₃ 同一個形狀', 'hot']], h: 1.2 },
    { id: 'ab0', ch: 'split', eq: 'ab0', from: 'aa2', say: '交叉項：兩個符號相反', zoom: 'qx', zfrac: 0.7, zmax: 1.7,
      hot: ['z'], notes: [['u1', '#n-u1'], ['u2', '#n-u2', 'hot'], ['u4', '#n-u4']], h: 1.4 },
    { id: 'label', ch: 'split', eq: 'label', from: 'ab0', say: '兩份獨立的角動量，各有自己的 j', hot: ['d'],
      notes: [['d', '四維向量：A² = ' + num(a2, 2) + '，j = ½，2 × 2 = 4', 'hot']], h: 1.3 },
    { id: 'parity', ch: 'mirror', eq: 'parity', from: 'ab', say: '照鏡子：速度反向，轉動不變', hot: ['k'], hot2: ['j'],
      notes: [['sw', '#n-sw']], fig: 'mirror', h: 1.6 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [1, 7] }, h: 3 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 13] }, h: 1.4 }
  ];

  // ---------- figures: make(api) builds the SVG once; set(st) only changes attributes ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  function line(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); }

  // the circle a rotation keeps and the hyperbola a boost keeps; θ and α run together
  var orbit = { title: 'Fig · 轉動走圓，boost 走雙曲線', trace: 'alpha', make: function (api) {
    var s = api.svg('orbit', W, H);
    var cx = 140, cy = 132, r = 86;
    api.P(s, 'M' + (cx - 112) + ' ' + cy + 'H' + (cx + 112), 'axis'); api.P(s, 'M' + cx + ' ' + (cy - 108) + 'V' + (cy + 108), 'axis');
    api.el('circle', { cx: cx, cy: cy, r: r, class: 'curve-b' }, s);
    var rad = api.P(s, 'M0 0', 'guide'), pc = api.el('circle', { r: 6, class: 'dot dot-b' }, s);
    api.T(s, cx + 116, cy + 4, 'x', 'lab'); api.T(s, cx + 4, cy - 112, 'y', 'lab');
    var tc = M(api, s, cx, 262, '', 'c2', 'middle');
    // hyperbola (ct)² − x² = 1 on (x across, ct up); the event (ct, x) = (1, 0) goes to (cosh α, −sinh α)
    var ox = 462, oy = 238, k = 46;
    function hp(x, ct) { return [ox + x * k, oy - ct * k]; }
    api.P(s, 'M' + (ox - 128) + ' ' + oy + 'H' + (ox + 128), 'axis'); api.P(s, 'M' + ox + ' ' + oy + 'V' + (oy - 212), 'axis');
    api.P(s, line([hp(-2.7, 2.7), hp(0, 0), hp(2.7, 2.7)]), 'cone');
    var hpts = []; for (var i = -40; i <= 40; i++) { var x = i / 40 * 2.6; hpts.push(hp(x, Math.sqrt(1 + x * x))); }
    api.P(s, line(hpts), 'curve-a');
    var ph = api.el('circle', { r: 6, class: 'dot dot-a' }, s);
    api.T(s, ox + 132, oy + 4, 'x', 'lab'); api.T(s, ox + 6, oy - 206, 'ct', 'lab');
    var th = M(api, s, ox + 128, 40, '', 'hl', 'end'), tv = M(api, s, ox + 128, 64, '', '', 'end');
    return { node: s, set: function (st) {
      var ev = st.ev ? st.ev.vars : alphaT[0].vars, a = ev.a;
      var ag = st.ev && st.next ? api.lerp(a, st.next.vars.a, st.frac) : a;
      var px = cx + r * Math.cos(ag), py = cy - r * Math.sin(ag);
      api.set(pc, 'cx', px.toFixed(1)); api.set(pc, 'cy', py.toFixed(1));
      api.set(rad, 'd', 'M' + cx + ' ' + cy + 'L' + px.toFixed(1) + ' ' + py.toFixed(1));
      var h = hp(-Math.sinh(ag), Math.cosh(ag));
      api.set(ph, 'cx', h[0].toFixed(1)); api.set(ph, 'cy', h[1].toFixed(1));
      api.txt(tc, 'θ = ' + num(a, 2));
      api.txt(th, 'α = ' + num(a, 2));
      api.txt(tv, 'v/c = tanh α = ' + num(Math.tanh(a), 2));
    } };
  } };

  // (I − i(α/N)K₁)^N applied to (ct, x) = (1, 0): a polyline that closes in on the hyperbola as N grows
  var stepsFig = { title: 'Fig · N 段小 boost 乘起來', trace: 'N', make: function (api) {
    var s = api.svg('steps', W, H);
    var X0 = -0.95, X1 = 0.12, C0 = 0.94, C1 = 1.32, k = 330, ox = 40, oy = 240;
    function p(x, ct) { return [ox + (x - X0) * k, oy - (ct - C0) * k * 1.6]; }
    var hpts = []; for (var i = 0; i <= 60; i++) { var x = X0 + (X1 - X0) * i / 60; hpts.push(p(x, Math.sqrt(1 + x * x))); }
    api.P(s, line(hpts), 'curve thin');
    api.P(s, line([p(X0, 1), p(X1, 1)]), 'guide');
    var poly = api.P(s, 'M0 0', 'poly');
    var ex = p(-R0.sh, R0.g), d0 = p(0, 1);
    api.el('circle', { cx: d0[0].toFixed(1), cy: d0[1].toFixed(1), r: 4.5, class: 'dot dot-z' }, s);
    api.el('circle', { cx: ex[0].toFixed(1), cy: ex[1].toFixed(1), r: 5, class: 'dot dot-z' }, s);
    var end = api.el('circle', { r: 6, class: 'dot dot-a' }, s);
    api.T(s, d0[0] - 6, d0[1] + 22, '起點 (1, 0)', 'lab', 'middle');
    api.T(s, ex[0] + 12, ex[1] - 10, '雙曲線上的終點', 'lab');
    var tn = M(api, s, 560, 70, '', 'md hl', 'end'), tc = M(api, s, 560, 104, '', '', 'end'), te = M(api, s, 560, 134, 'cosh α = ' + num(R0.g), 'sm', 'end');
    return { node: s, set: function (st) {
      var n = (st.ev || nT[nT.length - 1]).vars.n, d = R0.al / n, ct = 1, x = 0, pts = [p(0, 1)];
      for (var i = 0; i < n; i++) { var c2 = ct - d * x, x2 = x - d * ct; ct = c2; x = x2; pts.push(p(x, ct)); }
      api.set(poly, 'd', line(pts));
      var e = pts[pts.length - 1]; api.set(end, 'cx', e[0].toFixed(1)); api.set(end, 'cy', e[1].toFixed(1));
      api.txt(tn, 'N = ' + n); api.txt(tc, 'ct = ' + num(ct));
    } };
  } };

  // relativistic addition of two equal speeds vs. the naive sum
  var velFig = { title: 'Fig · 兩個同向 boost 合成', trace: 'beta', make: function (api) {
    var s = api.svg('vel', W, H), ox = 56, oy = 236, kx = 330, ky = 100;
    function p(b, v) { return [ox + b * kx, oy - v * ky]; }
    api.P(s, 'M' + ox + ' ' + oy + 'H' + (ox + kx + 10), 'axis'); api.P(s, 'M' + ox + ' ' + oy + 'V' + (oy - 2.05 * ky), 'axis');
    api.P(s, line([p(0, 1), p(1, 1)]), 'guide');
    api.T(s, ox - 8, oy - ky + 4, 'c', 'lab', 'end'); api.T(s, ox - 8, oy - 2 * ky + 4, '2c', 'lab', 'end');
    api.T(s, ox + kx, oy + 18, '每個 boost 的速度 → c', 'lab', 'end');
    var naive = [], tru = [];
    for (var i = 0; i <= 50; i++) { var b = i / 50; naive.push(p(b, 2 * b)); tru.push(p(b, 2 * b / (1 + b * b))); }
    api.P(s, line(naive), 'curve ghost'); api.P(s, line(tru), 'curve-a');
    api.T(s, p(0.98, 1.96)[0] - 6, p(0.98, 1.96)[1], '直接相加', 'lab', 'end');
    var vl = api.P(s, 'M0 0', 'guide'), dn = api.el('circle', { r: 4.5, class: 'dot dot-z' }, s), dt = api.el('circle', { r: 6, class: 'dot dot-a' }, s);
    var t1 = M(api, s, 560, 52, '', 'md', 'end'), t2 = M(api, s, 560, 86, '', 'sm', 'end'), t3 = M(api, s, 560, 116, '', 'hl', 'end');
    return { node: s, set: function (st) {
      var v = (st.ev || betaT[12]).vars, b = v.b, bg = st.ev && st.next ? api.lerp(b, st.next.vars.b, st.frac) : b;
      var a = p(bg, 2 * bg), t = p(bg, 2 * bg / (1 + bg * bg));
      api.set(dn, 'cx', a[0].toFixed(1)); api.set(dn, 'cy', a[1].toFixed(1));
      api.set(dt, 'cx', t[0].toFixed(1)); api.set(dt, 'cy', t[1].toFixed(1));
      api.set(vl, 'd', 'M' + a[0].toFixed(1) + ' ' + oy + 'V' + a[1].toFixed(1));
      api.txt(t1, '兩次 ' + num(b, 2) + 'c');
      api.txt(t2, '直接相加 ' + num(2 * b, 2) + 'c');
      api.txt(t3, '合成 ' + num(v.v) + 'c');
    } };
  } };

  // the rotation left after a boost along x then along y, as a function of the speed
  var wigner = { title: 'Fig · 先沿 x、再沿 y：剩下的轉角', trace: 'beta', make: function (api) {
    var s = api.svg('wigner', W, H), ox = 56, oy = 236, kx = 300, ky = 3.4;
    function p(b, th) { return [ox + b * kx, oy - th * ky]; }
    api.P(s, 'M' + ox + ' ' + oy + 'H' + (ox + kx + 10), 'axis'); api.P(s, 'M' + ox + ' ' + oy + 'V' + (oy - 60 * ky), 'axis');
    [10, 20, 30, 40, 50, 60].forEach(function (d) { api.T(s, ox - 8, oy - d * ky + 4, d + '°', 'lab', 'end'); });
    api.T(s, ox + kx, oy + 18, '每個 boost 的速度 → c', 'lab', 'end');
    var pts = []; for (var i = 0; i <= 50; i++) { var b = i / 50 * 0.95; pts.push(p(b, pair(b).th)); }
    api.P(s, line(pts), 'curve-b');
    var dot = api.el('circle', { r: 6, class: 'dot dot-b' }, s);
    // the probe's axes: grey before, blue after the left-over rotation
    var fx = 480, fy = 160, L = 70;
    var wedge = api.P(s, 'M0 0', 'wedge');
    api.P(s, 'M' + fx + ' ' + fy + 'h' + L + 'M' + fx + ' ' + fy + 'v' + (-L), 'frame');
    var ax = api.P(s, 'M0 0', 'frame-b');
    var t1 = M(api, s, 560, 52, '', 'md c2', 'end'), t2 = M(api, s, 560, 230, '', 'sm', 'end');
    return { node: s, set: function (st) {
      var v = (st.ev || betaT[12]).vars, n = st.next ? st.next.vars : v, f = st.ev ? st.frac : 0;
      var bg = api.lerp(v.b, n.b, f), thg = api.lerp(v.th, n.th, f), q = p(bg, thg);
      api.set(dot, 'cx', q[0].toFixed(1)); api.set(dot, 'cy', q[1].toFixed(1));
      var r = -thg * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r);
      api.set(ax, 'd', 'M' + fx + ' ' + fy + 'l' + (L * c).toFixed(1) + ' ' + (L * sn).toFixed(1) + 'M' + fx + ' ' + fy + 'l' + (L * sn).toFixed(1) + ' ' + (-L * c).toFixed(1));
      var R = 40;
      api.set(wedge, 'd', 'M' + fx + ' ' + fy + 'h' + R + 'A' + R + ' ' + R + ' 0 0 0 ' + (fx + R * c).toFixed(1) + ' ' + (fy + R * sn).toFixed(1) + 'Z');
      api.txt(t1, 'θ = ' + num(v.th, 1) + '°');
      api.txt(t2, '兩次 ' + num(v.b, 2) + 'c');
    } };
  } };

  // the mirror swaps (j_A, j_B); the neutrino's partner is missing
  var mirror = { title: 'Fig · 鏡子裡的粒子', make: function (api) {
    var s = api.svg('mirror', W, H);
    var rows = [['電子', '(½, 0) ⊕ (0, ½)', '(0, ½) ⊕ (½, 0)', '還是電子'], ['光子', '(1, 0) ⊕ (0, 1)', '(0, 1) ⊕ (1, 0)', '還是光子'], ['微中子', '(0, ½)', '(½, 0)', '找不到']];
    api.T(s, 120, 40, '粒子', 'lab lg'); api.T(s, 330, 40, '照鏡子', 'lab lg');
    var out = [];
    rows.forEach(function (r, i) {
      var y = 92 + i * 62;
      api.P(s, 'M40 ' + (y + 24) + 'H560', 'row-line');
      api.T(s, 40, y + 5, r[0], 'lab lg');
      M(api, s, 120, y + 5, r[1]);
      api.T(s, 290, y + 5, '→', 'lab', 'middle');
      var m = M(api, s, 330, y + 5, r[2]), c = api.T(s, 560, y + 5, r[3], 'lab lg', 'end');
      var st = i === 2 ? api.P(s, 'M326 ' + y + 'H386', 'strike') : null;
      out.push({ m: m, c: c, st: st });
    });
    return { node: s, set: function (st) {
      var k = api.seg(st.t, 0.25, 0.55);
      out.forEach(function (o, i) { api.sop(o.m, k); api.sop(o.c, api.seg(st.t, 0.45, 0.7)); if (o.st) api.sop(o.st, api.seg(st.t, 0.55, 0.75)); });
    } };
  } };

  MathWalk({
    chapters: chapters, steps: steps,
    traces: { alpha: alphaT, N: nT, beta: betaT },
    figs: { orbit: orbit, steps: stepsFig, vel: velFig, wigner: wigner, mirror: mirror },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
