/* /lab/angular-ladder-derivation/ — Shankar §12.5 (the eigenvalue problem of L² and L_z), one equation at a time
   (engine: mathwalk.js): [L², L_i] = 0, L_± and [L_z, L_±] = ±ħL_±, β² ≤ α, the top and bottom of the ladder,
   L_∓L_± = L² − L_z² ∓ ħL_z, β_max = kħ/2, J² and J_± for general j, Stern–Gerlach, and ⟨J_x²⟩ in |jm⟩.
   Every number on the stage is computed here at load, with ħ = 1: A is j = ½, m = ½; B is j = 1, m = 1; C a trial
   ladder whose top is 0.7. The chances of each J_x outcome are |d^j_{m′m}(π/2)|² from Wigner's formula; the
   Stern–Gerlach dots come from a fixed-seed generator and are only a sketch. */
(function () {
  'use strict';
  if (!window.MathWalk || !document.querySelector('[data-mw]')) return;

  function fix(v, d) { var s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function frac(v) { var t = Math.round(v * 2); return t % 2 === 0 ? fix(t / 2, 0) : (t < 0 ? '−' : '') + Math.abs(t) + '/2'; }

  // ---------- Wigner small d at β, and the J_x outcomes of |jm⟩ ----------
  var FAC = [1]; for (var i = 1; i < 30; i++) FAC.push(FAC[i - 1] * i);
  function f(n) { return FAC[Math.round(n)]; }
  function d(j, mp, m, b) {
    var c = Math.cos(b / 2), s = Math.sin(b / 2), sum = 0, pre = Math.sqrt(f(j + m) * f(j - m) * f(j + mp) * f(j - mp));
    for (var k = 0; k <= 2 * j; k++) {
      var a1 = j + m - k, a2 = j - k - mp, a3 = k - m + mp;
      if (a1 < -1e-9 || a2 < -1e-9 || a3 < -1e-9) continue;
      sum += Math.pow(-1, Math.round(a3)) / (f(a1) * f(k) * f(a2) * f(a3)) * Math.pow(c, 2 * j - 2 * k + m - mp) * Math.pow(s, 2 * k - m + mp);
    }
    return pre * sum;
  }
  function jx(j, m) {   // outcomes m′ along x and their chances
    var out = []; for (var mp = j; mp >= -j - 1e-9; mp--) { var a = d(j, mp, m, Math.PI / 2); out.push({ m: mp, p: a * a }); }
    return out;
  }
  function coef(j, m, s) { return Math.sqrt((j - s * m) * (j + s * m + 1)); }   // J_± |jm⟩ = coef |j, m ± 1⟩, s = ±1

  // ---------- the worked examples ----------
  var A = { j: 0.5, m: 0.5 }, B = { j: 1, m: 1 }, C = { top: 0.7 };
  [A, B].forEach(function (e) {
    e.L2 = e.j * (e.j + 1); e.out = jx(e.j, e.m);
    e.jx2 = e.out.reduce(function (s, o) { return s + o.p * o.m * o.m; }, 0);
    e.down = coef(e.j, e.m, -1); e.lines = 2 * e.j + 1;
  });
  C.alpha = C.top * (C.top + 1);
  C.rungs = [C.top, C.top - 1, C.top - 2];
  C.span = 2 * C.top;

  // ---------- the blackboard ----------
  var columns = [
    { name: 'A：j = ½', values: { 1: 'L² = ' + fix(A.L2, 2), 4: '½ → −½', 5: fix(A.m * A.m, 2) + ' ≤ ' + fix(A.L2, 2), 6: '頂 ' + fix(A.j, 1),
        7: 'α = ' + fix(A.L2, 2), 8: 'k = ' + fix(2 * A.j, 0), 9: '2j + 1 = ' + A.lines + ' 條線', 10: '往下 × ' + fix(A.down, 3), 11: fix(A.jx2, 3) } },
    { name: 'B：j = 1', values: { 1: 'L² = ' + fix(B.L2, 2), 4: '1 → 0 → −1', 5: fix(B.m * B.m, 0) + ' ≤ ' + fix(B.L2, 0), 6: '頂 ' + fix(B.j, 0),
        7: 'α = ' + fix(B.L2, 2), 8: 'k = ' + fix(2 * B.j, 0), 9: '2j + 1 = ' + B.lines + ' 條線', 10: '往下 × ' + fix(B.down, 3), 11: fix(B.jx2, 3) } },
    { name: 'C：頂 0.7', values: { 4: C.rungs.map(function (r) { return fix(r, 1); }).join(' → '),
        5: fix(C.rungs[2] * C.rungs[2], 2) + ' > ' + fix(C.alpha, 2), 6: '頂 ' + fix(C.top, 1), 7: 'α = ' + fix(C.alpha, 2),
        8: fix(C.span, 1) + '：不是整數', 9: '沒有這種 j' }, mark: [5, 8, 9] }
  ];

  // ---------- traces ----------
  var press = [{ vars: { m: -1 } }, { vars: { m: 0 } }, { vars: { m: 1 } }, { vars: { m: 2 } }];
  var tops = [], sgj = [], k;
  for (k = 0; k <= 12; k++) tops.push({ vars: { b: Math.round((0.3 + k * 0.1) * 10) / 10 } });
  [-1, 0.5, 1, 1.5].forEach(function (j) { sgj.push({ vars: { j: j } }); });

  // ---------- chapters and steps ----------
  var chapters = [
    { id: 'map', n: '00', name: '概觀' },
    { id: 'L2', n: '01', name: '長度的平方', rows: [1, 2] },
    { id: 'lad', n: '02', name: '升降算符', rows: [3, 4] },
    { id: 'stop', n: '03', name: '階梯要停', rows: [5, 8] },
    { id: 'jm', n: '04', name: '本徵值', rows: [9, 11] },
    { id: 'run', n: '05', name: '代入三個例子', rows: [1, 11], bracket: false },
    { id: 'end', n: '06', name: '回顧' }
  ];
  function evM(st) { return st.ev ? st.ev.vars.m : 1; }
  function evB(st) { return st.ev ? st.ev.vars.b : C.top; }
  function lowest(b) { var a = b * (b + 1), r = b; while (r - 1 >= -Math.sqrt(a) - 1e-9) r -= 1; return r; }
  var steps = [
    { id: 'overview', ch: 'map', board: { mode: 'overview', rows: [1, 11] }, h: 1.5 },
    { id: 'L2', ch: 'L2', eq: 'L2', hot: ['L'], notes: [['L', '#n-len', 'hot']], h: 1.3 },
    { id: 'comm', ch: 'L2', eq: 'comm', from: 'L2', say: '#s-comm', hot: ['a', 'a2'], hot2: ['b', 'b2'],
      notes: [['a', '#n-a', 'hot'], ['b2', '#n-b', 'hot2']], h: 1.4 },
    { id: 'lab', ch: 'lad', eq: 'lab', from: 'comm', say: '#s-lab', hot: ['pm'], notes: [['pm', '#n-pm', 'hot']], h: 1.3 },
    { id: 'zpm', ch: 'lad', eq: 'zpm', from: 'lab', say: '#s-zpm', hot: ['r'], notes: [['r', '跟自己成正比：一座梯子', 'hot']], h: 1.3 },
    { id: 'act', ch: 'lad', eq: 'act', from: 'zpm', say: '#s-act', hot: ['s'],
      notes: [['s', '#n-shift', 'hot'], ['s', function (st) { var m = evM(st); return m > 1 ? 'B：頂上再往上，得到 0' : 'B：m = ' + m; }]],
      fig: 'ladder', scrub: { trace: 'press' }, h: 2.4 },
    { id: 'bound', ch: 'stop', eq: 'bound', from: 'act', say: '#s-bound', hot: ['g'],
      notes: [['g', '#n-pos', 'hot'], ['g', 'C：' + fix(C.rungs[2] * C.rungs[2], 2) + ' > ' + fix(C.alpha, 2)]], fig: 'trial', figEvent: 4, h: 1.4 },
    { id: 'stop', ch: 'stop', eq: 'stop', from: 'bound', say: '#s-stop', hot: ['t', 'b'],
      notes: [['t', '#n-stop', 'hot']], fig: 'ladder', figEvent: 3, h: 1.3 },
    { id: 'prod', ch: 'stop', eq: 'prod', from: 'stop', say: '#s-prod', hot: ['c', 'h'],
      notes: [['c', '#n-c', 'hot']], h: 1.4 },
    { id: 'top', ch: 'stop', eq: 'top', from: 'prod', say: '#s-top', hot: ['a'], hot2: ['b'],
      notes: [['a', 'A：' + fix(A.L2, 2) + '　B：' + fix(B.L2, 2), 'hot'], ['b', '#n-sym', 'hot2']], h: 1.3 },
    { id: 'half', ch: 'stop', eq: 'half', from: 'top', say: '#s-half', hot: ['k'],
      notes: [['k', function (st) { var b = evB(st), lo = lowest(b), ok = Math.abs(lo + b) < 1e-6; return '頂 ' + fix(b, 1) + '：' + (ok ? '剛好停在 ' + fix(lo, 1) : '停在 ' + fix(lo, 1) + '，不是 ' + fix(-b, 1)); }, 'hot']],
      fig: 'trial', scrub: { trace: 'tops' }, h: 2.6 },
    { id: 'jm', ch: 'jm', eq: 'jm', from: 'half', say: '#s-jm', hot: ['a'],
      notes: [['a', '#n-len2', 'hot'], ['m', function (st) { var j = st.ev ? st.ev.vars.j : 0.5; return j < 0 ? '古典：抹成一片' : 'j = ' + frac(j) + '：' + (2 * j + 1) + ' 條線'; }]],
      fig: 'sg', scrub: { trace: 'sgj' }, h: 2.4 },
    { id: 'coef', ch: 'jm', eq: 'coef', from: 'jm', say: '#s-coef', hot: ['c'],
      notes: [['c', '#n-root', 'hot'], ['c', 'B 往下：' + fix(B.down, 3)]], fig: 'ladder', figEvent: 2, h: 1.4 },
    { id: 'jx', ch: 'jm', eq: 'jx', from: 'coef', say: '#s-jx', hot: ['x'],
      notes: [['x', 'A：' + fix(A.jx2, 3) + '　B：' + fix(B.jx2, 3), 'hot']], fig: 'meas', h: 1.4 },
    { id: 'run', ch: 'run', board: { mode: 'run', rows: [1, 11] }, h: 3.4 },
    { id: 'end', ch: 'end', board: { mode: 'end', rows: [1, 11] }, h: 1.3 }
  ];

  // ---------- figures ----------
  var W = 600, H = 270;
  function M(api, g, x, y, s, cls, anchor) { return api.T(g, x, y, s, 'mx' + (cls ? ' ' + cls : ''), anchor); }
  function lerpEv(st, key, dflt) { if (!st.ev) return dflt; var a = st.ev.vars[key], b = st.next ? st.next.vars[key] : a; return a + (b - a) * (st.frac || 0); }

  // B (j = 1): pressing L₊ from m = −1; at the top it gives 0
  var ladderFig = { title: 'Fig · 按一下，走一階', trace: 'press', make: function (api) {
    var s = api.svg('ladder', W, H), X0 = 130, X1 = 270;
    function Y(b) { return 135 - b * 72; }
    var lim = Math.sqrt(B.L2);
    api.R(s, X0 - 30, Y(1.75), X1 - X0 + 60, Y(lim) - Y(1.75), 'area-b'); api.R(s, X0 - 30, Y(-lim), X1 - X0 + 60, Y(-1.75) - Y(-lim), 'area-b');
    [lim, -lim].forEach(function (b) { api.P(s, 'M' + (X0 - 30) + ' ' + Y(b) + 'H' + (X1 + 30), 'curve-b'); });
    M(api, s, X1 + 36, Y(lim) + 5, '+√α', 'sm'); M(api, s, X1 + 36, Y(-lim) + 5, '−√α', 'sm');
    api.P(s, 'M' + X0 + ' ' + Y(1.6) + 'V' + Y(-1.6), 'axis'); api.P(s, 'M' + X1 + ' ' + Y(1.6) + 'V' + Y(-1.6), 'axis');
    [1, 0, -1].forEach(function (m) { api.P(s, 'M' + X0 + ' ' + Y(m) + 'H' + X1, 'curve'); M(api, s, X0 - 12, Y(m) + 5, 'm = ' + fix(m, 0), 'sm', 'end'); });
    var dot = api.el('circle', { r: 9, class: 'dot dot-a' }, s), arrow = api.P(s, 'M0 0', 'curve-a');
    var RX = 390;
    var r0 = M(api, s, RX, 60, '', 'md hl'), r1 = M(api, s, RX, 100, ''), r2 = api.T(s, RX, 134, '', 'lab');
    api.T(s, RX, 190, '橫線：j = 1 的三階', 'lab'); api.T(s, RX, 210, '藍：β² > α 的禁區', 'lab'); api.T(s, RX, 230, '每按一下往上 ħ', 'lab');
    return { node: s, set: function (st) {
      var m = lerpEv(st, 'm', 1), mE = evM(st), cx = (X0 + X1) / 2, y = Y(Math.min(m, 1.35));
      api.set(dot, 'cx', cx); api.set(dot, 'cy', y.toFixed(1)); api.sop(dot, m > 1 ? Math.max(0, 1 - (m - 1) * 1.2) : 1);
      api.set(arrow, 'd', mE < 1 ? 'M' + (cx + 22) + ' ' + (Y(mE) - 6) + 'V' + (Y(mE + 1) + 10) : 'M0 0');
      api.txt(r0, mE > 1 ? '態不見了' : '|1, ' + fix(mE, 0) + '⟩');
      api.txt(r1, mE > 1 ? '係數 0' : mE < 1 ? '往上係數 ' + fix(coef(1, mE, 1), 3) : '往上係數 ' + fix(coef(1, 1, 1), 3));
      api.txt(r2, mE >= 1 ? '頂：再往上就是 0' : '往上一階就是 m = ' + fix(mE + 1, 0));
    } };
  } };

  // a trial top b: rungs b, b − 1, … inside ±√α; the next rung down is forbidden unless it lands on −b
  var trialFig = { title: 'Fig · 試探的梯子', trace: 'tops', make: function (api) {
    var s = api.svg('trial', W, H), X0 = 120, X1 = 260;
    function Y(b) { return 118 - b * 46; }
    var fb = api.R(s, X0 - 30, 0, X1 - X0 + 60, 0, 'area-b'), fb2 = api.R(s, X0 - 30, 0, X1 - X0 + 60, 0, 'area-b');
    var lu = api.P(s, 'M0 0', 'curve-b'), ld = api.P(s, 'M0 0', 'curve-b');
    api.P(s, 'M' + X0 + ' 6V264', 'axis'); api.P(s, 'M' + X1 + ' 6V264', 'axis');
        var rungs = [], labs = []; for (var i = 0; i < 5; i++) { rungs.push(api.P(s, 'M0 0', 'curve')); labs.push(M(api, s, 0, 0, '', 'sm', 'end')); }
    var bad = api.P(s, 'M0 0', 'curve-a'), badl = M(api, s, 0, 0, '', 'sm hl', 'end'), target = api.P(s, 'M0 0', 'brk');
    var RX = 380;
    var r0 = M(api, s, RX, 50, '', 'md'), r1 = M(api, s, RX, 86, ''), r2 = M(api, s, RX, 118, ''), r3 = M(api, s, RX, 150, '', 'hl');
    api.T(s, RX, 196, '藍：β² > α 的禁區', 'lab'); api.T(s, RX, 216, '橘：下一階，出界', 'lab'); api.T(s, RX, 236, '虛線：要停的地方 −頂', 'lab');
    return { node: s, set: function (st) {
      var b = lerpEv(st, 'b', C.top), bE = evB(st), a = b * (b + 1), lim = Math.sqrt(a);
      api.set(fb, 'y', 0); api.set(fb, 'height', Math.max(0, Y(lim)).toFixed(1));
      api.set(fb2, 'y', Y(-lim).toFixed(1)); api.set(fb2, 'height', Math.max(0, 270 - Y(-lim)).toFixed(1));
      api.set(lu, 'd', 'M' + (X0 - 30) + ' ' + Y(lim).toFixed(1) + 'H' + (X1 + 30)); api.set(ld, 'd', 'M' + (X0 - 30) + ' ' + Y(-lim).toFixed(1) + 'H' + (X1 + 30));
      var r = b, n = 0;
      while (n < 5) {
        var on = r >= -lim - 1e-6;
        if (!on) break;
        api.set(rungs[n], 'd', 'M' + X0 + ' ' + Y(r).toFixed(1) + 'H' + X1); api.set(labs[n], 'x', X0 - 10); api.set(labs[n], 'y', (Y(r) + 5).toFixed(1));
        api.txt(labs[n], fix(r, 1)); api.sop(rungs[n], 1); api.sop(labs[n], 1);
        r -= 1; n++;
      }
      for (var q = n; q < 5; q++) { api.sop(rungs[q], 0); api.sop(labs[q], 0); }
      var landed = Math.abs(r + 1 + b) < 0.02;
      api.set(bad, 'd', 'M' + X0 + ' ' + Y(r).toFixed(1) + 'H' + X1); api.sop(bad, landed ? 0 : 1);
      api.set(badl, 'x', X1 + 40); api.set(badl, 'y', (Y(r) + 5).toFixed(1)); api.txt(badl, fix(r, 1)); api.sop(badl, landed ? 0 : 1);
      api.set(target, 'd', 'M' + X0 + ' ' + Y(-b).toFixed(1) + 'H' + (X1 + 24));
      var lo = lowest(bE), ok = Math.abs(lo + bE) < 1e-6;
      api.txt(r0, '頂 ' + fix(bE, 1)); api.txt(r1, 'α = ' + fix(bE * (bE + 1), 2)); api.txt(r2, '最低一階 ' + fix(lo, 1));
      api.txt(r3, ok ? '剛好落在 −頂' : '錯過 ' + fix(-bE, 1));
      api.cls(r3, 'hl', !ok);
    } };
  } };

  // Stern–Gerlach screen: a smear for a classical arrow, 2j + 1 lines otherwise
  var rnd = (function (seed) { return function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; })(7);
  function gauss() { var u = rnd() || 1e-9, v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  var sgFig = { title: 'Fig · 螢幕上的線', trace: 'sgj', make: function (api) {
    var s = api.svg('sg', W, H), CX = 190, CY = 135, NP = 240;
    api.R(s, CX - 130, CY - 115, 260, 230, 'sq');
    api.P(s, 'M' + CX + ' ' + (CY - 115) + 'v230', 'guide');
    var groups = sgj.map(function (e) {
      var g = api.el('g', {}, s), j = e.vars.j;
      for (var i = 0; i < NP; i++) {
        var x = CX + gauss() * 32, y;
        if (j < 0) y = CY + (2 * rnd() - 1) * 92;
        else { var ms = Math.floor(rnd() * (2 * j + 1)), m = j - ms; y = CY - m * (j > 0.6 ? 58 : 70) + gauss() * 4; }
        api.el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 2.2, class: 'dot dot-a' }, g);
      }
      return g;
    });
    var RX = 380;
    var r0 = M(api, s, RX, 60, '', 'md hl'), r1 = M(api, s, RX, 100, '');
    api.T(s, RX, 170, '每一點是一個落在', 'lab'); api.T(s, RX, 190, '螢幕上的原子', 'lab'); api.T(s, RX, 222, '示意圖', 'lab');
    return { node: s, set: function (st) {
      var kE = st.ev ? sgj.indexOf(st.ev) : 1, kN = st.next ? sgj.indexOf(st.next) : kE, f = st.frac || 0;
      var o = Math.max(0, Math.min(1, (f - 0.4) / 0.2));
      groups.forEach(function (g, i) { api.sop(g, i === kE ? (kN === kE ? 1 : 1 - o) : i === kN ? o : 0); });
      var j = sgj[kE].vars.j;
      api.txt(r0, j < 0 ? '古典的箭頭' : 'j = ' + frac(j));
      api.txt(r1, j < 0 ? '抹成一片' : '2j + 1 = ' + (2 * j + 1) + ' 條線');
    } };
  } };

  // the outcomes of J_x in |½, ½⟩ (A) and |1, 1⟩ (B)
  var measFig = { title: 'Fig · 準備好 z 分量，去量 x 分量', make: function (api) {
    var s = api.svg('meas', W, H), BASE = 210, SC = 260;
    function bars(e, x0, cls, tcls, name) {
      api.P(s, 'M' + (x0 - 10) + ' ' + BASE + 'H' + (x0 + 160), 'axis');
      e.out.forEach(function (o, i) {
        var n = e.out.length, x = x0 + 75 + (i - (n - 1) / 2) * 52;
        api.R(s, x - 16, BASE - o.p * SC, 32, o.p * SC, cls);
        M(api, s, x, BASE - o.p * SC - 8, fix(o.p, 2), 'sm ' + tcls, 'middle');
        M(api, s, x, BASE + 20, frac(o.m), 'sm', 'middle');
      });
      api.T(s, x0 + 75, 252, name, 'lab', 'middle');
    }
    bars(A, 30, 'sq-a', 'hl', 'A：|½, ½⟩'); bars(B, 220, 'sq-b', 'c2', 'B：|1, 1⟩');
    var RX = 430;
    M(api, s, RX, 70, '⟨Jx²⟩', 'md'); M(api, s, RX, 108, 'A：' + fix(A.jx2, 3), 'hl'); M(api, s, RX, 140, 'B：' + fix(B.jx2, 3), 'c2');
    api.T(s, RX, 190, '橫軸：量到的 x 分量', 'lab'); api.T(s, RX, 210, '柱高：機率', 'lab');
    return { node: s, set: function () {} };
  } };

  // exposed for the build-time check (node) and the console; not used by the page
  window.__ladder = { A: A, B: B, C: C, columns: columns };

  MathWalk({
    chapters: chapters, steps: steps, traces: { press: press, tops: tops, sgj: sgj },
    figs: { ladder: ladderFig, trial: trialFig, sg: sgFig, meas: measFig },
    board: MathWalk.blackboard({ columns: columns })
  });
})();
