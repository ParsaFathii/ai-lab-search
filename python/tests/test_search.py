"""Tests for the Python reference implementation of the Search Lab.

Scientific checks (optimality relationships, admissibility, determinism) plus
shared-scenario behaviour. The same scenarios are executed by the JS unit tests
and by the cross-validation script.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "python"))

from ai_lab_search import run_scenario  # noqa: E402

SCENARIOS = json.loads((ROOT / "tests" / "js" / "scenarios.json").read_text(encoding="utf-8"))


def scen(name: str, **override) -> dict:
    s = dict(SCENARIOS[name])
    s.pop("$note", None)
    s.pop("$comment", None)
    s.update(override)
    return s


def test_corridor_all_algorithms_find_optimal() -> None:
    for algo in ("bfs", "ucs", "astar", "greedy", "wastar"):
        r = run_scenario(scen("corridor", algorithm=algo))
        assert r["found"] is True
        assert r["pathLength"] == 4
        assert r["pathCost"] == 4


def test_two_routes_ucs_and_astar_are_cost_optimal() -> None:
    ucs = run_scenario(scen("two-routes", algorithm="ucs"))
    astar = run_scenario(scen("two-routes", algorithm="astar", heuristic="manhattan"))
    bfs = run_scenario(scen("two-routes", algorithm="bfs"))
    assert ucs["found"] and astar["found"] and bfs["found"]
    assert ucs["pathCost"] == 7, "cheap southern detour costs 7"
    assert astar["pathCost"] == 7, "A* with admissible h must match UCS cost"
    assert bfs["pathLength"] == 7, "both detours are 7 moves"
    assert bfs["pathCost"] >= ucs["pathCost"], "BFS is step-optimal, not cost-optimal"


def test_no_path_reports_failure() -> None:
    for algo in ("bfs", "dfs", "ucs", "greedy", "astar", "wastar"):
        r = run_scenario(scen("no-path", algorithm=algo))
        assert r["found"] is False
        assert r["pathCost"] is None
        assert r["visitedCount"] >= 1


def test_same_cell() -> None:
    r = run_scenario(scen("same-cell"))
    assert r == {"found": True, "pathCost": 0, "pathLength": 0, "visitedCount": 1, "frontierPeak": 1}


def test_blocked_start_is_reported() -> None:
    r = run_scenario(scen("blocked-start"))
    assert r["found"] is False
    assert r.get("error") == "start-or-goal-blocked"


def test_astar_matches_ucs_for_admissible_heuristics() -> None:
    for h in ("manhattan", "euclidean", "chebyshev", "zero"):
        a = run_scenario(scen("terrain-maze", algorithm="astar", heuristic=h))
        u = run_scenario(scen("terrain-maze", algorithm="ucs"))
        assert a["found"] and u["found"]
        assert a["pathCost"] == u["pathCost"], f"astar with h={h} lost optimality"
        if h == "zero":
            assert a["visitedCount"] == u["visitedCount"], "h=0 must reproduce UCS exactly"


def test_inadmissible_heuristic_stays_found_and_never_cheaper() -> None:
    bad = run_scenario(scen("inadmissible"))
    opt = run_scenario(scen("terrain-maze", algorithm="ucs"))
    assert bad["found"] is True
    assert bad["pathCost"] >= opt["pathCost"], "no heuristic can beat the true optimum"


def test_weighted_astar_bounds() -> None:
    w = run_scenario(scen("weighted"))
    opt = run_scenario(scen("terrain-maze", algorithm="ucs"))
    assert w["found"] is True
    assert w["pathCost"] >= opt["pathCost"]


def test_determinism() -> None:
    for algo in ("bfs", "dfs", "ucs", "greedy", "astar", "wastar"):
        a = run_scenario(scen("terrain-maze", algorithm=algo))
        b = run_scenario(scen("terrain-maze", algorithm=algo))
        assert a == b


def test_all_algorithms_on_all_scenarios_agree_on_feasibility() -> None:
    for name in ("corridor", "two-routes", "terrain-maze"):
        for algo in ("bfs", "dfs", "ucs", "greedy", "astar", "wastar"):
            r = run_scenario(scen(name, algorithm=algo))
            assert r["found"] is True, f"{algo} failed on {name}"
            assert r["pathCost"] >= 1
            assert r["pathLength"] >= 1
