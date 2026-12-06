/* code-walkthrough engine — build.py inlines this; the page then calls CodeWalk({ figs, watch, prep }).
   Every frame is a function of (step i, local t) read from the scroll position: no stored animation state,
   so scrolling back, jumping chapters and autoplay all render the same picture. */
(function () {
  'use strict';
  window.CodeWalk = function (opts) {
    opts = opts || {};
    var root = document.querySelector('[data-cw]');
    if (!root) return;
    var D = JSON.parse(document.getElementById('cw-data').textContent);
    var CFG = D.cfg, TR = D.trace;
    var NS = 'http://www.w3.org/2000/svg';
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var stage = root.querySelector('[data-stage]'), svg = root.querySelector('[data-world]');
    var inset = root.querySelector('[data-inset]'), figHost = root.querySelector('[data-figs]');
    var watchEl = root.querySelector('[data-watch]'), insetTitle = root.querySelector('[data-inset-title]');

    // ---------- helpers ----------
    function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    function seg(t, a, b) { return b > a ? clamp01((t - a) / (b - a)) : (t >= b ? 1 : 0); }
    function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function lerp(a, b, k) { return a + (b - a) * k; }
    function r2(n) { return Math.round(n * 100) / 100; }
    function el(name, attrs, parent, text) {
      var e = document.createElementNS(NS, name);
      for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
      if (text != null) e.textContent = text;
      if (parent) parent.appendChild(e);
      return e;
    }
    // write to the DOM only when the value changed
    function set(e, k, v) { var key = '_x_' + k; if (e[key] === v) return; e[key] = v; e.setAttribute(k, v); }
    function op(e, o) { set(e, 'opacity', r2(o)); }
    function sop(e, o) { o = r2(o); if (e._so === o) return; e._so = o; e.style.opacity = o; }
    function cls(e, c, on) { var key = '_c_' + c; on = !!on; if (e[key] === on) return; e[key] = on; e.classList.toggle(c, on); }
    function txt(e, s) { s = String(s); if (e._t === s) return; e._t = s; e.textContent = s; }
    function html(e, s) { if (e._h === s) return; e._h = s; e.innerHTML = s; }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function toSet(s) { var o = {}; s.split(' ').forEach(function (w) { o[w] = 1; }); return o; }
    function show(v) {
      if (v === null || v === undefined) return 'None';
      if (Array.isArray(v)) return '[' + v.map(show).join(', ') + ']';
      if (typeof v === 'object') return JSON.stringify(v);
      return String(v);
    }

    // ---------- tokenizer: py | c (C/C++/JS/Go/Rust/Verilog…) | text (formulas, pseudo-code) ----------
    var LEX = {
      py: { kw: toSet('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'),
        bi: toSet('isinstance dict list set tuple int str bool len range min max any all sorted next iter type enumerate zip print repr super object frozenset float abs sum map filter'),
        lit: toSet('None True False'), self: 'self', def: toSet('def class'),
        re: /(#.*$)|((?:[rRbBuU]|[fF][rR]?|[rR][fF])?(?:"""|'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'))|(\b(?:0[xX][0-9a-fA-F_]+|\d[\d_]*(?:\.\d+)?)\b)|(@[\w.]+)|([A-Za-z_]\w*)|(\s+)|([^\sA-Za-z_\d#"'@]+|.)/g },
      c: { kw: toSet('auto break case char const continue default do double else enum extern float for goto if inline int long return short signed sizeof static struct switch typedef union unsigned void volatile while class public private protected virtual template typename namespace using new delete throw try catch function var let of in instanceof typeof async await yield import export from package fn pub mut impl trait match loop mod use crate func go defer chan map type interface module endmodule input output wire reg logic always always_ff always_comb assign begin end posedge negedge parameter localparam generate genvar'),
        bi: toSet('printf malloc free size_t uint8_t uint16_t uint32_t uint64_t int8_t int16_t int32_t int64_t bool string console Math Array Object String Number'),
        lit: toSet('true false null nullptr NULL undefined None'), self: 'this', def: toSet('function fn func class struct module def'),
        re: /(\/\/.*$|\/\*.*?(?:\*\/|$))|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`)|(\b(?:0[xX][0-9a-fA-F_]+|\d+'[bBhHdD][0-9a-fA-F_xXzZ]+|\d[\d_]*(?:\.\d+)?)[uUlLfF]*)|(#\s*\w+|`\w+)|([A-Za-z_$]\w*)|(\s+)|([^\sA-Za-z_$\d"'`\/#]+|.)/g }
    };
    function langOf(name, spec) {
      if (spec.lang) return spec.lang;
      if (/\.py$/.test(name)) return 'py';
      return /\.(c|h|cc|cpp|hpp|cu|js|mjs|ts|tsx|jsx|java|go|rs|swift|kt|v|sv|svh)$/.test(name) ? 'c' : 'text';
    }
    function tokenize(src, lang) {
      var L = LEX[lang];
      if (!L) return src.split('\n').map(function (line) { return [['', line]]; });
      var out = [], open = null, RE = L.re;
      src.split('\n').forEach(function (line) {
        var toks = [], i = 0, prev = '', m;
        if (open) {   // inside a multi-line string / block comment
          var j = line.indexOf(open.end);
          if (j < 0) { out.push([[open.c, line]]); return; }
          toks.push([open.c, line.slice(0, j + open.end.length)]); i = j + open.end.length; open = null;
        }
        RE.lastIndex = i;
        while (i < line.length && (m = RE.exec(line))) {
          var s = m[0], c = '';
          if (m[1]) {
            c = 'c';
            if (lang === 'c' && /^\/\*/.test(s) && !/\*\/$/.test(s)) open = { end: '*/', c: 'c' };
          } else if (m[2]) {
            var q = s.replace(/^[rRbBuUfF]+/, '');
            if (lang === 'py' && (q === '"""' || q === "'''")) {
              var k = line.indexOf(q, m.index + s.length);
              s = k < 0 ? line.slice(m.index) : line.slice(m.index, k + 3);
              if (k < 0) open = { end: q, c: 's' };
            }
            c = 's';
          } else if (m[3]) c = 'n';
          else if (m[4]) c = 'd';
          else if (m[5]) {
            if (L.lit[s]) c = 'n';
            else if (L.kw[s]) c = 'k';
            else if (L.def[prev]) c = 'f';
            else if (s === L.self) c = 'v';
            else if (L.bi[s] || /^[A-Z]\w*(Error|Exception)$/.test(s)) c = 'b';
          }
          if (!m[6]) prev = m[5] ? s : '';
          toks.push([c, s]);
          i = m.index + s.length;
          RE.lastIndex = i;
        }
        out.push(toks);
      });
      return out;
    }

    // ---------- world: one sheet per file, laid out in columns ----------
    var LH = 22, PX = 18, HEAD = 46, GUT = 5, GAPX = 160, GAPY = 250, TOPROOM = 260, DIM = 0.3;
    var CW = 8.4, layers = {}, sheets = {}, allRows = [], worldBox, regions = {}, hoverCh = null;
    var FOLD_N = CFG.lang === 'en' ? function (n) { return ' (' + n + ' lines)'; } : function (n) { return '（' + n + ' 行）'; };

    function prepSheet(name) {
      var spec = CFG.files[name] || {}, src = TR.files[name].replace(/\n$/, ''), lines = src.split('\n');
      var rows = [], rowOf = {}, n = 1, maxCols = 0;
      function fold(a, b) { rows.push({ fold: [a, b], label: (spec.fold || {})[a + '-' + b] || '' }); }
      (spec.show || [[1, lines.length]]).forEach(function (r) {
        if (r[0] > n) fold(n, r[0] - 1);
        for (var k = r[0]; k <= Math.min(r[1], lines.length); k++) {
          rowOf[k] = rows.length; rows.push({ line: k });
          maxCols = Math.max(maxCols, lines[k - 1].replace(/\s+$/, '').length);
        }
        n = r[1] + 1;
      });
      if (n <= lines.length) fold(n, lines.length);
      var s = { name: name, spec: spec, lines: lines, toks: tokenize(src, langOf(name, spec)), rows: rows, rowOf: rowOf };
      s.textX = PX + (GUT + 1) * CW;
      s.w = s.textX + Math.max(maxCols, 40) * CW + PX + 8;
      s.h = HEAD + 24 + rows.length * LH;
      sheets[name] = s;
      return s;
    }
    function rowTop(s, i) { return s.y + HEAD + 10 + i * LH; }
    function rowIndex(s, line) {
      if (s.rowOf[line] != null) return s.rowOf[line];
      for (var i = 0; i < s.rows.length; i++) { var f = s.rows[i].fold; if (f && line >= f[0] && line <= f[1]) return i; }
      return 0;
    }
    function lineMid(s, line) { return rowTop(s, rowIndex(s, line)) + LH / 2; }

    function drawSheet(s) {
      el('rect', { class: 'sh', x: s.x, y: s.y, width: s.w, height: s.h, rx: 10 }, layers.bg);
      el('path', { class: 'sh-head', d: 'M' + s.x + ' ' + (s.y + HEAD) + 'V' + (s.y + 10) + 'a10 10 0 0 1 10 -10H' + (s.x + s.w - 10) + 'a10 10 0 0 1 10 10V' + (s.y + HEAD) + 'Z' }, layers.bg);
      el('path', { class: 'sh-rule', d: 'M' + s.x + ' ' + (s.y + HEAD) + 'h' + s.w }, layers.bg);
      el('rect', { class: 'sh-dot', x: s.x + PX, y: s.y + 20, width: 7, height: 7 }, layers.bg);
      var head = el('text', { class: 'sh-name', x: s.x + PX + 18, y: s.y + 28 }, layers.text, (CFG.prefix || '') + s.name);
      if (s.spec.role) el('tspan', { class: 'sh-role', dx: 14 }, head, s.spec.role);
      s.rows.forEach(function (r, i) {
        var top = rowTop(s, i), base = top + 15.5, g = el('g', { class: 'row' }, layers.text);
        if (r.fold) {
          el('rect', { class: 'fold-r', x: s.x + 8, y: top + 2, width: s.w - 16, height: LH - 4, rx: 4 }, g);
          el('text', { class: 'fold-t', x: s.x + s.textX, y: base }, g, '⋯ ' + r.fold[0] + '–' + r.fold[1] + (r.label ? '   ' + r.label : '') + FOLD_N(r.fold[1] - r.fold[0] + 1));
        } else {
          el('text', { class: 'no', x: s.x + PX + GUT * CW, y: base, 'text-anchor': 'end' }, g, String(r.line));
          var t = el('text', { class: 'code', x: s.x + s.textX, y: base }, g);
          s.toks[r.line - 1].forEach(function (tk) {
            if (tk[0]) el('tspan', { class: tk[0] }, t, tk[1]); else t.appendChild(document.createTextNode(tk[1]));
          });
          var L = s.lines[r.line - 1], ind = L.length - L.replace(/^\s+/, '').length, len = L.replace(/\s+$/, '').length;
          if (len > ind) el('rect', { class: 'mm-r', x: s.x + s.textX + ind * CW, y: top + 6, width: (len - ind) * CW, height: 10, rx: 2 }, layers.mm);
        }
        allRows.push({ s: s, i: i, g: g });
      });
      el('text', { class: 'ov-n', x: s.x, y: s.y - 110 }, layers.ov, s.name);
      if (s.spec.role) el('text', { class: 'ov-r', x: s.x, y: s.y - 34 }, layers.ov, s.spec.role);
    }

    function buildWorld() {
      svg.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
      ['bg', 'rg', 'under', 'text', 'mm', 'marks', 'ov'].forEach(function (k) { layers[k] = el('g', { class: 'l-' + k }, svg); });
      var probe = el('text', { class: 'code', x: 0, y: -9999 }, svg, new Array(81).join('M'));
      var w = probe.getComputedTextLength() / 80;
      svg.removeChild(probe);
      if (w > 4 && w < 14) CW = w;
      var x = 0, maxY = 0;
      (CFG.columns || Object.keys(CFG.files).map(function (f) { return [f]; })).forEach(function (col) {
        var built = col.map(prepSheet), cw = Math.max.apply(null, built.map(function (s) { return s.w; })), y = TOPROOM;
        built.forEach(function (s) { s.x = x; s.y = y; s.w = cw; y += s.h + GAPY; drawSheet(s); maxY = Math.max(maxY, s.y + s.h); });
        x += cw + GAPX;
      });
      worldBox = { x0: -60, y0: TOPROOM - 230, x1: x - GAPX + 60, y1: maxY + 60 };
      CFG.chapters.forEach(function (c) {
        if (!c.region) return;
        // box under the code (stays visible while lit, even zoomed in); big label only when zoomed out
        var b = rangeBox(parseRef(c.region), true), g = el('g', { class: 'reg' }, layers.rg), gt = el('g', { class: 'reg' }, layers.ov);
        regions[c.id] = [g, gt];
        el('rect', { class: 'reg-r', x: b.x0, y: b.y0, width: b.x1 - b.x0, height: b.y1 - b.y0, rx: 8 }, g);
        el('text', { class: 'reg-t', x: b.x0 + 26, y: b.y0 + 92 }, gt, c.n + ' ' + c.name);
      });
    }

    // ---------- refs: 'file.py:12-30' → box in world coordinates ----------
    function parseRef(str) {
      if (str === '*') return { all: true };
      var m = /^(.+?):(\d+)(?:-(\d+))?$/.exec(str);
      if (!m || !sheets[m[1]] && Object.keys(sheets).length) throw new Error('bad ref ' + str);
      return { file: m[1], a: +m[2], b: +(m[3] || m[2]) };
    }
    function rangeBox(ref, full) {
      if (ref.all) return worldBox;
      var s = sheets[ref.file], cols = 0;
      for (var k = ref.a; k <= ref.b; k++) if (s.rowOf[k] != null) cols = Math.max(cols, s.lines[k - 1].replace(/\s+$/, '').length);
      var x1 = full ? s.x + s.w - 6 : Math.min(s.x + s.w, s.x + s.textX + Math.max(cols, 58) * CW + PX);
      return { x0: s.x + (full ? 6 : 0), y0: rowTop(s, rowIndex(s, ref.a)) - 8, x1: x1, y1: rowTop(s, rowIndex(s, ref.b)) + LH + 8 };
    }
    function tokBox(ref, tok) {
      var s = sheets[ref.file], top = rowTop(s, rowIndex(s, ref.a)), c0 = Math.max(0, s.lines[ref.a - 1].indexOf(tok)), pad = Math.max(4, (34 - tok.length) / 2);
      return { x0: s.x + s.textX + (c0 - pad) * CW, x1: s.x + s.textX + (c0 + tok.length + pad) * CW, y0: top - LH * 1.6, y1: top + LH * 2.6 };
    }
    function markBox(m) {
      var ref = parseRef(m[1]), s = sheets[ref.file];
      if (m[2]) {
        var c0 = s.lines[ref.a - 1].indexOf(m[2]), top = rowTop(s, rowIndex(s, ref.a));
        if (c0 < 0) { console.warn('mark text not on line', m); c0 = 0; }
        return { x0: s.x + s.textX + c0 * CW - 3, x1: s.x + s.textX + (c0 + m[2].length) * CW + 3, y0: top + 1, y1: top + LH - 1 };
      }
      var ind = 999, len = 0;
      for (var k = ref.a; k <= ref.b; k++) {
        var L = s.lines[k - 1];
        if (!L.trim()) continue;
        ind = Math.min(ind, L.length - L.replace(/^\s+/, '').length);
        len = Math.max(len, L.replace(/\s+$/, '').length);
      }
      return { x0: s.x + s.textX + ind * CW - 5, x1: s.x + s.textX + len * CW + 5, y0: rowTop(s, rowIndex(s, ref.a)) + 1, y1: rowTop(s, rowIndex(s, ref.b)) + LH - 1 };
    }

    // ---------- trace ----------
    function trace(name) { var t = (TR.traces || {})[name]; if (!t) throw new Error('no trace ' + name); return t; }
    function events(name) { return trace(name).events; }

    // ---------- steps & chapters ----------
    var steps = CFG.steps.map(function (c, i) {
      var sec = root.querySelector('[data-step="' + c.id + '"]');
      if (!sec) throw new Error('no <section data-step="' + c.id + '">');
      sec.style.setProperty('--h', c.h || 1);
      return { cfg: c, i: i, section: sec, inset: !!(c.fig || c.watch) };
    });
    var stepById = {};
    steps.forEach(function (st) { stepById[st.cfg.id] = st; });
    var chapters = CFG.chapters.map(function (c) {
      var idx = steps.filter(function (st) { return st.cfg.ch === c.id; }).map(function (st) { return st.i; });
      return { cfg: c, first: idx[0], count: idx.length };
    }).filter(function (c) { return c.count; });
    var chapterOf = {};
    chapters.forEach(function (c) { chapterOf[c.cfg.id] = c; });

    function prepStep(st) {
      var c = st.cfg;
      st.ref = parseRef(c.focus);
      st.box = c.tok ? tokBox(st.ref, c.tok) : rangeBox(st.ref);
      st.smax = c.tok ? 2 : st.ref.all ? 1 : 1.3;
      if (!st.ref.all) { st.fs = sheets[st.ref.file]; st.ia = rowIndex(st.fs, st.ref.a); st.ib = rowIndex(st.fs, st.ref.b); }
      if (c.scrub) st.cs = sheets[trace(c.scrub.trace).file];
      st.markG = el('g', { class: 'mks', opacity: 0 }, layers.marks);
      st.marks = (c.marks || []).map(function (m) {
        var b = markBox(m), g = el('g', { class: 'mk' }, st.markG);
        el('rect', { class: 'mk-r', x: b.x0, y: b.y0, width: b.x1 - b.x0, height: b.y1 - b.y0, rx: 4 }, g);
        el('circle', { class: 'mk-c', cx: b.x0, cy: b.y0 + 1, r: 8.5 }, g);
        el('text', { class: 'mk-t', x: b.x0, y: b.y0 + 5, 'text-anchor': 'middle' }, g, String(m[0]));
        return { n: m[0], g: g };
      });
    }
    function inFocus(st, r) { return st.ref.all || (r.s === st.fs && r.i >= st.ia && r.i <= st.ib); }

    // t (local progress of the step) → which trace event; frac = how far toward the next one
    function scrubAt(st, t) {
      var sc = st.cfg.scrub, evs = events(sc.trace), to = sc.to == null ? evs.length - 1 : sc.to, from = sc.from || 0;
      var u = seg(t, st.mv, 0.9), f = from + u * (to - from), e = Math.min(to, Math.floor(f + 1e-9));
      return { e: e, frac: e >= to ? 0 : f - e, ev: evs[e], next: evs[Math.min(e + 1, to)], prev: evs[Math.max(from, e - 1)], from: from, to: to };
    }
    function cursorY(st, sc) {
      return lerp(lineMid(st.cs, sc.ev.line), lineMid(st.cs, sc.next.line), ease(seg(sc.frac, 0.55, 1)));
    }

    // ---------- camera: box → frame (minus the inset) → viewBox ----------
    var view = {};
    function measure() {
      var r = stage.getBoundingClientRect();
      view.W = r.width; view.H = r.height;
      view.narrow = window.matchMedia('(max-width: 900px)').matches;
      view.insetH = Math.round(view.narrow ? view.H * 0.46 : Math.min(view.H * 0.42, 340));
      stage.style.setProperty('--inset-h', view.insetH + 'px');
      view.act = view.narrow ? 0.8 : 0.5;
      steps.forEach(function (st) {
        var b = st.section.getBoundingClientRect();
        st.top = b.top + window.scrollY; st.h = Math.max(1, b.height);
        st.mv = Math.min(0.42, Math.max(0.1, 0.42 * window.innerHeight / st.h));   // camera move = first part of the step
      });
    }
    function frameOf(st) {
      var top = view.narrow ? 12 : 22, side = view.narrow ? 10 : 26, bottom = 18;
      var h = view.H - top - bottom - (st.inset ? view.insetH + 14 : 0);
      return { x: side, y: top, w: view.W - side * 2, h: Math.max(60, h) };
    }
    function fit(box, fr, smax) {
      var s = Math.min(fr.w / ((box.x1 - box.x0) * 1.03), fr.h / ((box.y1 - box.y0) * 1.06), smax);
      return { cx: (box.x0 + box.x1) / 2, cy: (box.y0 + box.y1) / 2, s: s, fx: fr.x + fr.w / 2, fy: fr.y + fr.h / 2 };
    }
    function targetOf(i, t) {
      var st = steps[i], box = st.box, sc = st.cfg.scrub;
      if (sc && sc.follow) {   // follow the execution cursor with a fixed-height window
        var y = cursorY(st, scrubAt(st, t)), half = sc.follow * LH / 2;
        box = { x0: st.box.x0, x1: st.box.x1, y0: y - half, y1: y + half };
      }
      return fit(box, frameOf(st), st.smax);
    }
    function moveK(st, t) { return reduce ? (t >= st.mv * 0.5 ? 1 : 0) : ease(seg(t, 0, st.mv)); }
    function camera(i, t) {
      var B = targetOf(i, t);
      if (i === 0) return B;
      var k = moveK(steps[i], t);
      if (k >= 1) return B;
      var A = targetOf(i - 1, 1);
      if (k <= 0) return A;
      // far apart: zoom out then in (hop); pure zoom: keep the target on a straight line on screen
      var Wa = view.W / A.s, Wb = view.W / B.s, d = Math.hypot(B.cx - A.cx, B.cy - A.cy);
      var hop = Math.max(0, d / Math.max(Wa, Wb) - 0.45);
      var s = Math.exp(lerp(Math.log(A.s), Math.log(B.s), k) - Math.log(1 + hop) * Math.sin(Math.PI * k)), q;
      var c = { s: s, fx: lerp(A.fx, B.fx, k), fy: lerp(A.fy, B.fy, k) };
      if (hop > 0) q = k;
      else if (B.s > A.s) q = 1 - Math.min(1, A.s * (1 - k) / s);
      else q = Math.min(1, B.s * k / s);
      c.cx = lerp(A.cx, B.cx, q); c.cy = lerp(A.cy, B.cy, q);
      return c;
    }
    function renderCamera(c) {
      set(svg, 'viewBox', [r2(c.cx - c.fx / c.s), r2(c.cy - c.fy / c.s), r2(view.W / c.s), r2(view.H / c.s)].join(' '));
      op(layers.text, seg(c.s, 0.24, 0.4));          // zoomed out: text turns into minimap bars
      op(layers.mm, 1 - seg(c.s, 0.3, 0.46));
      op(layers.ov, 1 - seg(c.s, 0.28, 0.5));
    }

    // ---------- figures: make(api) → { node, set(state) }; set may return a chapter id to light its region ----------
    function figSvg(id, w, h) {
      var s = el('svg', { class: 'fig fig-' + id, viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'xMidYMid meet' });
      figHost.appendChild(s);
      var defs = el('defs', {}, s), m = el('marker', { id: 'ah-' + id, viewBox: '0 0 10 10', refX: 8.5, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
      el('path', { d: 'M0 0L10 5L0 10z', class: 'ah' }, m);
      return s;
    }
    function T(g, x, y, s, c, anchor) { return el('text', { x: x, y: y, class: c, 'text-anchor': anchor || null }, g, s); }
    function R(g, x, y, w, h, c, rx) { return el('rect', { x: x, y: y, width: w, height: h, class: c, rx: rx || 0 }, g); }
    function P(g, d, c, arrow) { return el('path', { d: d, class: c, 'marker-end': arrow ? 'url(#ah-' + arrow + ')' : null }, g); }
    var api = { svg: figSvg, el: el, T: T, R: R, P: P, set: set, op: op, cls: cls, txt: txt, html: html, esc: esc, show: show,
      seg: seg, ease: ease, lerp: lerp, clamp01: clamp01, events: events, TR: TR, CFG: CFG };

    // built-in 'flow': every chapter with a region becomes a box; overview lights them in order, mode 'end' shows each chapter's val
    var FLOW = CFG.chapters.filter(function (c) { return c.region; });
    function flowCur(t) { return Math.min(FLOW.length - 1, Math.floor((t - 0.1) / (0.72 / FLOW.length))); }   // -1: not started
    var FIGDEF = { flow: { title: CFG.flowTitle || 'Fig · Overview', make: function () {
      var n = FLOW.length, cols = n <= 4 ? n : Math.ceil(n / 2), BW = 176, BH = 72, GX = 46, GY = 54;
      var rowsN = Math.ceil(n / cols), W = cols * BW + (cols - 1) * GX + 20, H = rowsN * BH + (rowsN - 1) * GY + 20;
      var VW = Math.max(W, 780), VH = Math.max(H, 240);   // a floor, so 2–3 chapters don't blow up to giant text
      var s = figSvg('flow', VW, VH), g = el('g', { transform: 'translate(' + (VW - W) / 2 + ' ' + (VH - H) / 2 + ')' }, s), B = [];
      FLOW.forEach(function (c, j) {
        var r = Math.floor(j / cols), k = j % cols, col = r % 2 ? cols - 1 - k : k;   // snake: odd rows run right-to-left
        var x = 10 + col * (BW + GX), y = 10 + r * (BH + GY), gg = el('g', { class: 'fb' }, g);
        R(gg, x, y, BW, BH, 'fb-r', 8);
        T(gg, x + 12, y + 22, c.name, 'fb-n');
        T(gg, x + BW - 10, y + 22, c.n, 'fb-c', 'end');
        T(gg, x + 12, y + 39, c.region.replace(/:.*/, ''), 'fb-f');
        var d = T(gg, x + 12, y + 58, c.sum || '', 'fb-d');
        B.push({ c: c, g: gg, d: d, x: x, y: y, r: r });
      });
      var W2 = B.slice(1).map(function (b, j) {
        var a = B[j], path;
        if (a.r === b.r) path = b.x > a.x ? 'M' + (a.x + BW + 3) + ' ' + (a.y + BH / 2) + 'H' + (b.x - 4) : 'M' + (a.x - 3) + ' ' + (a.y + BH / 2) + 'H' + (b.x + BW + 4);
        else path = 'M' + (a.x + BW / 2) + ' ' + (a.y + BH + 3) + 'V' + (b.y - 4);
        return P(g, path, 'fw', 'flow');
      });
      return { node: s, set: function (st) {
        var end = st.mode === 'end', cur = end ? -1 : flowCur(st.t);
        B.forEach(function (b, j) {
          var hot = !end && j === cur, later = !end && cur >= 0 && j > cur;
          if (st.hover) { hot = b.c.id === st.hover; later = false; }
          var rv = end && b.c.val != null && st.t > 0.08 + 0.07 * j;
          txt(b.d, rv ? b.c.val : b.c.sum || ''); cls(b.d, 'is-val', rv);
          cls(b.g, 'is-hot', hot); cls(b.g, 'is-later', later);
          if (j) { cls(W2[j - 1], 'is-on', hot); cls(W2[j - 1], 'is-later', later); }
        });
        return end || cur < 0 ? null : FLOW[cur].id;
      } };
    } } };
    Object.keys(opts.figs || {}).forEach(function (id) { FIGDEF[id] = opts.figs[id]; });

    // ---------- watch panel (like a debugger) ----------
    function watchRows(st, ev) {
      var w = st.cfg.watch;
      if (typeof w === 'object') return Object.keys(w).map(function (k) { return [k, w[k]]; });   // literal rows
      if (opts.watch && opts.watch[w]) return opts.watch[w](ev, api);
      if (!ev) return [];
      var rows = [['line', ev.ev === 'return' ? 'return' : (ev.fn ? ev.fn + '() ' : '') + ev.line]];
      Object.keys(ev.vars || {}).forEach(function (k) { rows.push([k, show(ev.vars[k])]); });
      return rows;
    }
    function renderWatch(st, sc) {
      var rows = watchRows(st, sc && sc.ev), before = {};
      (sc ? watchRows(st, sc.prev) : rows).forEach(function (r) { before[r[0]] = String(r[1]); });
      html(watchEl, rows.map(function (r) {
        return '<dt>' + esc(r[0]) + '</dt><dd' + (before[r[0]] !== String(r[1]) ? ' class="is-new"' : '') + '>' + esc(r[1]) + '</dd>';
      }).join(''));
    }
    function figState(st, t, sc) {
      var c = st.cfg, tr = (FIGDEF[c.fig] || {}).trace || (c.scrub && c.scrub.trace), ev = null, next = null, prev = null, frac = 0;
      if (sc) { ev = sc.ev; next = sc.next; prev = sc.prev; frac = sc.frac; }
      else if (c.figEvent != null && tr) { ev = next = prev = events(tr)[c.figEvent]; }
      return { t: t, mode: c.figMode || (sc ? 'scrub' : 'event'), ev: ev, next: next, prev: prev, frac: frac, hover: hoverCh, step: c.id };
    }

    // ---------- rail at the top of the text column: step counter + chapter buttons sized by step count ----------
    var hud = { c: root.querySelector('[data-hud-c]') };
    function buildHud() {
      var ol = root.querySelector('[data-chaps]');
      chapters.forEach(function (c) {
        var li = document.createElement('li'), b = document.createElement('button');
        li.style.setProperty('--n', c.count);
        b.type = 'button'; b.title = c.cfg.n + ' ' + c.cfg.name; b.setAttribute('aria-label', b.title);
        b.innerHTML = '<span class="cn">' + esc(c.cfg.n) + '</span><span class="cl">' + esc(c.cfg.name) + '</span><i></i>';
        b.addEventListener('click', function () {
          var st = steps[c.first];
          window.scrollTo({ top: st.top - window.innerHeight * view.act + st.h * (st.mv + 0.03), behavior: reduce ? 'auto' : 'smooth' });
        });
        li.appendChild(b); ol.appendChild(li); c.btn = b;
      });
    }

    // ---------- every frame: only the scroll position matters ----------
    var lastI = -1, lastReg, figs = {}, autoplay = { paint: function () {} };
    function where() {
      var act = window.scrollY + window.innerHeight * view.act, i = 0;
      for (var k = 0; k < steps.length; k++) if (steps[k].top <= act) i = k;
      return { i: i, t: clamp01((act - steps[i].top) / steps[i].h) };
    }
    function render() {
      if (!(view.W > 40 && view.H > 120)) return;   // stage not laid out yet
      var w = where(), i = w.i, t = w.t, st = steps[i], prev = steps[Math.max(0, i - 1)];
      var k = i === 0 ? 1 : moveK(st, t), sc = st.cfg.scrub ? scrubAt(st, t) : null;
      var cam = camera(i, t);
      renderCamera(cam);

      var curRow = null;
      if (sc) curRow = { s: st.cs, i: rowIndex(st.cs, sc.ev.line) };
      allRows.forEach(function (r) {
        var o = lerp(inFocus(prev, r) ? 1 : DIM, inFocus(st, r) ? 1 : DIM, k);
        if (curRow && r.s === curRow.s && r.i === curRow.i) o = 1;
        op(r.g, o);
      });
      steps.forEach(function (s2, j) {
        op(s2.markG, j === i ? seg(t, st.mv * 0.75, st.mv * 0.75 + 0.06) : j === i - 1 ? 1 - k : 0);
      });
      if (sc) {
        var y = cursorY(st, sc);
        set(cursor.band, 'x', r2(curRow.s.x + 4)); set(cursor.band, 'width', r2(curRow.s.w - 8)); set(cursor.band, 'y', r2(y - LH / 2));
        set(cursor.bar, 'x', r2(curRow.s.x + 4)); set(cursor.bar, 'y', r2(y - LH / 2));
        op(cursor.g, seg(t, st.mv * 0.6, st.mv));
      } else op(cursor.g, 0);

      // inset: cross-fade this step's figure with the previous one; the same figure stays lit
      var shown = k >= 0.5 ? st : prev;
      sop(inset, lerp(prev.inset ? 1 : 0, st.inset ? 1 : 0, k));
      cls(inset, 'is-on', shown.inset);
      cls(inset, 'has-watch', !!shown.cfg.watch);
      txt(insetTitle, (FIGDEF[shown.cfg.fig] || {}).title || (shown.cfg.watch ? 'Variables' : ''));
      Object.keys(figs).forEach(function (id) {
        var a = prev.cfg.fig === id, b = st.cfg.fig === id;
        sop(figs[id].node, a && b ? 1 : (b ? k : 0) + (a && prev !== st ? 1 - k : 0));
      });
      var lit = st.cfg.fig ? figs[st.cfg.fig].set(figState(st, t, sc)) : null;
      if (prev !== st && prev.cfg.fig && prev.cfg.fig !== st.cfg.fig && k < 1) figs[prev.cfg.fig].set(figState(prev, 1, prev.cfg.scrub ? scrubAt(prev, 1) : null));
      if (shown.cfg.watch) renderWatch(shown, shown === st ? sc : shown.cfg.scrub ? scrubAt(shown, 1) : null);

      // chapter regions on the code light up with the figure (overview) or a hovered chapter chip
      var reg = hoverCh || (typeof lit === 'string' ? lit : null);
      if (reg !== lastReg) {
        Object.keys(regions).forEach(function (id) { regions[id].forEach(function (e) { cls(e, 'is-hot', id === reg); }); });
        cls(layers.ov, 'has-hot', !!reg); cls(layers.rg, 'has-hot', !!reg); lastReg = reg;
      }
      op(layers.rg, Math.max(1 - seg(cam.s, 0.28, 0.5), reg ? 1 : 0));

      var ch = chapterOf[st.cfg.ch];
      txt(hud.c, (i + 1) + ' / ' + steps.length);
      chapters.forEach(function (c) {
        cls(c.btn, 'is-on', c === ch);
        var p = i < c.first ? 0 : i >= c.first + c.count ? 1 : (i - c.first + t) / c.count;
        var v = String(r2(p));
        if (c.btn._p !== v) { c.btn._p = v; c.btn.style.setProperty('--p', v); }
      });
      if (i !== lastI) {
        steps.forEach(function (s2, j) { cls(s2.section, 'is-on', j === i); });
        lastI = i;
      }
      autoplay.paint();
    }

    var ticking = false;
    function request() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; render(); });
    }

    // hovering ① ② in the text lights the matching box on the code
    function hot(m) {
      steps.forEach(function (st) { (st.marks || []).forEach(function (mk) { cls(mk.g, 'is-hot', false); }); });
      if (!m) return;
      var st = stepById[m.closest('[data-step]').getAttribute('data-step')], n = +m.getAttribute('data-n');
      st.marks.forEach(function (mk) { cls(mk.g, 'is-hot', mk.n === n); });
    }

    // ---------- autoplay: advance (step, t) in time and scrollTo it, so it looks exactly like manual scrolling ----------
    // camera move = MOVE ms; dwell = text length (CPS chars/s) or trace length (EV ms per event); all divided by speed.
    // Any wheel / touch / click (outside the player) / key stops it.
    function makeAutoplay() {
      var box = root.querySelector('[data-player]'), btn = box.querySelector('[data-play]'), label = box.querySelector('[data-play-label]');
      var icon = btn.querySelector('svg'), heroBtn = document.querySelector('[data-play-hero]'), spd = [].slice.call(box.querySelectorAll('[data-spd]'));
      if (reduce) { box.hidden = true; return { paint: function () {} }; }
      if (heroBtn) heroBtn.hidden = false;
      var MOVE = 400, CPS = 28, EV = 40, MIN = 600, END_T = 0.9;
      var ICON = { idle: '<path d="M4.5 2.8v10.4L13 8z"/>', run: '<path d="M4 3h3v10H4zM9 3h3v10H9z"/>',
        done: '<path d="M12.5 8a4.5 4.5 0 1 1-1.3-3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12.6 2.2v3.4H9.2z"/>' };
      var LABEL = { idle: box.getAttribute('data-l-idle') || 'Auto-play', run: box.getAttribute('data-l-run') || 'Pause', done: box.getAttribute('data-l-done') || 'Replay' };
      var speed = 1, raf = 0, last = 0, pos = null, lead = null, setY = 0, shown = '';
      try { var saved = parseFloat(localStorage.getItem('cw-speed')); if (saved > 0) speed = saved; } catch (e) {}
      function paintSpeed() { spd.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-spd') === speed)); }); }
      spd.forEach(function (b) {
        b.addEventListener('click', function () {
          speed = +b.getAttribute('data-spd'); paintSpeed();
          try { localStorage.setItem('cw-speed', String(speed)); } catch (e) {}
        });
      });
      paintSpeed();
      function readMs(st) {
        if (st.readMs == null) {
          var s = [].map.call(st.section.querySelectorAll('h2, p:not(.kicker)'), function (n) { return n.textContent; }).join(' ');
          var cjk = (s.match(/[\u3400-\u9fff]/g) || []).length, words = (s.match(/[A-Za-z0-9_.]+/g) || []).length;
          st.readMs = (cjk + words * 2) / CPS * 1000;
        }
        return st.readMs;
      }
      function restMs(st, mv) {   // with a trace: it plays between t = mv..0.9, at least EV ms per event
        var ms = Math.max(MIN, readMs(st)), sc = st.cfg.scrub;
        if (sc) { var n = (sc.to == null ? events(sc.trace).length - 1 : sc.to) - (sc.from || 0); ms = Math.max(ms, n * EV * (1 - mv) / Math.max(0.1, 0.9 - mv)); }
        return ms;
      }
      function yOf(i, t) { return steps[i].top + t * steps[i].h - window.innerHeight * view.act; }
      function go(y) { window.scrollTo(0, y); setY = window.scrollY; }
      function atEnd() { var w = where(); return w.i === steps.length - 1 && w.t >= END_T - 0.05; }
      function tick(ts) {
        var dt = last ? Math.min(250, ts - last) : 0;   // don't leap after a background tab
        last = ts;
        if (Math.abs(window.scrollY - setY) > 2) return stop();   // something else moved the page
        if (lead) {   // glide from the current position to the start point
          if (!lead.t0) lead.t0 = ts;
          lead.u = Math.min(1, (ts - lead.t0) / lead.ms);
          go(lerp(lead.y0, yOf(pos.i, pos.t), ease(lead.u)));
          if (lead.u >= 1) lead = null;
        } else {
          var st = steps[pos.i], mv = pos.i === 0 ? 0 : st.mv, d = dt * speed;
          if (pos.t < mv) pos.t = Math.min(mv, pos.t + d / MOVE * mv);
          else pos.t += d / restMs(st, mv) * (1 - mv);
          if (pos.i === steps.length - 1 && pos.t >= END_T) { go(yOf(pos.i, END_T)); return stop(); }
          if (pos.t >= 1) { pos.i++; pos.t = 0; }
          go(yOf(pos.i, pos.t));
        }
        raf = requestAnimationFrame(tick);
      }
      function start() {
        if (raf) return;
        measure();
        var w = where(), above = window.scrollY + window.innerHeight * view.act < steps[0].top;
        pos = above || atEnd() ? { i: 0, t: 0 } : { i: w.i, t: w.t };
        var y0 = window.scrollY, dist = Math.abs(y0 - yOf(pos.i, pos.t));
        lead = null; setY = y0; last = 0;
        if (dist > 2.5 * window.innerHeight) go(yOf(pos.i, pos.t));   // replay: jump, don't rewind the whole page
        else if (dist > 4) lead = { y0: y0, u: 0, t0: 0, ms: 250 + dist * 0.12 };
        raf = requestAnimationFrame(tick);
        paint();
      }
      function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; lead = null; paint(); }
      function paint() {
        var state = raf ? 'run' : atEnd() ? 'done' : 'idle';
        if (state === shown) return;
        shown = state;
        txt(label, LABEL[state]); btn.setAttribute('aria-label', LABEL[state]);
        icon.innerHTML = ICON[state];
        cls(box, 'is-run', state === 'run');
      }
      btn.addEventListener('click', function () { if (raf) stop(); else start(); });
      if (heroBtn) heroBtn.addEventListener('click', start);
      function interrupt(e) {   // a key pressed on the player's own buttons still stops it, unless it activates or moves focus
        if (!raf) return;
        var own = box.contains(e.target) || (heroBtn && heroBtn.contains(e.target));
        if (own && !(e.type === 'keydown' && !/^( |Enter|Tab|Shift)$/.test(e.key))) return;
        stop();
      }
      ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (k) { window.addEventListener(k, interrupt, { passive: true }); });
      return { paint: paint };
    }

    var cursor = {};
    function init() {
      if (root.classList.contains('is-live')) return;
      if (opts.prep) opts.prep(TR, api);
      buildWorld();
      cursor.g = el('g', { class: 'cur', opacity: 0 }, layers.under);
      cursor.band = el('rect', { class: 'cur-r', height: LH, rx: 3 }, cursor.g);
      cursor.bar = el('rect', { class: 'cur-b', width: 3, height: LH }, cursor.g);
      steps.forEach(prepStep);
      var used = {};
      steps.forEach(function (st) { if (st.cfg.fig) used[st.cfg.fig] = 1; });
      Object.keys(used).forEach(function (id) {
        if (!FIGDEF[id]) throw new Error('no figure "' + id + '" — pass it in CodeWalk({ figs })');
        figs[id] = FIGDEF[id].make(api);
      });
      buildHud();
      autoplay = makeAutoplay();
      root.classList.add('is-live');
      measure();
      render();
      window.addEventListener('scroll', request, { passive: true });
      window.addEventListener('resize', function () { measure(); request(); });
      if ('ResizeObserver' in window) new ResizeObserver(function () { measure(); request(); }).observe(root);
      var text = root.querySelector('.cw-text');
      text.addEventListener('mouseover', function (e) {
        var c = e.target.closest('.ch');
        if (c) { hoverCh = c.getAttribute('data-ch'); request(); } else hot(e.target.closest('.mr'));
      });
      text.addEventListener('mouseout', function (e) {
        if (e.target.closest('.ch')) { hoverCh = null; request(); } else if (e.target.closest('.mr')) hot(null);
      });
    }
    // character width is measured from the monospace font, so wait for it (or 1.5 s)
    var fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('14px "IBM Plex Mono"'), document.fonts.load('600 14px "IBM Plex Mono"')]) : Promise.resolve();
    Promise.race([fonts, new Promise(function (r) { setTimeout(r, 1500); })]).then(init, init);
  };
})();
