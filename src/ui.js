/* Search Lab — UI layer. Builds the DOM, wires the LabCore generator to the
 * transport controls, paints the canvas, and keeps everything bilingual (fa/rtl
 * default, en/ltr toggle). Depends only on LabCore and the embedded meta. */
(function (global) {
  'use strict';

  /* ---------------- tiny runtime ---------------- */
  var meta = global.LAB_META;
  var LANG_KEY = meta.slug + ':lang', THEME_KEY = meta.slug + ':theme', GRID_KEY = meta.slug + ':grid';
  var lang = 'fa';
  var strings = {};

  function t(key, params) {
    var s = (strings[lang] && strings[lang][key] !== undefined) ? strings[lang][key] : key;
    if (params) {
      Object.keys(params).forEach(function (k) {
        s = s.split('{' + k + '}').join(String(params[k]));
      });
    }
    return s;
  }
  function store(k, v) {
    try { if (v === undefined) { return JSON.parse(localStorage.getItem(k)); } localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode etc. */ return null; }
  }
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') { node.className = attrs[k]; }
        else if (k === 'text') { node.textContent = attrs[k]; }
        else if (k.indexOf('on') === 0) { node.addEventListener(k.slice(2), attrs[k]); }
        else if (attrs[k] !== null && attrs[k] !== undefined) { node.setAttribute(k, attrs[k]); }
      });
    }
    (children || []).forEach(function (c) {
      if (c === null || c === undefined) { return; }
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }
  function seg(options, getValue, setValue) {
    var wrap = el('div', { class: 'seg' });
    var btns = options.map(function (opt) {
      var b = el('button', {
        type: 'button', text: opt.label, 'aria-pressed': String(opt.value === getValue()),
        onclick: function () { setValue(opt.value); btns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }
      });
      return b;
    });
    btns.forEach(function (b) { wrap.appendChild(b); });
    return wrap;
  }

  /* ---------------- state ---------------- */
  var S = {
    rows: meta.defaultRows, cols: meta.defaultCols,
    walls: new Set(), cost: {},
    start: { r: 7, c: 2 }, goal: { r: 7, c: 22 },
    algorithm: 'astar', heuristic: 'manhattan', weight: 2,
    brush: 'wall', costValue: 5, seed: 7
  };
  var view = { frontier: new Set(), closed: new Set(), current: null, path: [], hover: null };
  var runner = null; // { it, timer, steps, done }

  function saveGrid() {
    store(GRID_KEY, {
      rows: S.rows, cols: S.cols, walls: Array.from(S.walls), cost: S.cost,
      start: S.start, goal: S.goal
    });
  }
  function loadGrid() {
    var g = store(GRID_KEY);
    if (g && g.rows && g.cols && g.start && g.goal) {
      S.rows = Math.min(g.rows, meta.maxRows); S.cols = Math.min(g.cols, meta.maxCols);
      S.walls = new Set(g.walls || []); S.cost = g.cost || {};
      S.start = g.start; S.goal = g.goal;
    }
  }

  /* ---------------- seeded presets ---------------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function inBounds(r, c) { return r >= 0 && r < S.rows && c >= 0 && c < S.cols; }
  function clearField() { S.walls = new Set(); S.cost = {}; }
  function protectEndpoints() {
    S.walls.delete(S.start.r + ',' + S.start.c);
    S.walls.delete(S.goal.r + ',' + S.goal.c);
  }
  function presetMaze() { // randomized DFS carve — always connected
    clearField();
    for (var r = 0; r < S.rows; r++) {
      for (var c = 0; c < S.cols; c++) { if (r % 2 === 0 || c % 2 === 0) { S.walls.add(r + ',' + c); } }
    }
    var rnd = mulberry32(S.seed), stack = [[1, 1]], seen = new Set(['1,1']);
    var dirs = [[-2, 0], [2, 0], [0, -2], [0, 2]];
    while (stack.length) {
      var cur = stack[stack.length - 1];
      var options = dirs
        .map(function (d) { return [cur[0] + d[0], cur[1] + d[1], cur, d]; })
        .filter(function (o) { return inBounds(o[0], o[1]) && !seen.has(o[0] + ',' + o[1]); });
      if (!options.length) { stack.pop(); continue; }
      var pick = options[Math.floor(rnd() * options.length)];
      seen.add(pick[0] + ',' + pick[1]);
      S.walls.delete(((cur[0] + pick[0]) / 2) + ',' + ((cur[1] + pick[1]) / 2));
      S.walls.delete(pick[0] + ',' + pick[1]);
      stack.push([pick[0], pick[1]]);
    }
    protectEndpoints();
  }
  function presetRooms() {
    clearField();
    var rnd = mulberry32(S.seed + 1);
    for (var r = 0; r < S.rows; r++) { S.walls.add(r + ',0'); S.walls.add(r + ',' + (S.cols - 1)); }
    for (var c = 0; c < S.cols; c++) { S.walls.add('0,' + c); S.walls.add((S.rows - 1) + ',' + c); }
    for (var x = 4; x < S.cols - 3; x += 5) {
      for (var rr = 1; rr < S.rows - 1; rr++) { if (rnd() > 0.22) { S.walls.add(rr + ',' + x); } }
    }
    for (var y = 4; y < S.rows - 3; y += 5) {
      for (var cc = 1; cc < S.cols - 1; cc++) { if (rnd() > 0.25) { S.walls.add(y + ',' + cc); } }
    }
    for (var i = 0; i < Math.max(6, (S.rows * S.cols) / 60); i++) { // terrain patches
      var pr = 1 + Math.floor(rnd() * (S.rows - 2)), pc = 1 + Math.floor(rnd() * (S.cols - 2));
      var v = 3 + Math.floor(rnd() * 6);
      if (inBounds(pr, pc) && !S.walls.has(pr + ',' + pc)) { S.cost[pr + ',' + pc] = v; }
    }
    protectEndpoints();
  }
  function presetScatter() {
    clearField();
    var rnd = mulberry32(S.seed + 2);
    for (var r = 0; r < S.rows; r++) {
      for (var c = 0; c < S.cols; c++) {
        if (rnd() < 0.22) { S.walls.add(r + ',' + c); }
        else if (rnd() < 0.12) { S.cost[r + ',' + c] = 2 + Math.floor(rnd() * 7); }
      }
    }
    protectEndpoints();
  }

  /* ---------------- canvas painting ---------------- */
  var canvas, ctx, cell = 24;
  function computeCell() {
    var box = canvas.parentElement.getBoundingClientRect();
    cell = Math.max(10, Math.min(34, Math.floor(Math.min((box.width - 2) / S.cols, 520 / S.rows))));
    var dpr = global.devicePixelRatio || 1;
    canvas.width = S.cols * cell * dpr; canvas.height = S.rows * cell * dpr;
    canvas.style.height = (S.rows * cell) + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function costTint(v) { // 1..9 -> subtle background
    var a = Math.min(0.5, (v - 1) * 0.055);
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return dark ? 'rgba(245, 158, 11, ' + (a * 0.8) + ')' : 'rgba(217, 119, 6, ' + a + ')';
  }
  function paint() {
    if (!ctx) { return; }
    var css = getComputedStyle(document.documentElement);
    var cWall = css.getPropertyValue('--wall').trim() || '#222';
    var cFrontier = css.getPropertyValue('--frontier').trim();
    var cClosed = css.getPropertyValue('--closed').trim();
    var cCurrent = css.getPropertyValue('--current').trim();
    var cPath = css.getPropertyValue('--path').trim();
    var cLine = css.getPropertyValue('--line').trim();
    var cText = css.getPropertyValue('--text').trim();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var r, c, x, y;
    for (r = 0; r < S.rows; r++) {
      for (c = 0; c < S.cols; c++) {
        x = c * cell; y = r * cell;
        var k = r + ',' + c;
        var v = S.cost[k];
        if (S.walls.has(k)) { ctx.fillStyle = cWall; ctx.fillRect(x, y, cell, cell); }
        else if (v && v > 1) { ctx.fillStyle = costTint(v); ctx.fillRect(x, y, cell, cell); }
        if (view.closed.has(k)) { ctx.fillStyle = cClosed; ctx.globalAlpha = 0.85; ctx.fillRect(x, y, cell, cell); ctx.globalAlpha = 1; }
        if (view.frontier.has(k)) { ctx.fillStyle = cFrontier; ctx.fillRect(x + cell * 0.18, y + cell * 0.18, cell * 0.64, cell * 0.64); }
        if (view.hover && view.hover[0] === r && view.hover[1] === c && !S.walls.has(k)) {
          ctx.strokeStyle = cCurrent; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
        }
        if (v && v > 1 && !S.walls.has(k)) {
          ctx.fillStyle = cText; ctx.globalAlpha = 0.75;
          ctx.font = '600 ' + Math.max(9, Math.floor(cell * 0.42)) + 'px ui-monospace, monospace';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(v), x + cell / 2, y + cell / 2);
          ctx.globalAlpha = 1;
        }
      }
    }
    ctx.strokeStyle = cLine; ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
    for (c = 1; c < S.cols; c++) { ctx.beginPath(); ctx.moveTo(c * cell + 0.5, 0); ctx.lineTo(c * cell + 0.5, S.rows * cell); ctx.stroke(); }
    for (r = 1; r < S.rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * cell + 0.5); ctx.lineTo(S.cols * cell, r * cell + 0.5); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (view.current) {
      ctx.fillStyle = cCurrent;
      ctx.fillRect(view.current[1] * cell + 2, view.current[0] * cell + 2, cell - 4, cell - 4);
    }
    if (view.path.length > 1) {
      ctx.strokeStyle = cPath; ctx.lineWidth = Math.max(3, cell * 0.22); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      view.path.forEach(function (p, i) {
        var px = p[1] * cell + cell / 2, py = p[0] * cell + cell / 2;
        if (i === 0) { ctx.moveTo(px, py); } else { ctx.lineTo(px, py); }
      });
      ctx.stroke();
    }
    // start & goal markers on top
    ctx.font = '700 ' + Math.max(10, Math.floor(cell * 0.5)) + 'px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = cPath; ctx.fillRect(S.start.c * cell + 3, S.start.r * cell + 3, cell - 6, cell - 6);
    ctx.fillStyle = cWall; ctx.fillText('A', S.start.c * cell + cell / 2, S.start.r * cell + cell / 2 + 1);
    ctx.fillStyle = cPath; ctx.fillRect(S.goal.c * cell + 3, S.goal.r * cell + 3, cell - 6, cell - 6);
    ctx.fillStyle = cWall; ctx.fillText('B', S.goal.c * cell + cell / 2, S.goal.r * cell + cell / 2 + 1);
  }

  /* ---------------- stats & log ---------------- */
  var chips = {};
  function setChip(id, val) { if (chips[id]) { chips[id].textContent = (val === null || val === undefined) ? '—' : String(val); } }
  var logEl = null, logLines = [];
  function addLog(text, cls) {
    logLines.push({ text: text, cls: cls || '' });
    if (logLines.length > 8) { logLines.shift(); }
    logEl.innerHTML = '';
    logLines.forEach(function (l) { logEl.appendChild(el('div', { class: l.cls, text: l.text })); });
    logEl.scrollTop = logEl.scrollHeight;
  }

  /* ---------------- runner ---------------- */
  var playBtn = null;
  function labState() {
    return {
      rows: S.rows, cols: S.cols, walls: S.walls, cost: S.cost,
      start: S.start, goal: S.goal,
      algorithm: S.algorithm, heuristic: S.heuristic, weight: S.weight
    };
  }
  function stopTimer() { if (runner && runner.timer) { clearInterval(runner.timer); runner.timer = null; } }
  function resetRun(keepGrid) {
    stopTimer();
    runner = null;
    view.frontier = new Set(); view.closed = new Set(); view.current = null; view.path = [];
    if (!keepGrid) { saveGrid(); }
    setChip('visited', 0); setChip('frontier', 0); setChip('len', '—'); setChip('cost', '—'); setChip('steps', 0); setChip('found', '—');
    if (playBtn) { playBtn.textContent = t('run'); }
    paint();
  }
  function applyEvent(ev) {
    var k;
    if (ev.type === 'push' || ev.type === 'update') {
      k = ev.node[0] + ',' + ev.node[1];
      view.frontier.add(k);
      if (ev.type === 'update') { view.closed.delete(k); } // re-opened with a better g
    }
    else if (ev.type === 'visit') {
      k = ev.node[0] + ',' + ev.node[1];
      view.frontier.delete(k); view.closed.add(k); view.current = ev.node;
      var g = (Math.round(ev.g * 100) / 100), h = (Math.round(ev.h * 100) / 100), f = (Math.round(ev.f * 100) / 100);
      addLog(t('log.visit', { node: '(' + ev.node[0] + ',' + ev.node[1] + ')', g: g, h: h, f: f }));
    } else if (ev.type === 'done') {
      view.path = ev.found ? ev.path : [];
      if (ev.found) {
        addLog(t('log.path', { from: '(' + S.start.r + ',' + S.start.c + ')', to: '(' + S.goal.r + ',' + S.goal.c + ')', cost: ev.pathCost, len: ev.pathLength }), 'ok');
      } else {
        addLog(t('log.fail', { from: '(' + S.start.r + ',' + S.start.c + ')', to: '(' + S.goal.r + ',' + S.goal.c + ')' }), 'bad');
      }
      setChip('len', ev.found ? ev.pathLength : '—');
      setChip('cost', ev.found ? ev.pathCost : '—');
      setChip('found', ev.found ? '✓' : '✗');
    }
    setChip('visited', view.closed.size);
    setChip('frontier', view.frontier.size);
    if (runner) { runner.steps++; setChip('steps', runner.steps); }
    paint();
  }
  function step() {
    if (!runner) { return false; }
    var r = runner.it.next();
    if (r.done) { stopTimer(); runner.timer = null; if (playBtn) { playBtn.textContent = t('run'); } return false; }
    applyEvent(r.value);
    return true;
  }
  function ensureRunner() {
    if (runner) { return true; }
    if (S.start.r === S.goal.r && S.start.c === S.goal.c) { toast(t('toast.same')); return false; }
    runner = { it: global.LabCore.run(labState()), timer: null, steps: 0 };
    addLog(t('log.start', { algo: t('algo.' + S.algorithm), heur: t('heur.' + S.heuristic) }));
    return true;
  }
  function play() {
    if (!ensureRunner()) { return; }
    if (runner.timer) { stopTimer(); playBtn.textContent = t('run'); return; }
    var speeds = { '0.5': 500, '1': 240, '2': 120, '4': 60, '8': 30 };
    var speed = speeds[currentSpeed] || 240;
    playBtn.textContent = t('pause');
    runner.timer = setInterval(function () {
      if (!step()) { stopTimer(); playBtn.textContent = t('run'); }
    }, speed);
  }

  /* ---------------- toast ---------------- */
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  /* ---------------- compare ---------------- */
  function runCompare(tableHost) {
    var results = [];
    global.LabCore.algorithms.forEach(function (a) {
      var scen = labState();
      scen.algorithm = a;
      results.push({ algo: a, res: global.LabCore.runScenario(scen) });
    });
    var best = null;
    results.forEach(function (r) { if (r.res.found && (best === null || r.res.pathCost < best)) { best = r.res.pathCost; } });
    tableHost.innerHTML = '';
    var head = el('tr', null, [
      el('th', { text: t('compare.algo') }), el('th', { text: t('compare.visited') }),
      el('th', { text: t('compare.cost') }), el('th', { text: t('compare.len') })
    ]);
    tableHost.appendChild(el('thead', null, [head]));
    var body = el('tbody');
    results.forEach(function (r) {
      var row = el('tr', { class: (r.res.found && r.res.pathCost === best) ? 'best' : '' }, [
        el('td', { text: t('algo.' + r.algo) }),
        el('td', { class: 'num', text: String(r.res.visitedCount) }),
        el('td', { class: 'num', text: r.res.found ? String(r.res.pathCost) : '—' }),
        el('td', { class: 'num', text: r.res.found ? String(r.res.pathLength) : '—' })
      ]);
      body.appendChild(row);
    });
    tableHost.appendChild(body);
  }

  /* ---------------- mount ---------------- */
  var currentSpeed = '2';
  function setLanguage(next) {
    lang = next;
    strings = meta.i18n;
    document.documentElement.setAttribute('lang', lang === 'fa' ? 'fa' : 'en');
    document.documentElement.setAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
    store(LANG_KEY, lang);
    global.dispatchEvent(new CustomEvent('lab:relang'));
    buildChrome();
  }
  function setTheme(next) {
    document.documentElement.setAttribute('data-theme', next);
    store(THEME_KEY, next);
    paint();
  }

  var root;
  function buildChrome() {
    root.innerHTML = '';
    var brand = el('div', { class: 'brand' }, [
      el('h1', { text: t('title') }), el('span', { class: 'subtitle', text: t('subtitle') })
    ]);
    var topbar = el('div', { class: 'topbar' }, [
      brand, el('span', { class: 'tag', text: t('concept') }), el('span', { class: 'spacer' }),
      el('button', { class: 'iconbtn', type: 'button', id: 'btn-lang', text: t('langSwitch'), onclick: function () { setLanguage(lang === 'fa' ? 'en' : 'fa'); } }),
      el('button', { class: 'iconbtn', type: 'button', id: 'btn-theme', text: document.documentElement.getAttribute('data-theme') === 'dark' ? t('themeLight') : t('themeDark'), onclick: function () { setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); } })
    ]);

    /* ----- controls panel ----- */
    var algoSel = el('select', { id: 'f-algo' });
    global.LabCore.algorithms.forEach(function (a) {
      algoSel.appendChild(el('option', { value: a, text: t('algo.' + a) }));
    });
    algoSel.value = S.algorithm;
    algoSel.addEventListener('change', function () { S.algorithm = algoSel.value; resetRun(true); syncFieldVisibility(); });

    var heurSel = el('select', { id: 'f-heur' });
    global.LabCore.heuristics.forEach(function (h) {
      heurSel.appendChild(el('option', { value: h, text: t('heur.' + h) }));
    });
    heurSel.value = S.heuristic;
    heurSel.addEventListener('change', function () { S.heuristic = heurSel.value; resetRun(true); });

    var weightRange = el('input', { type: 'range', min: '1', max: '5', step: '0.5', value: String(S.weight) });
    var weightVal = el('b', { text: String(S.weight) });
    weightRange.addEventListener('input', function () { S.weight = Number(weightRange.value); weightVal.textContent = weightRange.value; resetRun(true); });

    var speedSel = el('select', { id: 'f-speed' });
    ['0.5', '1', '2', '4', '8'].forEach(function (s) { speedSel.appendChild(el('option', { value: s, text: '×' + s })); });
    speedSel.value = currentSpeed;
    speedSel.addEventListener('change', function () {
      currentSpeed = speedSel.value;
      if (runner && runner.timer) { stopTimer(); play(); }
    });

    var brushWrap = el('div', { class: 'seg' });
    ['wall', 'erase', 'cost', 'start', 'goal'].forEach(function (b) {
      var btn = el('button', { type: 'button', text: t('brush.' + b), 'aria-pressed': String(S.brush === b) });
      btn.addEventListener('click', function () {
        S.brush = b;
        Array.prototype.forEach.call(brushWrap.children, function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
        syncFieldVisibility();
      });
      brushWrap.appendChild(btn);
    });
    var costSel = el('select');
    for (var v = 1; v <= 9; v++) { costSel.appendChild(el('option', { value: String(v), text: String(v) })); }
    costSel.value = String(S.costValue);
    costSel.addEventListener('change', function () { S.costValue = Number(costSel.value); });

    var rowsIn = el('input', { type: 'number', min: '5', max: String(meta.maxRows), value: String(S.rows) });
    var colsIn = el('input', { type: 'number', min: '5', max: String(meta.maxCols), value: String(S.cols) });
    function applySize() {
      var r = Math.max(5, Math.min(meta.maxRows, Number(rowsIn.value) || S.rows));
      var c = Math.max(5, Math.min(meta.maxCols, Number(colsIn.value) || S.cols));
      rowsIn.value = String(r); colsIn.value = String(c);
      if (r !== S.rows || c !== S.cols) { S.rows = r; S.cols = c; clampEndpoints(); resetRun(); }
    }
    rowsIn.addEventListener('change', applySize); colsIn.addEventListener('change', applySize);

    var presetWrap = seg([
      { value: 'maze', label: t('preset.maze') }, { value: 'rooms', label: t('preset.rooms') },
      { value: 'scatter', label: t('preset.scatter') }, { value: 'empty', label: t('preset.empty') }
    ], function () { return null; }, function (v) {
      if (v === 'maze') { presetMaze(); }
      else if (v === 'rooms') { presetRooms(); }
      else if (v === 'scatter') { presetScatter(); }
      else { clearField(); }
      clampEndpoints(); resetRun();
    });

    var controls = el('aside', { class: 'card' }, [
      el('h2', { text: t('panel.controls') }),
      el('div', { class: 'body' }, [
        el('div', { class: 'field' }, [el('label', { text: t('algorithm') }), algoSel]),
        el('div', { class: 'field', id: 'field-heur' }, [el('label', { text: t('heuristic') }), heurSel]),
        el('div', { class: 'field', id: 'field-weight' }, [
          el('label', { text: t('weight') }),
          el('div', { class: 'row' }, [weightRange, weightVal])
        ]),
        el('div', { class: 'field' }, [el('label', { text: t('speed') }), speedSel]),
        el('div', { class: 'field' }, [el('label', { text: t('brush') }), brushWrap]),
        el('div', { class: 'field', id: 'field-cost' }, [el('label', { text: t('costValue') }), costSel]),
        el('div', { class: 'field' }, [el('label', { text: t('gridSize') }), el('div', { class: 'row' }, [rowsIn, colsIn])]),
        el('div', { class: 'field' }, [el('label', { text: t('presets') }), presetWrap]),
        el('div', { class: 'actions' }, [
          el('button', { class: 'btn', type: 'button', text: t('clearGrid'), onclick: function () { clearField(); resetRun(); } })
        ]),
        el('p', { class: 'hint', text: t('hint.editor') })
      ])
    ]);

    function syncFieldVisibility() {
      var informed = S.algorithm !== 'bfs' && S.algorithm !== 'dfs' && S.algorithm !== 'ucs';
      document.getElementById('field-heur').style.display = informed ? '' : 'none';
      document.getElementById('field-weight').style.display = S.algorithm === 'wastar' ? '' : 'none';
      document.getElementById('field-cost').style.display = S.brush === 'cost' ? '' : 'none';
    }

    /* ----- stage ----- */
    canvas = el('canvas', { id: 'grid', 'aria-label': t('title') });
    ctx = canvas.getContext('2d');
    playBtn = el('button', { class: 'btn primary', type: 'button', id: 'btn-run', text: t('run'), onclick: play });
    var stepBtn = el('button', { class: 'btn', type: 'button', text: t('step'), onclick: function () { if (!runner) { if (!ensureRunner()) { return; } } step(); } });
    var resetBtn = el('button', { class: 'btn', type: 'button', text: t('reset'), onclick: function () { resetRun(true); } });

    var legendItems = [
      ['var(--wall)', 'legend.wall'], ['var(--frontier)', 'legend.frontier'], ['var(--closed)', 'legend.closed'],
      ['var(--current)', 'legend.current'], ['var(--path)', 'legend.path'], ['var(--accent)', 'legend.cost']
    ];
    var legend = el('div', { class: 'legend' });
    legendItems.forEach(function (it) {
      legend.appendChild(el('span', null, [el('span', { class: 'sw', style: 'background:' + it[0] }), t(it[1])]));
    });

    logEl = el('div', { class: 'log' });
    chips = {
      visited: null, frontier: null, len: null, cost: null, steps: null, found: null
    };
    var chipHost = el('div', { class: 'chips' });
    [['visited', 'stats.visited'], ['frontier', 'stats.frontier'], ['len', 'stats.pathLen'], ['cost', 'stats.pathCost'], ['steps', 'stats.steps'], ['found', 'stats.found']].forEach(function (pair) {
      var b = el('b', { text: '—', id: 'chip-' + pair[0] });
      chips[pair[0]] = b;
      chipHost.appendChild(el('span', { class: 'chip' }, [t(pair[1]) + ': ', b]));
    });

    var pseudoPre = el('pre', { class: 'pseudo', id: 'pseudo' });
    function refreshPseudo() { pseudoPre.textContent = t('pc.' + S.algorithm); }

    var cmpTable = el('table', { class: 'cmp', id: 'cmp-table' });
    var cmpBtn = el('button', { class: 'btn', type: 'button', id: 'btn-compare', text: t('compare.run'), onclick: function () { runCompare(cmpTable); } });

    var theory = el('details', { class: 'theory', open: true }, [
      el('summary', { text: t('theory.title') }),
      el('div', { class: 'inner' }, [
        el('p', { text: t('theory.problem') }),
        el('p', { class: 'formula', text: 'f(n) = g(n) + h(n)' }),
        el('p', { text: t('theory.bfs') }),
        el('p', { text: t('theory.ucs') }),
        el('p', { text: t('theory.astar') + ' ' + t('theory.f') }),
        el('p', { text: t('theory.admissible') }),
        el('p', { text: t('theory.consistent') }),
        el('p', { text: t('theory.greedy') }),
        el('p', { text: t('theory.wastar') }),
        el('p', { class: 'hint', text: t('theory.try') })
      ])
    ]);

    var stageCard = el('section', { class: 'card stage-wrap' }, [
      el('div', { class: 'stage' }, [el('div', { class: 'canvas-box' }, [canvas])]),
      chipHost,
      el('div', { class: 'transport' }, [playBtn, stepBtn, resetBtn, el('span', { class: 'kbd-hint', text: t('hint.keys') })])
    ]);

    var rightCard = el('section', { class: 'card' }, [
      el('h2', { text: t('panel.compare') }),
      el('div', { class: 'body' }, [cmpBtn, cmpTable, el('p', { class: 'cmp-note', text: t('compare.note') })]),
      el('h2', { text: t('panel.pseudo') }),
      el('div', { class: 'body' }, [pseudoPre, theory])
    ]);

    var logCard = el('section', { class: 'card' }, [
      el('h2', { text: t('panel.log') }),
      el('div', { class: 'body' }, [logEl])
    ]);

    var footer = el('footer', { class: 'footer' }, [
      el('span', { text: t('footer') })
    ]);

    root.appendChild(topbar);
    var main = el('div', { class: 'main' }, [controls, el('div', { class: 'stage-col' }, [stageCard, rightCard, logCard])]);
    root.appendChild(main);
    root.appendChild(footer);

    /* ----- canvas interactions ----- */
    function cellFromEvent(e) {
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left, y = e.clientY - rect.top;
      var c = Math.floor(x / (rect.width / S.cols)), r = Math.floor(y / (rect.height / S.rows));
      if (!inBounds(r, c)) { return null; }
      return [r, c];
    }
    var painting = false, lastCell = null;
    function applyBrush(rc) {
      var r = rc[0], c = rc[1], k = r + ',' + c;
      var isStart = S.start.r === r && S.start.c === c, isGoal = S.goal.r === r && S.goal.c === c;
      if (S.brush === 'wall') {
        if (!isStart && !isGoal) { S.walls.add(k); delete S.cost[k]; }
      } else if (S.brush === 'erase') {
        S.walls.delete(k); delete S.cost[k];
      } else if (S.brush === 'cost') {
        S.walls.delete(k);
        if (!isStart && !isGoal) { S.cost[k] = S.costValue; }
      } else if (S.brush === 'start' && !isGoal) {
        S.start = { r: r, c: c }; S.walls.delete(k); delete S.cost[k];
      } else if (S.brush === 'goal' && !isStart) {
        S.goal = { r: r, c: c }; S.walls.delete(k); delete S.cost[k];
      }
    }
    canvas.addEventListener('pointerdown', function (e) {
      painting = true; lastCell = null;
      canvas.setPointerCapture(e.pointerId);
      var rc = cellFromEvent(e);
      if (rc) { applyBrush(rc); lastCell = rc; resetRun(true); }
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      var rc = cellFromEvent(e);
      view.hover = rc;
      if (painting && rc && (!lastCell || rc[0] !== lastCell[0] || rc[1] !== lastCell[1])) {
        if (S.brush === 'start' || S.brush === 'goal') { /* single placement */ }
        else { applyBrush(rc); }
        lastCell = rc;
        resetRun(true);
      } else { paint(); }
    });
    canvas.addEventListener('pointerup', function () { painting = false; lastCell = null; saveGrid(); });
    canvas.addEventListener('pointerleave', function () { view.hover = null; paint(); });

    /* ----- keyboard & resize: registered once per page load, not per rebuild ----- */

    syncFieldVisibility();
    refreshPseudo();
    algoSel.addEventListener('change', refreshPseudo);
    computeCell();
    resetRun(true);
    if (firstVisit) { presetRooms(); resetRun(); saveGrid(); } // friendly start terrain
  }

  function clampEndpoints() {
    S.start.r = Math.max(0, Math.min(S.rows - 1, S.start.r));
    S.start.c = Math.max(0, Math.min(S.cols - 1, S.start.c));
    S.goal.r = Math.max(0, Math.min(S.rows - 1, S.goal.r));
    S.goal.c = Math.max(0, Math.min(S.cols - 1, S.goal.c));
  }

  var firstVisit = false;
  global.LabUI = {
    mount: function (host) {
      root = host;
      toastEl = el('div', { class: 'toast' });
      document.body.appendChild(toastEl);
      strings = meta.i18n;
      var savedLang = store(LANG_KEY);
      lang = (savedLang === 'en' || savedLang === 'fa') ? savedLang : 'fa';
      var savedTheme = store(THEME_KEY);
      document.documentElement.setAttribute('data-theme', savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : (global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
      document.documentElement.setAttribute('lang', lang === 'fa' ? 'fa' : 'en');
      document.documentElement.setAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
      firstVisit = store(GRID_KEY) === null;
      loadGrid();
      clampEndpoints();
      buildChrome();

      global.addEventListener('keydown', function (e) {
        var tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { return; }
        if (e.code === 'Space') { e.preventDefault(); play(); }
        else if (e.code === 'ArrowRight') { e.preventDefault(); if (!runner) { if (!ensureRunner()) { return; } } step(); }
        else if (e.key === 'r' || e.key === 'R') { resetRun(true); }
      });
      global.addEventListener('resize', function () { computeCell(); paint(); });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
