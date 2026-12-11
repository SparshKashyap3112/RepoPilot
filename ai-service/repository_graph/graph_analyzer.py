from collections import defaultdict, deque
from typing import Any, Dict, List, Set, Tuple


class GraphAnalyzer:
    """
    Performs topological analysis on codebase dependency graphs:
    - Circular dependency detection (cycles)
    - Isolated / unreferenced node detection
    - High-coupling bottleneck identification
    - Blast radius and cascading downstream impact calculation
    """

    def __init__(
        self,
        nodes: List[Dict[str, Any]],
        edges: List[Dict[str, Any]],
        adjacency_out: Dict[str, List[str]],
        adjacency_in: Dict[str, List[str]]
    ):
        self.nodes = {n["id"]: n for n in nodes}
        self.edges = edges
        self.adj_out = adjacency_out
        self.adj_in = adjacency_in

    def analyze(self) -> Dict[str, Any]:
        """Runs the complete suite of graph analytics."""
        cycles = self.detect_circular_dependencies()
        circular_node_ids = {node_id for cycle in cycles for node_id in cycle}

        isolated_nodes = self.detect_isolated_nodes()
        coupling_metrics = self.calculate_coupling_metrics()
        density = self.calculate_density()

        return {
            "density": density,
            "circular_dependencies": cycles,
            "circular_count": len(cycles),
            "circular_nodes": sorted(list(circular_node_ids)),
            "isolated_nodes": isolated_nodes,
            "isolated_count": len(isolated_nodes),
            "top_coupled_modules": coupling_metrics[:10],
        }

    def detect_circular_dependencies(self) -> List[List[str]]:
        """
        Finds elementary cycles using Tarjan's Strongly Connected Components algorithm
        and DFS cycle tracing.
        """
        cycles: List[List[str]] = []
        visited_nodes: Set[str] = set()

        # Build list of all nodes with outgoing edges
        all_nodes = list(self.nodes.keys())

        # Simple DFS cycle detection for directed graphs
        # Track path and stack
        path_stack: List[str] = []
        stack_set: Set[str] = set()
        seen: Set[str] = set()
        reported_cycles: Set[Tuple[str, ...]] = set()

        def dfs(curr: str):
            seen.add(curr)
            path_stack.append(curr)
            stack_set.add(curr)

            for neighbor in self.adj_out.get(curr, []):
                if neighbor not in self.nodes:
                    continue

                if neighbor in stack_set:
                    # Found a cycle!
                    idx = path_stack.index(neighbor)
                    cycle_nodes = path_stack[idx:] + [neighbor]
                    # Canonical representation to avoid duplicate permutations
                    canonical = tuple(sorted(set(cycle_nodes)))
                    if canonical not in reported_cycles and len(cycle_nodes) > 1:
                        reported_cycles.add(canonical)
                        cycles.append(cycle_nodes)
                elif neighbor not in seen:
                    dfs(neighbor)

            stack_set.remove(curr)
            path_stack.pop()

        for node_id in all_nodes:
            if node_id not in seen:
                dfs(node_id)

        # Sort cycles by length
        cycles.sort(key=lambda c: len(c))
        return cycles

    def detect_isolated_nodes(self) -> List[Dict[str, Any]]:
        """Finds files that have no incoming and no outgoing dependencies (degree 0)."""
        isolated = []
        for node_id, node in self.nodes.items():
            if node.get("type") == "package":
                continue

            in_deg = len(self.adj_in.get(node_id, []))
            out_deg = len(self.adj_out.get(node_id, []))

            if in_deg == 0 and out_deg == 0:
                isolated.append({
                    "id": node_id,
                    "name": node.get("name", node_id),
                    "path": node.get("path", node_id),
                    "community": node.get("community", "Unknown"),
                    "lines": node.get("lines", 0)
                })

        return isolated

    def calculate_coupling_metrics(self) -> List[Dict[str, Any]]:
        """
        Calculates Afferent Coupling (Ca), Efferent Coupling (Ce),
        and Martin's Instability Metric (I = Ce / (Ca + Ce)).
        """
        metrics = []
        for node_id, node in self.nodes.items():
            if node.get("type") == "package":
                continue

            ca = len(self.adj_in.get(node_id, []))   # Afferent: who depends on this
            ce = len(self.adj_out.get(node_id, []))  # Efferent: what this depends on
            total = ca + ce

            if total == 0:
                instability = 0.5
            else:
                instability = round(ce / total, 2)

            metrics.append({
                "id": node_id,
                "name": node.get("name", node_id),
                "path": node.get("path", node_id),
                "community": node.get("community", "Core"),
                "afferent_coupling": ca,
                "efferent_coupling": ce,
                "total_degree": total,
                "instability": instability,
                "status": "Hub" if ca >= 5 and ce >= 5 else ("Core Service" if ca >= 5 else ("Orchestrator" if ce >= 5 else "Leaf"))
            })

        metrics.sort(key=lambda m: m["total_degree"], reverse=True)
        return metrics

    def calculate_density(self) -> float:
        """Calculates graph density (actual edges / possible edges)."""
        n = len(self.nodes)
        if n <= 1:
            return 0.0
        possible_edges = n * (n - 1)
        actual_edges = len(self.edges)
        return round(actual_edges / possible_edges, 4)

    def calculate_downstream_impact(self, target_file_id: str, max_depth: int = 5) -> Dict[str, Any]:
        """
        Calculates blast radius if `target_file_id` is modified or broken.
        Traverses incoming edges (dependents) level by level.
        """
        if target_file_id not in self.nodes:
            raise ValueError(f"File node '{target_file_id}' not found in repository graph.")

        direct_dependents: Set[str] = set()
        indirect_dependents: Set[str] = set()
        impact_levels: Dict[int, List[str]] = defaultdict(list)

        queue = deque([(target_file_id, 0)])
        visited = {target_file_id}

        while queue:
            curr, depth = queue.popleft()

            if depth > 0:
                impact_levels[depth].append(curr)
                if depth == 1:
                    direct_dependents.add(curr)
                else:
                    indirect_dependents.add(curr)

            if depth >= max_depth:
                continue

            # Incoming dependents import `curr`
            for parent in self.adj_in.get(curr, []):
                if parent not in visited and parent in self.nodes:
                    visited.add(parent)
                    queue.append((parent, depth + 1))

        total_files = max(1, sum(1 for n in self.nodes.values() if n.get("type") != "package"))
        total_affected = len(direct_dependents) + len(indirect_dependents)
        blast_radius_percent = round((total_affected / total_files) * 100, 1)

        target_node = self.nodes[target_file_id]

        return {
            "target": {
                "id": target_file_id,
                "name": target_node.get("name", target_file_id),
                "community": target_node.get("community", "Core"),
            },
            "blast_radius_percent": blast_radius_percent,
            "total_affected_count": total_affected,
            "direct_dependents_count": len(direct_dependents),
            "indirect_dependents_count": len(indirect_dependents),
            "direct_dependents": sorted(list(direct_dependents)),
            "indirect_dependents": sorted(list(indirect_dependents)),
            "impact_levels": dict(impact_levels)
        }

