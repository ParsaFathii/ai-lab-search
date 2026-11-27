// Unit tests for the browser core (the exact code shipped in index.html),
// executed outside the browser. Mirrors the Python test suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCore } from './extract_core.mjs';

const scenarios = JSON.parse(await readFile(new URL('./scenarios.json', import.meta.url), 'utf8'));
const core = await loadCore(new URL('../../index.html', import.meta.url).pathname);

function scen(name, override = {}) {
  const s = { ...scenarios[name] };
  delete s.$note;
  delete s.$comment;
  return { ...s, ...override };
}

test('corridor: every algorithm finds the optimal 4-step path', () => {
  for (const algo of core.algorithms) {
    const r = core.runScenario(scen('corridor', { algorithm: algo }));
    assert.equal(r.found, true);
    assert.equal(r.pathLength, 4);
    assert.equal(r.pathCost, 4);
  }
});

test('two-routes: UCS and A* pay 7; BFS is step-optimal but may pay more', () => {
  const ucs = core.runScenario(scen('two-routes', { algorithm: 'ucs' }));
  const astar = core.runScenario(scen('two-routes', { algorithm: 'astar', heuristic: 'manhattan' }));
  const bfs = core.runScenario(scen('two-routes', { algorithm: 'bfs' }));
  assert.equal(ucs.pathCost, 7);
  assert.equal(astar.pathCost, 7);
  assert.equal(bfs.pathLength, 7);
  assert.ok(bfs.pathCost >= ucs.pathCost);
});

test('no-path: failure is reported for every algorithm', () => {
  for (const algo of core.algorithms) {
    const r = core.runScenario(scen('no-path', { algorithm: algo }));
    assert.equal(r.found, false);
    assert.equal(r.pathCost, null);
    assert.ok(r.visitedCount >= 1);
  }
});

test('same-cell start and goal', () => {
  const r = core.runScenario(scen('same-cell'));
  // JSON round-trip: the object comes from a separate V8 context (cross-realm prototype)
  assert.deepEqual(JSON.parse(JSON.stringify(r)),
    { found: true, pathCost: 0, pathLength: 0, visitedCount: 1, frontierPeak: 1 });
});

test('blocked start is reported', () => {
  const r = core.runScenario(scen('blocked-start'));
  assert.equal(r.found, false);
  assert.equal(r.error, 'start-or-goal-blocked');
});

test('A* matches UCS for every admissible heuristic', () => {
  for (const h of ['manhattan', 'euclidean', 'chebyshev', 'zero']) {
    const a = core.runScenario(scen('terrain-maze', { algorithm: 'astar', heuristic: h }));
    const u = core.runScenario(scen('terrain-maze', { algorithm: 'ucs' }));
    assert.equal(a.found, true);
    assert.equal(a.pathCost, u.pathCost, `astar with h=${h} lost optimality`);
    if (h === 'zero') {
      assert.equal(a.visitedCount, u.visitedCount, 'h=0 must reproduce UCS exactly');
    }
  }
});

test('inadmissible heuristic never beats the true optimum', () => {
  const bad = core.runScenario(scen('inadmissible'));
  const opt = core.runScenario(scen('terrain-maze', { algorithm: 'ucs' }));
  assert.equal(bad.found, true);
  assert.ok(bad.pathCost >= opt.pathCost);
});

test('weighted A* bounds', () => {
  const w = core.runScenario(scen('weighted'));
  const opt = core.runScenario(scen('terrain-maze', { algorithm: 'ucs' }));
  assert.equal(w.found, true);
  assert.ok(w.pathCost >= opt.pathCost);
});

test('determinism: identical results on repeated runs', () => {
  for (const algo of core.algorithms) {
    const a = core.runScenario(scen('terrain-maze', { algorithm: algo }));
    const b = core.runScenario(scen('terrain-maze', { algorithm: algo }));
    assert.deepEqual(a, b);
  }
});

test('default state is sane', () => {
  const s = core.defaultState();
  assert.equal(s.algorithm, 'astar');
  assert.ok(s.rows >= 5 && s.cols >= 5);
});
