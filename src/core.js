/* Search Lab — pure algorithm core.
 * Contract: no DOM, no network, deterministic. The same file is loaded by the
 * page and executed by node:test (tests/js) for unit tests and cross-validation
 * against the Python reference implementation.
 *
 * Grid model:
 *   rows x cols cells; walls is a Set of "r,c" keys; cost maps "r,c" -> 1..9
 *   (terrain cost paid when MOVING INTO that cell; missing key means 1).
 * Neighbour order is fixed: N, E, S, W — identical to the Python reference.
 * The frontier is one binary heap ordered by (priority, insertionCounter), which
 * reproduces BFS (min counter), DFS (max counter), UCS (g), greedy (h) and
 * A* and weighted A* (g + w*h) with exactly reproducible tie-breaking.
 */
(function (global) {
  'use strict';

  var NEIGHBOURS = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // N, E, S, W

  function key(r, c) { return r + ',' + c; }
  function parseKey(k) { var p = k.split(','); return [Number(p[0]), Number(p[1])]; }

  /* ---------------- heap ---------------- */
  function less(x, y) { return x.p < y.p || (x.p === y.p && x.c < y.c); }

  function Heap() { this.a = []; }
  Heap.prototype.push = function (item) {
    var a = this.a; a.push(item); var i = a.length - 1;
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (less(a[i], a[p])) { var t = a[i]; a[i] = a[p]; a[p] = t; i = p; } else { break; }
    }
  };
  Heap.prototype.pop = function () {
    var a = this.a, top = a[0], last = a.pop();
    if (a.length > 0) {
      a[0] = last; var i = 0;
      for (;;) {
        var l = 2 * i + 1, r = l + 1, m = i;
        if (l < a.length && less(a[l], a[m])) { m = l; }
        if (r < a.length && less(a[r], a[m])) { m = r; }
        if (m === i) { break; }
        var t2 = a[i]; a[i] = a[m]; a[m] = t2; i = m;
      }
    }
    return top;
  };
  Object.defineProperty(Heap.prototype, 'size', { get: function () { return this.a.length; } });

  /* ---------------- heuristics ---------------- */
  function makeHeuristic(name, goal) {
    switch (name) {
      case 'zero': return function (r, c) { return 0; };
      case 'euclidean': return function (r, c) { var dr = r - goal.r, dc = c - goal.c; return Math.sqrt(dr * dr + dc * dc); };
      case 'chebyshev': return function (r, c) { return Math.max(Math.abs(r - goal.r), Math.abs(c - goal.c)); };
      case 'manhattan2': return function (r, c) { return 2 * (Math.abs(r - goal.r) + Math.abs(c - goal.c)); };
      case 'manhattan':
      default: return function (r, c) { return Math.abs(r - goal.r) + Math.abs(c - goal.c); };
    }
  }

  function terrainCost(cost, r, c) {
    var v = cost[key(r, c)];
    return (typeof v === 'number' && v >= 1) ? v : 1;
  }

  function priorityOf(algo, g, h, w) {
    switch (algo) {
      case 'bfs': return null; // handled via counter
      case 'dfs': return null; // handled via counter
      case 'ucs': return g;
      case 'greedy': return h;
      case 'wastar': return g + w * h;
      case 'astar':
      default: return g + h;
    }
  }

  function pathOf(parent, goalK) {
    var path = [], k = goalK;
    while (k !== null && k !== undefined) { path.push(parseKey(k)); k = parent.get(k); }
    return path.reverse();
  }

  /* ---------------- the search engine ----------------
   * Yields events:
   *   {type:'push',   node, parent, g, priority}
   *   {type:'update', node, parent, g, priority}   // re-pushed with a better g
   *   {type:'visit',  node, g, h, f}               // node popped/expanded
   *   {type:'done',  found, path, pathCost, pathLength, visitedCount, frontierPeak}
   */
  function* runGenerator(state) {
    var algo = state.algorithm || 'astar';
    var uninformed = (algo === 'bfs' || algo === 'dfs');
    var w = (algo === 'wastar') ? Math.max(1, Number(state.weight) || 1) : 1;
    var hFn = makeHeuristic(state.heuristic, state.goal);
    var walls = state.walls;
    var cost = state.cost || {};
    var rows = state.rows, cols = state.cols;
    var startK = key(state.start.r, state.start.c);
    var goalK = key(state.goal.r, state.goal.c);

    var g = new Map(); g.set(startK, 0);
    var parent = new Map(); parent.set(startK, null);
    var closed = new Set();
    var frontier = new Heap();
    var counter = 0;
    var visitedCount = 0;
    var frontierPeak = 0;

    function hOf(k) { var rc = parseKey(k); return hFn(rc[0], rc[1]); }
    function push(k, par, gVal) {
      var item = { p: null, c: counter++, k: k, g: gVal };
      if (algo === 'bfs') { item.p = item.c; }
      else if (algo === 'dfs') { item.p = -item.c; }
      else { item.p = priorityOf(algo, gVal, hOf(k), w); }
      frontier.push(item);
      return item.p;
    }

    push(startK, null, 0);
    frontierPeak = Math.max(frontierPeak, frontier.size);

    while (frontier.size > 0) {
      var item = frontier.pop();
      var k = item.k;
      if (!uninformed && item.g > g.get(k)) { continue; } // stale heap entry (lazy deletion)
      var gk = g.get(k);
      closed.add(k);
      visitedCount++;
      var hVal = hOf(k);
      var rc = parseKey(k);
      yield {
        type: 'visit', node: rc, g: gk, h: hVal, f: gk + w * hVal,
        closedCount: closed.size, frontierSize: frontier.size
      };

      if (k === goalK) {
        var path = pathOf(parent, goalK);
        var pathCost = 0;
        for (var i = 1; i < path.length; i++) { pathCost += terrainCost(cost, path[i][0], path[i][1]); }
        yield {
          type: 'done', found: true, path: path, pathCost: pathCost,
          pathLength: path.length - 1, visitedCount: visitedCount, frontierPeak: frontierPeak
        };
        return;
      }

      for (var n = 0; n < NEIGHBOURS.length; n++) {
        var nr = rc[0] + NEIGHBOURS[n][0], nc = rc[1] + NEIGHBOURS[n][1];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) { continue; }
        var nk = key(nr, nc);
        if (walls.has(nk)) { continue; }
        var edge = uninformed ? 1 : terrainCost(cost, nr, nc);
        var tentative = gk + edge;
        var known = g.has(nk);
        if (uninformed) {
          if (!known) {
            g.set(nk, tentative); parent.set(nk, k);
            var pr0 = push(nk, k, tentative);
            frontierPeak = Math.max(frontierPeak, frontier.size);
            yield { type: 'push', node: [nr, nc], parent: rc, g: tentative, priority: pr0 };
          }
        } else {
          if (!known || tentative < g.get(nk)) {
            var isUpdate = known;
            g.set(nk, tentative); parent.set(nk, k);
            closed.delete(nk); // allow re-expansion (needed when h is not consistent)
            var pr = push(nk, k, tentative);
            frontierPeak = Math.max(frontierPeak, frontier.size);
            yield { type: isUpdate ? 'update' : 'push', node: [nr, nc], parent: rc, g: tentative, priority: pr };
          }
        }
      }
    }

    yield { type: 'done', found: false, path: [], pathCost: null, pathLength: null, visitedCount: visitedCount, frontierPeak: frontierPeak };
  }

  /* Run without keeping intermediate events; returns a JSON-friendly summary. */
  function normCell(x) { return Array.isArray(x) ? { r: x[0], c: x[1] } : { r: x.r, c: x.c }; }

  function runScenario(scenario) {
    var state = {
      rows: scenario.rows, cols: scenario.cols,
      walls: new Set(scenario.walls || []),
      cost: scenario.cost || {},
      start: normCell(scenario.start), goal: normCell(scenario.goal),
      algorithm: scenario.algorithm, heuristic: scenario.heuristic,
      weight: scenario.weight
    };
    if (state.walls.has(key(state.start.r, state.start.c)) ||
        state.walls.has(key(state.goal.r, state.goal.c))) {
      return { found: false, pathCost: null, pathLength: null, visitedCount: 0, frontierPeak: 0, error: 'start-or-goal-blocked' };
    }
    if (state.start.r === state.goal.r && state.start.c === state.goal.c) {
      return { found: true, pathCost: 0, pathLength: 0, visitedCount: 1, frontierPeak: 1 };
    }
    var it = runGenerator(state), ev = null, done = null;
    for (;;) {
      var r = it.next();
      if (r.done) { break; }
      ev = r.value;
      if (ev.type === 'done') { done = ev; break; }
    }
    if (!done) { done = { found: false, pathCost: null, pathLength: null, visitedCount: 0, frontierPeak: 0, error: 'no-terminal-event' }; }
    return {
      found: done.found, pathCost: done.pathCost, pathLength: done.pathLength,
      visitedCount: done.visitedCount, frontierPeak: done.frontierPeak
    };
  }

  function defaultState() {
    return {
      rows: 15, cols: 25,
      walls: [], cost: {},
      start: { r: 7, c: 2 }, goal: { r: 7, c: 22 },
      algorithm: 'astar', heuristic: 'manhattan', weight: 1
    };
  }

  global.LabCore = {
    run: runGenerator,
    runScenario: runScenario,
    defaultState: defaultState,
    heuristics: ['zero', 'manhattan', 'euclidean', 'chebyshev', 'manhattan2'],
    algorithms: ['bfs', 'dfs', 'ucs', 'greedy', 'astar', 'wastar']
  };
})(typeof window !== 'undefined' ? window : globalThis);
