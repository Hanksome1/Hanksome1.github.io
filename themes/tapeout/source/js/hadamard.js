// Sylvester natural order throughout; H is unnormalized, Q = H / sqrt(N).
(function () {
  'use strict';

  function matrix(n) {
    if (n === 1) return [[1]];
    var h = matrix(n / 2);
    return h.map(function (r) { return r.concat(r); }).concat(h.map(function (r) {
      return r.concat(r.map(function (v) { return -v; }));
    }));
  }
  function stages(input) {
    var a = input.slice(), out = [a.slice()];
    for (var stride = 1; stride < a.length; stride *= 2) {
      for (var base = 0; base < a.length; base += stride * 2) {
        for (var j = 0; j < stride; j++) {
          var i = base + j, b = a[i], c = a[i + stride];
          a[i] = b + c;
          a[i + stride] = b - c;
        }
      }
      out.push(a.slice());
    }
    return out;
  }
  function transform(input, normalized) {
    var all = stages(input), scale = normalized ? Math.sqrt(input.length) : 1;
    return all[all.length - 1].map(function (v) { return v / scale; });
  }
  function energy(a) { return a.reduce(function (s, v) { return s + v * v; }, 0); }
  function peak(a) { return Math.max.apply(null, a.map(Math.abs)); }
  function number(v, places) {
    if (Math.abs(v) < 0.00001) return '0';
    return String(Number(v.toFixed(places == null ? 2 : places))).replace('-', '−');
  }
  function vector(a) { return '[' + a.map(function (v) { return number(v); }).join(', ') + ']'; }

  var X = [3, 1, 0, 2], H = matrix(X.length), Y = transform(X);
  var X8 = X.concat([0, 0, 0, 0]), FLOW = stages(X8), N = X8.length;
  var QX = transform(X, true), BACK = transform(QX, true);
  var SPIKE = [0, 0, 8, 0, 0, 0, 0, 0], SPREAD = transform(SPIKE, true);
  var FLAT = SPIKE.map(function () { return 1; }), ALIGNED = transform(FLAT, true);

  var root = document.querySelector('[data-explainer]');
  if (!root || !window.Explainer) return;
  var CY = { intro: 0, pair: 750, matrix: 1500, fast: 2250, inverse: 3000, spread: 3750 };
  var BEATS = [['intro', 1.2], ['pair', 1.8], ['matrix', 2.4], ['fast', 3], ['inverse', 2.2], ['spread', 2.2]];
  var SHOTS = [];
  BEATS.forEach(function (b) {
    SHOTS.push([b[0], b[0] === 'intro' ? 0 : 0.08, 280, CY[b[0]], 640]);
    SHOTS.push([b[0], 1, 280, CY[b[0]], 640]);
  });
  // A little closer while the two-input butterfly is being traced.
  SHOTS.splice(3, 0, ['pair', 0.32, 280, CY.pair, 590], ['pair', 0.78, 280, CY.pair, 590]);
  root.style.setProperty('--ex-weight', BEATS.reduce(function (s, b) { return s + b[1]; }, 0));
  root.style.setProperty('--ex-stops', BEATS.length - 1);

  Explainer.mount(root, {
    beats: BEATS, shots: SHOTS, hold: 0.35, narrowZoom: 1,
    build: build
  }, Explainer.scrollDriver({ track: '.ex-track', stage: '.ex-stage', panel: '.ex-panel', autoplayMs: 60000 }));

  function build(api) {
    var el = api.el, T = api.T, set = api.set, show = api.show, text = api.text;
    var ease = api.ease, seg = api.seg, lerp = api.lerp, r1 = api.r1;
    var wire = api.wire, draw = api.draw, live = api.live;

    function scene(id, title, subtitle) {
      var region = api.region({ cy: CY[id] });
      var g = el('g', { transform: 'translate(0 ' + CY[id] + ')' }, region);
      T(g, 280, -174, title, 't-title mid');
      T(g, 280, -145, subtitle, 't-s mid');
      return g;
    }
    function cell(g, x, y, value, cls, w, h) {
      var c = el('g', {}, g);
      w = w || 48; h = h || 38;
      el('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: 4, class: cls || 'box' }, c);
      var label = T(c, x, y + 6, value, 't-b mid');
      return { g: c, label: label };
    }
    function bracket(g, x, y, w, h) {
      el('path', { d: 'M' + (x + 8) + ' ' + y + 'h-8v' + h + 'h8M' + (x + w - 8) + ' ' + y + 'h8v' + h + 'h-8', class: 'bracket' }, g);
    }
    // Same scale for the before/after charts, including negative bars.
    function chart(g, values, opt) {
      var width = opt.width || 490, x0 = opt.x == null ? 35 : opt.x, step = width / values.length;
      var baseline = opt.y, scale = opt.scale, barWidth = step * 0.55;
      el('line', { x1: x0, y1: baseline, x2: x0 + width, y2: baseline, class: 'axis' }, g);
      return values.map(function (v, i) {
        var x = x0 + step * (i + 0.5);
        var bar = el('rect', { x: r1(x - barWidth / 2), y: baseline, width: r1(barWidth), height: 0, rx: 2, class: 'bar' + (v < 0 ? ' neg-bar' : '') }, g);
        var label = T(g, x, baseline - 10, number(v), (v < 0 ? 't-n' : 't-h') + ' mid');
        if (opt.indices) T(g, x, baseline + (opt.indexOffset || 24), String(i), 't-s mid');
        return { bar: bar, label: label, value: v, baseline: baseline, scale: scale, x: x };
      });
    }
    function growChart(bars, k) {
      bars.forEach(function (b) {
        var height = Math.abs(b.value) * b.scale * k;
        set(b.bar, 'y', r1(b.value >= 0 ? b.baseline - height : b.baseline));
        set(b.bar, 'height', r1(height));
        set(b.label, 'y', r1(b.value >= 0 ? b.baseline - height - 10 : b.baseline + height + 22));
        text(b.label, number(b.value * k));
      });
    }

    // 0. Four signed patterns and their dot products.
    var intro = scene('intro', '同一個訊號，另一組座標', 'x = ' + vector(X) + '   →   H₄x = ' + vector(Y));
    T(intro, 35, -58, 'x', 't-h');
    var signal = chart(intro, X, { x: 165, y: -38, width: 270, scale: 20 });
    var patterns = H.map(function (row, i) {
      var g = el('g', {}, intro), y = 12 + i * 36;
      T(g, 90, y + 6, 'h' + i, 't-s');
      row.forEach(function (v, j) {
        var c = cell(g, 188 + j * 68, y, v > 0 ? '+' : '−', v > 0 ? 'pos' : 'neg', 48, 29);
        set(c.label, 'class', (v > 0 ? 't-h' : 't-n') + ' mid');
      });
      T(g, 449, y + 6, '→', 't-s mid');
      T(g, 490, y + 6, number(Y[i]), 't-b mid');
      return g;
    });
    T(intro, 280, 182, '係數 = 圖樣與 x 的內積', 't-h mid');

    // 1. Trace all four contributions; only b -> difference changes sign.
    var pair = scene('pair', '一個 butterfly = 一次加、一次減', '[a, b] → [a + b, a − b]');
    var a = X[0], b = X[1], sum = a + b, diff = a - b;
    var pairWires = [], pairDots = [];
    [[-62, -62, false], [62, -62, false], [-62, 62, false], [62, 62, true]].forEach(function (edge) {
      var d = 'M128 ' + edge[0] + 'L432 ' + edge[1];
      pairWires.push(wire(pair, d, 'wire' + (edge[2] ? ' minus' : '')));
      pairDots.push({ dot: el('circle', { r: 5, class: 'packet' + (edge[2] ? ' minus' : '') }, pair), y0: edge[0], y1: edge[1] });
    });
    cell(pair, 100, -62, String(a), 'box', 56, 52);
    cell(pair, 100, 62, String(b), 'box', 56, 52);
    T(pair, 100, -105, 'a', 't-s mid');
    T(pair, 100, 110, 'b', 't-s mid');
    var pairOut = [cell(pair, 460, -62, '', 'pos', 56, 52), cell(pair, 460, 62, '', 'neg', 56, 52)];
    T(pair, 460, -105, 'a + b', 't-h mid');
    T(pair, 460, 110, 'a − b', 't-n mid');
    T(pair, 280, -84, '+', 't-h mid halo');
    T(pair, 280, 86, '−', 't-n mid halo');
    var pairEquation = T(pair, 280, 153, '', 't-b mid');
    T(pair, 280, 183, '總和與差都留下，資訊才能完整', 't-s mid');

    // 2. Matrix cells and the corresponding vector entries stay in the same shot.
    var mat = scene('matrix', '每一列，都是一次帶正負號的加總', 'H₄ · x = y   /   H₂ₙ = [Hₙ, Hₙ; Hₙ, −Hₙ]');
    T(mat, 173, -104, 'H₄', 't-b mid');
    T(mat, 364, -104, 'x', 't-h mid');
    T(mat, 486, -104, 'y', 't-b mid');
    var highlight = el('rect', { x: 40, y: -84, width: 490, height: 38, rx: 4, class: 'row-highlight' }, mat);
    H.forEach(function (row, i) {
      row.forEach(function (v, j) { T(mat, 83 + j * 60, -58 + i * 45, v > 0 ? '+1' : '−1', (v > 0 ? 't-h' : 't-n') + ' mid'); });
    });
    bracket(mat, 45, -85, 255, 173);
    T(mat, 324, 8, '×', 't-s mid');
    X.forEach(function (v, i) { T(mat, 364, -58 + i * 45, String(v), 't-b mid'); });
    bracket(mat, 339, -85, 50, 173);
    T(mat, 423, 8, '=', 't-s mid');
    bracket(mat, 457, -85, 58, 173);
    var matOut = Y.map(function (v, i) { return T(mat, 486, -58 + i * 45, String(v), 't-b mid'); });
    var matEquation = T(mat, 280, 138, '', 't-b mid');
    var matRow = T(mat, 280, 179, '', 't-s mid');

    // 3. Eight lanes, three rows of butterflies. Natural-order FWHT, stride 1, 2, 4.
    var fast = scene('fast', '8 個數字 → 3 層 butterfly', '每對：a + b、a − b   ·   每層 8 次加減');
    var fastNodes = [], fastEdges = [], rowY = [-91, -16, 59, 134];
    for (var layer = 0; layer < FLOW.length; layer++) {
      var nodeRow = [];
      for (var lane = 0; lane < N; lane++) {
        nodeRow.push(cell(fast, 46 + lane * 67, rowY[layer], String(FLOW[layer][lane]), 'box', 46, 30));
      }
      fastNodes.push(nodeRow);
    }
    // Put wires behind the value cells, so crossings never obscure numbers.
    var edgeLayer = el('g', {}, fast);
    fast.insertBefore(edgeLayer, fastNodes[0][0].g);
    for (var stage = 0; stage < FLOW.length - 1; stage++) {
      var stride = Math.pow(2, stage), edges = [];
      for (var base = 0; base < N; base += stride * 2) {
        for (var j = 0; j < stride; j++) {
          var lo = base + j, hi = lo + stride;
          [[lo, lo, false], [hi, lo, false], [lo, hi, false], [hi, hi, true]].forEach(function (e) {
            edges.push(wire(edgeLayer, 'M' + (46 + e[0] * 67) + ' ' + (rowY[stage] + 15) + 'L' + (46 + e[1] * 67) + ' ' + (rowY[stage + 1] - 15), 'wire' + (e[2] ? ' minus' : '')));
          });
        }
      }
      fastEdges.push(edges);
    }
    var fastLabel = T(fast, 280, -121, '', 't-h mid');
    var fastCount = T(fast, 280, 184, '', 't-b mid');

    // 4. Q followed by the same Q, with the numerical energy check underneath.
    var inv = scene('inverse', '正規化後，再做一次就回來', 'Q₄ = H₄ / √4 = H₄ / 2   ·   Q₄² = I');
    var inverseRows = [X, QX, BACK].map(function (values, i) {
      var g = el('g', {}, inv), y = -76 + i * 76;
      T(g, 50, y + 6, i === 0 ? 'x' : i === 1 ? 'Qx' : 'QQx', 't-s end');
      values.forEach(function (v, j) { cell(g, 145 + j * 84, y, number(v), i === 1 ? 'pos' : 'box', 64, 40); });
      return g;
    });
    var inverseArrows = [-38, 38].map(function (y) {
      var g = el('g', {}, inv);
      wire(g, 'M480 ' + (y - 17) + 'v27m-5-5l5 5l5-5', 'wire');
      T(g, 465, y + 4, 'Q₄', 't-h end');
      return g;
    });
    var energyBars = [];
    [['x', energy(X)], ['Qx', energy(QX)]].forEach(function (item, i) {
      var x = 70 + i * 256;
      T(inv, x, 148, '‖' + item[0] + '‖²', 't-s');
      el('rect', { x: x, y: 159, width: 164, height: 7, rx: 3, class: 'energy-bg' }, inv);
      energyBars.push(el('rect', { x: x, y: 159, width: 0, height: 7, rx: 3, class: 'bar' }, inv));
      T(inv, x + 183, 168, number(item[1]), 't-h mid');
    });
    T(inv, 280, 191, '未正規化：H₄(H₄x) = 4x', 't-s mid');

    // 5. Aligned before/after charts use one scale. A counterexample stays visible.
    var spread = scene('spread', '單一尖峰，分散到八個分量', '同一個刻度  ·  正規化 Q₈  ·  平方和維持 ' + number(energy(SPIKE)));
    T(spread, 35, -112, 'x', 't-h');
    var spikeBars = chart(spread, SPIKE, { y: -24, scale: 10 });
    var spreadMarker = el('g', {}, spread);
    el('rect', { x: 209, y: -12, width: 142, height: 32, rx: 16, class: 'badge' }, spreadMarker);
    T(spreadMarker, 280, 10, '↓ Q₈ = H₈/√8', 't-h mid');
    T(spread, 35, 42, 'Qx', 't-h');
    var spreadBars = chart(spread, SPREAD, { y: 60, scale: 10 });
    var spreadPeak = T(spread, 280, 132, '', 't-b mid');
    T(spread, 280, 166, '反例：Q₈ · 全 1 → [' + number(ALIGNED[0]) + ', 0, …, 0]', 't-s mid');
    T(spread, 280, 191, '固定 H 不保證每個輸入都更均勻', 't-n mid');

    return {
      render: {
        intro: function (t) {
          growChart(signal, ease(seg(t, 0, 0.28)));
          patterns.forEach(function (g, i) { show(g, ease(seg(t, 0.18 + i * 0.15, 0.38 + i * 0.15))); });
        },
        pair: function (t) {
          var k = ease(seg(t, 0.08, 0.7));
          pairWires.forEach(function (w) { draw(w, k); });
          pairDots.forEach(function (p) {
            set(p.dot, 'cx', r1(lerp(128, 432, k)));
            set(p.dot, 'cy', r1(lerp(p.y0, p.y1, k)));
            show(p.dot, k > 0 && k < 1 ? 1 : 0);
          });
          pairOut.forEach(function (c) { show(c.g, ease(seg(t, 0.62, 0.83))); });
          text(pairOut[0].label, String(sum)); text(pairOut[1].label, String(diff));
          text(pairEquation, a + ' + ' + b + ' = ' + sum + '    /    ' + a + ' − ' + b + ' = ' + diff);
          show(pairEquation, ease(seg(t, 0.68, 0.92)));
        },
        matrix: function (t) {
          var active = Math.min(H.length - 1, Math.floor(seg(t, 0.08, 0.95) * H.length));
          set(highlight, 'y', -84 + active * 45);
          matOut.forEach(function (label, i) { show(label, ease(seg(t, 0.12 + i * 0.2, 0.27 + i * 0.2))); });
          var expression = X.map(function (v, j) { return (j === 0 ? '' : H[active][j] > 0 ? ' + ' : ' − ') + v; }).join('');
          text(matEquation, expression + ' = ' + Y[active]);
          text(matRow, '第 ' + (active + 1) + ' 列 · ' + (active === 0 ? '所有位置的總和' : '一種不同的正負對比'));
          live.matrix = [['正在算', 'h' + active + ' · x'], ['內積', String(Y[active]), 'hl'], ['完整輸出', vector(Y)]];
        },
        fast: function (t) {
          var progress = seg(t, 0.06, 0.94) * (FLOW.length - 1);
          var current = Math.min(FLOW.length - 2, Math.floor(progress));
          fastNodes.forEach(function (row, i) {
            var k = i === 0 ? 1 : ease(api.clamp01(progress - i + 1));
            row.forEach(function (c) {
              show(c.g, k);
              c.g.classList.toggle('is-hot', i > 0 && i === current + 1);
            });
          });
          fastEdges.forEach(function (edges, i) {
            var k = ease(api.clamp01(progress - i));
            edges.forEach(function (w) { draw(w, k); });
          });
          var complete = Math.min(FLOW.length - 1, Math.floor(progress + 0.000001));
          text(fastLabel, '第 ' + (current + 1) + ' 層 · 配對間距 ' + Math.pow(2, current));
          text(fastCount, complete + ' / ' + (FLOW.length - 1) + ' 層完成   ·   ' + complete * N + ' / ' + N * (FLOW.length - 1) + ' 次加減');
          live.fast = [['配對間距', String(Math.pow(2, current)), 'hl'], ['FWHT 加減', N * (FLOW.length - 1) + ' 次'], ['逐列累加', N * (N - 1) + ' 次'], ['輸出排列', 'Sylvester 自然順序']];
        },
        inverse: function (t) {
          inverseRows.forEach(function (g, i) { show(g, i === 0 ? 1 : ease(seg(t, 0.06 + (i - 1) * 0.42, 0.4 + (i - 1) * 0.42))); });
          inverseArrows.forEach(function (g, i) { show(g, ease(seg(t, 0.04 + i * 0.42, 0.24 + i * 0.42))); });
          energyBars.forEach(function (bar, i) { set(bar, 'width', r1(164 * ease(seg(t, i * 0.24, 0.36 + i * 0.24)))); });
        },
        spread: function (t) {
          growChart(spikeBars, 1);
          var k = ease(seg(t, 0.15, 0.8));
          growChart(spreadBars, k);
          show(spreadMarker, ease(seg(t, 0.02, 0.2)));
          text(spreadPeak, 'max |x| = ' + peak(SPIKE) + '   →   max |Qx| = ' + number(peak(SPREAD) * k));
          live.spread = [['原本最大絕對值', number(peak(SPIKE))], ['轉換後最大值', number(peak(SPREAD)), 'hl'], ['輸入平方和', number(energy(SPIKE))], ['輸出平方和', number(energy(SPREAD)), 'hl']];
        }
      },
      facts: {
        intro: [['輸入', vector(X)], ['未正規化輸出', vector(Y), 'hl'], ['矩陣排列', 'Sylvester 自然順序']],
        pair: [['輸入 a / b', a + ' / ' + b], ['總和', String(sum), 'hl'], ['差', String(diff), 'ng'], ['加減次數', '2']],
        inverse: [['正規化', 'Q₄ = H₄ / 2'], ['Q₄x', vector(QX), 'hl'], ['Q₄(Q₄x)', vector(BACK)], ['兩邊平方和', number(energy(X))]]
      }
    };
  }
})();
