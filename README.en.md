# Search Lab: From BFS to A*

**An interactive, step-by-step environment for learning uninformed and informed search algorithms on an editable grid — bilingual (Persian/English), zero installation.**

[![CI](https://github.com/ParsaFathii/ai-lab-search/actions/workflows/ci.yml/badge.svg)](https://github.com/ParsaFathii/ai-lab-search/actions)
[![Demo](https://img.shields.io/badge/Live-Demo-4f46e5)](https://parsafathii.github.io/ai-lab-search/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue)](LICENSE)

**🔗 Live demo:** <https://parsafathii.github.io/ai-lab-search/>
**مستندات فارسی:** [README.md](README.md)

Author: **Parsa Fathi** · [GitHub](https://github.com/ParsaFathii)

---

## 1. Project Overview

This project is an interactive laboratory for the Artificial Intelligence course: a single self-contained web page that runs six classic search algorithms (BFS, DFS, UCS, greedy best-first, A* and weighted A*) step by step on an editable grid, exposing their internal state. You draw walls, paint terrain costs, move the start and goal, switch heuristics, and watch the open set and the closed set fill in real time. All algorithms are implemented from scratch; the browser implementation is automatically cross-validated against an independent Python reference on 48 scenarios (section 18). The page works fully offline, defaults to right-to-left Persian, and switches to English with one click.

## 2. Educational Objective

The goal is not to memorise definitions but to observe behaviour and build intuition. Reading pseudocode does not show *why* greedy search returns bad paths despite being fast, or why A* with a zero heuristic degenerates into Dijkstra. Here those claims become measurable numbers: in the "two routes" scenario (section 18) BFS returns a path of cost 19 while A* returns cost 7 — both 7 moves long. Seeing is believing.

## 3. University Concepts Covered

| Concept | Coverage |
|---|---|
| Breadth-first / depth-first search | step-by-step run, comparison, tests |
| Uniform-cost search (Dijkstra) | run, contrasted with BFS on weighted grids |
| Greedy best-first search | suboptimality shown with real numbers |
| A* and heuristic functions | five selectable heuristics |
| Admissibility and consistency | deliberately inadmissible "Manhattan × 2" + the math |
| Weighted A* (f = g + w·h) | w slider from 1 to 5 |
| Node re-opening under inconsistent h | implemented and explained (section 7) |
| Open set / closed set semantics | live visualisation of both + peak frontier size |

These topics sit in the first third of intro AI courses such as UC Berkeley CS188, Stanford CS221 and CMU 15-381, and correspond to chapters 3–4 of Russell & Norvig.

## 4. Learning Objectives

After working with the lab a student should be able to:
1. Explain the difference between step-optimality (BFS) and cost-optimality (UCS/A*) with a concrete example.
2. Say what f, g and h measure and why A* with h=0 is exactly Dijkstra.
3. Demonstrate, with numbers, that an inadmissible heuristic voids the optimality guarantee.
4. Predict — then verify — which algorithm visits fewest nodes on a given grid.
5. Describe the effect of w in weighted A* on speed (visits) versus quality (path cost).
6. Map the pseudocode of each algorithm onto what is on the screen.

## 5. Prerequisites

Data structures (queue, stack, priority queue/heap, adjacency graphs); basic algebra; elementary familiarity with JavaScript or Python if you plan to read the code. Using the demo alone requires nothing.

## 6. Intuitive Explanation

Picture three couriers who must travel from house A to house B. **BFS** is a wavefront spreading from A: it methodically measures all equidistant streets and is guaranteed the fewest turns, but it ignores that some streets are congested (expensive). **Dijkstra/UCS** walks whichever road has been cheapest so far — an accountant who only looks at money already spent; eventually reliable, but it may patiently survey the whole city. **A\*** pairs the accountant with a map-reader: besides g it also counts the "straight-line estimate to the destination" h and opens the node minimising the sum — neither a pure optimist (greedy, which only sees h and falls into traps) nor a pure pessimist (Dijkstra, which forgets the goal entirely).

## 7. Mathematical Foundations

The problem is a weighted graph $G=(V,E)$ with non-negative edges; grid cells are vertices and each move costs the terrain cost of the destination cell $c(u,v)\in\{1..9\}$. BFS and DFS treat all edges as unit weight — the classic "unweighted/weighted graph" distinction.

$$g(n) = \text{best found cost from start to } n,\qquad h(n) = \text{estimate of remaining cost},\qquad f(n) = g(n) + w\cdot h(n)$$

| Algorithm | Priority key | Optimal in |
|---|---|---|
| BFS | insertion order (FIFO) | number of moves |
| DFS | reverse insertion order (LIFO) | nothing |
| UCS | $g(n)$ | cost |
| Greedy | $h(n)$ | nothing |
| A* ($w{=}1$) | $g(n)+h(n)$ | cost, if $h$ admissible |
| Weighted A* | $g(n)+w\,h(n)$ | cost within factor $w$ |

**Admissibility:** $h(n) \le h^*(n)$ for all $n$, where $h^*$ is the true optimal remaining cost. The optimality theorem of Hart, Nilsson & Raphael (1968) — extended by Dechter & Pearl — states that with an admissible h and goal test **on pop**, A* returns an optimal path. Zero, Manhattan, Euclidean and Chebyshev are admissible for 4-way movement; "Manhattan × 2" is deliberately not.

**Consistency:** $h(u) \le c(u,v) + h(v)$ for every edge. Then f is non-decreasing along paths and each node is expanded at most once. With a merely admissible h (Euclidean on some weighted graphs), a node may re-enter the queue with a better g; this implementation supports re-opening (lazy deletion + removal from the closed set) to preserve optimality.

**Heuristics for 4-way movement:** with goal $(r_g,c_g)$:
$h_{\text{manhattan}} = |r_n-r_g|+|c_n-c_g|$, $h_{\text{chebyshev}} = \max(|r_n-r_g|,|c_n-c_g|)$, $h_{\text{euclidean}} = \sqrt{(r_n-r_g)^2+(c_n-c_g)^2}$, $h_{\text{manhattan2}} = 2h_{\text{manhattan}}$.

## 8. The Algorithm

All six algorithms share one engine: a priority queue keyed by $K$ with lazy deletion. A node is unseen, in the frontier, or closed. BFS/DFS mark nodes seen on push (the textbook form); UCS/greedy/A*/weighted-A* keep a g-map initialised to infinity and re-insert on improvement. The goal test happens **on pop** in every algorithm — exactly what makes UCS and A* provably optimal (the "test on push" variant is faster but suboptimal and deliberately not used). Neighbour order is fixed (N, E, S, W) and ties in $K$ break by insertion counter, which is why the browser and Python outputs are bit-identical (section 18).

## 9. Step-by-Step Walkthrough

Press "Step" in the demo and follow (colours in the legend):
1. **Start:** cell A enters the frontier (orange) with g=0; frontier chip = 1.
2. **Expand:** A turns closed (light purple), visited chip = 1; its free neighbours enter the frontier with g = 1 + terrain cost.
3. **Next pick:** in A*, the frontier cell with the smallest f=g+h pops; equal f resolves to the earlier-inserted one.
4. **Improvement:** if a neighbour becomes cheaper via the new path, its g updates, its parent changes and it re-enters the queue (the "update" event in the log panel).
5. **Finish:** when B itself pops, the path is reconstructed from the parent map, drawn in green, and the path length/cost chips show the final numbers.

## 10. Pseudocode

```
UCS / A*  (only the key K differs)
──────────────────────────────────────
K(n) = g(n)                     for UCS
K(n) = g(n) + w·h(n)            for weighted A* (w=1 -> A*)

g[start] <- 0 ;  parent[start] <- NIL
PQ <- { (K(start), start) }
while PQ not empty:
    n <- entry with smallest (K, insertion time)      # lazy deletion
    if the g stored in that PQ entry is stale: continue
    if n is goal: return path reconstructed from parent
    add n to closed
    for each neighbour v of n with edge cost c:
        if g[n] + c < g[v]:
            g[v] <- g[n] + c ;  parent[v] <- n
            remove v from closed                        # re-opening
            PQ <- { (K(v), v) }
```

BFS and DFS pseudocode (both languages) are included in the demo's "Pseudocode" panel.

## 11. Time and Space Complexity

With $V$ free cells and $E \le 4V$ edges: each node closes at most once and each g-improvement causes at most one insertion, so all six algorithms run in $O((V+E)\log V)$ time with a binary heap (this implementation) and $O(V)$ space for g, parents, closed set and queue. In textbook terms with branching factor $b$ and solution depth $d$: BFS costs $O(b^d)$ time and memory; DFS $O(b^d)$ time but $O(d)$ memory; UCS is $O(b^{1+\lfloor C^*/\varepsilon\rfloor})$; A* is exponential in the worst case but in practice surveys only part of the space. A concrete number: on this project's terrain-maze scenario A* reached the optimum with 19 expansions while UCS took 44 and BFS 51 — h pruned exactly the unnecessary work.

## 12. Architecture and Project Structure

```
ai-lab-search/
├── index.html              # build output: one self-contained file (produced by scripts/build.py)
├── src/
│   ├── core.js             # pure algorithm core (no DOM, deterministic)
│   ├── ui.js               # DOM building, grid editor, playback loop
│   ├── styles.css          # design system (light/dark, RTL/LTR)
│   └── meta.json           # config + bilingual UI dictionary
├── python/
│   ├── ai_lab_search/      # Python reference implementation (mirrors core.js)
│   └── tests/              # pytest suite (10 tests)
├── tests/js/               # node:test suite on the shipped code + shared scenarios
├── scripts/
│   ├── build.py            # assembles the self-contained index.html (embedded font)
│   └── tools.py            # serve / cross / record / check
├── docs/media/             # real screenshots and GIFs recorded from the app
└── .github/workflows/      # CI and GitHub Pages publishing
```

Golden rule: `core.js` and `search.py` reference **no** DOM or environment; all randomness is banned so both outputs stay exact and reproducible.

## 13. Screenshots

| Desktop (Persian) | With the comparison table |
|---|---|
| ![Persian desktop](docs/media/screenshot-desktop-fa.png) | ![Comparison table](docs/media/screenshot-desktop-fa-compare.png) |

| English view | Mobile (Persian, 390px) |
|---|---|
| ![English desktop](docs/media/screenshot-desktop-en.png) | ![Mobile](docs/media/screenshot-mobile-fa.png) |

## 14. Recorded GIFs

The GIF below is a real recording of the page (played back at ×8): A* on the default terrain — orange frontier, purple closed set, green final path.

![A* run on the grid](docs/media/demo.gif)

## 15. Live Demo

**<https://parsafathii.github.io/ai-lab-search/>** — no install, no account, works on phone and desktop. (Deployed from `main` by GitHub Actions.)

## 16. Using the Online Demo

1. Pick an algorithm in the Controls panel (default: A* with Manhattan).
2. Draw walls or paint terrain 1–9 — an expensive cell changes *which* path is best, not just its length.
3. "Run" for continuous playback, "Step" for single steps, "Reset" to restart. Shortcuts: Space, →, R.
4. "Compare on this grid" silently runs all six algorithms and tabulates the results.
5. The top buttons switch language (Persian ⇄ English) and light/dark theme.

## 17. Local Installation and Running

```bash
git clone https://github.com/ParsaFathii/ai-lab-search.git
cd ai-lab-search
python -I scripts/build.py          # produce the self-contained index.html
python -I scripts/tools.py serve    # open the printed URL in a browser
```

(For offline use, first run `python -I scripts/build.py` to produce `index.html`; the Vazirmatn font is fetched from its official repository on the first build and cached in `assets/fonts/`, so later builds are fully offline.)

Tests: `python -m pytest python/tests -q` and `node --test tests/js/search.test.mjs` — cross-validation: `python -I scripts/tools.py cross` — full repo check: `python -I scripts/tools.py check`.

## 18. Worked Examples

All numbers below are actual outputs of `python -I scripts/tools.py cross` (full log: `docs/cross-results.txt`) and are reproducible.

**Example 1 — "two routes" (3×6, a wall in the middle, the northern detour crosses cost-5 cells):** two equal-length (7-move) paths exist; the northern one is expensive.

| Algorithm | Path cost | Length | Nodes visited |
|---|---|---|---|
| BFS | **19** | 7 | 17 |
| DFS | 7 | 7 | 8 |
| UCS (Dijkstra) | **7** | 7 | 14 |
| Greedy | **19** | 7 | 8 |
| A* (Manhattan) | **7** | 7 | 12 |

BFS is move-optimal yet picked the expensive path (19 versus 7) — precisely the unweighted/weighted distinction. Greedy, staring only at the distance to the goal, fell into the same trap with just 8 expansions.

**Example 2 — "terrain maze" (7×9):**

| Algorithm | Cost | Length | Visited |
|---|---|---|---|
| BFS | 16 | 10 | 51 |
| DFS | 18 | 18 | 32 |
| UCS | **10** | **10** | 44 |
| Greedy | 16 | 10 | **11** |
| A* (Manhattan) | **10** | **10** | **19** |
| Weighted A* (w=2) | 10 | 10 | 12 |

A* found UCS's optimal path with fewer than half the expansions; greedy reached a 60% more expensive path with 11 expansions. An honest scientific note: on this grid the inadmissible "Manhattan × 2" in A* happened to still return cost 10 (with only 12 visits) — inadmissibility removes the *guarantee*, not necessarily the optimality; on "two routes" the same heuristic returns the cost-19 path.

**Example 3 — no path:** with a fully walled column, every algorithm drains its queue and reports failure; the visited chip shows how many nodes it had to explore to prove it.

## 19. Suggested Experiments

1. **h=0 versus UCS:** set A* with the zero heuristic and compare with UCS — the visited column must match (an automated test asserts this).
2. **Weak versus strong pruning:** run A* with Euclidean versus Chebyshev on the default terrain and compare expansions; which h carries more information?
3. **The w ladder:** sweep w from 1 to 5 in weighted A* and sketch the visits-versus-cost curve.
4. **Greedy trap:** build a grid whose straight-to-goal direction is walled; run greedy and watch the expensive backtrack.
5. **Terrain instead of walls:** make a short path of cost-9 cells and a long path of cost-1 cells; which algorithm returns which?
6. **Memory comparison:** record the peak frontier chip for BFS versus DFS on a long maze.

## 20. Student Exercises

1. Define `h_octile` for diagonal movement (8 neighbours, $\sqrt{2}$ for diagonals) and prove admissibility. (Edit `src/core.js` and `python/ai_lab_search/search.py`.)
2. Add goal-test-on-push to A* and use the two-routes grid to show why optimality breaks.
3. Implement iterative deepening (IDS) as a seventh algorithm; which column of the comparison table stays unchanged?
4. Prove that Manhattan is consistent on a 4-connected grid with minimum cell cost 1.
5. Build two different admissible heuristics that change A* expansions by more than 2× on a weighted grid.
6. Add a g-improvement counter to the Python reference: on which scenario is it maximal, and what does that say about consistency?
7. Extend the comparison table with peak frontier size and rank the six algorithms by memory.
8. Add a "multiple paths" mode that shows 3 distinct optimal paths (continue the search to the end of the optimal layer).

## 21. Conceptual Questions

1. Why must the goal test happen on pop for A* to stay optimal?
2. If $h_1$ and $h_2$ are both admissible, is $\max(h_1,h_2)$ admissible? Why does that matter for efficiency?
3. Under what conditions can DFS reach a path with $O(d)$ memory while BFS needs $O(b^d)$?
4. Why does a consistent h never re-open a node while a merely admissible h may?
5. With all terrain costs set to 1, what is the difference between BFS and UCS — in output and in visits?
6. What does weighted A* with $w=5$ sacrifice and gain? What does it approach as $w\to\infty$?

## 22. Answers and Solution Hints

1. **Pop versus push:** pushing only proves *a* path exists, not the best one; a smaller f may still sit in the queue. Popping guarantees no smaller f remains. (The 19-versus-7 comparison makes this concrete.)
2. **Max of heuristics:** $\max(h_1,h_2)\le h^*$ since both are; it dominates each, so A* has more information and expands less — the principle of heuristic combination.
3. **DFS:** when the solution is deep and shallow branches are many, DFS dives without storing a frontier — at the price of optimality.
4. **Re-opening:** consistency makes f non-decreasing along paths, so the first pop already has the best g; without it, a better g may appear later and the node must re-open.
5. **Uniform terrain:** same path, but UCS usually pays equal-or-more visits because it orders by g and maintains the queue; on uniform graphs both behave layer by layer.
6. **w=5:** the guarantee weakens from optimal to within-w-of-optimal, while the search commits harder toward the goal and visits less; as $w\to\infty$ it converges to pure greedy.

## 23. Common Pitfalls and Key Points

- **"A* is always optimal"** — no; only with an admissible h and goal-test-on-pop. Try "Manhattan × 2".
- **"Greedy is faster than A\*"** — usually in visits (11 vs 19 in Example 2) but the output can be worse (16 vs 10); fast without correct is meaningless.
- **Confusing path cost with path length:** here each move costs the terrain of the *destination* cell; the start cell is not charged.
- **Expecting re-opening with a consistent h:** seeing "update" events in the log means your h is inconsistent — that's a lesson, not a bug.
- **Fair comparisons:** before comparing two runs, confirm the grid, endpoints and heuristic are unchanged.
- To reproduce the numbers of section 18: `python -I scripts/tools.py cross` (expected: 48/48 identical).

## 24. References

1. Hart, P. E., Nilsson, N. J., Raphael, B. (1968). *A Formal Basis for the Heuristic Determination of Minimum Cost Paths*. IEEE Trans. SSC, 4(2), 100–107.
2. Dijkstra, E. W. (1959). *A Note on Two Problems in Connexion with Graphs*. Numerische Mathematik, 1, 269–271.
3. Dechter, R., Pearl, J. (1985). *Generalized Best-First Search Strategies and the Optimality of A\**. Journal of the ACM, 32(3), 505–536.
4. Russell, S., Norvig, P. (2021). *Artificial Intelligence: A Modern Approach*, 4th ed., Global Edition — chapters 3–4 (search).
5. Felner, A. (2018). *Dijkstra's Algorithm versus Uniform Cost Search or a Case Against Dijkstra's Algorithm*. SoCS.
6. Python [heapq](https://docs.python.org/3/library/heapq.html) documentation; on the JavaScript side, the binary heap in `src/core.js`.

## 25. Contributing

Contributions are welcome! Process: (1) open an Issue describing the problem or proposal; (2) create a branch; (3) add tests with every new behaviour; (4) make sure `python -m pytest python/tests -q`, `node --test tests/js/search.test.mjs`, `python -I scripts/tools.py cross` and `python -I scripts/tools.py check` all pass; (5) send a Pull Request with a clear description. Code rules: the core stays pure (no DOM), every UI string is added to both languages in `src/meta.json`, and media is only ever produced from real recordings of the page.

## 26. License and Copyright

Code is released under the [MIT License](LICENSE). The [Vazirmatn](https://github.com/rastikerdar/vazirmatn) font is under the SIL Open Font License 1.1 (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).

Copyright © 2026 Parsa Fathi
