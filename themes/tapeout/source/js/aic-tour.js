/* ==========================================================================
   電子學（二）導覽（layout: aic-tour）：黑底發表會式的捲動導覽，版型同 /lab/vlsi/。
   上半是 ART：各站的畫面，從一顆 MOS 的 I–V 曲線、square law 和 HSPICE 的對照、單級放大器、
   節點的 pole、電流鏡、cascode、差動對、op amp、回授、phase margin，一路疊成 HW4 的兩級 op amp，
   最後是 Miller 補償把兩個 pole 拆開。
   每個 scene 都是 make(parent) → { set(t, fin) }，t 是 0–1 的進度，畫面是 t 的純函式；
   fin 只有 finale 那個場景會拿到，是拉遠的進度。顏色全部用 class，由 css/aic-tour.css 決定。
   下半是舞台：捲動進度 p 決定現在是哪一拍。哪一拍用哪個場景寫在 HTML 的 data-scene。
   ========================================================================== */
var ART = (function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, a, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in a) if (a[k] != null) e.setAttribute(k, a[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function T(parent, x, y, s, cls, anchor) { var t = el('text', { x: x, y: y, class: cls, 'text-anchor': anchor }, parent); t.textContent = s; return t; }
  // 有下標的文字：parts 是 [[字, 'sub'], ...]，第二格是 'sub' 的那一段畫成下標
  function TS(parent, x, y, parts, cls, anchor) {
    var t = el('text', { x: x, y: y, class: cls, 'text-anchor': anchor }, parent);
    parts.forEach(function (p) {
      var s = typeof p === 'string' ? [p] : p, ts = el('tspan', s[1] === 'sub' ? { class: 'a-sub', dy: 3 } : {}, t);
      ts.textContent = s[0];
      if (s[1] === 'sub') { var back = el('tspan', { dy: -3 }, t); back.textContent = '​'; }
    });
    return t;
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function seg(t, a, b) { return clamp01((t - a) / (b - a)); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  // 用 pathLength=1 的 dash 把線「畫出來」
  function wire(parent, d, cls) { return el('path', { d: d, class: cls || 'a-wire', pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, parent); }
  function draw(p, k) { p.setAttribute('stroke-dashoffset', 1 - clamp01(k)); }
  function show(e, k, dy) { k = clamp01(k); e.style.opacity = k; e.style.transform = dy ? 'translateY(' + ((1 - ease(k)) * dy) + 'px)' : ''; }
  function curve(f, x0, w, y0, h, n) { var d = ''; for (var i = 0; i <= (n || 60); i++) { var s = i / (n || 60); d += (i ? ' L' : 'M') + (x0 + w * s).toFixed(1) + ' ' + (y0 - h * f(s)).toFixed(1); } return d; }
  function ground(g, x, y) { el('path', { d: 'M' + (x - 9) + ' ' + y + ' H' + (x + 9) + ' M' + (x - 5.5) + ' ' + (y + 4) + ' H' + (x + 5.5) + ' M' + (x - 2) + ' ' + (y + 8) + ' H' + (x + 2), class: 'a-gnd' }, g); }
  function dot(g, x, y) { return el('circle', { cx: x, cy: y, r: 3.2, class: 'a-dot' }, g); }
  function axes(g, x0, y0, w, h, xl, yl) {
    var a = wire(g, 'M' + x0 + ' ' + (y0 - h) + ' V' + y0 + ' H' + (x0 + w), 'a-axis');
    var lab = el('g', {}, g);
    if (xl) TS(lab, x0 + w, y0 + 20, xl, 'a-lab a-dim', 'end');
    if (yl) TS(lab, x0 - 8, y0 - h + 4, yl, 'a-lab a-dim', 'end');
    return { axis: a, lab: lab };
  }
  // 電阻：兩點之間的直線，中間一段畫成鋸齒
  function res(g, x1, y1, x2, y2, cls) {
    var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy), nx = -dy / L, ny = dx / L, a = 0.2, b = 0.8, k = 6, amp = 5.5;
    var d = 'M' + x1 + ' ' + y1 + ' L' + (x1 + dx * a).toFixed(1) + ' ' + (y1 + dy * a).toFixed(1);
    for (var j = 0; j < k; j++) { var s = a + (b - a) * (j + 0.5) / k, sg = j % 2 ? -1 : 1; d += ' L' + (x1 + dx * s + nx * amp * sg).toFixed(1) + ' ' + (y1 + dy * s + ny * amp * sg).toFixed(1); }
    d += ' L' + (x1 + dx * b).toFixed(1) + ' ' + (y1 + dy * b).toFixed(1) + ' L' + x2 + ' ' + y2;
    return wire(g, d, cls || 'a-wire a-res');
  }
  // 電流源：圓圈加一個往下的箭頭
  function isrc(g, x, y) {
    var s = el('g', {}, g);
    el('circle', { cx: x, cy: y, r: 13, class: 'a-cell' }, s);
    el('path', { d: 'M' + x + ' ' + (y - 7) + ' V' + (y + 7) + ' M' + (x - 4) + ' ' + (y + 2) + ' L' + x + ' ' + (y + 7) + ' L' + (x + 4) + ' ' + (y + 2), class: 'a-arrow' }, s);
    return s;
  }
  // MOS 的電路符號：channel 和 gate 兩根平行線，PMOS 在 gate 前面多一個小圈。
  // 預設直立：drain、source 的端點在 (x, y ∓ 14·s)，gate 從左邊 (x − 26·s, y) 接進來。
  // o.s 放大，o.mx 左右鏡像（gate 從右邊 (x + 26·s, y) 接）；
  // name 預設寫在 gate 的另一側，o.lab = [dx, dy, anchor] 可以指定位置
  function fet(g, x, y, name, pmos, o) {
    o = o || {}; var s = o.s || 1, f = el('g', { class: 'a-fet' + (pmos ? ' is-p' : ' is-n') }, g);
    var sym = el('g', { transform: 'translate(' + x + ' ' + y + ')' + (s !== 1 ? ' scale(' + s + ')' : '') + (o.mx ? ' scale(-1 1)' : '') }, f);
    el('path', { d: 'M0 -14 V-9 H-8 M0 14 V9 H-8', class: 'm-lead' }, sym);
    el('path', { d: 'M-8 -13 V13', class: 'm-chan' }, sym);
    el('path', { d: 'M-14 -11 V11', class: 'm-gate' }, sym);
    if (pmos) { el('circle', { cx: -18.5, cy: 0, r: 3.5, class: 'a-bubble' }, sym); el('path', { d: 'M-22 0 H-26', class: 'm-lead' }, sym); }
    else el('path', { d: 'M-14 0 H-26', class: 'm-lead' }, sym);
    if (name) {
      if (o.lab) T(f, x + o.lab[0], y + o.lab[1], name, 'a-fname', o.lab[2]);
      else if (o.mx) T(f, x - 6 * s, y + 4, name, 'a-fname', 'end');
      else T(f, x + 6 * s, y + 4, name, 'a-fname');
    }
    return f;
  }
  function defsOf(g) {
    // 只找 svg 底下第一層的 defs：場景自己的 defs 會跟著場景被藏起來（visibility: hidden），clip 也會跟著失效
    var s = g.ownerSVGElement || g, d = s.querySelector(':scope > defs');
    if (!d) d = s.insertBefore(document.createElementNS(NS, 'defs'), s.firstChild);
    return d;
  }
  function clip(g, x, y, w, h) {
    var id = 'at' + Math.random().toString(36).slice(2, 8), cp = el('clipPath', { id: id }, defsOf(g));
    return { url: 'url(#' + id + ')', rect: el('rect', { x: x, y: y, width: w, height: h }, cp) };
  }
  // 對數頻率軸：fx 把頻率換成 x，lpath 沿著對數頻率取樣畫出 fn(f)
  function logx(f0, f1, x0, w) { var a = Math.log10(f0), b = Math.log10(f1); return function (f) { return x0 + w * (Math.log10(f) - a) / (b - a); }; }
  function lpath(fn, f0, f1, fx, fy, n) {
    n = n || 140; var a = Math.log10(f0), b = Math.log10(f1), d = '';
    for (var i = 0; i <= n; i++) { var f = Math.pow(10, a + (b - a) * i / n); d += (i ? ' L' : 'M') + fx(f).toFixed(1) + ' ' + fy(fn(f)).toFixed(1); }
    return d;
  }
  function db10(x) { return 10 * Math.log10(1 + x * x); }

  /* ---------- 1. MOS：I_D–V_DS 曲線，saturation 的偏壓點，g_m 和 r_o ---------- */
  function mos(g) {
    var X0 = 50, Y0 = 330, W = 330, H = 290, OV = [0.2, 0.31, 0.42], LAM = 0.3;
    var IMAX = OV[2] * OV[2] / 2 * (1 + LAM * (1 - OV[2]));
    function iv(a) { return function (v) { var i = v < a ? a * v - v * v / 2 : a * a / 2 * (1 + LAM * (v - a)); return 0.9 * i / IMAX; }; }
    var ax = axes(g, X0, Y0, W, H, [['V', ''], ['DS', 'sub']], [['I', ''], ['D', 'sub']]);
    var cs = OV.map(function (a, i) { return wire(g, curve(iv(a), X0, W, Y0, H, 90), 'a-curve' + (i === 1 ? ' is-hot' : '')); });
    var cl = OV.map(function (a, i) { return TS(g, X0 + W + 8, Y0 - H * iv(a)(1) + 4, ['V', ['GS' + (i + 1), 'sub']], 'a-lab' + (i === 1 ? ' k-slow' : ' a-dim')); });
    // triode 和 saturation 的分界：V_DS = V_ov
    var bnd = el('path', { d: curve(function (s) { var v = s * 0.44; return 0.9 * v * v / 2 / IMAX; }, X0, W * 0.44, Y0, H, 30), class: 'a-ref' }, g);
    var reg = el('g', {}, g);
    T(reg, X0 + 10, Y0 - H + 4, 'triode', 'a-lab a-dim');
    T(reg, X0 + W, Y0 - H + 4, 'saturation', 'a-lab', 'end');
    TS(reg, X0 + W * 0.44 - 8, Y0 - H * 0.86, ['V', ['DS', 'sub'], ' = V', ['ov', 'sub']], 'a-tiny', 'end');
    // 偏壓點：中間那條在 saturation 的一點
    var vb = 0.66, xb = X0 + W * vb, ym = Y0 - H * iv(OV[1])(vb), yu = Y0 - H * iv(OV[2])(vb);
    var bias = el('circle', { cx: xb, cy: ym, r: 6, class: 'k-dot is-slow' }, g);
    var gmA = el('g', {}, g);
    el('path', { d: 'M' + xb + ' ' + (ym - 9) + ' V' + (yu + 7) + ' M' + (xb - 4) + ' ' + (yu + 13) + ' L' + xb + ' ' + (yu + 6) + ' L' + (xb + 4) + ' ' + (yu + 13), class: 'a-arrow is-hot' }, gmA);
    TS(gmA, xb + 10, (ym + yu) / 2 - 4, ['ΔI', ['D', 'sub'], ' = g', ['m', 'sub'], ' · ΔV', ['GS', 'sub']], 'a-lab k-slow');
    T(gmA, xb + 10, (ym + yu) / 2 + 14, 'gate 多轉一點，電流多多少', 'a-tiny');
    // 1/r_o 的斜率三角形：畫在曲線下方 14px，免得跟曲線疊在一起
    var roT = el('g', {}, g), OF = 14, ya = Y0 - H * iv(OV[1])(0.76) + OF, yz = Y0 - H * iv(OV[1])(0.98) + OF;
    el('path', { d: 'M' + (X0 + W * 0.76) + ' ' + ya + ' L' + (X0 + W * 0.98) + ' ' + yz + ' V' + ya + ' Z', class: 'a-ref-w' }, roT);
    TS(roT, X0 + W * 0.87, ya + 16, ['斜率 1/r', ['o', 'sub']], 'a-tiny', 'middle');
    // 右邊：小訊號模型
    var md = el('g', {}, g), mw = [];
    T(md, 425, 22, '小訊號模型', 'a-lab a-dim');
    dot(md, 540, 44); T(md, 552, 48, 'D', 'f-name');
    mw.push(wire(md, 'M540 44 V70 M505 70 H575 M505 70 V96 M505 124 V200 M505 200 H575 M540 200 V230', 'a-wire'));
    mw.push(res(md, 575, 70, 575, 200));
    isrc(md, 505, 110);
    dot(md, 540, 230); T(md, 552, 234, 'S', 'f-name');
    el('circle', { cx: 425, cy: 110, r: 3.2, class: 'a-bubble' }, md); T(md, 417, 114, 'G', 'f-name', 'end');
    TS(md, 425, 134, ['i', ['G', 'sub'], ' = 0'], 'a-tiny', 'middle');
    TS(md, 489, 114, ['g', ['m', 'sub'], 'v', ['gs', 'sub']], 'a-lab k-slow', 'end');
    TS(md, 584, 140, ['r', ['o', 'sub']], 'a-lab');
    var fm = [
      TS(g, 425, 282, ['g', ['m', 'sub'], ' = 2I', ['D', 'sub'], ' / V', ['ov', 'sub']], 'a-lab'),
      TS(g, 425, 306, ['r', ['o', 'sub'], ' ≈ 1 / λI', ['D', 'sub']], 'a-lab'),
      TS(g, 425, 334, ['g', ['m', 'sub'], 'r', ['o', 'sub'], ' = 2 / λV', ['ov', 'sub']], 'c-sub k-slow')
    ];
    fm.push(T(g, 425, 354, 'intrinsic gain：一顆最多放大幾倍', 'a-tiny'));
    return { set: function (t) {
      draw(ax.axis, seg(t, 0, 0.12)); show(ax.lab, seg(t, 0.06, 0.16));
      cs.forEach(function (c, i) { draw(c, seg(t, 0.1 + i * 0.09, 0.3 + i * 0.09)); show(cl[i], seg(t, 0.28 + i * 0.09, 0.36 + i * 0.09)); });
      show(bnd, seg(t, 0.44, 0.52)); show(reg, seg(t, 0.48, 0.56));
      show(bias, seg(t, 0.55, 0.61)); show(gmA, seg(t, 0.6, 0.7)); show(roT, seg(t, 0.66, 0.74));
      show(md, seg(t, 0.7, 0.8), 6); mw.forEach(function (w) { draw(w, seg(t, 0.72, 0.86)); });
      fm.forEach(function (f, i) { show(f, seg(t, 0.82 + i * 0.04, 0.9 + i * 0.04)); });
    } };
  }

  /* ---------- 2. HSPICE：square law 算的電流差 10 倍，用 .op 的參數算增益卻準 ---------- */
  function spice(g) {
    el('rect', { x: 0, y: 0, width: 580, height: 372, rx: 10, class: 'win' }, g);
    el('path', { d: 'M0 36 H580', class: 'win-bar' }, g);
    T(g, 20, 23, 'aic_hw1.lis · Part 2 · CG + 60 kΩ', 'a-lab'); T(g, 560, 23, 'TT · 25 °C', 'a-lab a-dim', 'end');
    var C1 = 360, C2 = 470, C3 = 556, items = [];
    var hd = el('g', {}, g);
    T(hd, C1, 62, '手算', 'a-tiny', 'end'); T(hd, C2, 62, 'HSPICE', 'a-tiny', 'end'); T(hd, C3, 62, '差', 'a-tiny', 'end');
    el('path', { d: 'M20 74 H560', class: 'win-bar' }, hd);
    items.push({ g: hd });
    function note(y, parts, cls) { var r = el('g', {}, g); TS(r, 20, y, parts, cls); items.push({ g: r }); }
    function row(y, name, a, b, d, cls) {
      var r = el('g', {}, g);
      TS(r, 20, y, name, 'c-sub'); T(r, C1, y, a, 'a-lab', 'end'); T(r, C2, y, b, 'a-lab', 'end');
      items.push({ g: r, d: T(r, C3, y, d, 'a-lab ' + cls, 'end') });
    }
    note(104, ['用 square law 算 · V', ['ov', 'sub'], ' = 17.5 mV'], 'a-lab k-slow');
    row(138, ['I', ['D', 'sub']], '1.94 µA', '19.13 µA', '×9.9', 'k-slow');
    row(172, ['g', ['m', 'sub'], ' / I', ['D', 'sub']], '114 V⁻¹', '20 V⁻¹', '×5.6', 'k-slow');
    note(198, ['MOS 的 g', ['m', 'sub'], '/I', ['D', 'sub'], ' 上限約 25–30 V⁻¹：V', ['ov', 'sub'], ' 這麼小時，電晶體其實在 moderate inversion'], 'a-tiny');
    var sep = el('path', { d: 'M20 220 H560', class: 'win-bar' }, g);
    note(250, ['用 .op 讀出的 g', ['m', 'sub'], ' = 389.8 µS、r', ['o', 'sub'], ' = 193 kΩ 算'], 'a-lab a-coolt');
    row(286, ['A', ['v', 'sub'], ' = g', ['m', 'sub'], '(r', ['o', 'sub'], ' ∥ 60 kΩ)'], '17.84', '18.07', '1.3%', 'f-ok');
    note(344, ['電流很難算準，增益卻準：g', ['m', 'sub'], '、r', ['o', 'sub'], ' 是模擬器在真正的偏壓點上算出來的'], 'a-tiny');
    return { set: function (t) {
      items.forEach(function (it, i) { var a = 0.04 + i * 0.11; show(it.g, seg(t, a, a + 0.08), 6); if (it.d) it.d.style.opacity = seg(t, a + 0.08, a + 0.14); });
      sep.style.opacity = seg(t, 0.46, 0.52);
    } };
  }

  /* ---------- 3. Common source：PMOS 電流源負載，轉移曲線在 0.4 V 幾乎垂直 ---------- */
  function cs(g) {
    var sch = el('g', {}, g), ws = [];
    T(sch, 110, 12, 'VDD', 'a-lab a-dim', 'middle');
    ws.push(wire(sch, 'M70 20 H150', 'a-wire a-vddw'));
    ws.push(wire(sch, 'M110 20 V76 M110 104 V236 M110 264 V296', 'a-wire'));
    ws.push(wire(sch, 'M110 170 H200', 'a-wire'));
    ws.push(wire(sch, 'M12 90 H84 M12 250 H84', 'a-wire a-ctl'));
    ground(sch, 110, 296);
    var P = fet(sch, 110, 90, 'M1p', true), N = fet(sch, 110, 250, 'M1n', false);
    T(sch, 118, 108, '79.6 / 3', 'a-tiny'); T(sch, 118, 268, '10 / 3', 'a-tiny');
    TS(sch, 12, 80, ['V', ['b', 'sub'], ' = 1.3 V'], 'a-lab'); TS(sch, 12, 240, ['V', ['in', 'sub'], ' = 0.4 V'], 'a-lab');
    dot(sch, 110, 170); TS(sch, 200, 160, ['V', ['out', 'sub']], 'a-lab', 'end');
    T(sch, 118, 140, '電流源負載', 'a-tiny');
    // 轉移曲線：斜率 −131、V_in = 0.4 V 時輸出 0.803 V 的 logistic（示意）
    var X0 = 252, Y0 = 296, W = 176, H = 266, VW = 0.00339, VC = 0.4 - VW * Math.log(1.25);
    function vout(v) { return 1.8 / (1 + Math.exp((v - VC) / VW)); }
    var ax = axes(g, X0, Y0, W, H, [['V', ''], ['in', 'sub']], [['V', ''], ['out', 'sub']]);
    var pts = [], d = '', i;
    for (i = 0; i <= 60; i++) pts.push(i / 60 * 1.8);
    for (i = 0; i <= 80; i++) pts.push(0.375 + i / 80 * 0.05);
    pts.sort(function (a, b) { return a - b; });
    pts.forEach(function (v, k) { d += (k ? ' L' : 'M') + (X0 + W * v / 1.8).toFixed(2) + ' ' + (Y0 - H * vout(v) / 1.8).toFixed(2); });
    var tc = wire(g, d, 'a-curve is-hot');
    var xb = X0 + W * 0.4 / 1.8, yb = Y0 - H * 0.803 / 1.8;
    var tk = el('g', {}, g);
    el('path', { d: 'M' + xb + ' ' + Y0 + ' V' + (Y0 + 5), class: 'a-axis' }, tk); T(tk, xb, Y0 + 18, '0.4', 'a-tiny', 'middle');
    T(tk, X0 + W, Y0 - H + 12, '1.8 V', 'a-tiny', 'end');
    var bias = el('g', {}, g);
    el('circle', { cx: xb, cy: yb, r: 5, class: 'k-dot is-slow' }, bias);
    T(bias, xb + 12, yb + 4, '偏壓點 0.803 V', 'a-tiny');
    // 放大鏡：V_in ± 12 mV 那一段
    var IX = 466, IY = 30, IW = 134, IH = 176, ix0 = IX + 8, iw = IW - 16, iy0 = IY + IH - 26, ih = IH - 52, V0 = 0.388, V1 = 0.412;
    var mag = el('g', {}, g);
    el('rect', { x: xb - 5, y: Y0 - H, width: 10, height: H, class: 'r-mag' }, mag);
    el('path', { d: 'M' + (xb + 5) + ' ' + (Y0 - H) + ' L' + IX + ' ' + IY + ' M' + (xb + 5) + ' ' + Y0 + ' L' + IX + ' ' + (IY + IH), class: 'a-ref' }, mag);
    var ins = el('g', {}, g);
    el('rect', { x: IX, y: IY, width: IW, height: IH, rx: 6, class: 'r-inset' }, ins);
    TS(ins, IX + 8, IY + 16, ['V', ['in', 'sub'], ' 0.4 V ± 12 mV'], 'a-tiny');
    var id = '';
    for (i = 0; i <= 80; i++) { var v = V0 + (V1 - V0) * i / 80; id += (i ? ' L' : 'M') + (ix0 + iw * i / 80).toFixed(1) + ' ' + (iy0 - ih * vout(v) / 1.8).toFixed(1); }
    var icur = wire(ins, id, 'a-curve is-hot');
    var bx = ix0 + iw * (0.4 - V0) / (V1 - V0), by = iy0 - ih * 0.803 / 1.8, sl = 131 * (ih / 1.8) / (iw / (V1 - V0));
    var tan = el('path', { d: 'M' + (bx - 18) + ' ' + (by - 18 * sl) + ' L' + (bx + 18) + ' ' + (by + 18 * sl), class: 'a-tan' }, ins);
    el('circle', { cx: bx, cy: by, r: 3.5, class: 'k-dot is-slow' }, ins);
    var slT = T(ins, IX + IW - 8, IY + IH - 9, '斜率 −131', 'a-lab k-slow', 'end');
    var fm = el('g', {}, g);
    TS(fm, X0, 344, ['A', ['v', 'sub'], ' = −g', ['m', 'sub'], '(r', ['on', 'sub'], ' ∥ r', ['op', 'sub'], ')'], 'c-big');
    T(fm, X0, 370, '= 59 µS × (16.89 MΩ ∥ 2.56 MΩ) ≈ −131.6', 'a-lab');
    T(fm, X0, 392, 'HSPICE .tf：−131.5', 'a-lab k-slow');
    return { set: function (t) {
      show(sch, seg(t, 0, 0.1)); ws.forEach(function (w, i) { draw(w, seg(t, 0.02 + i * 0.04, 0.16 + i * 0.04)); });
      show(P, seg(t, 0.06, 0.18), 6); show(N, seg(t, 0.1, 0.22), 6);
      draw(ax.axis, seg(t, 0.24, 0.34)); show(ax.lab, seg(t, 0.28, 0.36)); show(tk, seg(t, 0.3, 0.38));
      draw(tc, seg(t, 0.34, 0.56)); show(bias, seg(t, 0.54, 0.62));
      show(mag, seg(t, 0.6, 0.68)); show(ins, seg(t, 0.62, 0.7)); draw(icur, seg(t, 0.64, 0.78));
      tan.style.opacity = seg(t, 0.74, 0.8); slT.style.opacity = seg(t, 0.76, 0.82);
      [0, 1, 2].forEach(function (i) { show(fm.children[i], seg(t, 0.8 + i * 0.05, 0.88 + i * 0.05)); });
    } };
  }

  /* ---------- 4. 三種單級放大器：看進 gate、source、drain ---------- */
  function ports(g) {
    var S = 1.4, FY = 160, yd = FY - 14 * S, ys = FY + 14 * S, cols = [];
    var K = [
      { kind: 'cs', cx: 100, name: 'Common source',
        gain: ['A', ['v', 'sub'], ' = −g', ['m', 'sub'], '(R', ['D', 'sub'], ' ∥ r', ['o', 'sub'], ')'],
        z: ['R', ['in', 'sub'], ' = ∞ · R', ['out', 'sub'], ' = R', ['D', 'sub'], ' ∥ r', ['o', 'sub']], hw: 'HW1：增益 −131.5' },
      { kind: 'cg', cx: 300, name: 'Common gate',
        gain: ['A', ['v', 'sub'], ' = g', ['m', 'sub'], '(R', ['D', 'sub'], ' ∥ r', ['o', 'sub'], ')'],
        z: ['R', ['in', 'sub'], ' ≈ 1/g', ['m', 'sub'], ' · R', ['out', 'sub'], ' = R', ['D', 'sub'], ' ∥ r', ['o', 'sub']], hw: 'HW1：輸入阻抗 3.19 kΩ' },
      { kind: 'cd', cx: 500, name: 'Source follower',
        gain: ['A', ['v', 'sub'], ' ≈ 1'],
        z: ['R', ['in', 'sub'], ' = ∞ · R', ['out', 'sub'], ' ≈ 1/g', ['m', 'sub']], hw: 'HW1（PMOS）：0.954、4.28 kΩ' }
    ];
    K.forEach(function (k) {
      var cx = k.cx, c = el('g', {}, g), ws = [], zs = el('g', {}, g), tx = el('g', {}, g);
      T(c, cx, 32, 'VDD', 'a-lab a-dim', 'middle');
      ws.push(wire(c, 'M' + (cx - 28) + ' 40 H' + (cx + 28), 'a-wire a-vddw'));
      if (k.kind !== 'cd') {
        ws.push(res(c, cx, 40, cx, 108));
        ws.push(wire(c, 'M' + cx + ' 108 V' + yd + ' M' + cx + ' 120 H' + (cx + 62), 'a-wire'));
        dot(c, cx, 120); T(c, cx + 66, 124, 'out', 'a-lab');
        TS(c, cx - 10, 80, ['R', ['D', 'sub']], 'a-tiny', 'end');
        TS(zs, cx + 8, yd + 10, ['r', ['o', 'sub']], 'z-lab');
      } else {
        ws.push(wire(c, 'M' + cx + ' 40 V' + yd, 'a-wire'));
      }
      if (k.kind === 'cg') {
        ws.push(wire(c, 'M' + (cx - 84) + ' ' + FY + ' H' + (cx - 26 * S), 'a-wire a-fix'));
        TS(c, cx - 84, FY - 8, ['V', ['b', 'sub'], '（固定）'], 'a-tiny');
        ws.push(wire(c, 'M' + cx + ' ' + ys + ' V204 H' + (cx - 84), 'a-wire a-ctl'));
        T(c, cx - 84, 196, 'in', 'a-lab');
        TS(zs, cx + 8, 222, ['≈ 1/g', ['m', 'sub']], 'z-lab');
      } else {
        ws.push(wire(c, 'M' + (cx - 84) + ' ' + FY + ' H' + (cx - 26 * S), 'a-wire a-ctl'));
        T(c, cx - 84, FY - 8, 'in', 'a-lab');
        T(zs, cx - 58, FY + 24, '∞', 'z-lab', 'middle');
      }
      if (k.kind === 'cs') { ws.push(wire(c, 'M' + cx + ' ' + ys + ' V214', 'a-wire')); ground(c, cx, 214); }
      if (k.kind === 'cg') dot(c, cx, 204);
      if (k.kind === 'cd') {
        ws.push(wire(c, 'M' + cx + ' ' + ys + ' V204 M' + cx + ' 204 H' + (cx + 62), 'a-wire'));
        ws.push(res(c, cx, 204, cx, 262)); ground(c, cx, 262);
        dot(c, cx, 204); T(c, cx + 66, 208, 'out', 'a-lab');
        TS(c, cx - 10, 240, ['R', ['S', 'sub']], 'a-tiny', 'end');
        TS(zs, cx + 8, 196, ['≈ 1/g', ['m', 'sub']], 'z-lab');
      }
      var f = fet(c, cx, FY, '', false, { s: S });
      T(tx, cx, 304, k.name, 'c-sub', 'middle');
      TS(tx, cx, 328, k.gain, 'a-lab', 'middle');
      TS(tx, cx, 348, k.z, 'a-tiny', 'middle');
      var hw = T(g, cx, 374, k.hw, 'a-lab k-slow', 'middle');
      cols.push({ c: c, ws: ws, f: f, zs: zs, tx: tx, hw: hw });
    });
    return { set: function (t) {
      cols.forEach(function (o, i) {
        var a = i * 0.22;
        show(o.c, seg(t, 0.03 + a, 0.12 + a), 8); o.ws.forEach(function (w) { draw(w, seg(t, 0.05 + a, 0.2 + a)); });
        show(o.f, seg(t, 0.08 + a, 0.16 + a)); show(o.zs, seg(t, 0.16 + a, 0.24 + a)); show(o.tx, seg(t, 0.2 + a, 0.28 + a), 6);
        show(o.hw, seg(t, 0.74 + i * 0.06, 0.82 + i * 0.06));
      });
    } };
  }

  /* ---------- 5. 頻率響應：節點的 R × C 是一個 pole（HW2 差動對的輸出） ---------- */
  function pole(g) {
    var sch = el('g', {}, g), ws = [];
    T(sch, 0, 70, '差動對的輸出節點', 'a-tiny');
    ws.push(wire(sch, 'M0 110 H150', 'a-wire'));
    dot(sch, 30, 110); TS(sch, 30, 100, ['V', ['X', 'sub']], 'f-name', 'middle');
    ws.push(res(sch, 70, 110, 70, 200)); ground(sch, 70, 200);
    ws.push(wire(sch, 'M150 110 V151 M136 151 H164 M136 159 H164 M150 159 V200', 'a-wire')); ground(sch, 150, 200);
    dot(sch, 70, 110); dot(sch, 150, 110);
    T(sch, 60, 154, '206 kΩ', 'a-lab', 'end'); TS(sch, 60, 170, ['R', ['D', 'sub'], ' ∥ r', ['o', 'sub']], 'a-tiny', 'end');
    T(sch, 172, 159, '10 fF', 'a-lab');
    var par = el('g', {}, g);
    el('path', { d: 'M150 110 H230 M230 110 V151 M216 151 H244 M216 159 H244 M230 159 V200', class: 'a-wire a-par' }, par); ground(par, 230, 200);
    dot(par, 150, 110);
    T(par, 252, 154, '4 fF', 'a-lab k-slow'); T(par, 252, 170, '寄生', 'a-tiny');
    var fm = el('g', {}, g);
    TS(fm, 0, 262, ['f', ['p', 'sub'], ' = 1 / 2πRC'], 'c-big');
    var fm2 = T(g, 0, 290, '206 kΩ × 14.1 fF → 55.4 MHz', 'a-lab');
    // Bode：1 MHz – 1 GHz、−15 – 20 dB
    var X0 = 300, Y0 = 290, W = 290, H = 240, F0 = 1e6, F1 = 1e9, D0 = -15, D1 = 20;
    var fx = logx(F0, F1, X0, W), fy = function (db) { return Y0 - H * (db - D0) / (D1 - D0); };
    var ax = axes(g, X0, Y0, W, H, null, ['dB']);
    var tk = el('g', {}, g);
    [[1e6, '1 MHz'], [1e7, '10 MHz'], [1e8, '100 MHz'], [1e9, '1 GHz']].forEach(function (f) { el('path', { d: 'M' + fx(f[0]) + ' ' + Y0 + ' V' + (Y0 + 5), class: 'a-axis' }, tk); T(tk, fx(f[0]), Y0 + 18, f[1], 'a-tiny', 'middle'); });
    el('path', { d: 'M' + X0 + ' ' + fy(0) + ' H' + (X0 + W), class: 'a-ref' }, tk); T(tk, X0 - 6, fy(0) + 4, '0', 'a-tiny', 'end');
    T(tk, X0 - 6, fy(14.13) + 4, '14.1', 'a-tiny', 'end');
    function H1(fp) { return function (f) { return 14.13 - db10(f / fp); }; }
    var ghost = wire(g, lpath(H1(77.3e6), F0, F1, fx, fy), 'a-curve is-ghost');
    var main = wire(g, lpath(H1(57.6e6), F0, F1, fx, fy), 'a-curve is-hot');
    var lg = el('g', {}, g);
    T(lg, 600, 18, 'HSPICE：−3 dB 在 57.6 MHz', 'a-lab k-slow', 'end');
    T(lg, 600, 38, '只算外掛的 10 fF：77.3 MHz，差 34%', 'a-tiny', 'end');
    var mk = el('g', {}, g);
    el('circle', { cx: fx(57.6e6), cy: fy(11.13), r: 4.5, class: 'k-dot is-slow' }, mk);
    el('path', { d: 'M' + fx(57.6e6) + ' ' + (fy(11.13) + 6) + ' V' + Y0, class: 'a-ref is-hot' }, mk);
    var gm = el('g', {}, g);
    el('circle', { cx: fx(77.3e6), cy: fy(11.13), r: 3.5, class: 'a-dot' }, gm);
    var hc = el('g', {}, g);
    T(hc, 600, 58, '手算 206 kΩ × 14.1 fF：55.4 MHz，差 3.7%', 'a-tiny', 'end');
    var un = el('g', {}, g);
    el('circle', { cx: fx(303e6), cy: fy(0), r: 3.5, class: 'a-dot' }, un);
    T(un, fx(303e6) - 8, fy(0) + 16, '303 MHz', 'a-tiny', 'end');
    T(un, fx(5.5e8) + 4, fy(-11), '−20 dB/dec', 'a-tiny', 'end');
    return { set: function (t) {
      show(sch, seg(t, 0, 0.08)); ws.forEach(function (w, i) { draw(w, seg(t, 0.02 + i * 0.05, 0.16 + i * 0.05)); });
      show(fm, seg(t, 0.18, 0.26));
      draw(ax.axis, seg(t, 0.26, 0.36)); show(ax.lab, seg(t, 0.3, 0.38)); show(tk, seg(t, 0.3, 0.38));
      draw(ghost, seg(t, 0.36, 0.52)); show(gm, seg(t, 0.5, 0.56)); show(lg.children[1], seg(t, 0.5, 0.56));
      show(par, seg(t, 0.56, 0.64), -6); show(fm2, seg(t, 0.6, 0.66));
      draw(main, seg(t, 0.62, 0.8)); show(mk, seg(t, 0.76, 0.84)); show(lg.children[0], seg(t, 0.76, 0.84));
      show(hc, seg(t, 0.84, 0.9)); show(un, seg(t, 0.88, 0.96));
    } };
  }

  /* ---------- 6. 電流鏡：HW4 的偏壓，三個 corner 自動跟著 V_th 走 ---------- */
  function mirror(g) {
    var sch = el('g', {}, g), ws = [], parts = [];
    T(sch, 50, 18, 'VDD', 'a-lab a-dim', 'middle');
    ws.push(wire(sch, 'M14 26 H86', 'a-wire a-vddw'));
    var src = isrc(sch, 50, 80); parts.push(src);
    ws.push(wire(sch, 'M50 26 V67 M50 93 V226 M50 254 V272', 'a-wire'));
    ground(sch, 50, 272);
    ws.push(wire(sch, 'M50 196 H90 V240', 'a-wire'));
    parts.push(fet(sch, 50, 240, 'M_mir', false, { mx: true, lab: [-8, 4, 'end'] }));
    ws.push(wire(sch, 'M76 240 H134 M110 240 V300 H200 V240 H224', 'a-wire a-bias'));
    parts.push(fet(sch, 160, 240, 'M0', false), fet(sch, 250, 240, 'M5', false));
    ws.push(wire(sch, 'M160 254 V272 M250 254 V272 M160 226 V132 M250 226 V132', 'a-wire'));
    ground(sch, 160, 272); ground(sch, 250, 272);
    dot(sch, 50, 196); dot(sch, 90, 240); dot(sch, 110, 240);
    var lab = el('g', {}, g);
    TS(lab, 68, 84, ['I', ['ref', 'sub'], ' = 0.91 µA'], 'a-lab');
    T(lab, 42, 258, '0.5 / 1', 'a-tiny', 'end'); T(lab, 166, 258, '2 / 1', 'a-tiny'); T(lab, 256, 258, '6 / 1', 'a-tiny');
    TS(lab, 155, 318, ['V', ['bias', 'sub']], 'a-lab k-slow', 'middle');
    T(lab, 160, 122, '↑ 差動對的 tail', 'a-tiny', 'middle'); T(lab, 250, 122, '↑ 第二級', 'a-tiny', 'middle');
    // 右邊：三個 corner 的 V_bias
    var X0 = 340, Y0 = 300, W = 260, H = 230;
    function vy(mv) { return Y0 - H * (mv - 440) / 160; }
    var axl = wire(g, 'M' + X0 + ' ' + (Y0 - H) + ' V' + Y0 + ' H' + (X0 + W), 'a-axis');
    var tk = el('g', {}, g);
    TS(tk, X0, Y0 - H - 12, ['V', ['bias', 'sub'], '（mV）'], 'a-lab a-dim');
    [450, 500, 550, 600].forEach(function (v) { T(tk, X0 - 6, vy(v) + 4, String(v), 'a-tiny', 'end'); });
    var C = [['SS', 390, 585.7], ['TT', 470, 500.4], ['FF', 550, 455.0]];
    C.forEach(function (c) { T(tk, c[1], Y0 + 20, c[0], 'k-name', 'middle'); });
    var fix = el('g', {}, g);
    el('path', { d: 'M' + X0 + ' ' + vy(500) + ' H' + (X0 + W), class: 'a-ref' }, fix);
    T(fix, X0 + 6, vy(500) - 8, '固定電壓源：500', 'a-tiny');
    var line = wire(g, 'M' + C.map(function (c) { return c[1] + ' ' + vy(c[2]); }).join(' L'), 'a-curve is-hot');
    var pts = C.map(function (c) {
      var p = el('g', {}, g);
      el('circle', { cx: c[1], cy: vy(c[2]), r: 6.5, class: 'k-dot is-slow' }, p);
      T(p, c[1] + 12, vy(c[2]) - 8, c[2].toFixed(1), 'a-lab k-slow');
      return p;
    });
    var nt = el('g', {}, g);
    TS(nt, 432, vy(585.7) + 28, ['V', ['th', 'sub'], ' 高，偏壓跟著升'], 'a-tiny');
    TS(nt, 538, vy(455) + 4, ['V', ['th', 'sub'], ' 低，偏壓跟著降'], 'a-tiny', 'end');
    return { set: function (t) {
      show(sch, seg(t, 0, 0.08)); ws.forEach(function (w, i) { draw(w, seg(t, 0.02 + i * 0.05, 0.16 + i * 0.05)); });
      parts.forEach(function (p, i) { show(p, seg(t, 0.06 + i * 0.06, 0.16 + i * 0.06), 6); });
      show(lab, seg(t, 0.28, 0.36));
      draw(axl, seg(t, 0.36, 0.46)); show(tk, seg(t, 0.4, 0.48)); show(fix, seg(t, 0.46, 0.54));
      pts.forEach(function (p, i) { show(p, seg(t, 0.54 + i * 0.07, 0.62 + i * 0.07), 8); });
      draw(line, seg(t, 0.6, 0.76)); show(nt, seg(t, 0.8, 0.9));
    } };
  }

  /* ---------- 7. Cascode：輸出阻抗放大 g_m r_o 倍，代價是 headroom ---------- */
  function cascode(g) {
    var sch = el('g', {}, g), ws = [];
    T(sch, 140, 18, 'VDD', 'a-lab a-dim', 'middle');
    ws.push(wire(sch, 'M104 26 H176', 'a-wire a-vddw'));
    var ld = isrc(sch, 140, 66);
    ws.push(wire(sch, 'M140 26 V53 M140 79 V176 M140 204 V266 M140 294 V316 M140 118 H222', 'a-wire'));
    ground(sch, 140, 316); dot(sch, 140, 118);
    ws.push(wire(sch, 'M40 190 H114', 'a-wire a-fix')); ws.push(wire(sch, 'M40 280 H114', 'a-wire a-ctl'));
    TS(sch, 40, 182, ['V', ['b', 'sub']], 'a-lab'); TS(sch, 40, 272, ['V', ['in', 'sub']], 'a-lab');
    TS(sch, 222, 110, ['V', ['out', 'sub']], 'a-lab', 'end');
    var m1 = el('g', {}, g), m2 = el('g', {}, g);
    fet(m1, 140, 280, '', false); T(m1, 40, 298, 'M1 · CS', 'a-tiny'); TS(m1, 152, 284, ['r', ['o1', 'sub']], 'a-lab');
    fet(m2, 140, 190, '', false); T(m2, 40, 208, 'M2 · CG', 'a-tiny'); TS(m2, 152, 194, ['× g', ['m2', 'sub'], 'r', ['o2', 'sub']], 'a-lab k-slow');
    var ro = TS(g, 150, 152, ['R', ['out', 'sub'], ' ≈ g', ['m2', 'sub'], 'r', ['o2', 'sub'], ' · r', ['o1', 'sub']], 'c-big k-slow');
    var hw0 = TS(g, 0, 356, ['一顆的 g', ['m', 'sub'], 'r', ['o', 'sub'], ' 有幾十到上百：HW0 的 NMOS 在 L = 10 µm 時約 200'], 'a-tiny');
    // 右邊：1.8 V 怎麼分，每顆電晶體至少留 V_ov（示意：0.2 V）
    var BY0 = 320, PX = 150, BW = 76, B = [{ x: 380, n: 1, name: ['CS', '+ 電流源負載'] }, { x: 510, n: 2, name: ['Cascode', '+ cascode 負載'] }];
    var hd = el('g', {}, g);
    el('path', { d: 'M350 ' + (BY0 - 1.8 * PX) + ' H600 M350 ' + BY0 + ' H600', class: 'a-ref' }, hd);
    TS(hd, 350, BY0 - 1.8 * PX - 8, ['V', ['DD', 'sub'], ' = 1.8 V'], 'a-lab a-dim'); T(hd, 350, BY0 + 16, '0 V', 'a-tiny');
    TS(hd, 600, BY0 - 1.8 * PX - 8, ['示意：每顆 V', ['ov', 'sub'], ' 取 0.2 V'], 'a-tiny', 'end');
    var bars = B.map(function (b) {
      var bg = el('g', {}, g), segs = [], top = BY0 - 1.8 * PX, sw = 1.8 - 0.4 * b.n;
      for (var i = 0; i < b.n; i++) {
        [BY0 - (i + 1) * 0.2 * PX, top + i * 0.2 * PX].forEach(function (y, k) {
          var s = el('g', {}, bg);
          el('rect', { x: b.x, y: y, width: BW, height: 0.2 * PX - 2, rx: 2, class: 'h-seg' + (k ? ' is-p' : '') }, s);
          TS(s, b.x + BW / 2, y + 0.1 * PX + 3, ['V', ['ov', 'sub']], 'a-tiny', 'middle');
          segs.push(s);
        });
      }
      var swg = el('g', {}, bg), sy = top + b.n * 0.2 * PX;
      el('rect', { x: b.x, y: sy, width: BW, height: sw * PX - 2, rx: 2, class: 'h-swing' }, swg);
      T(swg, b.x + BW / 2, sy + sw * PX / 2 - 2, '擺幅', 'a-tiny', 'middle');
      T(swg, b.x + BW / 2, sy + sw * PX / 2 + 16, sw.toFixed(1) + ' V', 'c-sub k-slow', 'middle');
      T(bg, b.x + BW / 2, BY0 + 34, b.name[0], 'a-lab', 'middle'); T(bg, b.x + BW / 2, BY0 + 50, b.name[1], 'a-tiny', 'middle');
      return { g: bg, segs: segs, swg: swg };
    });
    return { set: function (t) {
      show(sch, seg(t, 0, 0.08)); ws.forEach(function (w, i) { draw(w, seg(t, 0.02 + i * 0.04, 0.18 + i * 0.04)); });
      show(m1, seg(t, 0.12, 0.22), 6); show(m2, seg(t, 0.26, 0.36), -6); show(ro, seg(t, 0.38, 0.46)); show(hw0, seg(t, 0.44, 0.52));
      show(hd, seg(t, 0.5, 0.56));
      bars.forEach(function (b, j) {
        var a = 0.54 + j * 0.16;
        show(b.g, seg(t, a, a + 0.04));
        b.segs.forEach(function (s, i) { show(s, seg(t, a + i * 0.03, a + 0.05 + i * 0.03)); });
        show(b.swg, seg(t, a + 0.1, a + 0.16));
      });
    } };
  }

  /* ---------- 8. 差動對：兩邊電流的總和固定，ΔV_in 只決定怎麼分 ---------- */
  function diff(g) {
    var sch = el('g', {}, g), ws = [];
    T(sch, 130, 14, 'VDD', 'a-lab a-dim', 'middle');
    ws.push(wire(sch, 'M54 22 H206', 'a-wire a-vddw'));
    ws.push(res(sch, 80, 22, 80, 92)); ws.push(res(sch, 180, 22, 180, 92));
    ws.push(wire(sch, 'M80 92 V136 M180 92 V136 M80 164 V196 M180 164 V196 M80 196 H180 M130 196 V227 M130 253 V280', 'a-wire'));
    ws.push(wire(sch, 'M10 150 H54 M206 150 H250', 'a-wire a-ctl'));
    var tail = isrc(sch, 130, 240); ground(sch, 130, 280);
    var m1 = fet(sch, 80, 150, 'M1', false), m2 = fet(sch, 180, 150, 'M2', false, { mx: true });
    dot(sch, 80, 110); dot(sch, 180, 110); dot(sch, 130, 196);
    TS(sch, 72, 114, ['V', ['o1', 'sub']], 'a-lab', 'end'); TS(sch, 188, 114, ['V', ['o2', 'sub']], 'a-lab');
    TS(sch, 10, 140, ['V', ['in1', 'sub']], 'a-lab'); TS(sch, 250, 140, ['V', ['in2', 'sub']], 'a-lab', 'end');
    TS(sch, 92, 60, ['R', ['D', 'sub']], 'a-tiny'); TS(sch, 168, 60, ['R', ['D', 'sub']], 'a-tiny', 'end');
    T(sch, 138, 190, 'P', 'f-name'); TS(sch, 148, 244, ['I', ['SS', 'sub']], 'a-lab');
    var chips = el('g', {}, g);
    T(chips, 0, 318, '共模 ↑↑：P 跟著動，電流不變', 'a-lab');
    T(chips, 0, 342, '差模 ↑↓：P 不動，電流重新分配', 'a-lab k-slow');
    // 右邊：I_D1、I_D2 對 ΔV_in（square law，橫軸以平衡時的 V_ov 為單位）
    var X0 = 320, Y0 = 290, W = 280, H = 230;
    function yI(x) { var a = Math.abs(x), y = a >= Math.SQRT2 ? 1 : 0.5 * a * Math.sqrt(4 - a * a); return x < 0 ? -y : y; }
    var ax = axes(g, X0, Y0, W, H, null, null);
    var lin = el('rect', { x: X0 + W * (2 - 0.45) / 4, y: Y0 - H, width: W * 0.9 / 4, height: H, class: 'd-lin' }, g);
    var c1 = wire(g, curve(function (s) { return 0.5 * (1 + yI(4 * s - 2)); }, X0, W, Y0, H, 140), 'a-curve is-hot');
    var c2 = wire(g, curve(function (s) { return 0.5 * (1 - yI(4 * s - 2)); }, X0, W, Y0, H, 140), 'a-curve is-cool');
    var cl = el('g', {}, g);
    TS(cl, X0 + W - 4, Y0 - H + 18, ['I', ['D1', 'sub']], 'a-lab k-slow', 'end'); TS(cl, X0 + W - 4, Y0 - 10, ['I', ['D2', 'sub']], 'a-lab a-coolt', 'end');
    var sum = el('g', {}, g);
    el('path', { d: 'M' + X0 + ' ' + (Y0 - H) + ' H' + (X0 + W), class: 'a-ref' }, sum);
    TS(sum, X0 + 4, Y0 - H - 8, ['I', ['D1', 'sub'], ' + I', ['D2', 'sub'], ' = I', ['SS', 'sub'], '，永遠不變'], 'a-tiny');
    el('circle', { cx: X0 + W / 2, cy: Y0 - H / 2, r: 4, class: 'a-dot' }, sum);
    TS(sum, X0 - 6, Y0 - H / 2 + 4, ['I', ['SS', 'sub'], '/2'], 'a-tiny', 'end');
    var mk = el('g', {}, g);
    [-1, 1].forEach(function (sg) {
      var x = X0 + W * (2 + sg * Math.SQRT2) / 4;
      el('path', { d: 'M' + x + ' ' + (Y0 - H) + ' V' + Y0, class: 'a-ref' }, mk);
      TS(mk, x, Y0 + 18, [(sg < 0 ? '−' : '+') + '√2 V', ['ov', 'sub']], 'a-tiny', 'middle');
    });
    T(mk, X0 + W / 2, Y0 + 18, '小訊號區', 'a-tiny k-slow', 'middle');
    TS(mk, X0 + W, Y0 + 38, ['ΔV', ['in', 'sub'], ' = V', ['in1', 'sub'], ' − V', ['in2', 'sub']], 'a-lab a-dim', 'end');
    var cm = el('g', {}, g);
    TS(cm, X0, 356, ['CMRR = 1 + 2g', ['m', 'sub'], 'R', ['SS', 'sub']], 'c-big');
    TS(cm, X0, 380, ['tail 換成 cascode 電流鏡：R', ['SS', 'sub'], ' 從 r', ['o', 'sub'], ' 變成 g', ['m', 'sub'], 'r', ['o', 'sub'], ' · r', ['o', 'sub']], 'a-tiny');
    return { set: function (t) {
      show(sch, seg(t, 0, 0.08)); ws.forEach(function (w, i) { draw(w, seg(t, 0.02 + i * 0.04, 0.16 + i * 0.04)); });
      show(m1, seg(t, 0.08, 0.18), 6); show(m2, seg(t, 0.1, 0.2), 6); show(tail, seg(t, 0.14, 0.24), 6);
      show(chips.children[0], seg(t, 0.26, 0.34)); show(chips.children[1], seg(t, 0.32, 0.4));
      draw(ax.axis, seg(t, 0.38, 0.46));
      draw(c1, seg(t, 0.46, 0.66)); draw(c2, seg(t, 0.48, 0.68)); show(cl, seg(t, 0.62, 0.7));
      show(sum, seg(t, 0.66, 0.74)); show(mk, seg(t, 0.72, 0.8)); lin.style.opacity = seg(t, 0.72, 0.8);
      show(cm, seg(t, 0.82, 0.92));
    } };
  }

  /* ---------- 9. Op amp：open-loop gain 每多 20 dB，增益 10 的放大器誤差小 10 倍 ---------- */
  function gain(g) {
    var sch = el('g', {}, g), ws = [];
    var tri = el('path', { d: 'M60 92 L60 188 L148 140 Z', class: 'a-cell a-op' }, sch);
    T(sch, 66, 121, '+', 'f-name'); T(sch, 66, 169, '−', 'f-name');
    TS(sch, 86, 145, ['A', ['0', 'sub']], 'a-lab');
    ws.push(wire(sch, 'M0 116 H60', 'a-wire a-ctl'));
    ws.push(wire(sch, 'M148 140 H244', 'a-wire'));
    ws.push(res(sch, 196, 140, 196, 218)); ws.push(wire(sch, 'M196 218 V236 M196 228 H30 V164 H60', 'a-wire'));
    ws.push(res(sch, 196, 236, 196, 302)); ground(sch, 196, 302);
    dot(sch, 196, 140); dot(sch, 196, 228);
    TS(sch, 0, 106, ['V', ['in', 'sub']], 'a-lab'); TS(sch, 244, 130, ['V', ['out', 'sub']], 'a-lab', 'end');
    TS(sch, 208, 183, ['R', ['1', 'sub'], ' 90 kΩ'], 'a-lab'); TS(sch, 208, 273, ['R', ['2', 'sub'], ' 10 kΩ'], 'a-lab');
    T(sch, 40, 222, '回授', 'a-tiny');
    var fm = el('g', {}, g);
    TS(fm, 0, 346, ['增益 = 1 + R', ['1', 'sub'], '/R', ['2', 'sub'], ' = 10'], 'c-sub');
    TS(fm, 0, 370, ['A', ['0', 'sub'], ' 有限時，誤差約 (1 + R', ['1', 'sub'], '/R', ['2', 'sub'], ') / A', ['0', 'sub']], 'a-tiny');
    // 右邊：gain error（對數）對 open-loop gain
    var X0 = 344, Y0 = 300, W = 250, H = 250, XS = [X0 + 40, X0 + 125, X0 + 210];
    function ey(p) { return Y0 - H * (Math.log10(p) + 0.301) / 2.301; }
    var ax = axes(g, X0, Y0, W, H, null, null);
    var tk = el('g', {}, g);
    T(tk, X0, Y0 - H - 12, 'gain error', 'a-lab a-dim');
    [[1, '1%'], [10, '10%'], [100, '100%']].forEach(function (v) { T(tk, X0 - 6, ey(v[0]) + 4, v[1], 'a-tiny', 'end'); });
    ['20 dB', '40 dB', '60 dB'].forEach(function (s, i) { T(tk, XS[i], Y0 + 18, s, 'a-tiny', 'middle'); });
    T(tk, X0 + W, Y0 + 36, 'open-loop gain', 'a-lab a-dim', 'end');
    var ref = el('g', {}, g);
    el('path', { d: 'M' + X0 + ' ' + ey(1) + ' H' + (X0 + W), class: 'a-ref is-hot' }, ref);
    var NI = [50, 9.09, 0.99], IN = [52.4, 9.91, 1.09];
    var li = wire(g, 'M' + XS.map(function (x, i) { return x + ' ' + ey(IN[i]); }).join(' L'), 'a-curve is-cool');
    var ln = wire(g, 'M' + XS.map(function (x, i) { return x + ' ' + ey(NI[i]); }).join(' L'), 'a-curve is-hot');
    var pts = XS.map(function (x, i) {
      var p = el('g', {}, g);
      el('circle', { cx: x, cy: ey(IN[i]), r: 4, class: 'k-dot is-cool' }, p);
      el('circle', { cx: x, cy: ey(NI[i]), r: 5.5, class: 'k-dot is-slow' }, p);
      T(p, x + 10, ey(NI[i]) - 8, (NI[i] >= 10 ? NI[i] : NI[i].toFixed(2)) + '%', 'a-lab k-slow');
      return p;
    });
    var lg = el('g', {}, g);
    T(lg, X0 + W, 26, '● 非反相', 'a-tiny k-slow', 'end'); T(lg, X0 + W - 64, 26, '● 反相', 'a-tiny a-coolt', 'end');
    var hw = el('g', {}, g);
    el('circle', { cx: XS[2], cy: ey(0.99), r: 11, class: 'a-ring' }, hw);
    T(hw, XS[2] - 16, ey(0.99) + 24, 'HW4 規格 > 60 dB', 'a-tiny k-slow', 'end');
    return { set: function (t) {
      show(sch, seg(t, 0, 0.08)); show(tri, seg(t, 0, 0.12)); ws.forEach(function (w, i) { draw(w, seg(t, 0.04 + i * 0.04, 0.18 + i * 0.04)); });
      show(fm, seg(t, 0.28, 0.36));
      draw(ax.axis, seg(t, 0.34, 0.44)); show(tk, seg(t, 0.38, 0.46)); show(lg, seg(t, 0.44, 0.5));
      pts.forEach(function (p, i) { show(p, seg(t, 0.46 + i * 0.1, 0.54 + i * 0.1), 6); });
      draw(ln, seg(t, 0.5, 0.72)); draw(li, seg(t, 0.52, 0.74));
      show(ref, seg(t, 0.78, 0.84)); show(hw, seg(t, 0.84, 0.92));
    } };
  }

  /* ---------- 10. 回授：HW3 的 TIA，增益換頻寬 ---------- */
  function fb(g) {
    var top = el('g', {}, g);
    TS(top, 0, 18, ['y / x = A / (1 + AK)'], 'c-big');
    TS(top, 0, 42, ['AK ≫ 1 時 → 1/K，跟 A 無關'], 'a-tiny');
    var ch = el('g', {}, g);
    TS(ch, 600, 14, ['R', ['in', 'sub'], '  50 kΩ → 1.23 kΩ（÷40）'], 'a-lab', 'end');
    TS(ch, 600, 36, ['R', ['out', 'sub'], '  19.6 kΩ → 1.02 kΩ（÷19）'], 'a-lab', 'end');
    var X0 = 50, Y0 = 340, W = 540, H = 270, F0 = 10, F1 = 1e8, D0 = 20, D1 = 130;
    var fx = logx(F0, F1, X0, W), fy = function (db) { return Y0 - H * (db - D0) / (D1 - D0); };
    function open(f) { return 125.2 - db10(f / 162.3) - db10(f / 5.07e6); }
    function closed(f) { var o = open(f), c = 93.5 - db10(f / 3114); return -10 * Math.log10(Math.pow(10, -c / 10) + Math.pow(10, -o / 10)); }
    var ax = axes(g, X0, Y0, W, H, null, null);
    var tk = el('g', {}, g);
    T(tk, X0 - 6, Y0 - H - 8, 'dBΩ', 'a-lab a-dim', 'end');
    T(tk, X0 - 6, fy(125.2) + 4, '125', 'a-tiny', 'end'); T(tk, X0 - 6, fy(93.5) + 4, '93.5', 'a-tiny k-slow', 'end');
    [[10, '10 Hz'], [1e3, '1 kHz'], [1e5, '100 kHz'], [1e7, '10 MHz']].forEach(function (f) { el('path', { d: 'M' + fx(f[0]) + ' ' + Y0 + ' V' + (Y0 + 5), class: 'a-axis' }, tk); T(tk, fx(f[0]), Y0 + 18, f[1], 'a-tiny', 'middle'); });
    var cp = clip(g, X0, Y0 - H - 10, W + 4, H + 10), body = el('g', { 'clip-path': cp.url }, g);
    var co = wire(body, lpath(open, F0, F1, fx, fy, 180), 'a-curve');
    var cc = wire(body, lpath(closed, F0, F1, fx, fy, 180), 'a-curve is-hot');
    var lo = el('g', {}, g), lc = el('g', {}, g);
    T(lo, X0 + 30, fy(125.2) - 10, 'open loop', 'a-lab');
    el('circle', { cx: fx(162.3), cy: fy(122.2), r: 4, class: 'a-dot' }, lo); T(lo, fx(162.3), fy(122.2) + 18, '162 Hz', 'a-tiny', 'middle');
    T(lc, X0 + 30, fy(93.5) - 10, 'closed loop', 'a-lab k-slow');
    el('circle', { cx: fx(3114), cy: fy(90.5), r: 4.5, class: 'k-dot is-slow' }, lc); T(lc, fx(3114), fy(90.5) + 20, '3.1 kHz', 'a-tiny k-slow', 'middle');
    var ar = el('g', {}, g), ax0 = fx(16), hy = fy(62);
    el('path', { d: 'M' + ax0 + ' ' + (fy(125.2) + 6) + ' V' + (fy(93.5) - 6) + ' M' + (ax0 - 4) + ' ' + (fy(93.5) - 12) + ' L' + ax0 + ' ' + (fy(93.5) - 5) + ' L' + (ax0 + 4) + ' ' + (fy(93.5) - 12), class: 'a-arrow is-hot' }, ar);
    T(ar, ax0 + 8, (fy(125.2) + fy(93.5)) / 2 + 8, '增益 ÷38', 'a-tiny k-slow');
    el('path', { d: 'M' + fx(162.3) + ' ' + hy + ' H' + (fx(3114) - 2) + ' M' + (fx(3114) - 8) + ' ' + (hy - 4) + ' L' + (fx(3114) - 1) + ' ' + hy + ' L' + (fx(3114) - 8) + ' ' + (hy + 4), class: 'a-arrow is-hot' }, ar);
    T(ar, (fx(162.3) + fx(3114)) / 2, hy + 18, '頻寬 ×19', 'a-tiny k-slow', 'middle');
    var mg = el('g', {}, g), MF = 7e6;
    el('circle', { cx: fx(MF), cy: fy(open(MF)), r: 10, class: 'a-ring is-dim' }, mg);
    el('path', { d: 'M' + (fx(MF) + 2) + ' ' + (fy(open(MF)) - 11) + ' L' + (X0 + W - 30) + ' 180', class: 'a-ref' }, mg);
    T(mg, X0 + W, 152, '高頻時 loop gain < 1，', 'a-tiny', 'end'); T(mg, X0 + W, 170, '回授不起作用，兩條線重合', 'a-tiny', 'end');
    return { set: function (t) {
      show(top, seg(t, 0, 0.1)); draw(ax.axis, seg(t, 0.08, 0.18)); show(ax.lab, seg(t, 0.12, 0.2)); show(tk, seg(t, 0.12, 0.2));
      draw(co, seg(t, 0.18, 0.4)); show(lo, seg(t, 0.3, 0.38));
      draw(cc, seg(t, 0.4, 0.62)); show(lc, seg(t, 0.52, 0.6));
      show(ar, seg(t, 0.64, 0.74)); show(ch, seg(t, 0.74, 0.84)); show(mg, seg(t, 0.84, 0.94));
    } };
  }

  /* ---------- 11. 穩定度：phase margin 不同時的 step response（兩個 pole 的模型） ---------- */
  function pm(g) {
    var X0 = 50, Y0 = 330, W = 540, H = 240, TM = 12, YM = 1.4;
    function step(r) {
      var wn = Math.sqrt(r), z = 0.5 * Math.sqrt(r);
      return function (t) {
        t *= wn; if (z >= 0.999) return 1 - Math.exp(-t) * (1 + t);
        var wd = Math.sqrt(1 - z * z); return 1 - Math.exp(-z * t) * (Math.cos(wd * t) + z / wd * Math.sin(wd * t));
      };
    }
    var top = el('g', {}, g);
    TS(top, 0, 16, ['PM = 180° + ∠βA(jω', ['GX', 'sub'], ')'], 'c-big');
    TS(top, 0, 40, ['在增益掉到 1 的頻率，相位離 −180° 還剩多少'], 'a-tiny');
    var ax = axes(g, X0, Y0, W, H, ['t'], [['V', ''], ['out', 'sub']]);
    var ref = el('g', {}, g);
    el('path', { d: 'M' + X0 + ' ' + (Y0 - H / YM) + ' H' + (X0 + W), class: 'a-ref' }, ref);
    T(ref, X0 - 6, Y0 - H / YM + 4, '1', 'a-tiny', 'end');
    T(ref, X0 + 6, Y0 + 20, '兩個 pole 的迴路接成 unity-gain buffer，輸入一個 step', 'a-tiny');
    var R = [[1, 'is-hot', 'PM 45° · overshoot 16%', 'k-slow'], [1.732, '', 'PM 60° · overshoot 6%', ''], [4.01, 'is-cool', 'PM 76° · 幾乎沒有 overshoot', 'a-coolt']];
    var cs = R.map(function (r) { return wire(g, curve(function (s) { return step(r[0])(s * TM) / YM; }, X0, W, Y0, H, 200), 'a-curve ' + r[1]); });
    var lb = R.map(function (r, i) { return T(g, X0 + W, 70 + i * 22, r[2], 'a-lab ' + r[3], 'end'); });
    var pk = el('g', {}, g);
    [[1, 1.163], [1.732, 1.064]].forEach(function (r, i) {
      var wn = Math.sqrt(r[0]), z = 0.5 * wn, tp = Math.PI / (wn * Math.sqrt(1 - z * z));
      el('circle', { cx: X0 + W * tp / TM, cy: Y0 - H * r[1] / YM, r: 3.5, class: i ? 'a-dot' : 'k-dot is-slow' }, pk);
    });
    var rule = el('g', {}, g);
    TS(rule, 0, 380, ['第二個 pole 擺多遠：ω', ['p2', 'sub'], '/ω', ['GX', 'sub'], ' = 1 → 45°，1.7 → 60°，3 → 72°。HW4 的規格是 > 45°'], 'a-lab');
    return { set: function (t) {
      show(top, seg(t, 0, 0.1)); draw(ax.axis, seg(t, 0.08, 0.18)); show(ax.lab, seg(t, 0.12, 0.2)); show(ref, seg(t, 0.16, 0.22));
      cs.forEach(function (c, i) { var a = 0.2 + i * 0.2; draw(c, seg(t, a, a + 0.24)); show(lb[i], seg(t, a + 0.12, a + 0.2)); });
      show(pk, seg(t, 0.4, 0.5)); show(rule, seg(t, 0.84, 0.94));
    } };
  }

  /* ---------- 12. HW4 的兩級 op amp：第一級、CMFB、第二級、電流鏡；finale 加上 C_c 和每一塊是哪一站 ---------- */
  function opamp(g) {
    var rails = el('g', {}, g), rw = [];
    T(rails, 20, 32, 'VDD', 'a-tiny');
    rw.push(wire(rails, 'M20 40 H580', 'a-wire a-vddw')); rw.push(wire(rails, 'M20 350 H580', 'a-wire a-gndr'));
    T(rails, 20, 366, 'GND', 'a-tiny');
    function block() { return { g: el('g', {}, g), ws: [], fs: [] }; }
    // 第一級：M1、M2 差動對，M3、M4 PMOS 負載，M0 tail
    var st1 = block();
    st1.ws.push(wire(st1.g, 'M180 40 V86 M280 40 V86 M180 114 V206 M280 114 V206 M180 234 V250 M280 234 V250 M180 250 H280 M230 250 V286 M230 314 V350', 'a-wire'));
    st1.ws.push(wire(st1.g, 'M140 220 H154 M306 220 H340', 'a-wire a-ctl'));
    st1.fs.push(fet(st1.g, 180, 100, 'M3', true, { mx: true }), fet(st1.g, 280, 100, 'M4', true));
    st1.fs.push(fet(st1.g, 180, 220, 'M1', false), fet(st1.g, 280, 220, 'M2', false, { mx: true }), fet(st1.g, 230, 300, 'M0', false));
    dot(st1.g, 230, 250); T(st1.g, 238, 270, 'P', 'a-tiny');
    TS(st1.g, 137, 224, ['V', ['ip', 'sub']], 'a-lab', 'end'); TS(st1.g, 340, 212, ['V', ['in', 'sub']], 'a-lab', 'end');
    TS(st1.g, 172, 182, ['V', ['on1', 'sub']], 'a-tiny', 'end');
    // CMFB：兩顆 R_sen 取輸出的平均，接到 M3、M4 的 gate（V_x）
    var cm = block();
    cm.ws.push(res(cm.g, 180, 164, 230, 164)); cm.ws.push(res(cm.g, 230, 164, 280, 164));
    cm.ws.push(wire(cm.g, 'M206 100 H254 M230 164 V100', 'a-wire a-fb'));
    dot(cm.g, 180, 164); dot(cm.g, 280, 164); dot(cm.g, 230, 164); dot(cm.g, 230, 100);
    TS(cm.g, 205, 154, ['R', ['sen', 'sub']], 'a-tiny', 'middle'); TS(cm.g, 255, 154, ['R', ['sen', 'sub']], 'a-tiny', 'middle');
    TS(cm.g, 230, 92, ['V', ['x', 'sub']], 'a-tiny', 'middle');
    // 第二級：M6 PMOS CS，M5 電流源，C_L
    var st2 = block();
    st2.ws.push(wire(st2.g, 'M280 164 H380 V100 H414', 'a-wire'));
    st2.ws.push(wire(st2.g, 'M440 40 V86 M440 114 V286 M440 314 V350 M440 190 H580 M520 190 V266 M506 266 H534 M506 276 H534 M520 276 V350', 'a-wire'));
    st2.fs.push(fet(st2.g, 440, 100, 'M6', true), fet(st2.g, 440, 300, 'M5', false));
    dot(st2.g, 440, 190); dot(st2.g, 520, 190);
    TS(st2.g, 300, 158, ['V', ['op1', 'sub']], 'a-tiny'); TS(st2.g, 580, 182, ['V', ['out', 'sub']], 'a-lab', 'end');
    TS(st2.g, 540, 275, ['C', ['L', 'sub'], ' 1 pF'], 'a-tiny');
    // 偏壓：I_ref → M_mir → V_bias，接到 M0 和 M5
    var bs = block();
    bs.fs.push(isrc(bs.g, 55, 92));
    bs.ws.push(wire(bs.g, 'M55 40 V79 M55 105 V246 M55 274 V350 M55 222 H94 V260', 'a-wire'));
    bs.ws.push(wire(bs.g, 'M81 260 H120 V300 H204 M120 300 V330 H224 A6 6 0 0 1 236 330 H400 V300 H414', 'a-wire a-bias'));
    bs.fs.push(fet(bs.g, 55, 260, 'M_mir', false, { mx: true, lab: [-8, 4, 'end'] }));
    dot(bs.g, 55, 222); dot(bs.g, 94, 260); dot(bs.g, 120, 300);
    TS(bs.g, 73, 96, ['I', ['ref', 'sub']], 'a-lab'); TS(bs.g, 160, 291, ['V', ['bias', 'sub']], 'a-tiny k-slow', 'middle');
    var BL = [st1, cm, st2, bs];
    var chain = TS(g, 300, 394, ['第一級 84.13 V/V（單邊 42）× 第二級 25.8 = 1087 V/V，60.7 dB'], 'a-lab', 'middle');
    // finale：C_c、每一塊是哪一站、規格
    var cc = el('g', {}, g);
    var ccw = wire(cc, 'M380 164 V190 H396 M396 178 V202 M404 178 V202 M404 190 H440', 'a-wire a-cc');
    dot(cc, 380, 164);
    TS(cc, 418, 224, ['C', ['c', 'sub'], ' 0.315 pF'], 'a-tiny', 'end');
    var fin = el('g', {}, g);
    [[12, 52, 100, 290, '06 電流鏡', 18, 66], [146, 52, 198, 290, '08 差動對', 152, 66], [424, 52, 76, 290, '03 CS', 448, 66]].forEach(function (b) {
      el('rect', { x: b[0], y: b[1], width: b[2], height: b[3], rx: 8, class: 'o-blk' }, fin);
      T(fin, b[5], b[6], b[4], 'o-tag');
    });
    el('rect', { x: 186, y: 146, width: 88, height: 30, rx: 6, class: 'o-blk' }, fin); T(fin, 230, 196, '10 CMFB', 'o-tag', 'middle');
    el('rect', { x: 384, y: 172, width: 32, height: 36, rx: 6, class: 'o-blk' }, fin); T(fin, 418, 240, '13 Miller', 'o-tag', 'end');
    var ttl = el('g', {}, g);
    T(ttl, 20, 12, 'HW4 · two-stage op amp · 0.18 µm · VDD 1.8 V', 'a-lab'); T(ttl, 580, 12, 'TT · 27 °C', 'a-lab a-dim', 'end');
    var spec = T(g, 300, 394, '60.7 dB · 6.2 kHz · phase margin 65.9° · 39.2 µW', 'c-big k-slow', 'middle');
    var PH = [[0.06, 0.32], [0.3, 0.44], [0.44, 0.62], [0.6, 0.78]];
    return { set: function (t, f) {
      f = f || 0;
      show(rails, seg(t, 0, 0.06)); rw.forEach(function (w) { draw(w, seg(t, 0, 0.12)); });
      BL.forEach(function (b, i) {
        var a = PH[i][0], z = PH[i][1], k = seg(t, a, z);
        show(b.g, seg(k, 0, 0.2));
        b.ws.forEach(function (w, j) { draw(w, seg(k, 0.05 + j * 0.1, 0.6 + j * 0.1)); });
        b.fs.forEach(function (fe, j) { show(fe, seg(k, 0.2 + j * 0.12, 0.45 + j * 0.12), 6); });
      });
      show(chain, seg(t, 0.8, 0.9) * (1 - seg(f, 0, 0.3)));
      show(cc, seg(f, 0, 0.2)); draw(ccw, seg(f, 0, 0.35));
      show(fin, seg(f, 0.2, 0.55)); show(ttl, seg(f, 0.1, 0.4)); show(spec, seg(f, 0.45, 0.8));
    } };
  }

  /* ---------- 13. Miller 補償：pole splitting，phase margin 從約 8° 變成 65.9° ---------- */
  function split(g) {
    var X0 = 40, W = 540, F0 = 1e2, F1 = 1e10, Y0 = 236, H = 196, D0 = -20, D1 = 70, A0 = 20 * Math.log10(1087), AY = 300;
    var fx = logx(F0, F1, X0, W), fy = function (db) { return Y0 - H * (db - D0) / (D1 - D0); };
    var BEF = { p1: 130.9e3, u: 19.36e6, p2: 2.65e6, z: 3.17e9 }, AFT = { p1: 6.23e3, u: 6.36e6, p2: 17.6e6, z: 85.8e6 };
    var STR = { p1: ['130.9 kHz', '6.23 kHz'], u: ['19.36 MHz', '6.36 MHz'], p2: ['2.65 MHz', '17.6 MHz'], z: ['3.17 GHz', '85.8 MHz'] };
    function lerpLog(a, b, k) { return Math.pow(10, Math.log10(a) + (Math.log10(b) - Math.log10(a)) * k); }
    function at(k) { var P = {}; Object.keys(BEF).forEach(function (n) { P[n] = lerpLog(BEF[n], AFT[n], k); }); return P; }
    function mag(P) { return function (f) { return A0 - db10(f / P.p1) - db10(f / P.p2) + db10(f / P.z); }; }
    function pmOf(P) { var d = 180 / Math.PI, u = P.u; return 180 - Math.atan(u / P.p1) * d - Math.atan(u / P.p2) * d - Math.atan(u / P.z) * d; }
    function fmt(f) { var u = f >= 1e9 ? [1e9, 'GHz'] : f >= 1e6 ? [1e6, 'MHz'] : [1e3, 'kHz']; return (f / u[0]).toPrecision(3) + ' ' + u[1]; }
    var ax = axes(g, X0, Y0, W, H, null, ['dB']);
    var tk = el('g', {}, g);
    el('path', { d: 'M' + X0 + ' ' + fy(0) + ' H' + (X0 + W), class: 'a-ref' }, tk); T(tk, X0 - 6, fy(0) + 4, '0', 'a-tiny', 'end');
    T(tk, X0 - 6, fy(A0) + 4, '60.7', 'a-tiny', 'end');
    var cp = clip(g, X0, Y0 - H - 6, W + 4, H + 6), body = el('g', { 'clip-path': cp.url }, g);
    var ghost = el('path', { d: lpath(mag(BEF), F0, F1, fx, fy, 200), class: 'a-curve is-ghost' }, body);
    var hot = wire(body, lpath(mag(BEF), F0, F1, fx, fy, 200), 'a-curve is-hot');
    var ud = el('circle', { cx: 0, cy: fy(0), r: 4.5, class: 'k-dot is-slow' }, g);
    // 下面的頻率軸：pole（×）、zero（○）、unity-gain frequency（●）
    var axl = wire(g, 'M' + X0 + ' ' + AY + ' H' + (X0 + W), 'a-axis');
    var ft = el('g', {}, g);
    [[1e2, '100 Hz'], [1e4, '10 kHz'], [1e6, '1 MHz'], [1e8, '100 MHz'], [1e10, '10 GHz']].forEach(function (f) { el('path', { d: 'M' + fx(f[0]) + ' ' + AY + ' V' + (AY + 4), class: 'a-axis' }, ft); T(ft, fx(f[0]), AY + 62, f[1], 'a-tiny', 'middle'); });
    var MK = [['p1', 'p₁', 1], ['u', 'ωᵤ', -1], ['p2', 'p₂', 1], ['z', 'z', -1]];
    function sym(p, n) {
      if (n === 'z') el('circle', { cx: 0, cy: AY, r: 5, class: 'pz-o' }, p);
      else if (n === 'u') el('circle', { cx: 0, cy: AY, r: 4.5, class: 'pz-u' }, p);
      else el('path', { d: 'M-5 ' + (AY - 5) + ' L5 ' + (AY + 5) + ' M-5 ' + (AY + 5) + ' L5 ' + (AY - 5), class: 'pz-x' }, p);
    }
    var gm = el('g', {}, g), gmk = {}, mk = {};
    MK.forEach(function (m) {
      var gp = el('g', { class: 'pz-ghost' }, gm); sym(gp, m[0]); gp.setAttribute('transform', 'translate(' + fx(BEF[m[0]]) + ' 0)'); gmk[m[0]] = gp;
      var p = el('g', {}, g); sym(p, m[0]);
      var up = m[2] < 0, ny = up ? AY - 24 : AY + 26, vy = up ? AY - 10 : AY + 40;
      var nm = T(p, 0, ny, m[1], 'f-name' + (m[0] === 'u' ? ' k-slow' : ''), 'middle'), val = T(p, 0, vy, '', 'a-tiny', 'middle');
      mk[m[0]] = { g: p, val: val };
    });
    var ar = el('g', {}, g);
    // p₁ 往左的弧畫在軸上方；p₂ 往右的弧畫在軸下方，避開 ωᵤ 的標籤
    [['p1', -30], ['p2', 30]].forEach(function (a) {
      var x0 = fx(BEF[a[0]]), x1 = fx(AFT[a[0]]), y = AY + (a[1] < 0 ? -2 : 2);
      el('path', { d: 'M' + x0 + ' ' + y + ' Q' + (x0 + x1) / 2 + ' ' + (y + a[1]) + ' ' + x1 + ' ' + y, class: 'a-move' }, ar);
    });
    var top = el('g', {}, g);
    var st = T(top, X0, 12, '補償前：p₂ 在 ωᵤ 之內', 'a-lab');
    var ccl = TS(top, X0, 34, ['加上 C', ['c', 'sub'], ' = 0.315 pF，跨在第二級兩端'], 'a-lab k-slow');
    T(top, 600, 8, 'phase margin', 'a-tiny', 'end');
    var pmv = T(top, 600, 40, '', 'c-huge', 'end');
    return { set: function (t) {
      var k = ease(seg(t, 0.4, 0.8)), P = at(k);
      draw(ax.axis, seg(t, 0, 0.1)); show(ax.lab, seg(t, 0.04, 0.12)); show(tk, seg(t, 0.06, 0.14));
      draw(axl, seg(t, 0.04, 0.14)); show(ft, seg(t, 0.08, 0.16));
      hot.setAttribute('d', lpath(mag(P), F0, F1, fx, fy, 200)); draw(hot, seg(t, 0.1, 0.3));
      ghost.style.opacity = seg(t, 0.4, 0.46) * 0.9;
      ud.setAttribute('cx', fx(P.u)); show(ud, seg(t, 0.28, 0.34));
      MK.forEach(function (m, i) {
        var o = mk[m[0]];
        o.g.setAttribute('transform', 'translate(' + fx(P[m[0]]) + ' 0)');
        o.g.style.opacity = seg(t, 0.16 + i * 0.03, 0.24 + i * 0.03);
        o.val.textContent = k <= 0 ? STR[m[0]][0] : k >= 1 ? STR[m[0]][1] : fmt(P[m[0]]);
        gmk[m[0]].style.opacity = seg(t, 0.4, 0.46);
      });
      show(top.children[0], seg(t, 0.2, 0.28));
      st.textContent = k >= 1 ? '補償後：p₂ 在 ωᵤ 的 2.8 倍外' : '補償前：p₂ 在 ωᵤ 之內';
      show(ccl, seg(t, 0.32, 0.4));
      [2, 3].forEach(function (i) { show(top.children[i], seg(t, 0.26, 0.34)); });
      pmv.textContent = k >= 1 ? '65.9°' : '≈ ' + Math.round(pmOf(P)) + '°';
      pmv.classList.toggle('is-ok', k >= 1);
      show(ar, seg(t, 0.82, 0.92));
    } };
  }

  return { el: el, seg: seg, ease: ease, clamp01: clamp01,
    mos: mos, spice: spice, cs: cs, ports: ports, pole: pole, mirror: mirror, cascode: cascode, diff: diff,
    gain: gain, fb: fb, pm: pm, opamp: opamp, split: split };
})();

/* ---------- 舞台：捲動進度 p → 哪一拍、哪個場景、畫到哪裡（照 keynote-tour 的骨架） ---------- */
(function () {
  'use strict';
  var root = document.querySelector('[data-at]');
  if (!root) return;
  var A = ART, el = A.el, seg = A.seg, ease = A.ease, clamp01 = A.clamp01;
  var track = root.querySelector('.at-track'), stage = root.querySelector('.at-stage'), svg = root.querySelector('[data-world]');
  var rail = root.querySelector('[data-rail]'), playBtn = root.querySelector('[data-play]');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var B = [].map.call(root.querySelectorAll('[data-beat]'), function (n) {
    return { id: n.dataset.beat, w: +n.dataset.w || 1, ch: +n.dataset.ch || 0, scene: n.dataset.scene, finale: n.hasAttribute('data-finale'), node: n };
  });
  var HOLD = 0.35, total = B.reduce(function (s, b) { return s + b.w; }, HOLD), acc = 0, span = {};
  B.forEach(function (b) { span[b.id] = { s: acc / total, l: b.w / total }; acc += b.w; });
  function lt(id, p) { return span[id] ? clamp01((p - span[id].s) / span[id].l) : 0; }

  // 場景：同一個 680×470 世界，位置只在這裡擺一次，鏡頭不動
  function place(tx, ty) { return el('g', { transform: 'translate(' + tx + ' ' + ty + ')' }, svg); }
  var POS = { mos: [10, 25], spice: [10, 20], cs: [10, 10], ports: [0, 20], pole: [10, 40], mirror: [10, 30], cascode: [10, 25],
    diff: [10, 10], gain: [10, 20], fb: [10, 20], pm: [10, 25], opamp: [10, 10], split: [10, 25] };
  var S = {};
  Object.keys(POS).forEach(function (n) { var g = place(POS[n][0], POS[n][1]); S[n] = { g: g, sc: A[n](g) }; });

  // 連續用同一個場景的幾拍是一段 run：場景的 t 走過整段（finale 那拍不算，留給拉遠）。
  // 同一個場景可以出現在好幾段 run（op amp 在 Miller 補償之後、finale 又出現一次）：t 取最近一段已經開始的 run，只有 finale 的那段 t = 1
  var RUNS = [];
  B.forEach(function (b) {
    var r = RUNS[RUNS.length - 1];
    if (r && r.name === b.scene) { if (!b.finale) r.ids.push(b.id); return; }
    if (r) r.next = b.id;
    RUNS.push({ name: b.scene, first: b.id, ids: b.finale ? [] : [b.id], next: null });
  });
  function runT(r, p) {
    if (!r.ids.length) return 1;
    var a = span[r.ids[0]].s, z = span[r.ids[r.ids.length - 1]];
    return seg(clamp01((p - a) / (z.s + z.l - a)), 0.08 / r.ids.length, 1 - 0.15 / r.ids.length);
  }
  var finale = B.filter(function (b) { return b.finale; })[0];

  var CH = [];
  B.forEach(function (b) { (CH[b.ch] = CH[b.ch] || []).push(b.id); });
  var names = (rail.dataset.names || '').split('|');
  CH.forEach(function (ids, i) { rail.insertAdjacentHTML('beforeend', '<button type="button" data-ch="' + i + '"><i></i>' + (names[i] || i + 1) + '</button>'); });
  var chBtns = [].slice.call(rail.children);

  function vis(g, k, s) { g.style.opacity = k; g.style.visibility = k > 0.001 ? 'visible' : 'hidden'; g.style.scale = s; }
  var cur = -1;
  function render(p) {
    var bi = 0; B.forEach(function (b, i) { if (p >= span[b.id].s) bi = i; });
    if (bi !== cur) { cur = bi; B.forEach(function (b, i) { b.node.classList.toggle('is-on', i === bi); }); }
    // 換場景：舊的在下一段第一拍的 0–10% 淡出，新的 6–20% 淡入，兩個畫面幾乎不重疊
    var k = {}, t = {};
    RUNS.forEach(function (r, i) {
      var v = (i ? seg(lt(r.first, p), 0.06, 0.2) : 1) * (r.next ? 1 - seg(lt(r.next, p), 0, 0.1) : 1);
      k[r.name] = Math.max(k[r.name] || 0, v);
      if (t[r.name] == null || p >= span[r.first].s) t[r.name] = runT(r, p);
    });
    var tf = finale ? lt(finale.id, p) : 0;
    Object.keys(S).forEach(function (n) {
      var isFin = finale && finale.scene === n;
      S[n].sc.set(t[n] || 0, isFin ? ease(tf) : 0);
      vis(S[n].g, k[n] || 0, isFin ? 1 - 0.14 * ease(tf) : 0.97 + 0.03 * (k[n] || 0));
      if (isFin) S[n].g.classList.toggle('glow', tf > 0.1);
    });
    root.style.setProperty('--glow', (0.22 * ease(tf)).toFixed(3));
    chBtns.forEach(function (btn, i) {
      var ids = CH[i], s0 = span[ids[0]].s, last = span[ids[ids.length - 1]];
      btn.style.setProperty('--p', clamp01((p - s0) / (last.s + last.l - s0)).toFixed(3));
      btn.classList.toggle('is-on', B[bi].ch === i);
    });
    root.classList.toggle('is-end', p > 0.985);
  }

  function headerH() { return parseFloat(getComputedStyle(stage).top) || 0; }
  function range() { return track.offsetHeight - stage.offsetHeight; }
  function progress() { var r = track.getBoundingClientRect(), R = range(); return R > 0 ? clamp01((headerH() - r.top) / R) : 1; }
  function topOf(p) { return track.getBoundingClientRect().top + scrollY - headerH() + p * range(); }

  if (reduce) { root.classList.add('is-static'); render(1); return; }
  root.classList.add('is-live');

  var raf = 0;
  function tick() { raf = 0; render(progress()); }
  addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  addEventListener('resize', tick);
  if (document.fonts) document.fonts.ready.then(tick);
  tick();
  requestAnimationFrame(function () { root.classList.add('is-ready'); });

  // 點章節：跳到那一章第一拍演到 60%
  rail.addEventListener('click', function (e) {
    var btn = e.target.closest('button'); if (!btn) return;
    stop(); var id = CH[+btn.dataset.ch][0];
    scrollTo({ top: topOf(span[id].s + span[id].l * 0.6), behavior: 'smooth' });
  });

  // 自動播放：幫使用者捲，碰到滾輪、觸控、鍵盤就停
  var playing = 0, last = 0, SPEED = 1 / (B.length * 5.5);   // 每拍約 5.5 秒
  function step(now) {
    if (!playing) return;
    var dt = Math.min(64, now - last); last = now;
    if (progress() >= 1) { stop(); return; }
    window.scrollTo(0, scrollY + dt / 1000 * SPEED * range());
    playing = requestAnimationFrame(step);
  }
  function start() {
    if (progress() >= 0.99 || track.getBoundingClientRect().top > headerH() + 2) window.scrollTo(0, topOf(progress() >= 0.99 ? 0 : progress()));
    last = performance.now(); playing = requestAnimationFrame(step);
    playBtn.dataset.state = 'run'; playBtn.querySelector('[data-play-label]').textContent = 'Pause';
  }
  function stop() {
    if (!playing) return;
    cancelAnimationFrame(playing); playing = 0;
    playBtn.dataset.state = ''; playBtn.querySelector('[data-play-label]').textContent = 'Auto-play';
  }
  playBtn.addEventListener('click', function () { playing ? stop() : start(); });
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { addEventListener(ev, function (e) { if (ev === 'keydown' && e.target === playBtn) return; stop(); }, { passive: true }); });
})();
