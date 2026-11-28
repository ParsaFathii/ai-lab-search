# Changelog

All notable changes to this project are documented here. The format follows
Keep a Changelog (https://keepachangelog.com/en/1.1.0/) and the project uses
Semantic Versioning (https://semver.org/).

## [1.0.1] - 2026-11-28

### Fixed
- Badge labels are now English (shields.io garbles Persian text) and the CI
  badge shows the live workflow status in both READMEs.
- Two punctuation typos in the Persian README.
- The live demo now publishes through the Pages workflow after enabling
  GitHub Actions as the Pages source.

## [1.0.0] - 2026-11-27

### Added
- Six search algorithms on an editable grid: BFS, DFS, UCS, greedy
  best-first, A* and weighted A* (w slider).
- Five heuristics including a deliberately inadmissible one
  (Manhattan x 2) for teaching admissibility.
- Step / play / pause / reset transport with speeds x0.5 to x8 and
  keyboard shortcuts (Space, ArrowRight, R).
- Live open-set / closed-set visualisation, current node, final path,
  stat chips (visited, frontier, path length, path cost, steps) and an
  event log.
- "Compare on this grid" table running all six algorithms silently.
- Persian (RTL) and English (LTR) UI with instant switching; light and
  dark themes; responsive layout down to 390 px.
- Python reference implementation mirroring the browser core, 10 pytest
  tests, 10 node:test tests on the shipped code, and a cross-validation
  command (`scripts/tools.py cross`, 48/48 identical at release).
- Repository check command (media, docs, i18n, license, secrets) and
  CI + GitHub Pages workflows.
