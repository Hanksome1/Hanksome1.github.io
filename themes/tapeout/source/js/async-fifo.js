// Asynchronous FIFO explainer. One cycle-accurate simulation (simulate()) drives the main world;
// every register, RAM cell, flag and waveform on screen is read from it at the current sim time.
(function () {
  'use strict';

  // ---- spec: every number on screen comes from here ----
  var C = { depth: 8, abits: 3, tw: 10, tr: 16, r0: 3, setup: 2, meta: 5, end: 400 };
  var PBITS = C.abits + 1, MASK = (1 << PBITS) - 1, AMASK = C.depth - 1;
  var TOP2 = 3 << (PBITS - 2); // the two MSBs that flip for the Gray full test
  // Writer: a burst of 5, a pause, then a long burst. Reader: always on except a pause that lets the FIFO fill.
  function wen(t) { return t < 55 || (t >= 145 && t < 345); }
  function ren(t) { return !(t >= 200 && t < 300); }

  function gray(b) { return b ^ (b >> 1); }
  function ungray(g) { var b = 0; for (; g; g >>= 1) b ^= g; return b; }
  function bits(v) { var s = ''; for (var i = PBITS - 1; i >= 0; i--) s += (v >> i) & 1; return s; }
  function mhz(ns) { return Math.round(10000 / ns) / 10; }

  // Each clock edge produces a snapshot of every register *after* that edge.
  // A sampled signal that changed less than C.setup ns before the sampling edge makes FF1 metastable;
  // it then resolves to the old value (the conservative outcome — one more cycle of lag).
  function simulate() {
    var ev = [], k, s, out;
    for (k = 1; k * C.tw <= C.end; k++) ev.push([k * C.tw, 'w']);
    for (k = 0; C.r0 + k * C.tr <= C.end; k++) ev.push([C.r0 + k * C.tr, 'r']);
    ev.sort(function (a, b) { return a[0] - b[0]; });
    s = { t: -1, dom: '', wbin: 0, wgray: 0, wq1: 0, wq2: 0, rbin: 0, rgray: 0, rq1: 0, rq2: 0, wn: 0, rn: 0,
      mem: [], wch: -99, wold: 0, rch: -99, rold: 0, meta: false, did: '', last: -1 };
    for (k = 0; k < C.depth; k++) s.mem.push(-1);
    s.rd = [];
    for (k = 0; k < C.depth; k++) s.rd.push(false);
    out = [s];
    ev.forEach(function (e) {
      var t = e[0], n = Object.assign({}, s, { t: t, dom: e[1], mem: s.mem.slice(), rd: s.rd.slice(), meta: false, did: '' });
      if (e[1] === 'w') {
        var full = s.wgray === (s.wq2 ^ TOP2), mw = t - s.rch < C.setup;
        n.wq1 = mw ? s.rold : s.rgray; n.wq2 = s.wq1; n.meta = mw;
        if (wen(t) && !full) {
          n.mem[s.wbin & AMASK] = s.wn; n.rd[s.wbin & AMASK] = false;
          n.wbin = (s.wbin + 1) & MASK; n.wgray = gray(n.wbin); n.wn = s.wn + 1;
          n.wch = t; n.wold = s.wgray; n.did = 'write';
        } else if (wen(t)) n.did = 'stall';
      } else {
        var empty = s.rgray === s.rq2, mr = t - s.wch < C.setup;
        n.rq1 = mr ? s.wold : s.wgray; n.rq2 = s.rq1; n.meta = mr;
        if (ren(t) && !empty) {
          n.rd[s.rbin & AMASK] = true; n.last = s.mem[s.rbin & AMASK];
          n.rbin = (s.rbin + 1) & MASK; n.rgray = gray(n.rbin); n.rn = s.rn + 1;
          n.rch = t; n.rold = s.rgray; n.did = 'read';
        } else if (ren(t)) n.did = 'starve';
      }
      out.push(n); s = n;
    });
    return out;
  }
  var SIM = simulate();
  function at(T) { // last snapshot at or before T
    var lo = 0, hi = SIM.length - 1;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (SIM[m].t <= T) lo = m; else hi = m - 1; }
    return lo;
  }
  function lastEdge(i, dom) { for (; i > 0; i--) if (SIM[i].dom === dom) return i; return 0; }
  function isFull(s) { return s.wgray === (s.wq2 ^ TOP2); }
  function isEmpty(s) { return s.rgray === s.rq2; }
  function find(fn) { for (var i = 1; i < SIM.length; i++) if (fn(SIM[i], SIM[i - 1])) return SIM[i]; return null; }

  // Key moments, all derived from the trace (used in captions' facts)
  var RESUME_W = find(function (s) { return s.did === 'write' && s.t > 100; });
  var FIRST_R2 = find(function (s) { return s.did === 'read' && s.t > RESUME_W.t; });
  var FULL_AT = find(function (s) { return s.dom === 'w' && isFull(s); });
  var RESUME_R = find(function (s) { return s.did === 'read' && s.t > FULL_AT.t; });
  var REL_W = find(function (s) { return s.did === 'write' && s.t > RESUME_R.t; });

  // Sim time covered by each beat
  var SPAN = { intro: [0, 0], pointers: [0, 45], binary: [45, 45], gray: [45, 45], sync: [45, 105], empty: [105, 200], full: [200, 340], recap: [340, 340] };

  var root = document.querySelector('[data-explainer]');
  if (!root || !window.Explainer) return;

  var BEATS = [['intro', 1], ['pointers', 2], ['binary', 2], ['gray', 2], ['sync', 2.2], ['empty', 2], ['full', 2.4], ['recap', 1.2]];
  var HZ = 960; // y of the close-up (binary vs Gray)
  var SHOTS = [
    ['intro', 0, 370, 200, 1180], ['intro', 1, 370, 200, 1180],
    ['pointers', 0.12, 250, 170, 820], ['pointers', 0.65, 250, 170, 820], ['pointers', 0.95, 370, 170, 1000],
    ['binary', 0.12, 160, HZ, 660], ['binary', 0.95, 160, HZ, 660],
    ['gray', 0.15, 370, HZ, 1120], ['gray', 0.95, 370, HZ, 1120],
    ['sync', 0.1, 420, 130, 1020], ['sync', 0.95, 420, 130, 1020],
    ['empty', 0.1, 470, 240, 960], ['empty', 0.95, 470, 240, 960],
    ['full', 0.1, 250, 240, 960], ['full', 0.95, 250, 240, 960],
    ['recap', 0.2, 370, 200, 1180], ['recap', 1, 370, 200, 1180]
  ];
  root.style.setProperty('--ex-weight', BEATS.reduce(function (s, b) { return s + b[1]; }, 0));
  root.style.setProperty('--ex-stops', BEATS.length - 1);

  Explainer.mount(root, {
    beats: BEATS, shots: SHOTS, hold: 0.35, narrowZoom: 0.8,
    regionFade: function () { return 1; },
    build: build
  }, Explainer.scrollDriver({ track: '.ex-track', stage: '.ex-stage', panel: '.ex-panel', autoplayMs: 60000 }));

  function build(api) {
    var el = api.el, T = api.T, set = api.set, show = api.show, text = api.text, hide = api.hide;
    var ease = api.ease, seg = api.seg, lerp = api.lerp, r1 = api.r1, clamp01 = api.clamp01;
    var wire = api.wire, draw = api.draw, live = api.live;
    var world = api.region({ cy: 0 });

    // ---------- layout ----------
    var WP = { x: 0, w: 250 }, RP = { x: 490, w: 250 }, RAM = { x: 320, w: 100, y: 16, h: 36 }, MID = 370;
    var ROW = { bin: 50, gray: 105, mid: 160, flag: 215, sync: 275 };
    var LANE = { top: -62, bot: 372 }, FFW = 82, FFH = 50;
    var FF = { top1: 428, top2: 540, bot1: MID - (428 + FFW - MID), bot2: MID - (540 + FFW - MID) }; // mirrored about MID
    var WAVE = { x0: 70, x1: 740, w: 450, r: 512, win: 95 };

    function appear(g, k, dy) { show(g, k); set(g, 'transform', 'translate(0 ' + r1((1 - k) * (dy == null ? 12 : dy)) + ')'); }

    // Domains
    var bg = el('g', {}, world);
    el('rect', { x: -60, y: -150, width: MID + 60, height: 710, class: 'dom-w' }, bg);
    el('rect', { x: MID, y: -150, width: MID + 60, height: 710, class: 'dom-r' }, bg);
    el('line', { x1: MID, y1: -150, x2: MID, y2: 410, class: 'cdc' }, bg);
    T(bg, -44, -124, 'WRITE DOMAIN · wclk ' + mhz(C.tw) + ' MHz', 't-dom t-w');
    T(bg, 784, -124, 'READ DOMAIN · rclk ' + mhz(C.tr) + ' MHz', 't-dom t-r end');

    // A register row: label, PBITS bit cells, a small trailing note
    function reg(g, px, y, label, cls) {
      var row = el('g', {}, g), cells = [];
      T(row, px + 14, y + 6, label, 't-s');
      for (var i = 0; i < PBITS; i++) {
        var c = el('g', { class: 'bit ' + (cls || '') }, row);
        el('rect', { x: px + 104 + i * 28, y: y - 16, width: 26, height: 32, rx: 3 }, c);
        cells.push({ g: c, t: T(c, px + 117 + i * 28, y + 7, '0', 'mid') });
      }
      return { g: row, cells: cells, note: T(row, px + 222, y + 6, '', 't-s') };
    }
    function setReg(r, v, hot) {
      for (var i = 0; i < PBITS; i++) {
        var b = (v >> (PBITS - 1 - i)) & 1;
        text(r.cells[i].t, String(b));
        r.cells[i].g.classList.toggle('is-hot', !!(hot && hot[i]));
      }
    }
    function panel(p, title) {
      var g = el('g', {}, world);
      el('rect', { x: p.x, y: 0, width: p.w, height: 310, rx: 6, class: 'box' }, g);
      T(g, p.x + 14, 22, title, 't-b');
      return g;
    }
    function lamp(g, px, y, label) {
      var l = el('g', { class: 'lamp' }, g);
      el('rect', { x: px + 104, y: y - 17, width: 108, height: 34, rx: 17 }, l);
      T(l, px + 158, y + 6, label, 'mid');
      return l;
    }

    // ---------- write panel ----------
    var wpG = hide(panel(WP, '寫端')), W = {};
    W.bin = reg(wpG, WP.x, ROW.bin, 'wptr', 'w');
    W.gray = reg(wpG, WP.x, ROW.gray, 'wgray', 'w');
    W.tgt = reg(wpG, WP.x, ROW.mid, '比對目標', 'r');
    W.flagRow = el('g', {}, wpG);
    T(W.flagRow, WP.x + 14, ROW.flag + 6, 'full', 't-s');
    W.flag = lamp(W.flagRow, WP.x, ROW.flag, 'FULL');
    W.sync = reg(wpG, WP.x, ROW.sync, 'wq2_rptr', 'r');
    W.tgtNote = T(wpG, WP.x + 104, ROW.mid + 32, '', 't-xs');

    // ---------- read panel ----------
    var rpG = hide(panel(RP, '讀端')), R = {};
    R.bin = reg(rpG, RP.x, ROW.bin, 'rptr', 'r');
    R.gray = reg(rpG, RP.x, ROW.gray, 'rgray', 'r');
    T(rpG, RP.x + 14, ROW.mid + 6, 'rdata', 't-s');
    R.data = T(rpG, RP.x + 104, ROW.mid + 8, '—', 't-big t-r');
    T(rpG, RP.x + 14, ROW.flag + 6, 'empty', 't-s');
    R.flag = lamp(rpG, RP.x, ROW.flag, 'EMPTY');
    R.sync = reg(rpG, RP.x, ROW.sync, 'rq2_wptr', 'w');

    // ---------- dual-port RAM ----------
    var ramG = hide(el('g', {}, world)), cells = [];
    T(ramG, MID, RAM.y - 22, 'RAM · ' + C.depth + ' 筆', 't-b mid');
    for (var a = 0; a < C.depth; a++) {
      var cg = el('g', { class: 'cell' }, ramG), cy = RAM.y + a * RAM.h;
      el('rect', { x: RAM.x, y: cy, width: RAM.w, height: RAM.h - 2, rx: 2 }, cg);
      T(cg, RAM.x + 8, cy + 22, String(a), 't-xs');
      cells.push({ g: cg, t: T(cg, MID + 8, cy + 24, '', 'mid t-cell') });
    }
    function cellY(addr) { return RAM.y + addr * RAM.h + (RAM.h - 2) / 2; }
    var wArrow = el('g', { class: 'ptr w' }, ramG), rArrow = el('g', { class: 'ptr r' }, ramG);
    el('path', { d: 'M-34 -9L-12 0L-34 9Z' }, wArrow); T(wArrow, -23, -14, 'wptr', 't-xs mid t-w');
    el('path', { d: 'M34 -9L12 0L34 9Z' }, rArrow); T(rArrow, 23, -14, 'rptr', 't-xs mid t-r');

    // ---------- synchronizer lanes ----------
    function ff(g, x, y, name, clk, cls) {
      var f = el('g', { class: 'ff ' + cls }, g);
      el('rect', { x: x, y: y - FFH / 2, width: FFW, height: FFH, rx: 4, class: 'box' }, f);
      T(f, x + 6, y - FFH / 2 - 6, name, 't-xs');
      T(f, x + FFW - 6, y + FFH / 2 + 16, '▲ ' + clk, 't-xs end');
      return { g: f, t: T(f, x + FFW / 2, y + 7, '0000', 'mid t-ff') };
    }
    var topG = el('g', {}, world), topIn = el('g', {}, topG);
    var topWire = wire(topIn, 'M' + (WP.x + WP.w) + ' ' + ROW.gray + 'H285V' + LANE.top + 'H' + FF.top1, 'wire w');
    var topMid = wire(topIn, 'M' + (FF.top1 + FFW) + ' ' + LANE.top + 'H' + FF.top2, 'wire w');
    var topOut = wire(topIn, 'M' + (FF.top2 + FFW) + ' ' + LANE.top + 'H770V' + ROW.sync + 'H' + (RP.x + RP.w), 'wire w');
    var S = { t1: ff(topIn, FF.top1, LANE.top, 'rq1', 'rclk', 'w'), t2: ff(topIn, FF.top2, LANE.top, 'rq2', 'rclk', 'w') };
    T(topIn, 290, LANE.top - 12, 'wgray → 讀端', 't-xs t-w');
    var botG = el('g', {}, world), botIn = el('g', {}, botG);
    var botWire = wire(botIn, 'M' + RP.x + ' ' + ROW.gray + 'H455V' + LANE.bot + 'H' + (FF.bot1 + FFW), 'wire r');
    var botMid = wire(botIn, 'M' + FF.bot1 + ' ' + LANE.bot + 'H' + (FF.bot2 + FFW), 'wire r');
    var botOut = wire(botIn, 'M' + FF.bot2 + ' ' + LANE.bot + 'H-30V' + ROW.sync + 'H' + WP.x, 'wire r');
    S.b1 = ff(botIn, FF.bot1, LANE.bot, 'wq1', 'wclk', 'r');
    S.b2 = ff(botIn, FF.bot2, LANE.bot, 'wq2', 'wclk', 'r');
    T(botIn, 450, LANE.bot + 42, '讀端 ← rgray', 't-xs t-r end');

    // ---------- clock waveforms ----------
    var waveG = hide(el('g', {}, world));
    T(waveG, 0, WAVE.w + 6, 'wclk', 't-s t-w');
    T(waveG, 0, WAVE.r + 6, 'rclk', 't-s t-r');
    var wclk = el('path', { class: 'clk w' }, waveG), rclk = el('path', { class: 'clk r' }, waveG);
    var wMarks = el('g', {}, waveG), rMarks = el('g', {}, waveG);
    var cursor = el('line', { y1: WAVE.w - 30, y2: WAVE.r + 26, class: 'cursor' }, waveG);
    var clock = T(waveG, 0, WAVE.r + 48, '', 't-s');
    var markPool = { w: [], r: [] };
    for (var m = 0; m < 12; m++) {
      markPool.w.push(hide(el('circle', { r: 4.5, class: 'mark w' }, wMarks)));
      markPool.r.push(hide(el('circle', { r: 4.5, class: 'mark r' }, rMarks)));
    }
    var mx1 = WAVE.x1 - 50; // x of "now"
    function tx(t, T0) { return WAVE.x1 - 50 - (T0 - t) * (WAVE.x1 - 50 - WAVE.x0) / WAVE.win; }
    function clkPath(T0, per, ph, y) {
      var t0 = T0 - WAVE.win, t1 = T0 + 50 * WAVE.win / (mx1 - WAVE.x0), hi = 13;
      var k = Math.floor((t0 - ph) / per) - 1, x;
      var d = 'M' + WAVE.x0 + ' ' + (y + ((((t0 - ph) % per) + per) % per < per / 2 ? -hi : hi));
      for (; ph + k * per < t1; k++) {
        var rise = ph + k * per, fall = rise + per / 2;
        [[rise, -hi], [fall, hi]].forEach(function (e) {
          if (e[0] <= t0 || e[0] >= t1) return;
          x = r1(tx(e[0], T0));
          d += 'H' + x + 'V' + (y + e[1]);
        });
      }
      return d + 'H' + WAVE.x1;
    }

    // ---------- close-up: binary vs Gray crossing ----------
    var hz = el('g', {}, world);
    var BIN = { from: 7, to: 8, delay: [0.66, 0.40, 0.53, 0.28] }; // per bit, MSB first: skewed wire delays
    var GRY = { from: gray(7), to: gray(8), delay: [0.5, 0.5, 0.5, 0.5] };
    function hazard(px, spec, title, sub, cls) {
      var g = el('g', {}, hz), lanes = [], LX = px + 70, LW = 300;
      el('rect', { x: px, y: HZ - 200, width: 400, height: 410, rx: 6, class: 'box' }, g);
      T(g, px + 18, HZ - 168, title, 't-b');
      T(g, px + 18, HZ - 142, sub, 't-s');
      for (var i = 0; i < PBITS; i++) {
        var y = HZ - 92 + i * 52, b0 = (spec.from >> (PBITS - 1 - i)) & 1, b1 = (spec.to >> (PBITS - 1 - i)) & 1;
        T(g, px + 18, y + 6, 'b' + (PBITS - 1 - i), 't-s');
        var hy0 = y + (b0 ? -13 : 13), hy1 = y + (b1 ? -13 : 13), sx = LX + spec.delay[i] * LW;
        var d = b0 === b1 ? 'M' + LX + ' ' + hy0 + 'H' + (LX + LW) : 'M' + LX + ' ' + hy0 + 'H' + r1(sx) + 'V' + hy1 + 'H' + (LX + LW);
        var lw = wire(g, d, 'lane ' + (b0 === b1 ? 'flat' : cls)); draw(lw, 1);
        lanes.push({ w: lw, v: T(g, px + 388, y + 6, '', 'end t-b'), flip: b0 !== b1, at: spec.delay[i] });
      }
      var probe = el('g', {}, g);
      el('line', { x1: 0, y1: HZ - 120, x2: 0, y2: HZ + 104, class: 'probe' }, probe);
      T(probe, 0, HZ + 124, '▲ rclk 取樣', 't-xs mid');
      var res = T(g, px + 18, HZ + 160, '', 't-big');
      var seen = T(g, px + 18, HZ + 192, '', 't-s');
      return { g: g, lanes: lanes, probe: probe, res: res, seen: seen, LX: LX, LW: LW, spec: spec };
    }
    var HB = hazard(-40, BIN, '二進位：7 → 8', '0111 → 1000，四個 bit 都要翻', 'w');
    var HG = hazard(400, GRY, 'Gray code：7 → 8', '0100 → 1100，只翻 b3', 'r');
    function sweep(H, s) {
      var x = H.LX + s * H.LW, v = H.spec.from, seen = [H.spec.from];
      set(H.probe, 'transform', 'translate(' + r1(x) + ' 0)');
      // breakpoints in time order → every value the sampler could catch up to s
      var order = H.lanes.map(function (l, i) { return [l.at, i]; }).filter(function (o, i) { return H.lanes[i].flip; }).sort(function (a, b) { return a[0] - b[0]; });
      var cur = H.spec.from;
      order.forEach(function (o) { if (s > o[0]) { cur ^= 1 << (PBITS - 1 - o[1]); if (seen.indexOf(cur) < 0) seen.push(cur); } });
      v = cur;
      H.lanes.forEach(function (l, i) { text(l.v, String((v >> (PBITS - 1 - i)) & 1)); });
      return { v: v, seen: seen };
    }

    // ---------- per-frame sim render ----------
    var RNG = api.mulberry32(7), NOISE = [];
    for (var q = 0; q < 64; q++) NOISE.push(Math.floor(RNG() * 16));
    function ffShow(f, i, dom, T0, val, cls) {
      // f: FF view; i: snapshot index; dom: clock that drives this FF; shows "????" while metastable
      var e = lastEdge(i, dom), s = SIM[e], since = T0 - s.t;
      var meta = !!(s.meta && since < C.meta && f.first);
      text(f.t, meta ? bits(NOISE[Math.floor(since * 4) % 64]) : bits(val));
      f.v.g.classList.toggle('is-meta', meta);
      f.v.g.classList.toggle('is-hot', !meta && since < 3 && changed(e, f.key));
    }
    function changed(e, key) { return e > 0 && SIM[e - 1][key] !== SIM[e][key]; } // did `key` change at snapshot e?
    var FFV = [
      { v: S.t1, t: S.t1.t, key: 'rq1', dom: 'r', first: true }, { v: S.t2, t: S.t2.t, key: 'rq2', dom: 'r' },
      { v: S.b1, t: S.b1.t, key: 'wq1', dom: 'w', first: true }, { v: S.b2, t: S.b2.t, key: 'wq2', dom: 'w' }
    ];
    function slide(i, key, dom, T0) { // pointer address, slid over 3 ns after its edge
      var e = lastEdge(i, dom), s = SIM[e], cur = s[key] & AMASK, prev = cur;
      for (var j = e - 1; j >= 0; j--) if (SIM[j].dom === dom || j === 0) { prev = SIM[j][key] & AMASK; break; }
      var k = ease(clamp01((T0 - s.t) / 3));
      if (cur < prev) k = 1; // wrap 7 → 0: jump
      return lerp(cellY(prev), cellY(cur), k);
    }
    var simT = 0, cur = SIM[0];
    function renderSim(T0) {
      var i = at(T0), s = SIM[i];
      simT = T0; cur = s;
      setReg(W.bin, s.wbin); text(W.bin.note, '= ' + s.wbin);
      setReg(W.gray, s.wgray);
      var tgt = s.wq2 ^ TOP2, hot = [];
      for (var b = 0; b < PBITS; b++) hot.push(b < 2);
      setReg(W.tgt, tgt, hot);
      setReg(W.sync, s.wq2); text(W.sync.note, '= ' + ungray(s.wq2));
      W.flag.classList.toggle('is-on', isFull(s));
      setReg(R.bin, s.rbin); text(R.bin.note, '= ' + s.rbin);
      setReg(R.gray, s.rgray);
      setReg(R.sync, s.rq2); text(R.sync.note, '= ' + ungray(s.rq2));
      R.flag.classList.toggle('is-on', isEmpty(s));
      text(R.data, s.last < 0 ? '—' : 'D' + s.last);
      for (var a = 0; a < C.depth; a++) {
        var d = s.mem[a];
        text(cells[a].t, d < 0 ? '' : 'D' + d);
        cells[a].g.classList.toggle('is-valid', d >= 0 && !s.rd[a]);
        cells[a].g.classList.toggle('is-read', d >= 0 && s.rd[a]);
      }
      set(wArrow, 'transform', 'translate(' + RAM.x + ' ' + r1(slide(i, 'wbin', 'w', T0)) + ')');
      set(rArrow, 'transform', 'translate(' + (RAM.x + RAM.w) + ' ' + r1(slide(i, 'rbin', 'r', T0)) + ')');
      FFV.forEach(function (f) { ffShow(f, i, f.dom, T0, s[f.key]); });
      // waveforms
      set(wclk, 'd', clkPath(T0, C.tw, 0, WAVE.w));
      set(rclk, 'd', clkPath(T0, C.tr, C.r0, WAVE.r));
      set(cursor, 'x1', mx1); set(cursor, 'x2', mx1);
      text(clock, 't = ' + Math.round(T0) + ' ns');
      set(clock, 'x', mx1 - 4); set(clock, 'class', 't-s end');
      ['w', 'r'].forEach(function (dom) {
        var n = 0;
        for (var j = i; j > 0 && n < 12; j--) {
          var sj = SIM[j];
          if (sj.dom !== dom) continue;
          if (sj.t < T0 - WAVE.win) break;
          if (sj.did !== 'write' && sj.did !== 'read' && !sj.meta) continue;
          var c = markPool[dom][n++];
          show(c, 1);
          set(c, 'cx', r1(tx(sj.t, T0))); set(c, 'cy', dom === 'w' ? WAVE.w - 22 : WAVE.r - 22);
          c.classList.toggle('is-meta', sj.meta);
        }
        for (; n < 12; n++) { // unused markers go back to a fixed state, so no frame leaks into the next
          var u = markPool[dom][n];
          show(u, 0); set(u, 'cx', 0); set(u, 'cy', 0); u.classList.toggle('is-meta', false);
        }
      });
    }
    function simFacts() {
      var s = cur, wseen = (s.wbin - ungray(s.wq2)) & MASK, rseen = (ungray(s.rq2) - s.rbin) & MASK;
      return [['時間', Math.round(simT) + ' ns'], ['FIFO 實際', (s.wn - s.rn) + ' 筆'],
        ['寫端以為', wseen + ' 筆' + (isFull(s) ? ' · FULL' : ''), 'hl'], ['讀端以為', rseen + ' 筆' + (isEmpty(s) ? ' · EMPTY' : ''), 'ng']];
    }
    function simTime(beat, t) {
      var sp = SPAN[beat];
      return lerp(sp[0], sp[1], seg(t, 0.06, 0.94));
    }

    function renderBinary(t) {
      var r = sweep(HB, ease(seg(t, 0.12, 0.88)));
      var ok = r.v === BIN.from || r.v === BIN.to;
      text(HB.res, '取到 ' + bits(r.v) + ' = ' + r.v + (ok ? '' : '  ✗'));
      set(HB.res, 'class', 't-big ' + (ok ? '' : 't-bad'));
      text(HB.seen, '可能取到：' + r.seen.join('、'));
      live.binary = [['舊值 → 新值', '7 → 8'], ['取樣到', bits(r.v) + ' = ' + r.v, ok ? 'hl' : ''], ['可能取到', r.seen.length + ' 種值']];
    }
    function renderGray(t) {
      var r = sweep(HG, ease(seg(t, 0.15, 0.85)));
      text(HG.res, '取到 ' + bits(r.v) + ' → ' + ungray(r.v) + '  ✓');
      text(HG.seen, '可能取到：' + r.seen.map(ungray).join('、'));
      live.gray = [['7 的 Gray', bits(gray(7))], ['8 的 Gray', bits(gray(8))], ['取樣到', bits(r.v) + ' → ' + ungray(r.v), 'ng'], ['可能取到', r.seen.length + ' 種值']];
    }
    renderBinary(0); renderGray(0); // these renderers only run once their beat is reached: start in their t = 0 state

    return {
      render: {
        intro: function (t) {
          appear(wpG, ease(seg(t, 0, 0.35)));
          appear(ramG, ease(seg(t, 0.2, 0.55)));
          appear(rpG, ease(seg(t, 0.4, 0.75)));
          appear(waveG, ease(seg(t, 0.6, 0.95)));
        },
        pointers: function () {},
        binary: renderBinary,
        gray: renderGray,
        sync: function () {},
        empty: function () {},
        full: function () {},
        recap: function () {}
      },
      frame: function (t, p, beat) {
        // one owner for sim time: whichever beat is current (binary/gray hold the pointers' end)
        var T0 = beat === 'intro' ? 0 : simTime(beat, t[beat]);
        renderSim(T0);
        if (SPAN[beat][1] > SPAN[beat][0]) live[beat] = simFacts();
        // binary / Gray close-up fades in over the main world
        var hk = ease(seg(t.binary, 0, 0.12)) * (1 - ease(seg(t.sync, 0, 0.12)));
        show(hz, hk);
        show(HG.g, ease(seg(t.gray, 0, 0.2)));
        // synchronizer lanes: dim until the sync beat
        var lane = ease(seg(t.sync, 0, 0.25));
        show(topIn, 0.18 + 0.82 * lane); show(botIn, 0.18 + 0.82 * lane);
        draw(topWire, 1); draw(topMid, 1); draw(topOut, 1); draw(botWire, 1); draw(botMid, 1); draw(botOut, 1);
        show(topG, ease(seg(t.intro, 0.6, 1))); show(botG, ease(seg(t.intro, 0.6, 1)));
        // full-test helper row only matters from the full beat on
        show(W.tgt.g, 0.25 + 0.75 * ease(seg(t.full, 0, 0.2)));
        text(W.tgtNote, t.full > 0 ? 'wq2 上兩 bit 反相' : '');
        wpG.classList.toggle('is-focus', beat === 'full');
        rpG.classList.toggle('is-focus', beat === 'empty');
      },
      facts: {
        intro: [['深度', C.depth + ' 筆'], ['指標寬度', PBITS + ' bit（' + C.abits + ' bit 位址 + 1）'], ['wclk', mhz(C.tw) + ' MHz · ' + C.tw + ' ns', 'hl'], ['rclk', mhz(C.tr) + ' MHz · ' + C.tr + ' ns', 'ng']],
        recap: [['空', 'rgray == rq2_wptr', 'ng'], ['滿', 'wgray == 上兩 bit 反相的 wq2_rptr', 'hl'], ['寫入到可讀', (FIRST_R2.t - RESUME_W.t) + ' ns'], ['讀出到可寫', (REL_W.t - RESUME_R.t) + ' ns']]
      }
    };
  }
})();
