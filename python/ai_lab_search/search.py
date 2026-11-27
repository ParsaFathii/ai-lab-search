"""Search Lab — Python reference implementation.

A line-by-line mirror of ``src/core.js`` (the browser core): same neighbour
order (N, E, S, W), same frontier ordering (priority, insertion counter), same
stale-entry handling. The two implementations are cross-validated on shared
scenarios (``tests/js/scenarios.json``) and must agree exactly.

Grid model:
    rows x cols cells; ``walls`` is a set of ``"r,c"`` keys; ``cost`` maps
    ``"r,c"`` -> 1..9 (paid when moving INTO that cell; missing key means 1).
"""

from __future__ import annotations

import heapq
import math
from typing import Dict, Generator, Iterable, List, Optional, Set, Tuple

Node = Tuple[int, int]
NEIGHBOURS: Tuple[Node, ...] = ((-1, 0), (0, 1), (1, 0), (0, -1))  # N, E, S, W
ALGORITHMS = ("bfs", "dfs", "ucs", "greedy", "astar", "wastar")
HEURISTICS = ("zero", "manhattan", "euclidean", "chebyshev", "manhattan2")


def key(r: int, c: int) -> str:
    return f"{r},{c}"


def make_heuristic(name: str, goal: Node):
    gr, gc = goal

    def zero(r: int, c: int) -> float:
        return 0.0

    def manhattan(r: int, c: int) -> float:
        return abs(r - gr) + abs(c - gc)

    def euclidean(r: int, c: int) -> float:
        dr, dc = r - gr, c - gc
        return math.sqrt(dr * dr + dc * dc)

    def chebyshev(r: int, c: int) -> float:
        return max(abs(r - gr), abs(c - gc))

    def manhattan2(r: int, c: int) -> float:
        return 2.0 * (abs(r - gr) + abs(c - gc))

    return {
        "zero": zero,
        "manhattan": manhattan,
        "euclidean": euclidean,
        "chebyshev": chebyshev,
        "manhattan2": manhattan2,
    }.get(name, manhattan)


def terrain_cost(cost: Dict[str, int], r: int, c: int) -> int:
    v = cost.get(key(r, c), 1)
    return v if v >= 1 else 1


def default_state() -> dict:
    return {
        "rows": 15, "cols": 25, "walls": set(), "cost": {},
        "start": (7, 2), "goal": (7, 22),
        "algorithm": "astar", "heuristic": "manhattan", "weight": 1,
    }


def _path_of(parent: Dict[str, Optional[str]], goal_k: str) -> List[Node]:
    path: List[Node] = []
    k: Optional[str] = goal_k
    while k is not None:
        r, c = k.split(",")
        path.append((int(r), int(c)))
        k = parent[k]
    path.reverse()
    return path


