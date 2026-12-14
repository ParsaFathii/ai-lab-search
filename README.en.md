# Search Lab — from BFS to A*

Six classic search algorithms — BFS, DFS, UCS, greedy best-first, A* and weighted A* — running step by step on an editable grid, with the open and closed sets drawn live. I built it for the AI course to see the difference between "optimal in number of moves" and "optimal in cost" (and what an inadmissible heuristic actually does) instead of just reading pseudocode.

**Live demo:** <https://parsafathii.github.io/ai-lab-search/>

![desktop](docs/media/screenshot-desktop-en.png)

In the demo you can draw walls, assign tile costs 1–9, move the start and goal, pick one of five heuristics (Manhattan×2 is inadmissible and shows nodes being reopened), drag the weighted-A* w slider from 1 to 5, and compare all six algorithms on the same grid. Keys: Space run, → single step, R reset. Bilingual (Persian/English) and fully offline.

## Repo layout

- `src/` — algorithm core and demo UI
- `python/ai_lab_search/` — Python reference implementation
- `tests/js/` and `python/tests/` — tests in both languages
- `scripts/build.py` — builds the self-contained `index.html`
- `scripts/tools.py` — `serve` / `cross` / `record` / `check`
- `docs/media/` — screenshots and the demo GIF

## Running locally

```bash
python -I scripts/build.py
python -I scripts/tools.py serve
```

The JavaScript core and the Python reference are cross-validated on 48 scenarios via `python -I scripts/tools.py cross`; the full output is kept in `docs/cross-results.txt`.

## The rest of the series

[Games](https://github.com/ParsaFathii/ai-lab-game) · [CSP](https://github.com/ParsaFathii/ai-lab-csp) · [Logic](https://github.com/ParsaFathii/ai-lab-logic) · [MDP](https://github.com/ParsaFathii/ai-lab-mdp)

[فارسی](README.md) · License: [MIT](LICENSE)
