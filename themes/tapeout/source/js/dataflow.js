// Data-flow analysis, read as five knobs. Main example: the flow graph of Aho, Lam, Sethi & Ullman,
// Compilers 2nd ed., Fig. 9.13 (§9.2.4). Every set on screen is computed below from the program text;
// nothing is typed in by hand.
(function () {
  'use strict';

  // ---------- the program (Fig. 9.13) ----------
  var BLOCKS = [
    { name: 'B1', top: -320, h: 76 },
    { name: 'B2', top: -180, h: 56 },
    { name: 'B3', top: -60, h: 56 },
    { name: 'B4', top: 60, h: 56 }
  ];
  // [block, target, right-hand side]; d1..d7 in program order
  var STMTS = [[0, 'i', 'm-1'], [0, 'j', 'n'], [0, 'a', 'u1'], [1, 'i', 'i+1'], [1, 'j', 'j-1'], [2, 'a', 'u2'], [3, 'i', 'u3']];
  var EDGES = [[0, 1], [1, 2], [1, 3], [2, 3], [3, 1]];   // B4 → B2 is the back edge; B4 also goes to EXIT
  var NB = BLOCKS.length, ND = STMTS.length;
  var DLAB = STMTS.map(function (s, i) { return 'd' + (i + 1); });
  var VARS = ['i', 'j', 'a', 'm', 'n', 'u1', 'u2', 'u3'];

  function bit(i) { return 1 << i; }
  function has(bits, i) { return (bits >> i) & 1; }
  function predsOf(b) { return EDGES.filter(function (e) { return e[1] === b; }).map(function (e) { return e[0]; }); }
  function succsOf(b) { return EDGES.filter(function (e) { return e[0] === b; }).map(function (e) { return e[1]; }); }
  function setStr(bits, labels) {
    var out = [];
    for (var i = 0; i < labels.length; i++) if (has(bits, i)) out.push(labels[i]);
    return out.length ? '{' + out.join(' ') + '}' : '∅';
  }
  function operands(rhs) { return (rhs.match(/[a-z]\w*/g) || []); }

  // ---------- per-block summaries for all three analyses ----------
  // Each block is scanned top to bottom; PRE_x[b][k] = {g, k} after its k-th statement.
  //   reaching:  GEN = defs that survive to the end of the block, KILL = other defs of the same variables
  //   live:      USE = read before any write in the block, DEF = written before any read (textbook def_B)
  //   available: e_GEN = computed and operands not redefined after, e_KILL = an operand is redefined later
  var DEFS_OF = {};
  STMTS.forEach(function (s, d) { DEFS_OF[s[1]] = (DEFS_OF[s[1]] || 0) | bit(d); });
  var EXPRS = [];
  STMTS.forEach(function (s) { if (/[-+*\/]/.test(s[2]) && EXPRS.indexOf(s[2]) < 0) EXPRS.push(s[2]); });
  function exprsWith(v) { var m = 0; EXPRS.forEach(function (e, i) { if (operands(e).indexOf(v) >= 0) m |= bit(i); }); return m; }
  function inBlock(b) { return STMTS.map(function (s, d) { return { s: s, d: d }; }).filter(function (x) { return x.s[0] === b; }); }
  var PRE_RD = [], PRE_LV = [], PRE_AE = [];
  for (var b0 = 0; b0 < NB; b0++) {
    var acc = { g: 0, k: 0, u: 0, df: 0, eg: 0, ek: 0 }, rd = [], lv = [], ae = [];
    inBlock(b0).forEach(function (x) {
      var v = x.s[1], d = x.d, vi = VARS.indexOf(v);
      acc.g = (acc.g & ~DEFS_OF[v]) | bit(d);
      acc.k = (acc.k | DEFS_OF[v]) & ~bit(d);
      rd.push({ g: acc.g, k: acc.k });
      operands(x.s[2]).forEach(function (o) { var i = VARS.indexOf(o); if (!has(acc.df, i)) acc.u |= bit(i); });
      if (!has(acc.u, vi)) acc.df |= bit(vi);
      lv.push({ g: acc.u, k: acc.df });
      var e = EXPRS.indexOf(x.s[2]), eb = e >= 0 ? bit(e) : 0, kx = exprsWith(v);
      acc.eg = (acc.eg | eb) & ~kx;
      acc.ek = (acc.ek & ~eb) | kx;
      ae.push({ g: acc.eg, k: acc.ek });
    });
    PRE_RD.push(rd); PRE_LV.push(lv); PRE_AE.push(ae);
  }
  function lastOf(a, key) { return a.map(function (p) { return p[p.length - 1][key]; }); }
  var GEN = lastOf(PRE_RD, 'g'), KILL = lastOf(PRE_RD, 'k');
  var USE = lastOf(PRE_LV, 'g'), DEF = lastOf(PRE_LV, 'k');
  var EGEN = lastOf(PRE_AE, 'g'), EKILL = lastOf(PRE_AE, 'k');
  function names(bits, labels) { var o = []; labels.forEach(function (l, i) { if (has(bits, i)) o.push(l); }); return o.join('、'); }

  // ---------- reaching definitions: round-robin iteration ----------
  var TRACE = [];
  (function () {
    var OUT = [0, 0, 0, 0], lastIn = [null, null, null, null], pass = 0, changed = true;
    while (changed && pass < 20) {
      changed = false; pass++;
      for (var b = 0; b < NB; b++) {
        var preds = predsOf(b).map(function (q) { return { b: q, out: OUT[q] }; });
        var inn = preds.reduce(function (s, p) { return s | p.out; }, 0);
        var old = OUT[b];
        OUT[b] = GEN[b] | (inn & ~KILL[b]);
        TRACE.push({ idx: TRACE.length, pass: pass, b: b, inn: inn, out: OUT[b], oldOut: old, oldIn: lastIn[b], preds: preds, changed: OUT[b] !== old });
        lastIn[b] = inn;
        if (OUT[b] !== old) changed = true;
      }
    }
  })();
  var PASSES = TRACE[TRACE.length - 1].pass;
  function finalRD(b) { for (var i = TRACE.length - 1; i >= 0; i--) if (TRACE[i].b === b) return TRACE[i]; }
  // Textbook check (Fig. 9.15): IN[B2] = 111 0111, OUT[B4] = 001 0111.
  if (setStr(finalRD(1).inn, DLAB) !== '{d1 d2 d3 d5 d6 d7}' || setStr(finalRD(3).out, DLAB) !== '{d3 d5 d6 d7}') console.error('dataflow: RD result differs from Fig. 9.15');

  // ---------- live variables: backward ----------
  var LV_IN = [0, 0, 0, 0], LV_OUT = [0, 0, 0, 0], LV_PASSES = 0;
  (function () {
    var changed = true;
    while (changed && LV_PASSES < 20) {
      changed = false; LV_PASSES++;
      for (var b = NB - 1; b >= 0; b--) {
        LV_OUT[b] = succsOf(b).reduce(function (s, q) { return s | LV_IN[q]; }, 0);   // EXIT contributes ∅
        var nin = USE[b] | (LV_OUT[b] & ~DEF[b]);
        if (nin !== LV_IN[b]) { LV_IN[b] = nin; changed = true; }
      }
    }
  })();
  var A_VAR = VARS.indexOf('a');
  var A_EVER_LIVE = LV_IN.concat(LV_OUT).some(function (s) { return has(s, A_VAR); });
  var DEAD = A_EVER_LIVE ? [] : STMTS.map(function (s, d) { return s[1] === 'a' ? d : -1; }).filter(function (d) { return d >= 0; });

  // ---------- available expressions on Fig. 9.13 (for the side-by-side comparison) ----------
  // Universe = the expressions that appear in the program; non-entry OUTs start at U − e_KILL (Algorithm 10.3).
  var EU = (1 << EXPRS.length) - 1, AE_IN = [], AE_OUT = [];
  (function () {
    for (var b = 0; b < NB; b++) AE_OUT[b] = b === 0 ? EGEN[0] : EU & ~EKILL[b];
    var changed = true, n = 0;
    while (changed && n++ < 20) {
      changed = false;
      for (var c = 0; c < NB; c++) {
        AE_IN[c] = c === 0 ? 0 : predsOf(c).reduce(function (s, q) { return s & AE_OUT[q]; }, EU);
        var o = EGEN[c] | (AE_IN[c] & ~EKILL[c]);
        if (o !== AE_OUT[c]) { AE_OUT[c] = o; changed = true; }
      }
    }
  })();

  // ---------- available expressions, two small graphs ----------
  // (1) must: B1 t1=4*i → B2 t2=4*i, plus a side path B1 → B3 → B2.
  var MUST = [
    { side: ['i = …'], gen: 0, kill: 1 },               // redefines i, never recomputes
    { side: ['i = …', 't0 = 4*i'], gen: 1, kill: 1 }    // redefines i, then recomputes 4*i
  ].map(function (v) {
    var out1 = 1;                                        // B1 computes 4*i
    var out3 = v.gen | (out1 & ~v.kill);
    return { side: v.side, out1: out1, out3: out3, in2: out1 & out3, union: out1 | out3 };
  });
  // (2) init: B1 t=m-1 → B2 i=i+1, B2 loops to itself. Universe {m-1, i+1}.
  var AE = ['m-1', 'i+1'], AE_U = 3, AE_GEN1 = 1, AE_GEN2 = 0, AE_KILL2 = 2;
  var INIT = [0, AE_U].map(function (start) {
    var out1 = AE_GEN1, out2 = start, rounds = [];
    for (var r = 1; r <= 6; r++) {
      var prev = out2, inn = out1 & out2;
      out2 = AE_GEN2 | (inn & ~AE_KILL2);
      rounds.push({ r: r, prev: prev, inn: inn, out: out2 });
      if (out2 === prev) break;
    }
    return { start: start, out1: out1, rounds: rounds, final: rounds[rounds.length - 1].inn };
  });

  // ---------- page ----------
  var root = document.querySelector('[data-explainer]');
  if (!root || !window.Explainer) return;

  var NARROW = window.matchMedia && window.matchMedia('(max-width: 700px)').matches;
  // Wide: knobs in one row, worktable right of the graph, comparison panels side by side.
  // Narrow (portrait stage): knobs in two rows, worktable under the graph, panels stacked.
  var L = NARROW
    ? { knob: function (i) { return [10 + (i % 3) * 196, i < 3 ? -476 : -572]; }, wt: [120, 196], panel: [[40, -185], [40, 235]], tab: [-318, 96, 128] }
    : { knob: function (i) { return [10 + i * 186, -472]; }, wt: [610, -344], panel: [[-270, 0], [270, 0]], tab: [-470, 140, 200] };
  var BEATS = [['intro', 1.2], ['reach', 1.8], ['gen', 2], ['kill', 2.8], ['transfer', 2.2], ['meet', 1.6], ['pass1', 2.6], ['pass2', 2.2], ['fixed', 1.4], ['live', 2.6], ['must', 2.2], ['init', 2], ['rdcol', 2.2], ['lvcol', 2.2], ['aecol', 2.2], ['recap', 1.8]];
  var CY = { a: -150, must: 800, init: 1600, cmp: 2400, recap: 3200 };
  var FULL = [470, -150, 1150];
  var CX3 = NARROW ? 560 : 380;      // column spacing of the three-analysis comparison
  var SHOTS = NARROW ? [
    ['intro', 0, 290, -170, 620], ['intro', 1, 290, -170, 620],
    ['reach', 0.15, 290, -110, 620], ['reach', 0.9, 290, -110, 620],
    ['gen', 0.15, 290, 50, 640], ['gen', 0.9, 290, 50, 640],
    ['kill', 0.12, 290, 50, 640], ['kill', 0.9, 290, 50, 640],
    ['transfer', 0.15, 290, 110, 620], ['transfer', 0.9, 290, 110, 620],
    ['meet', 0.15, 290, 110, 620], ['meet', 0.9, 290, 110, 620],
    ['pass1', 0.12, 290, -40, 640], ['pass1', 1, 290, -40, 640],
    ['pass2', 1, 290, -40, 640], ['fixed', 1, 290, -40, 640],
    ['live', 0.3, 290, -40, 640], ['live', 1, 290, -40, 640],
    ['must', 0.15, 40, CY.must - 40, 660], ['must', 0.9, 40, CY.must - 40, 660],
    ['init', 0.15, 40, CY.init - 70, 640], ['init', 0.9, 40, CY.init - 70, 640],
    ['rdcol', 0.12, -CX3, CY.cmp - 30, 560], ['rdcol', 0.9, -CX3, CY.cmp - 30, 560],
    ['lvcol', 0.12, 0, CY.cmp - 30, 560], ['lvcol', 0.9, 0, CY.cmp - 30, 560],
    ['aecol', 0.12, CX3, CY.cmp - 30, 560], ['aecol', 0.9, CX3, CY.cmp - 30, 560],
    ['recap', 0.15, -6, CY.recap - 10, 640], ['recap', 1, -6, CY.recap - 10, 640]
  ] : [
    ['intro', 0, FULL[0], FULL[1], FULL[2]], ['intro', 1, FULL[0], FULL[1], FULL[2]],
    ['reach', 0.15, 300, -140, 820], ['reach', 0.9, 300, -140, 820],
    ['gen', 0.12, 480, -175, 1060], ['gen', 0.9, 480, -175, 1060],
    ['kill', 0.12, 480, -175, 1060], ['kill', 0.9, 480, -175, 1060],
    ['transfer', 0.15, 520, -215, 880], ['transfer', 0.9, 520, -215, 880],
    ['meet', 0.15, 470, -190, 980], ['meet', 0.9, 470, -190, 980],
    ['pass1', 0.12, FULL[0], FULL[1], FULL[2]], ['pass1', 1, FULL[0], FULL[1], FULL[2]],
    ['pass2', 1, FULL[0], FULL[1], FULL[2]], ['fixed', 1, FULL[0], FULL[1], FULL[2]],
    ['live', 1, FULL[0], FULL[1], FULL[2]],
    ['must', 0.15, 20, CY.must - 60, 1120], ['must', 0.9, 20, CY.must - 60, 1120],
    ['init', 0.15, 20, CY.init - 70, 1120], ['init', 0.9, 20, CY.init - 70, 1120],
    ['rdcol', 0.12, 0, CY.cmp - 30, 1180], ['aecol', 1, 0, CY.cmp - 30, 1180],
    ['recap', 0.15, 0, CY.recap, 1080], ['recap', 1, 0, CY.recap, 1080]
  ];
  root.style.setProperty('--ex-weight', BEATS.reduce(function (s, b) { return s + b[1]; }, 0));
  root.style.setProperty('--ex-stops', BEATS.length - 1);
  BEATS.forEach(function (b) { if (!root.querySelector('[data-cap="' + b[0] + '"]')) console.error('beat 沒有說明卡：' + b[0]); });

  Explainer.mount(root, {
    beats: BEATS, shots: SHOTS, hold: 0.35, narrowZoom: 1,
    build: build
  }, Explainer.scrollDriver({ track: '.ex-track', stage: '.ex-stage', panel: '.ex-panel', autoplayMs: 100000 }));

  function build(api) {
    var seg = api.seg, ease = api.ease, lerp = api.lerp, r1 = api.r1, el = api.el, T = api.T, set = api.set, show = api.show;
    var text = api.text, wire = api.wire, draw = api.draw, hide = api.hide, live = api.live;
    function appear(gEl, kk, dy) { show(gEl, kk); set(gEl, 'transform', 'translate(0 ' + r1((1 - kk) * (dy == null ? 12 : dy)) + ')'); }
    function window2(t, a, b, c, d) { return ease(seg(t, a, b)) * (1 - ease(seg(t, c, d))); }

    // Polyline walk with constant speed.
    function along(pts, uu) {
      var L = [0];
      for (var i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      var d = uu * L[L.length - 1], j = 1;
      while (j < pts.length - 1 && L[j] < d) j++;
      var f = (d - L[j - 1]) / ((L[j] - L[j - 1]) || 1);
      return [lerp(pts[j - 1][0], pts[j][0], f), lerp(pts[j - 1][1], pts[j][1], f)];
    }
    function pathD(pts) { return 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join('L'); }

    // B2 (i = i+1; j = j-1) is the block every GEN / KILL explanation walks through
    var B2S = inBlock(1);
    function scanAt(tt, a, b, c) { return tt >= a && tt < b ? B2S[0].d : tt >= b && tt < c ? B2S[1].d : -1; }
    function genNote(x) { return DLAB[x.d] + ' 寫 ' + x.s[1] + ' → 放進 GEN'; }
    function killNote(x) { return DLAB[x.d] + ' 寫 ' + x.s[1] + ' → 同組的 ' + names(DEFS_OF[x.s[1]] & ~bit(x.d), DLAB) + ' 被殺'; }

    // ================= Region A: knobs + flow graph + worktable =================
    var A = api.region({ cy: CY.a });
    var defs = el('defs', {}, A);
    var mk = el('marker', { id: 'df-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0 1L9 5L0 9z', class: 'arrowhead' }, mk);

    // --- the five knobs ---
    var KNOB_NAMES = [['01', '集合裝什麼'], ['02', '方向'], ['03', '轉移函數'], ['04', '匯合'], ['05', '起始值']];
    var KNOB_VAL = {
      rd: [['定義 d1–d7', '這個定義還有效嗎'], ['往前 ↓', 'IN 從前驅來'], ['GEN ∪ (IN − KILL)', '算出 OUT'], ['∪ 聯集', '有一條路就算'], ['OUT = ∅', '從空的往上長']],
      lv: [['變數 i j a …', '之後還會被讀嗎'], ['往回 ↑', 'OUT 從後繼來'], ['USE ∪ (OUT − DEF)', '算出 IN'], ['∪ 聯集', '有一條路就算'], ['IN = ∅', '從空的往上長']]
    };
    var knobG = hide(el('g', {}, A)), knobs = [];
    KNOB_NAMES.forEach(function (n, i) {
      var xy = L.knob(i), x = xy[0], y = xy[1], kg = el('g', { class: 'knob' }, knobG);
      el('rect', { x: x, y: y, width: 176, height: 84, rx: 4, class: 'box' }, kg);
      T(kg, x + 12, y + 20, n[0] + ' ' + n[1], 't-s');
      knobs.push({ g: kg, val: T(kg, x + 12, y + 48, '', 't-b knob-val'), sub: T(kg, x + 12, y + 70, '', 't-s') });
    });

    // --- flow graph ---
    var CW = 27, CH = 18, ROWX = 352;
    function makeRow(parent, x, y, label) {
      var rg = el('g', { class: 'row' }, parent);
      var lab = T(rg, x - 8, y + 13, label, 't-s end');
      var cells = [];
      for (var i = 0; i < 8; i++) {
        var cg = el('g', { class: 'cell' }, rg), cx = x + i * CW;
        el('rect', { x: cx, y: y, width: CW - 3, height: CH, rx: 2 }, cg);
        el('line', { x1: cx + 3, y1: y + CH - 3, x2: cx + CW - 6, y2: y + 3, class: 'strike' }, cg);
        cells.push({ g: cg, t: T(cg, cx + (CW - 3) / 2, y + 13, '', 'mid') });
      }
      return { g: rg, lab: lab, cells: cells };
    }
    // bits == null → not computed yet (dashed); extra(i) adds a class per cell
    function paint(row, labels, bits, extra) {
      for (var i = 0; i < 8; i++) {
        var c = row.cells[i];
        if (i >= labels.length) { show(c.g, 0); text(c.t, ''); set(c.g, 'class', 'cell'); continue; }
        show(c.g, 1);
        text(c.t, labels[i]);
        var cls = 'cell' + (bits == null ? ' unset' : has(bits, i) ? ' on' : '') + (extra ? extra(i) : '');
        set(c.g, 'class', cls);
      }
    }

    var graphG = el('g', {}, A);
    var edgeG = el('g', {}, graphG);
    var EDGE_D = {
      '0-1': [[200, -244], [200, -182]],
      '1-2': [[200, -124], [200, -62]],
      '2-3': [[200, -4], [200, 58]],
      '1-3': [[100, -136], [60, -136], [60, 76], [98, 76]],
      '3-1': [[100, 104], [20, 104], [20, -164], [98, -164]]
    };
    var edges = {};
    EDGES.forEach(function (e) {
      var key = e[0] + '-' + e[1];
      edges[key] = wire(edgeG, pathD(EDGE_D[key]), 'wire edge');
      edges[key].setAttribute('marker-end', 'url(#df-arrow)');
    });
    var entryG = hide(el('g', {}, graphG));
    var entryW = el('path', { d: 'M200 -356V-322', class: 'wire edge', 'marker-end': 'url(#df-arrow)' }, entryG);
    T(entryG, 200, -364, 'ENTRY', 't-s mid');
    el('path', { d: 'M200 116V150', class: 'wire edge', 'marker-end': 'url(#df-arrow)' }, entryG);
    T(entryG, 200, 168, 'EXIT', 't-s mid');
    T(entryG, 12, -30, '回邊', 't-s end halo');
    void entryW;

    // live-variable flow: dashes that run against the arrows
    var flowG = hide(el('g', {}, graphG)), flows = [];
    Object.keys(EDGE_D).forEach(function (key) { flows.push(el('path', { d: pathD(EDGE_D[key]), class: 'flow' }, flowG)); });

    var traceG = el('g', {}, graphG);
    var blocks = BLOCKS.map(function (B, bi) {
      var outer = hide(el('g', {}, graphG)), inner = el('g', {}, outer);
      var rect = el('rect', { x: 100, y: B.top, width: 200, height: B.h, rx: 4, class: 'box' }, inner);
      T(inner, 100, B.top - 7, B.name, 't-b');
      var stmts = [];
      var lines = STMTS.map(function (s, d) { return [s, d]; }).filter(function (sd) { return sd[0][0] === bi; });
      lines.forEach(function (sd, li) {
        var y = B.top + (lines.length === 1 ? 33 : 24 + li * 22);
        var sg = el('g', { class: 'stmt' }, inner);
        T(sg, 120, y, DLAB[sd[1]], 't-s');
        T(sg, 150, y, sd[0][1] + ' = ' + sd[0][2], 'code');
        el('line', { x1: 116, y1: y - 5, x2: 252, y2: y - 5, class: 'deadline' }, sg);
        stmts[sd[1]] = sg;
      });
      return {
        outer: outer, inner: inner, rect: rect, stmts: stmts,
        inRow: makeRow(inner, ROWX, B.top + 2, 'IN'),
        outRow: makeRow(inner, ROWX, B.top + B.h - 20, 'OUT')
      };
    });
    var stmtEl = [];
    blocks.forEach(function (bk) { bk.stmts.forEach(function (s, d) { if (s) stmtEl[d] = s; }); });

    // reach: two tokens leaving d3
    var reachG = el('g', {}, graphG);
    var PATH_OK = [[200, -250], [200, -182], [200, -150], [100, -136], [60, -136], [60, 76], [104, 76]];
    var PATH_NG = [[200, -250], [200, -182], [200, -124], [200, -60]];
    var trOk = wire(traceG, pathD(PATH_OK), 'trace'), trNg = wire(traceG, pathD(PATH_NG), 'trace ng');
    var dotOk = hide(el('circle', { r: 8, class: 'dot' }, reachG)), dotNg = hide(el('circle', { r: 8, class: 'dot ng' }, reachG));
    var labNg = hide(T(reachG, 214, 32, '✗ d6 把 a 蓋掉，d3 在這條路上死了', 't-n halo'));
    var labOk = hide(T(reachG, 214, 141, '✓ 一路沒人改 a，d3 到得了 B4', 't-h halo'));

    // --- worktable ---
    var wt = hide(el('g', {}, A));
    var WX = L.wt[0], WY = L.wt[1];
    el('rect', { x: WX, y: WY, width: 330, height: 226, rx: 4, class: 'wt-bg' }, wt);
    var wtTitle = T(wt, WX + 16, WY + 24, '', 't-b');
    function formula(parts) {
      var tx = T(wt, WX + 16, WY + 48, null, 'eq'), spans = {};
      parts.forEach(function (p) {
        var s = el('tspan', p[2] ? { x: WX + 16, dy: 19 } : {}, tx, p[1]);
        if (p[0]) spans[p[0]] = s;
      });
      return { t: hide(tx), s: spans };
    }
    var F = {
      gen: formula([['a', 'GEN[B] = B 自己寫的定義'], ['b', '同一變數寫兩次，只留最後一個', true]]),
      kill: formula([['a', 'KILL[B] = 別處寫同一變數的定義'], ['b', '不管它們到不到得了這裡', true]]),
      sum: formula([['a', '亮 = GEN，紅 = KILL'], ['b', '迭代前各算一次，之後不再變', true]]),
      transfer: formula([['out', 'OUT'], [0, ' = '], ['gen', 'GEN'], [0, ' ∪ ('], ['in', 'IN'], [0, ' − '], ['kill', 'KILL'], [0, ')']]),
      meet: formula([['in', 'IN[B2]'], [0, ' = '], ['a', 'OUT[B1]'], [0, ' ∪ '], ['b', 'OUT[B4]']]),
      iter: formula([['in', 'IN = ∪ OUT[前驅]'], ['out', 'OUT = GEN ∪ (IN − KILL)', true]]),
      live: formula([['out', 'OUT = ∪ IN[後繼]'], ['in', 'IN = USE ∪ (OUT − DEF)', true]])
    };
    var wtRows = [0, 1, 2, 3].map(function (i) { return makeRow(wt, WX + 94, WY + 80 + i * 30, ''); });
    var wtNote = T(wt, WX + 16, WY + 210, '', 't-s');

    // ================= Region B: ∩ (must) =================
    var RB = api.region({ cy: CY.must });
    var mustHdr = hide(el('g', {}, RB));
    var hy = CY.must + (NARROW ? -482 : -318), hx = NARROW ? 40 : 0;
    el('rect', { x: hx - 300, y: hy, width: 600, height: 44, rx: 4, class: 'box knob-on' }, mustHdr);
    T(mustHdr, hx, hy + 28, '04 匯合 = ∩　每一條路都要成立', 't-b mid');
    function mustPanel(pos, v, neg) {
      var P = { g: hide(el('g', {}, RB)) }, px = pos[0], cy = CY.must + pos[1], bx = px + 40;
      T(P.g, px, cy - 236, neg ? '旁路改了 i' : '旁路改了 i，又算了一次 4*i', 't-b mid');
      el('rect', { x: bx - 80, y: cy - 200, width: 160, height: 46, rx: 4, class: 'box' }, P.g);
      T(P.g, bx, cy - 172, 't1 = 4*i', 'code mid');
      T(P.g, bx - 88, cy - 184, 'B1', 't-s end');
      var sh = 26 + v.side.length * 22;
      el('rect', { x: px - 205, y: cy - 90, width: 150, height: sh, rx: 4, class: 'box' }, P.g);
      v.side.forEach(function (s, i) { T(P.g, px - 130, cy - 64 + i * 22, s, 'code mid'); });
      T(P.g, px - 213, cy - 74, 'B3', 't-s end');
      P.b2 = el('rect', { x: bx - 80, y: cy + 40, width: 160, height: 46, rx: 4, class: 'box' }, P.g);
      T(P.g, bx, cy + 68, 't2 = 4*i', 'code mid');
      T(P.g, bx - 88, cy + 56, 'B2', 't-s end');
      var e = [
        wire(P.g, pathD([[bx, cy - 154], [bx, cy + 38]]), 'wire edge'),
        wire(P.g, pathD([[bx - 80, cy - 177], [px - 130, cy - 177], [px - 130, cy - 92]]), 'wire edge'),
        wire(P.g, pathD([[px - 130, cy - 90 + sh], [px - 130, cy + 63], [bx - 82, cy + 63]]), 'wire edge')
      ];
      e.forEach(function (w) { w.setAttribute('marker-end', 'url(#df-arrow)'); });
      P.edges = e;
      P.l1 = hide(T(P.g, bx + 10, cy - 60, setStr(v.out1, ['4*i']), 't-h halo'));
      P.l3 = hide(T(P.g, px - 122, cy + 20, setStr(v.out3, ['4*i']), (v.out3 ? 't-h' : 't-n') + ' halo'));
      P.in2 = hide(T(P.g, bx, cy + 114, 'IN[B2] = ' + setStr(v.out1, ['4*i']) + ' ∩ ' + setStr(v.out3, ['4*i']) + ' = ' + setStr(v.in2, ['4*i']), (v.in2 ? 't-h' : 't-n') + ' mid'));
      P.verdict = hide(T(P.g, bx, cy + 144, v.in2 ? '✓ 4*i 已經算過，t2 直接重用' : '✗ 4*i 不保證算過，t2 要重算', (v.in2 ? 't-h' : 't-n') + ' mid'));
      P.cls = neg ? 'is-neg' : 'is-hot';
      return P;
    }
    var must = [mustPanel(L.panel[0], MUST[0], true), mustPanel(L.panel[1], MUST[1], false)];
    var mustUnion = hide(T(RB, NARROW ? 40 : 0, CY.must + (NARROW ? 400 : 200), NARROW ? '換成 ∪ 的話，上面那張也會說能重用 → 錯' : '如果換成 ∪：左邊也會說 4*i 有效 → 拿一個沒算過的值來用，答案就錯了', 't-s mid'));

    // ================= Region C: starting value =================
    var RC = api.region({ cy: CY.init });
    var initHdr = hide(el('g', {}, RC));
    var iy = CY.init + (NARROW ? -488 : -318), ix = NARROW ? 40 : 0;
    el('rect', { x: ix - 300, y: iy, width: 600, height: 44, rx: 4, class: 'box knob-on' }, initHdr);
    T(initHdr, ix, iy + 28, '05 起始值：迴圈裡的 OUT 先設成什麼？', 't-b mid');
    function initPanel(pos, v, neg) {
      var P = { g: hide(el('g', {}, RC)) }, px = pos[0] - 40, cy = CY.init + pos[1] * 0.85, bx = px;
      T(P.g, px, cy - 240, neg ? '先設 OUT[B2] = ∅' : '先設 OUT[B2] = 全集 ' + setStr(AE_U, AE), (neg ? 't-n' : 't-h') + ' mid');
      el('rect', { x: bx - 80, y: cy - 214, width: 160, height: 46, rx: 4, class: 'box' }, P.g);
      T(P.g, bx, cy - 186, 't = m-1', 'code mid');
      T(P.g, bx - 88, cy - 198, 'B1', 't-s end');
      el('rect', { x: bx - 80, y: cy - 120, width: 160, height: 46, rx: 4, class: 'box' }, P.g);
      T(P.g, bx, cy - 92, 'i = i+1', 'code mid');
      T(P.g, bx - 88, cy - 104, 'B2', 't-s end');
      var e1 = wire(P.g, pathD([[bx, cy - 168], [bx, cy - 122]]), 'wire edge');
      var e2 = wire(P.g, 'M' + (bx + 80) + ' ' + (cy - 86) + 'C' + (bx + 150) + ' ' + (cy - 70) + ' ' + (bx + 150) + ' ' + (cy - 140) + ' ' + (bx + 82) + ' ' + (cy - 110), 'wire edge');
      e1.setAttribute('marker-end', 'url(#df-arrow)'); e2.setAttribute('marker-end', 'url(#df-arrow)');
      P.edges = [e1, e2];
      T(P.g, bx + 94, cy - 186, 'OUT[B1] = ' + setStr(v.out1, AE), 't-s');
      T(P.g, bx + 146, cy - 100, '迴圈', 't-s');
      P.rounds = v.rounds.map(function (rd, i) {
        var stable = rd.out === rd.prev;
        var s = '第 ' + rd.r + ' 輪  ' + setStr(v.out1, AE) + ' ∩ ' + setStr(rd.prev, AE) + ' = ' + setStr(rd.inn, AE) + (stable ? '  沒變，停' : '');
        return hide(T(P.g, bx, cy - 20 + i * 34, s, 'code mid'));
      });
      var ok = v.final === AE_GEN1;
      P.verdict = hide(T(P.g, bx, cy + 70, 'IN[B2] = ' + setStr(v.final, AE) + (ok ? '  ✓ m-1 在迴圈裡一直有效' : '  ✗ m-1 明明有效卻用不了'), (ok ? 't-h' : 't-n') + ' mid'));
      return P;
    }
    var init = [initPanel([L.panel[0][0] + 40, L.panel[0][1]], INIT[0], true), initPanel([L.panel[1][0] + 40, L.panel[1][1]], INIT[1], false)];
    var initRule = hide(T(RC, NARROW ? 40 : 0, CY.init + (NARROW ? 330 : 150), '∪ 的分析從 ∅ 往上長；∩ 的分析從全集往下削', 't-b mid'));

    // ================= Region E: three analyses read the same block =================
    var RE = api.region({ cy: CY.cmp }), Y3 = CY.cmp;
    function lvNote(x) {
      var v = x.s[1], ops = operands(x.s[2]);
      return ops.indexOf(v) >= 0 ? x.s[1] + ' = ' + x.s[2] + '：先讀 ' + v + ' 才寫 → 進 USE、不進 DEF' : '讀 ' + ops.join(' ') + ' → USE；寫 ' + v + ' → DEF';
    }
    function aeNote(x) {
      var v = x.s[1], e = x.s[2];
      if (EXPRS.indexOf(e) < 0) return x.s[1] + ' = ' + e + '：沒有運算';
      return operands(e).indexOf(v) >= 0 ? v + ' = ' + e + '：算出 ' + e + '，接著改了 ' + v + ' → 作廢' : '算出 ' + e + ' → e_GEN';
    }
    var COLS3 = [
      { title: 'Reaching definitions', q: '這個定義寫的值，可能還在嗎？', lab: DLAB, rn: ['GEN', 'KILL'], pre: PRE_RD[1],
        note: function (x) { return DLAB[x.d] + ' 寫 ' + x.s[1] + '：GEN + ' + DLAB[x.d] + '，KILL + ' + names(DEFS_OF[x.s[1]] & ~bit(x.d), DLAB); },
        rule: ['GEN：塊裡寫的定義，同變數只留最後一個', 'KILL：別處寫同一個變數的定義'],
        fwd: true, meet: '∪', src: ['OUT[B1]', 'OUT[B4]'],
        kv: [['方向', '往前 ↓ 跟著箭頭'], ['匯合', '∪ 有一條路到得了就算'], ['起始', 'OUT = ∅'], ['B2 答案', 'IN = ' + setStr(finalRD(1).inn, DLAB)], ['用途', '常數傳遞、use-def 鏈']] },
      { title: 'Live variables', q: '這個變數之後還會被讀嗎？', lab: VARS, rn: ['USE', 'DEF'], pre: PRE_LV[1], note: lvNote,
        rule: ['USE：被寫之前就先讀的變數', 'DEF：被讀之前就先寫的變數'],
        fwd: false, meet: '∪', src: ['IN[B3]', 'IN[B4]'],
        kv: [['方向', '往回 ↑ 逆著箭頭'], ['匯合', '∪ 有一條路會讀就算'], ['起始', 'IN = ∅'], ['B2 答案', 'IN = ' + setStr(LV_IN[1], VARS)], ['用途', '死碼、暫存器配置']] },
      { title: 'Available expressions', q: '這個運算式算過了、能直接重用嗎？', lab: EXPRS, rn: ['e_GEN', 'e_KILL'], pre: PRE_AE[1], note: aeNote,
        rule: ['GEN：算了之後運算元沒再被改', 'KILL：運算元被改、之後沒重算'],
        fwd: true, meet: '∩', src: ['OUT[B1]', 'OUT[B4]'],
        kv: [['方向', '往前 ↓ 跟著箭頭'], ['匯合', '∩ 每條路都要算過'], ['起始', 'OUT = 全集 U'], ['B2 答案', 'IN = ' + setStr(AE_IN[1], EXPRS)], ['用途', '共同子運算式消除']] }
    ];
    var cols = COLS3.map(function (C, j) {
      var cx = (j - 1) * CX3, P = { C: C, g: hide(el('g', { class: 'cmpcol' }, RE)) };
      T(P.g, cx, Y3 - 322, C.title, 't-b mid ctitle');
      T(P.g, cx, Y3 - 298, C.q, 't-s mid');
      T(P.g, cx - 110, Y3 - 266, 'B2', 't-b');
      el('rect', { x: cx - 110, y: Y3 - 258, width: 220, height: 62, rx: 4, class: 'box' }, P.g);
      P.st = B2S.map(function (x, li) {
        var sg = el('g', { class: 'stmt' }, P.g), y = Y3 - 234 + li * 22;
        T(sg, cx - 90, y, DLAB[x.d], 't-s');
        T(sg, cx - 58, y, x.s[1] + ' = ' + x.s[2], 'code');
        return sg;
      });
      P.rows = C.rn.map(function (n, i) { return makeRow(P.g, cx - 92, Y3 - 178 + i * 26, n); });
      P.note = T(P.g, cx, Y3 - 110, '', 't-s mid');
      P.rule = C.rule.map(function (s, i) { return hide(T(P.g, cx, Y3 - 84 + i * 20, s, 't-s mid')); });
      // where the block's input comes from: predecessors above (forward) or successors below (backward)
      var fg = P.flow = hide(el('g', {}, P.g));
      var bY = C.fwd ? Y3 + 90 : Y3 - 30, sY = C.fwd ? Y3 - 30 : Y3 + 90, mY = Y3 + 46;
      el('rect', { x: cx - 50, y: bY, width: 100, height: 30, rx: 4, class: 'box is-hot' }, fg);
      T(fg, cx, bY + 20, 'B2', 't-b mid');
      [-1, 1].forEach(function (sgn, i) {
        el('rect', { x: cx + sgn * 80 - 50, y: sY, width: 100, height: 28, rx: 4, class: 'box' }, fg);
        T(fg, cx + sgn * 80, sY + 19, C.src[i], 't-s mid');
        var w = el('path', { d: C.fwd ? 'M' + (cx + sgn * 80) + ' ' + (sY + 30) + 'L' + (cx + sgn * 14) + ' ' + (mY - 10) : 'M' + (cx + sgn * 80) + ' ' + (sY - 2) + 'L' + (cx + sgn * 14) + ' ' + (mY + 10), class: 'wire edge' }, fg);
        w.setAttribute('marker-end', 'url(#df-arrow)');
      });
      el('circle', { cx: cx, cy: mY, r: 17, class: 'box knob-on' }, fg);
      T(fg, cx, mY + 6, C.meet, 't-b mid');
      var o = el('path', { d: C.fwd ? 'M' + cx + ' ' + (mY + 18) + 'V' + (bY - 2) : 'M' + cx + ' ' + (mY - 18) + 'V' + (bY + 32), class: 'wire edge' }, fg);
      o.setAttribute('marker-end', 'url(#df-arrow)');
      T(fg, cx + 10, C.fwd ? mY + 36 : mY - 26, C.fwd ? 'IN[B2]' : 'OUT[B2]', 't-s');
      P.kv = C.kv.map(function (r, i) {
        var g = hide(el('g', {}, P.g)), y = Y3 + 162 + i * 26;
        T(g, cx - 150, y, r[0], 't-s');
        T(g, cx - 76, y, r[1], i === 1 || i === 2 ? 't-h' : 'cellt');
        return g;
      });
      return P;
    });
    function renderCol(P, t) {
      appear(P.g, ease(seg(t, 0, 0.14)));
      var n = P.st.length, cur = -1, done = -1;
      for (var k = 0; k < n; k++) {
        if (t >= 0.1 + k * 0.15 && t < 0.25 + k * 0.15) cur = k;
        if (t >= 0.16 + k * 0.15) done = k;
      }
      P.st.forEach(function (sg, k) { set(sg, 'class', 'stmt' + (k === cur ? ' is-hot' : '')); });
      P.rows.forEach(function (row, i) {
        var key = i === 0 ? 'g' : 'k', now = done >= 0 ? P.C.pre[done][key] : null, before = done >= 1 ? P.C.pre[done - 1][key] : 0;
        paint(row, P.C.lab, now, now == null ? null : function (ii) { return (i === 1 ? ' killrow' : '') + (t < 0.4 ? newMark(now, before)(ii) : ''); });
      });
      text(P.note, cur >= 0 ? P.C.note(B2S[cur]) : '');
      P.rule.forEach(function (r, i) { show(r, ease(seg(t, 0.4 + i * 0.03, 0.48 + i * 0.03))); });
      appear(P.flow, ease(seg(t, 0.44, 0.52)));
      P.kv.forEach(function (g, i) { appear(g, ease(seg(t, 0.48 + i * 0.025, 0.55 + i * 0.025)), 8); });
    }

    // ================= Region D: the table =================
    var RD_ = api.region({ cy: CY.recap });
    var COLS = NARROW ? ['Reaching', 'Live', 'Available', 'Copy'] : ['Reaching defs', 'Live variables', 'Available exprs', 'Copy propagation'];
    var ROWS = [
      ['集合裝什麼', ['定義 d', '變數', '運算式 x+y', '複製 x = y']],
      ['方向', ['往前 ↓', '往回 ↑', '往前 ↓', '往前 ↓']],
      ['GEN', ['塊裡的定義', '先讀後寫 USE', '算了且沒被改', '塊裡的 x = y']],
      ['KILL', ['同變數其他定義', '被寫 DEF', '運算元被改', 'x 或 y 被改']],
      ['匯合', ['∪', '∪', '∩', '∩']],
      ['起始值', ['∅', '∅', '全集 U', '全集 U']],
      ['拿來做什麼', ['常數傳遞', '暫存器、死碼', '共同子運算式', '把 x 換成 y']]
    ];
    var TX0 = L.tab[0], LW = L.tab[1], COLW = L.tab[2], RH = 44, TY0 = CY.recap - 175;
    var tabHead = hide(el('g', {}, RD_));
    T(tabHead, TX0, TY0 - 30, '看到任何一個 flow analysis，問這五件事', 't-b');
    ROWS.forEach(function (r, i) {
      el('line', { x1: TX0, y1: TY0 + (i + 1) * RH, x2: TX0 + LW + 4 * COLW, y2: TY0 + (i + 1) * RH, class: 'rule' }, tabHead);
      T(tabHead, TX0, TY0 + (i + 1) * RH + 28, r[0], 't-s');
    });
    var tabCols = COLS.map(function (c, j) {
      var cg = hide(el('g', {}, RD_)), x = TX0 + LW + j * COLW;
      T(cg, x, TY0 + 28, c, 't-b');
      ROWS.forEach(function (r, i) {
        var v = r[1][j], cls = (i === 4 || i === 5) ? 't-h' : 'cellt';
        T(cg, x, TY0 + (i + 1) * RH + 28, v, cls);
      });
      return cg;
    });

    // ================= per-frame state =================
    function stepState(t) {
      // global iteration position 0..TRACE.length
      var per = NB;
      var G = per * seg(t.pass1, 0.06, 0.94) + per * seg(t.pass2, 0.06, 0.94) + (TRACE.length - 2 * per) * seg(t.fixed, 0.06, 0.8);
      var idx = Math.min(TRACE.length - 1, Math.floor(G)), f = G - idx;
      if (G >= TRACE.length) f = 1;
      return { G: G, idx: idx, f: f };
    }
    function rdRows(st) {
      var inn = [null, null, null, null], out = [null, null, null, null], recIn = [], recOut = [];
      if (st.G <= 0) return { inn: inn, out: out, recIn: recIn, recOut: recOut };
      TRACE.forEach(function (r) {
        var doneIn = r.idx < st.idx || (r.idx === st.idx && st.f >= 0.3);
        var doneOut = r.idx < st.idx || (r.idx === st.idx && st.f >= 0.7);
        if (doneIn) { inn[r.b] = r.inn; recIn[r.b] = r; }
        if (doneOut) { out[r.b] = r.out; recOut[r.b] = r; }
      });
      return { inn: inn, out: out, recIn: recIn, recOut: recOut };
    }
    function newMark(now, before) { return function (i) { return (before != null && has(now, i) && !has(before, i)) ? ' new' : ''; }; }

    function frame(t, p, beat) {
      var lvK = seg(t.live, 0.06, 0.12) > 0.5;      // knobs flip, rows switch domain
      var mode = lvK ? 'lv' : 'rd';
      var labels = mode === 'lv' ? VARS : DLAB;

      // knobs
      var hotKnob = { reach: [0], gen: [2], kill: [2], transfer: [2], meet: [3], pass1: [1, 4], pass2: [1], fixed: [], live: [0, 1, 2] }[beat] || [];
      knobs.forEach(function (kn, i) {
        text(kn.val, KNOB_VAL[mode][i][0]);
        text(kn.sub, KNOB_VAL[mode][i][1]);
        kn.g.classList.toggle('is-hot', hotKnob.indexOf(i) >= 0);
      });

      // dim the blocks that are not in the shot
      var dimT = ease(seg(t.transfer, 0, 0.12));
      blocks.forEach(function (bk, bi) {
        var dim = bi === 1 ? 0 : dimT * (1 - ease(seg(bi === 2 ? t.pass1 : t.meet, 0, 0.15)));
        show(bk.inner, 1 - 0.72 * dim);
      });

      // rows
      var st = stepState(t), cur = st.G > 0 && st.G < TRACE.length && (beat === 'pass1' || beat === 'pass2' || beat === 'fixed') ? TRACE[st.idx] : null;
      var curPass = cur ? cur.pass : 0;
      if (mode === 'rd') {
        var R = rdRows(st);
        blocks.forEach(function (bk, bi) {
          var ri = R.recIn[bi], ro = R.recOut[bi];
          paint(bk.inRow, labels, R.inn[bi], ri && ri.pass === curPass ? newMark(ri.inn, ri.oldIn) : null);
          paint(bk.outRow, labels, R.out[bi], ro && ro.pass === curPass ? newMark(ro.out, ro.oldOut) : null);
        });
      } else {
        var deadK = seg(t.live, 0.72, 0.78) > 0;
        blocks.forEach(function (bk, bi) {
          var order = NB - 1 - bi;                    // B4 first: the information runs backwards
          var outOn = seg(t.live, 0.16 + order * 0.12, 0.2 + order * 0.12) > 0;
          var inOn = seg(t.live, 0.22 + order * 0.12, 0.26 + order * 0.12) > 0;
          var mark = function (i) { return deadK && i === A_VAR ? ' dead' : ''; };
          paint(bk.outRow, labels, outOn ? LV_OUT[bi] : null, mark);
          paint(bk.inRow, labels, inOn ? LV_IN[bi] : null, mark);
        });
      }
      var deadOn = seg(t.live, 0.72, 0.78) > 0;
      // GEN / KILL beats: a cursor walks B2's statements; KILL marks the definitions elsewhere that die
      var hotStmt = beat === 'reach' ? 2 : -1, killMask = 0;
      if (beat === 'gen') hotStmt = scanAt(t.gen, 0.1, 0.28, 0.46);
      if (beat === 'kill' && t.kill < 0.6) {
        hotStmt = scanAt(t.kill, 0.16, 0.3, 0.44);
        killMask = t.kill >= 0.34 ? PRE_RD[1][1].k : t.kill >= 0.2 ? PRE_RD[1][0].k : 0;
      }
      STMTS.forEach(function (s, d) {
        var cls = 'stmt' + (d === hotStmt ? ' is-hot' : '') + (has(killMask, d) ? ' is-kill' : '') + (deadOn && DEAD.indexOf(d) >= 0 ? ' is-dead' : '');
        set(stmtEl[d], 'class', cls);
      });

      // edges + cursor
      var hotEdges = {}, hotBlock = -1;
      if (cur) {
        hotBlock = cur.b;
        if (st.f < 0.45) cur.preds.forEach(function (q) { hotEdges[q.b + '-' + cur.b] = 1; });
      }
      if (beat === 'meet') { hotEdges['0-1'] = 1; hotEdges['3-1'] = 1; hotBlock = 1; }
      if (beat === 'transfer' || beat === 'gen' || (beat === 'kill' && t.kill < 0.6)) hotBlock = 1;
      Object.keys(edges).forEach(function (key) { edges[key].classList.toggle('is-hot', !!hotEdges[key]); });
      blocks.forEach(function (bk, bi) { bk.outer.classList.toggle('is-hot', bi === hotBlock); });

      // backward flow dashes in the live beat
      var flowK = ease(seg(t.live, 0.06, 0.16)) * (1 - ease(seg(t.must, 0, 0.1)));
      show(flowG, flowK);
      flows.forEach(function (f) { set(f, 'stroke-dashoffset', r1(t.live * 160)); });

      // worktable
      var wtK = 0, title = '', note = '', which = null, rows = [], hot = null;
      var tr = TRACE[1], meetRec = TRACE.filter(function (r) { return r.pass === 2 && r.b === 1; })[0];
      var P2 = PRE_RD[1];
      if (beat === 'gen') {
        var tg = t.gen;
        wtK = ease(seg(tg, 0.02, 0.12)); which = 'gen';
        title = 'GEN[B2]：從上往下一條一條看';
        rows = [
          [DLAB[B2S[0].d] + ' 之後', P2[0].g, newMark(P2[0].g, 0), tg >= 0.18],
          [DLAB[B2S[1].d] + ' 之後', P2[1].g, newMark(P2[1].g, P2[0].g), tg >= 0.36],
          ['GEN[B2]', GEN[1], null, tg >= 0.52]
        ];
        hot = tg < 0.46 ? 'a' : 'b';
        note = tg < 0.1 ? '看每一條寫了哪個變數' : tg < 0.46 ? genNote(B2S[tg < 0.28 ? 0 : 1]) : '如果後面再寫一次 i，d4 就會被換掉';
      } else if (beat === 'kill' && t.kill < 0.6) {
        var tk = t.kill;
        wtK = 1; which = 'kill';
        title = 'KILL[B2]：先把定義按變數分組';
        var ownOn = function (d, at) { return tk >= at ? d : -1; };
        var own = [ownOn(B2S[0].d, 0.2), ownOn(B2S[1].d, 0.34)];
        rows = ['i', 'j', 'a'].map(function (v, r) {
          return ['寫 ' + v, DEFS_OF[v], function (i) { return own.indexOf(i) >= 0 ? ' new' : has(killMask, i) ? ' killrow' : ''; }, tk >= 0.06 + r * 0.03];
        });
        rows.push(['KILL[B2]', KILL[1], function () { return ' killrow'; }, tk >= 0.48]);
        hot = tk < 0.48 ? 'a' : 'b';
        note = tk < 0.16 ? 'i 有三個定義，j 兩個，a 兩個' : tk < 0.44 ? killNote(B2S[tk < 0.3 ? 0 : 1]) : 'B2 沒寫 a，d3、d6 不受影響';
      } else if (beat === 'kill') {
        var ts = t.kill;
        wtK = 1; which = 'sum';
        title = '四塊的 GEN / KILL';
        rows = BLOCKS.map(function (B, bi) {
          return [B.name, GEN[bi] | KILL[bi], function (i) { return has(KILL[bi], i) ? ' killrow' : ''; }, ts >= 0.62 + bi * 0.035];
        });
        hot = ts < 0.76 ? 'a' : 'b';
        note = '接下來的迭代只會改 IN 和 OUT';
      } else if (beat === 'transfer') {
        var tt = t.transfer;
        wtK = ease(seg(tt, 0.02, 0.12));
        which = 'transfer';
        title = 'B2 的轉移函數（第 1 輪）';
        var kShow = seg(tt, 0.3, 0.32) > 0, gShow = seg(tt, 0.5, 0.52) > 0, oShow = seg(tt, 0.7, 0.72) > 0;
        rows = [
          ['IN', tr.inn, function (i) { return kShow && has(tr.inn, i) && has(KILL[1], i) ? ' kill' : ''; }, seg(tt, 0.1, 0.12) > 0],
          ['KILL', KILL[1], function () { return ' killrow'; }, kShow],
          ['GEN', GEN[1], function () { return ' genrow'; }, gShow],
          ['OUT', tr.out, function (i) { return has(GEN[1], i) ? ' new' : ''; }, oShow]
        ];
        hot = tt < 0.3 ? 'in' : tt < 0.5 ? 'kill' : tt < 0.7 ? 'gen' : 'out';
        note = tt < 0.3 ? 'IN 從 B1 來；B4 這時還沒算' : tt < 0.5 ? 'B2 寫了 i、j → 其他 i、j 的定義全被蓋掉' : tt < 0.7 ? 'B2 自己留下 d4、d5' : 'OUT = ' + setStr(tr.out, DLAB);
      } else if (beat === 'meet') {
        var tm = t.meet;
        wtK = 1; which = 'meet';
        title = 'B2 的入口：兩條邊匯合（第 2 輪）';
        var pa = meetRec.preds.filter(function (q) { return q.b === 0; })[0], pb = meetRec.preds.filter(function (q) { return q.b === 3; })[0];
        rows = [
          ['OUT[B1]', pa.out, null, seg(tm, 0.1, 0.12) > 0],
          ['OUT[B4]', pb.out, null, seg(tm, 0.3, 0.32) > 0],
          ['IN[B2]', meetRec.inn, function (i) { return has(pb.out, i) && !has(pa.out, i) ? ' new' : ''; }, seg(tm, 0.55, 0.57) > 0]
        ];
        hot = tm < 0.3 ? 'a' : tm < 0.55 ? 'b' : 'in';
        note = tm < 0.55 ? '一條從上面來，一條是迴圈回來的回邊' : '∪：任一條路帶得進來就算';
      } else if (cur) {
        wtK = 1; which = 'iter';
        var hasOut = st.f >= 0.7;
        title = BLOCKS[cur.b].name + ' · 第 ' + cur.pass + ' 輪';
        rows = [
          ['IN', cur.inn, newMark(cur.inn, cur.oldIn), st.f >= 0.3],
          ['KILL', KILL[cur.b], function () { return ' killrow'; }, st.f >= 0.3],
          ['GEN', GEN[cur.b], function () { return ' genrow'; }, st.f >= 0.3],
          ['OUT', cur.out, newMark(cur.out, cur.oldOut), hasOut]
        ];
        hot = hasOut ? 'out' : 'in';
        note = !hasOut ? (cur.preds.length ? '前驅：' + cur.preds.map(function (q) { return BLOCKS[q.b].name; }).join('、') : 'B1 是入口，IN = ∅')
          : cur.changed ? 'OUT 變了 → 還要再跑一輪' : 'OUT 沒變';
      } else if (beat === 'live') {
        var tl = t.live;
        wtK = ease(seg(tl, 0.38, 0.46)) * (1 - ease(seg(tl, 0.92, 1)));
        which = 'live';
        title = 'B2（往回算）';
        var o2 = LV_OUT[1];
        rows = [
          ['OUT', o2, null, true],
          ['DEF', DEF[1], function () { return ' killrow'; }, true],
          ['USE', USE[1], function () { return ' genrow'; }, true],
          ['IN', LV_IN[1], null, true]
        ];
        hot = tl < 0.6 ? 'out' : 'in';
        note = tl < 0.72 ? 'OUT[B2] = IN[B3] ∪ IN[B4]' : 'a 在任何一點都不 live → d3、d6 是死碼';
      }
      show(wt, wtK);
      text(wtTitle, title);
      text(wtNote, note);
      Object.keys(F).forEach(function (key) {
        show(F[key].t, key === which ? 1 : 0);
        Object.keys(F[key].s).forEach(function (sk) { F[key].s[sk].classList.toggle('is-hot', key === which && sk === hot); });
      });
      wtRows.forEach(function (row, i) {
        var r = rows[i];
        show(row.g, r ? 1 : 0);
        if (!r) { text(row.lab, ''); paint(row, [], null); return; }
        text(row.lab, r[0]);
        paint(row, which === 'live' ? VARS : DLAB, r[3] ? r[1] : null, r[3] ? r[2] : null);
      });

      ['rdcol', 'lvcol', 'aecol'].forEach(function (id, j) { cols[j].g.classList.toggle('is-on', beat === id); });

      // panel numbers that follow the cursor
      if (cur || st.G >= TRACE.length) {
        var c = cur || TRACE[TRACE.length - 1];
        var anyChange = TRACE.some(function (r) { return r.pass === c.pass && r.idx <= c.idx && r.changed; });
        var fact = [['第幾輪', c.pass + ' / ' + PASSES], ['正在算', BLOCKS[c.b].name], ['IN', setStr(c.inn, DLAB)], ['OUT', setStr(c.out, DLAB), c.changed ? 'hl' : ''], ['這一輪有變', anyChange ? '有，再跑一輪' : '沒有', anyChange ? 'hl' : 'ng']];
        live.pass1 = live.pass2 = fact;
        if (!cur) live.fixed = [['收斂', '第 ' + PASSES + ' 輪全部沒變', 'hl'], ['IN[B2]', setStr(finalRD(1).inn, DLAB)], ['OUT[B4]', setStr(finalRD(3).out, DLAB)], ['迭代次數', PASSES + ' 輪 × ' + NB + ' 塊']];
        else live.fixed = fact;
      } else { delete live.pass1; delete live.pass2; delete live.fixed; }
    }

    return {
      render: {
        intro: function (t) {
          appear(knobG, ease(seg(t, 0, 0.3)));
          blocks.forEach(function (bk, i) { appear(bk.outer, ease(seg(t, 0.1 + i * 0.12, 0.4 + i * 0.12))); });
          show(entryG, ease(seg(t, 0.1, 0.3)));
          Object.keys(edges).forEach(function (key, i) { draw(edges[key], ease(seg(t, 0.45 + i * 0.06, 0.65 + i * 0.06))); });
        },
        reach: function (t) {
          var vis = window2(t, 0.04, 0.1, 0.94, 1);
          var uo = ease(seg(t, 0.1, 0.72)), un = ease(seg(t, 0.1, 0.5));
          var po = along(PATH_OK, uo), pn = along(PATH_NG, un);
          show(dotOk, vis); set(dotOk, 'cx', r1(po[0])); set(dotOk, 'cy', r1(po[1]));
          show(dotNg, vis); set(dotNg, 'cx', r1(pn[0])); set(dotNg, 'cy', r1(pn[1]));
          set(dotNg, 'class', 'dot' + (un >= 1 ? ' ng' : ''));
          draw(trOk, uo * vis); draw(trNg, un * vis);
          show(labNg, ease(seg(t, 0.5, 0.58)) * vis);
          show(labOk, ease(seg(t, 0.72, 0.8)) * vis);
        },
        gen: function () {}, kill: function () {},
        rdcol: function (t) { renderCol(cols[0], t); },
        lvcol: function (t) { renderCol(cols[1], t); },
        aecol: function (t) { renderCol(cols[2], t); },
        transfer: function () {}, meet: function () {}, pass1: function () {}, pass2: function () {}, fixed: function () {}, live: function () {},
        must: function (t) {
          appear(mustHdr, ease(seg(t, 0, 0.15)));
          must.forEach(function (P, i) {
            appear(P.g, ease(seg(t, 0.05 + i * 0.08, 0.25 + i * 0.08)));
            P.edges.forEach(function (w, j) { draw(w, ease(seg(t, 0.1 + j * 0.06, 0.3 + j * 0.06))); });
            show(P.l1, ease(seg(t, 0.3, 0.38)));
            show(P.l3, ease(seg(t, 0.45, 0.53)));
            show(P.in2, ease(seg(t, 0.6, 0.68)));
            show(P.verdict, ease(seg(t, 0.74, 0.82)));
            set(P.b2, 'class', 'box' + (t >= 0.6 ? ' ' + P.cls : ''));
          });
          show(mustUnion, ease(seg(t, 0.86, 0.94)));
        },
        init: function (t) {
          appear(initHdr, ease(seg(t, 0, 0.15)));
          init.forEach(function (P, i) {
            appear(P.g, ease(seg(t, 0.05 + i * 0.08, 0.25 + i * 0.08)));
            P.edges.forEach(function (w, j) { draw(w, ease(seg(t, 0.1 + j * 0.08, 0.3 + j * 0.08))); });
            P.rounds.forEach(function (rEl, r) { show(rEl, ease(seg(t, 0.3 + r * 0.16, 0.38 + r * 0.16))); });
            show(P.verdict, ease(seg(t, 0.68, 0.76)));
          });
          show(initRule, ease(seg(t, 0.82, 0.9)));
        },
        recap: function (t) {
          appear(tabHead, ease(seg(t, 0, 0.12)));
          tabCols.forEach(function (cg, j) { appear(cg, ease(seg(t, 0.1 + j * 0.16, 0.26 + j * 0.16))); });
        }
      },
      frame: frame,
      facts: {
        intro: [['基本區塊', String(NB)], ['定義', ND + ' 個（d1–d7）'], ['邊', EDGES.length + ' 條，含 1 條回邊'], ['每塊要算', 'IN 和 OUT']],
        reach: [['問題', 'd3 能不能到 B4'], ['B1→B2→B4', '到得了', 'hl'], ['B1→B2→B3', '被 d6 殺掉', 'ng'], ['結論', '有一條路就算 reach']],
        gen: B2S.map(function (x, k) { return ['第 ' + (k + 1) + ' 條', DLAB[x.d] + ': ' + x.s[1] + ' = ' + x.s[2] + ' → GEN + ' + DLAB[x.d]]; })
          .concat([['GEN[B2]', setStr(GEN[1], DLAB), 'hl'], ['只看', '這一塊自己']]),
        kill: ['i', 'j', 'a'].map(function (v, r) { return ['第 ' + (r + 1) + ' 組', v + '：' + setStr(DEFS_OF[v], DLAB)]; })
          .concat([['KILL[B2]', setStr(KILL[1], DLAB), 'ng'], ['GEN[B2]', setStr(GEN[1], DLAB), 'hl']]),
        rdcol: [['GEN[B2]', setStr(GEN[1], DLAB), 'hl'], ['KILL[B2]', setStr(KILL[1], DLAB), 'ng'], ['方向 · 匯合', '往前 · ∪'], ['IN[B2]', setStr(finalRD(1).inn, DLAB)]],
        lvcol: [['USE[B2]', setStr(USE[1], VARS), 'hl'], ['DEF[B2]', setStr(DEF[1], VARS), 'ng'], ['方向 · 匯合', '往回 · ∪'], ['IN[B2]', setStr(LV_IN[1], VARS)]],
        aecol: [['e_GEN[B2]', setStr(EGEN[1], EXPRS), 'hl'], ['e_KILL[B2]', setStr(EKILL[1], EXPRS), 'ng'], ['方向 · 匯合', '往前 · ∩'], ['IN[B2]', setStr(AE_IN[1], EXPRS)]],
        transfer: [['IN[B2]', setStr(TRACE[1].inn, DLAB)], ['KILL[B2]', setStr(KILL[1], DLAB), 'ng'], ['GEN[B2]', setStr(GEN[1], DLAB), 'hl'], ['OUT[B2]', setStr(TRACE[1].out, DLAB)]],
        meet: (function () {
          var m = TRACE.filter(function (r) { return r.pass === 2 && r.b === 1; })[0];
          return [['OUT[B1]', setStr(m.preds[0].out, DLAB)], ['OUT[B4]', setStr(m.preds[1].out, DLAB)], ['IN[B2]', setStr(m.inn, DLAB), 'hl']];
        })(),
        pass1: [], pass2: [], fixed: [],
        live: [['IN[B1]', setStr(LV_IN[0], VARS)], ['IN[B2]', setStr(LV_IN[1], VARS)], ['OUT[B4]', setStr(LV_OUT[3], VARS)], ['死碼', DEAD.map(function (d) { return DLAB[d]; }).join('、') || '無', 'ng'], ['迭代', LV_PASSES + ' 輪（最後一輪沒變）']],
        must: [['左 IN[B2]', setStr(MUST[0].in2, ['4*i']), 'ng'], ['右 IN[B2]', setStr(MUST[1].in2, ['4*i']), 'hl'], ['用 ∪ 的話左邊', setStr(MUST[0].union, ['4*i']) + '（錯）']],
        init: [['起始 ∅', 'IN[B2] = ' + setStr(INIT[0].final, AE), 'ng'], ['起始全集', 'IN[B2] = ' + setStr(INIT[1].final, AE), 'hl'], ['真正答案', '{m-1}']],
        recap: [['五個旋鈕', '集合、方向、轉移、匯合、起始'], ['may 分析', '∪，從 ∅ 開始'], ['must 分析', '∩，從全集開始']]
      }
    };
  }
})();