def run(state: dict) -> Generator[dict, None, None]:
    """Yield the same event stream as the JS core (dict form)."""
    algo = state.get("algorithm", "astar")
    uninformed = algo in ("bfs", "dfs")
    w = max(1.0, float(state.get("weight") or 1)) if algo == "wastar" else 1.0
    h_fn = make_heuristic(state.get("heuristic", "manhattan"), tuple(state["goal"]))
    walls: Set[str] = state["walls"]
    cost: Dict[str, int] = state.get("cost") or {}
    rows, cols = state["rows"], state["cols"]
    start = tuple(state["start"])
    goal = tuple(state["goal"])
    start_k, goal_k = key(*start), key(*goal)

    g: Dict[str, float] = {start_k: 0.0}
    parent: Dict[str, Optional[str]] = {start_k: None}
    closed: Set[str] = set()
    heap: List[Tuple[float, int, str, float]] = []
    counter = 0
    visited_count = 0
    frontier_peak = 0

    def h_of(k: str) -> float:
        r, c = k.split(",")
        return h_fn(int(r), int(c))

    def push(k: str, g_val: float) -> float:
        nonlocal counter
        if algo == "bfs":
            p = float(counter)
        elif algo == "dfs":
            p = float(-counter)
        elif algo == "ucs":
            p = g_val
        elif algo == "greedy":
            p = h_of(k)
        elif algo == "wastar":
            p = g_val + w * h_of(k)
        else:
            p = g_val + h_of(k)
        heapq.heappush(heap, (p, counter, k, g_val))
        counter += 1
        return p

    push(start_k, 0.0)
    frontier_peak = max(frontier_peak, len(heap))

    while heap:
        _, _, k, item_g = heapq.heappop(heap)
        if not uninformed and item_g > g[k]:
            continue  # stale heap entry (lazy deletion)
        gk = g[k]
        closed.add(k)
        visited_count += 1
        h_val = h_of(k)
        r, c = (int(x) for x in k.split(","))
        yield {
            "type": "visit", "node": (r, c), "g": gk, "h": h_val, "f": gk + w * h_val,
            "closedCount": len(closed), "frontierSize": len(heap),
        }

        if k == goal_k:
            path = _path_of(parent, goal_k)
            path_cost = sum(terrain_cost(cost, p[0], p[1]) for p in path[1:])
            yield {
                "type": "done", "found": True, "path": path, "pathCost": path_cost,
                "pathLength": len(path) - 1, "visitedCount": visited_count,
                "frontierPeak": frontier_peak,
            }
            return

        for dr, dc in NEIGHBOURS:
            nr, nc = r + dr, c + dc
            if not (0 <= nr < rows and 0 <= nc < cols):
                continue
            nk = key(nr, nc)
            if nk in walls:
                continue
            edge = 1 if uninformed else terrain_cost(cost, nr, nc)
            tentative = gk + edge
            known = nk in g
            if uninformed:
                if not known:
                    g[nk] = tentative
                    parent[nk] = k
                    pr = push(nk, tentative)
                    frontier_peak = max(frontier_peak, len(heap))
                    yield {"type": "push", "node": (nr, nc), "parent": (r, c), "g": tentative, "priority": pr}
            else:
                if not known or tentative < g[nk]:
                    g[nk] = tentative
                    parent[nk] = k
                    closed.discard(nk)  # allow re-expansion (h not consistent)
                    pr = push(nk, tentative)
                    frontier_peak = max(frontier_peak, len(heap))
                    yield {
                        "type": "update" if known else "push", "node": (nr, nc),
                        "parent": (r, c), "g": tentative, "priority": pr,
                    }

    yield {
        "type": "done", "found": False, "path": [], "pathCost": None,
        "pathLength": None, "visitedCount": visited_count, "frontierPeak": frontier_peak,
    }


def run_scenario(scenario: dict) -> dict:
    """Run a scenario (JSON-friendly dict) and return a JSON-friendly summary."""
    state = {
        "rows": scenario["rows"], "cols": scenario["cols"],
        "walls": set(scenario.get("walls") or []),
        "cost": {k: int(v) for k, v in (scenario.get("cost") or {}).items()},
        "start": tuple(scenario["start"]), "goal": tuple(scenario["goal"]),
        "algorithm": scenario.get("algorithm", "astar"),
        "heuristic": scenario.get("heuristic", "manhattan"),
        "weight": scenario.get("weight"),
    }
    start_k, goal_k = key(*state["start"]), key(*state["goal"])
    if start_k in state["walls"] or goal_k in state["walls"]:
        return {"found": False, "pathCost": None, "pathLength": None,
                "visitedCount": 0, "frontierPeak": 0, "error": "start-or-goal-blocked"}
    if state["start"] == state["goal"]:
        return {"found": True, "pathCost": 0, "pathLength": 0,
                "visitedCount": 1, "frontierPeak": 1}

    done = None
    for ev in run(state):
        if ev["type"] == "done":
            done = ev
            break
    if done is None:
        done = {"found": False, "pathCost": None, "pathLength": None,
                "visitedCount": 0, "frontierPeak": 0, "error": "no-terminal-event"}
    return {
        "found": done["found"], "pathCost": done["pathCost"],
        "pathLength": done["pathLength"], "visitedCount": done["visitedCount"],
        "frontierPeak": done["frontierPeak"],
    }
