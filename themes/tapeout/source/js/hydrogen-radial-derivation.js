/* /lab/hydrogen-radial-derivation/ — hydrogen, topic 1 (Shankar §12.6, §13.1–13.2), one equation at a time (engine: mathwalk.js):
   the planet and its valley, T = T_r + L²/2mr², the 2ℓ + 1 degeneracy, the Runge–Lenz vector, the radial equation for
   U = rR with U(0) = 0, and the classical turning points.
   Units: lengths in a₀, energies in Ry, ħ²/2m = 1, so V = −2/r and the wall is ℓ(ℓ+1)/r².
   Worked examples (ℓ, E): A (1, −1/4), B (2, −1/9), C (2, −1/4); C lies below the bottom of its valley. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function lerpEv(st, key, dflt) { if (!st.ev) return dflt; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }

  // ---------- the worked examples ----------
  function veff(l, r) { return -2 / r + l * (l + 1) / (r * r); }
  function turning(l, E) {                     // E r² + 2r − ℓ(ℓ+1) = 0
    var L = l * (l + 1), D = 1 + E * L;
    if (D < 0) return null;
    return [(1 - Math.sqrt(D)) / -E, (1 + Math.sqrt(D)) / -E];
  }
  var EX = [
    { key: 'A', l: 1, E: -1 / 4, Es: '−1/4' },
    { key: 'B', l: 2, E: -1 / 9, Es: '−1/9' },
    { key: 'C', l: 2, E: -1 / 4, Es: '−1/4' }
  ];
  EX.forEach(function (x) { x.L = x.l * (x.l + 1); x.D = 1 + x.E * x.L; x.tp = turning(x.l, x.E); x.bottom = -1 / x.L; });

  // the planet: V = −2/r, kinetic p²/2m with m = 1/2 (so the wall is L²/r²), E = −1/4 → a = 4, e = √(1 − L²/4)
  var PE = -0.25, PA = 4;
  function kepler(L2, t) {                     // r and (x, y) at the fraction t of one period
    var e = Math.sqrt(Math.max(0, 1 - L2 / 4)), M = 2 * Math.PI * t, E = M;
    for (var i = 0; i < 30; i++) E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    var b = PA * Math.sqrt(1 - e * e);
    return { r: PA * (1 - e * Math.cos(E)), x: PA * (Math.cos(E) - e), y: b * Math.sin(E), e: e };
  }
  function planetTurn(L2) { var D = Math.sqrt(Math.max(0, 4 - L2)); return [4 - 2 * D, 4 + 2 * D]; }

  // precession: V = −1/r against the screened −e^{−r/1.5}/r, m = 1, RK4, starting at apoapsis r = 1
  function orbit(screen) {
    var LAM = 1.5, x = 1, y = 0, vx = 0, vy = 0.7, dt = 0.004, pts = [], rs = [];
    function acc(px, py) { var r = Math.sqrt(px * px + py * py), f = screen ? Math.exp(-r / LAM) * (1 / (r * r) + 1 / (LAM * r)) : 1 / (r * r); return [-f * px / r, -f * py / r]; }
    for (var i = 0; i < 4200; i++) {
      var a1 = acc(x, y), k1 = [vx, vy, a1[0], a1[1]];
      var a2 = acc(x + k1[0] * dt / 2, y + k1[1] * dt / 2), k2 = [vx + k1[2] * dt / 2, vy + k1[3] * dt / 2, a2[0], a2[1]];
      var a3 = acc(x + k2[0] * dt / 2, y + k2[1] * dt / 2), k3 = [vx + k2[2] * dt / 2, vy + k2[3] * dt / 2, a3[0], a3[1]];
      var a4 = acc(x + k3[0] * dt, y + k3[1] * dt), k4 = [vx + k3[2] * dt, vy + k3[3] * dt, a4[0], a4[1]];
      x += dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); y += dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      vx += dt / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]); vy += dt / 6 * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);
      if (i % 4 === 0) pts.push([x, y]);
      rs.push([Math.sqrt(x * x + y * y), Math.atan2(y, x)]);
    }
    // perihelion angles: local minima of r
    var peri = [];
    for (var j = 1; j < rs.length - 1; j++) if (rs[j][0] < rs[j - 1][0] && rs[j][0] <= rs[j + 1][0]) peri.push(rs[j][1]);
    return { pts: pts, peri: peri };
  }
  var ORB0 = orbit(false), ORB1 = orbit(true);
  var dPhi = 0;
  if (ORB1.peri.length > 1) { dPhi = (ORB1.peri[1] - ORB1.peri[0]) * 180 / Math.PI; if (dPhi < 0) dPhi += 360; }

  // ---------- the blackboard ----------
  function cellsOf(x) {
    var v = {
      3: 'L² = ' + x.L + 'ħ²',
      4: (2 * x.l + 1) + ' 個態',
      7: '牆 ' + x.L + '/r²',
      9: '谷底 ' + fix(x.bottom, 3) + '（r = ' + x.L + '）',
      10: x.tp ? fix(x.tp[0], 2) + ' 到 ' + fix(x.tp[1], 2) : '根號裡 ' + fix(x.D, 2) + '：無解'
    };
    return v;
  }
  var columns = EX.map(function (x) {
    return { name: x.key + '：ℓ = ' + x.l + '，E = ' + x.Es, values: cellsOf(x), mark: x.tp ? [] : [10] };
  });

  // ---------- traces ----------
  var orbitT = []; for (var i = 0; i <= 12; i++) orbitT.push({ vars: { t: i / 12 } });
  var Ls = [1, 2, 3, 3.6, 4].map(function (L2) { return { vars: { L2: L2 } }; });
  var ells = [0, 1, 2, 3].map(function (l) { return { vars: { l: l } }; });
  var laps = []; for (i = 0; i <= 10; i++) laps.push({ vars: { u: i / 10 } });
  var exs = EX.map(function (x, k) { return { vars: { k: k, l: x.l, E: x.E } }; });

  // ---------- chapters and steps ----------
  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'planet', n: '01', name: '行星', rows: [1, 1] },
    { id: 'kin', n: '02', name: '動能拆開', rows: [2, 3] },
    { id: 'deg', n: '03', name: '簡併', rows: [4, 5] },
    { id: 'rad', n: '04', name: '徑向方程', rows: [6, 8] },
    { id: 'turn', n: '05', name: '古典允許區', rows: [9, 10] },
    { id: 'run', n: '06', name: '代入三個例子', rows: [3, 10], bracket: false },
    { id: 'end', n: '07', name: '回顧' }
  ];
  function evL(st) { return st.ev ? st.ev.vars.l : 1; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 10] }, h: 1.5 },
    { id: 'valley', ch: 'planet', eq: 'valley', hot: ['bar'],
      notes: [['bar', '#n-bar', 'hot'], ['pr', function (st) { return st.ev ? 'r = ' + fix(kepler(2, st.ev.vars.t).r, 2) : 'r = 1.17'; }]],
      fig: 'planet', figMode: 'time', scrub: { trace: 'orbit' }, h: 2.8 },
    { id: 'Lsweep', ch: 'planet', eq: 'valley', hot: ['bar'],
      notes: [['bar', function (st) { var L2 = st.ev ? st.ev.vars.L2 : 2, tp = planetTurn(L2); return 'L² = ' + fix(L2, 1) + '：r 在 ' + fix(tp[0], 2) + '–' + fix(tp[1], 2); }, 'hot']],
      fig: 'planet', figMode: 'L', scrub: { trace: 'Ls' }, h: 2.6 },
    { id: 'T', ch: 'kin', eq: 'T', from: 'valley', say: '量子版本：球座標的動能', zoom: 'ang', zfrac: 0.62, zmax: 1.8,
      hot: ['ang'], notes: [['ang', '#n-ang', 'hot']], h: 1.4 },
    { id: 'L2', ch: 'kin', eq: 'L2', from: 'T', say: '#s-L2', hot: ['br'], notes: [['br', '跟動能後兩項的括號一樣', 'hot']], h: 1.3 },
    { id: 'Ts', ch: 'kin', eq: 'Ts', from: 'L2', say: '#s-Ts', hot: ['L'], notes: [['L', '#n-L', 'hot'], ['rad', '只碰 r']], h: 1.3 },
    { id: 'Y', ch: 'kin', eq: 'Y', from: 'Ts', say: '#s-Y', hot: ['ev'],
      notes: [['ev', function (st) { var l = evL(st); return 'ℓ = ' + l + '：' + l * (l + 1) + 'ħ²'; }, 'hot']],
      fig: 'ylm', scrub: { trace: 'ells' }, h: 2.6 },
    { id: 'deg', ch: 'deg', eq: 'deg', from: 'Y', say: '#s-deg', hot: ['d'], notes: [['H', '#n-H'], ['d', '#n-d', 'hot']],
      fig: 'ylm', figEvent: 2, h: 1.4 },
    { id: 'RL', ch: 'deg', eq: 'RL', from: 'deg', say: '#s-RL', hot: ['c'], notes: [['c', '#n-c', 'hot'], ['pL', '指向橢圓的長軸']],
      fig: 'precess', scrub: { trace: 'laps' }, h: 2.6 },
    { id: 'sep', ch: 'rad', eq: 'sep', from: 'RL', say: '#s-sep', hot: ['R'], notes: [['R', '只跟 r 有關', 'hot'], ['Y', '#n-Y']], h: 1.3 },
    { id: 'radR', ch: 'rad', eq: 'radR', from: 'sep', say: '#s-radR', hot: ['w'], notes: [['w', 'V(r) 加上離心牆', 'hot']], h: 1.3 },
    { id: 'radU', ch: 'rad', eq: 'radU', from: 'radR', say: '#s-radU', hot: ['w'],
      notes: [['d2', '#n-d2'], ['w', function (st) { var l = evL(st); return l === 0 ? 'ℓ = 0：沒有牆，也沒有谷底' : 'ℓ = ' + l + '：谷底 ' + fix(-1 / (l * (l + 1)), 3) + '，在 r = ' + l * (l + 1); }, 'hot']],
      fig: 'veff', figMode: 'parts', scrub: { trace: 'ells' }, h: 2.6 },
    { id: 'U0', ch: 'rad', eq: 'U0', from: 'radU', say: '#s-U0', hot: ['u0'], notes: [['dl', '#n-dl'], ['u0', '不是牆，是降維帶來的', 'hot']], h: 1.3 },
    { id: 'turn', ch: 'turn', eq: 'turn', from: 'radU', say: '#s-turn', hot: ['s'],
      notes: [['s', function (st) { var x = EX[st.ev ? st.ev.vars.k : 0]; return x.key + '：根號裡 ' + fix(x.D, 3); }, 'hot']],
      fig: 'veff', figMode: 'turn', scrub: { trace: 'exs' }, h: 2.6 },
    { id: 'bottom', ch: 'turn', eq: 'bottom', from: 'turn', say: '#s-bot', hot: ['b'],
      notes: [['b', 'ℓ = 2：谷底 ' + fix(EX[2].bottom, 3), 'hot'], ['le', 'C 的 −0.250 在谷底之下']],
      fig: 'veff', figMode: 'turnC', h: 1.4 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [3, 10] }, h: 3 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 10] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }

  // the planet: left its orbit, right the valley L²/r² − 2/r with the line E = −1/4
  var planetFig = { title: 'Fig · 行星與它的山谷', make: function (api) {
    var s = api.svg('planet', W, H), CX = 175, CY = 135, SC = 15;
    var orbitP = api.P(s, 'M0 0', 'curve thin');
    api.el('circle', { cx: CX, cy: CY, r: 7, class: 'dot dot-z' }, s);
    var ray = api.P(s, 'M0 0', 'guide'), pl = api.el('circle', { r: 6, class: 'dot dot-a' }, s);
    // the valley
    var X0 = 330, X1 = 585, Y0 = 30, Y1 = 250, RM = 9, VLO = -1.1, VHI = 0.6;
    function X(r) { return X0 + (X1 - X0) * r / RM; }
    function Y(v) { return Y0 + (Y1 - Y0) * (VHI - Math.max(VLO, Math.min(VHI, v))) / (VHI - VLO); }
    api.P(s, 'M' + X0 + ' ' + Y(0).toFixed(1) + 'H' + X1, 'axis'); api.P(s, 'M' + X0 + ' ' + Y0 + 'V' + Y1, 'axis');
    M(api, s, X1 + 4, Y(0) - 6, 'r', 'sm', 'end');
    [2, 4, 6, 8].forEach(function (r) { M(api, s, X(r), Y(0) - 6, String(r), 'sm', 'middle'); });
    api.P(s, 'M' + X0 + ' ' + Y(PE).toFixed(1) + 'H' + X1, 'guide');
    M(api, s, X1, Y(PE) + 18, 'E = −0.25', 'sm', 'end');
    var val = api.P(s, 'M0 0', 'curve'), band = api.P(s, 'M0 0', 'curve-a'), drop = api.P(s, 'M0 0', 'guide');
    var ball = api.el('circle', { r: 6, class: 'dot dot-a' }, s);
    var lab = M(api, s, 20, 30, '', 'md');
    return { node: s, set: function (st) {
      var L2 = st.mode === 'L' ? lerpEv(st, 'L2', 2) : 2, L2e = st.mode === 'L' ? (st.ev ? st.ev.vars.L2 : 2) : 2;
      var t = st.mode === 'time' ? lerpEv(st, 't', 0) : 0;
      var d = '', k, q;
      for (k = 0; k <= 96; k++) { q = kepler(L2, k / 96); d += (k ? 'L' : 'M') + (CX + SC * q.x).toFixed(1) + ' ' + (CY - SC * q.y).toFixed(1); }
      api.set(orbitP, 'd', d + 'Z');
      q = kepler(L2, t);
      var px = CX + SC * q.x, py = CY - SC * q.y;
      api.set(pl, 'cx', px.toFixed(1)); api.set(pl, 'cy', py.toFixed(1));
      api.set(ray, 'd', 'M' + CX + ' ' + CY + 'L' + px.toFixed(1) + ' ' + py.toFixed(1));
      var v = ''; for (var r = 0.35; r <= RM; r += 0.05) v += (v ? 'L' : 'M') + X(r).toFixed(1) + ' ' + Y(L2 / (r * r) - 2 / r).toFixed(1);
      api.set(val, 'd', v);
      var tp = planetTurn(L2);
      api.set(band, 'd', tp[1] - tp[0] > 0.02 ? 'M' + X(tp[0]).toFixed(1) + ' ' + Y(PE).toFixed(1) + 'H' + X(tp[1]).toFixed(1) : 'M0 0');
      api.set(ball, 'cx', X(q.r).toFixed(1)); api.set(ball, 'cy', Y(PE).toFixed(1));
      api.set(drop, 'd', 'M' + X(q.r).toFixed(1) + ' ' + Y(PE).toFixed(1) + 'V' + Y(L2 / (q.r * q.r) - 2 / q.r).toFixed(1));
      api.txt(lab, 'L² = ' + fix(L2e, 1));
    } };
  } };

  // |Y_ℓm|² seen from the side (z up), one polar curve per m
  function Plm(l, m, x) {
    var pmm = 1, sq = Math.sqrt(Math.max(0, 1 - x * x)), i;
    for (i = 1; i <= m; i++) pmm *= (2 * i - 1) * sq;
    if (l === m) return pmm;
    var pm1 = x * (2 * m + 1) * pmm; if (l === m + 1) return pm1;
    var pll = 0; for (var ll = m + 2; ll <= l; ll++) { pll = (x * (2 * ll - 1) * pm1 - (ll + m - 1) * pmm) / (ll - m); pmm = pm1; pm1 = pll; }
    return pll;
  }
  function fact(n) { var f = 1; for (var i = 2; i <= n; i++) f *= i; return f; }
  function Y2(l, m, th) { var am = Math.abs(m), N = (2 * l + 1) / (4 * Math.PI) * fact(l - am) / fact(l + am), p = Plm(l, am, Math.cos(th)); return N * p * p; }
  var ylmFig = { title: 'Fig · 同一個 ℓ 的形狀', trace: 'ells', make: function (api) {
    var s = api.svg('ylm', W, H), slots = [], CY = 120, SC = 150;
    for (var j = 0; j < 7; j++) { slots.push({ p: api.P(s, 'M0 0', 'curve-a'), ax: api.P(s, 'M0 0', 'guide'), t: M(api, s, 0, 232, '', 'sm', 'middle') }); }
    var lab = M(api, s, 20, 30, '', 'md'), lab2 = M(api, s, 580, 30, '', 'hl', 'end');
    return { node: s, set: function (st) {
      var l = st.ev ? st.ev.vars.l : 2, n = 2 * l + 1, gap = 560 / n;
      slots.forEach(function (sl, j) {
        if (j >= n) { api.sop(sl.p, 0); api.sop(sl.ax, 0); api.txt(sl.t, ''); return; }
        var m = j - l, cx = 20 + gap * (j + 0.5), d = '';
        for (var k = 0; k <= 160; k++) { var th = 2 * Math.PI * k / 160, rr = SC * Y2(l, m, th) * (l === 0 ? 0.55 : 1); d += (k ? 'L' : 'M') + (cx + rr * Math.sin(th)).toFixed(1) + ' ' + (CY - rr * Math.cos(th)).toFixed(1); }
        api.set(sl.p, 'd', d + 'Z'); api.sop(sl.p, 1);
        api.set(sl.ax, 'd', 'M' + cx.toFixed(1) + ' ' + (CY - 80) + 'V' + (CY + 80)); api.sop(sl.ax, 1);
        api.set(sl.t, 'x', cx.toFixed(1)); api.txt(sl.t, 'm = ' + (m < 0 ? '−' + (-m) : m));
      });
      api.txt(lab, 'ℓ = ' + l + '：' + n + ' 個 m');
      api.txt(lab2, 'L² 都是 ' + l * (l + 1) + 'ħ²');
    } };
  } };

  // two orbits drawn as time goes on: −1/r (gray, closed) and the screened one (accent, precessing)
  var precessFig = { title: 'Fig · 封閉的橢圓與進動', trace: 'laps', make: function (api) {
    var s = api.svg('precess', W, H), CX = 260, CY = 135, SC = 112;
    function path(pts, n) { var d = ''; for (var k = 0; k < n; k++) d += (k ? 'L' : 'M') + (CX + SC * pts[k][0]).toFixed(1) + ' ' + (CY - SC * pts[k][1]).toFixed(1); return d || 'M0 0'; }
    var p0 = api.P(s, 'M0 0', 'curve thin'), p1 = api.P(s, 'M0 0', 'curve-a');
    api.el('circle', { cx: CX, cy: CY, r: 5, class: 'dot dot-z' }, s);
    var RX = 440;
    M(api, s, RX, 70, '灰：V = −1/r', 'sm'); M(api, s, RX, 96, '橘：屏蔽過的位能', 'sm hl');
    M(api, s, RX, 150, '每圈轉 ' + fix(dPhi, 1) + '°', 'md hl');
    M(api, s, RX, 180, '1/r：0°', 'md');
    return { node: s, set: function (st) {
      var u = lerpEv(st, 'u', 1);
      api.set(p0, 'd', path(ORB0.pts, Math.max(2, Math.round(u * ORB0.pts.length))));
      api.set(p1, 'd', path(ORB1.pts, Math.max(2, Math.round(u * ORB1.pts.length))));
    } };
  } };

  // the valley −2/r + ℓ(ℓ+1)/r²: 'parts' sweeps ℓ, 'turn' puts in the examples with their E line
  var veffFig = { title: 'Fig · 山谷：吸引加上離心牆', make: function (api) {
    var s = api.svg('veff', W, H), X0 = 50, X1 = 420, Y0 = 20, Y1 = 250, RM = 16, VLO = -0.75, VHI = 0.45;
    function X(r) { return X0 + (X1 - X0) * r / RM; }
    function Y(v) { return Y0 + (Y1 - Y0) * (VHI - Math.max(VLO, Math.min(VHI, v))) / (VHI - VLO); }
    function path(fn) { var d = '', r; for (r = 0.12; r <= RM; r += 0.04) d += (d ? 'L' : 'M') + X(r).toFixed(1) + ' ' + Y(fn(r)).toFixed(1); return d; }
    api.P(s, 'M' + X0 + ' ' + Y(0).toFixed(1) + 'H' + X1, 'axis'); api.P(s, 'M' + X0 + ' ' + Y0 + 'V' + Y1, 'axis');
    M(api, s, X1 + 6, Y(0) + 5, 'r', 'sm');
    [4, 8, 12, 16].forEach(function (r) { M(api, s, X(r), Y(0) - 6, String(r), 'sm', 'middle'); });
    var att = api.P(s, path(function (r) { return -2 / r; }), 'curve ghost');
    var wall = api.P(s, 'M0 0', 'curve-b'), tot = api.P(s, 'M0 0', 'curve');
    var eLine = api.P(s, 'M0 0', 'guide'), band = api.R(s, 0, 0, 0, 0, 'area-a'), seg = api.P(s, 'M0 0', 'curve-a');
    var dot = api.el('circle', { r: 5, class: 'dot dot-z' }, s);
    var RX = 445;
    var r0 = M(api, s, RX, 50, '', 'md'), r1 = M(api, s, RX, 84, ''), r2 = M(api, s, RX, 114, ''), r3 = M(api, s, RX, 144, '', 'hl');
    var k0 = api.T(s, RX, 196, '', 'lab'), k1 = api.T(s, RX, 216, '', 'lab'), k2 = api.T(s, RX, 236, '', 'lab');
    return { node: s, set: function (st) {
      var turn = st.mode === 'turn' || st.mode === 'turnC', kx = st.mode === 'turnC' ? 2 : (st.ev && turn ? st.ev.vars.k : 0);
      var lf = turn ? EX[kx].l : lerpEv(st, 'l', 1), L = lf * (lf + 1);
      var lE = turn ? lf : evL(st), LE = lE * (lE + 1);
      api.sop(att, turn ? 0 : 1);
      api.set(wall, 'd', !turn && L > 1e-3 ? path(function (r) { return L / (r * r); }) : 'M0 0');
      api.set(tot, 'd', path(function (r) { return -2 / r + L / (r * r); }));
      api.cls(tot, 'curve-a', !turn); api.cls(tot, 'curve', turn);
      if (LE > 0) { api.set(dot, 'cx', X(LE).toFixed(1)); api.set(dot, 'cy', Y(-1 / LE).toFixed(1)); api.sop(dot, 1); } else api.sop(dot, 0);
      if (turn) {
        var x = EX[kx];
        api.set(eLine, 'd', 'M' + X0 + ' ' + Y(x.E).toFixed(1) + 'H' + X1); api.sop(eLine, 1);
        if (x.tp) {
          var xa = X(x.tp[0]), xb = X(Math.min(RM, x.tp[1]));
          api.set(seg, 'd', 'M' + xa.toFixed(1) + ' ' + Y(x.E).toFixed(1) + 'H' + xb.toFixed(1));
          api.set(band, 'x', xa.toFixed(1)); api.set(band, 'width', (xb - xa).toFixed(1));
          api.set(band, 'y', Y(x.E).toFixed(1)); api.set(band, 'height', (Y(VLO) - Y(x.E)).toFixed(1));
          api.sop(seg, 1); api.sop(band, 0);
        } else { api.sop(seg, 0); api.sop(band, 0); }
        api.txt(r0, x.key + '：ℓ = ' + x.l);
        api.txt(r1, 'E = ' + fix(x.E, 3));
        api.txt(r2, '谷底 ' + fix(x.bottom, 3));
        api.txt(r3, x.tp ? fix(x.tp[0], 2) + ' < r < ' + fix(x.tp[1], 2) : '沒有允許區');
        api.txt(k0, '黑：山谷'); api.txt(k1, '虛線：能量 E'); api.txt(k2, '橘：古典允許區');
      } else {
        api.sop(eLine, 0); api.sop(seg, 0); api.sop(band, 0);
        api.txt(r0, 'ℓ = ' + lE);
        api.txt(r1, lE === 0 ? '沒有牆' : '谷底 r = ' + LE);
        api.txt(r2, lE === 0 ? '山谷沒有底' : '深 ' + fix(-1 / LE, 3));
        api.txt(r3, '');
        api.txt(k0, '灰：−2/r'); api.txt(k1, '藍：離心牆'); api.txt(k2, '橘：兩者相加');
      }
    } };
  } };

  window.__h1 = { EX: EX, dPhi: dPhi, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { orbit: orbitT, Ls: Ls, ells: ells, laps: laps, exs: exs },
    figs: { planet: planetFig, ylm: ylmFig, precess: precessFig, veff: veffFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
