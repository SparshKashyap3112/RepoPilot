from collections import deque
from typing import Any, Dict, List, Optional, Set


class PathFinder:
    """
    Finds the shortest dependency path between any two nodes in the codebase graph
    using Breadth-First Search (BFS).
    """

    def __init__(
        self,
        nodes: List[Dict[str, Any]],
        edges: List[Dict[str, Any]],
        adj_out: Dict[str, List[str]]
    ):
        self.nodes_map = {n["id"]: n for n in nodes}
        self.edges = edges
        self.adj_out = adj_out

        # Map pair (u, v) -> edge_id
        self.edge_map: Dict[str, str] = {}
        for e in edges:
            key = f"{e['source']}->{e['target']}"
            self.edge_map[key] = e["id"]

    def find_shortest_path(self, source_id: str, target_id: str) -> Dict[str, Any]:
        """Finds the shortest directed path from source_id to target_id."""
        if source_id not in self.nodes_map:
            return {
                "found": False,
                "error": f"Source node '{source_id}' does not exist in graph."
            }

        if target_id not in self.nodes_map:
            return {
                "found": False,
                "error": f"Target node '{target_id}' does not exist in graph."
            }

        if source_id == target_id:
            return {
                "found": True,
                "hops": 0,
                "path_nodes": [source_id],
                "path_edges": [],
                "steps": [{
                    "node_id": source_id,
                    "name": self.nodes_map[source_id].get("name", source_id),
                    "action": "Source and target are the same node"
                }]
            }

        # BFS queue storing (current_node, [path_of_nodes])
        queue = deque([(source_id, [source_id])])
        visited: Set[str] = {source_id}

        while queue:
            curr, path = queue.popleft()

            for neighbor in self.adj_out.get(curr, []):
                if neighbor == target_id:
                    # Target reached!
                    full_path = path + [target_id]
                    path_edges = []
                    steps = []

                    for i in range(len(full_path) - 1):
                        u = full_path[i]
                        v = full_path[i + 1]
                        edge_id = self.edge_map.get(f"{u}->{v}", f"{u}->{v}")
                        path_edges.append(edge_id)

                        u_name = self.nodes_map.get(u, {}).get("name", u)
                        v_name = self.nodes_map.get(v, {}).get("name", v)
                        steps.append({
                            "from_id": u,
                            "from_name": u_name,
                            "to_id": v,
                            "to_name": v_name,
                            "relation": f"{u_name} imports {v_name}",
                            "edge_id": edge_id
                        })

                    return {
                        "found": True,
                        "hops": len(full_path) - 1,
                        "path_nodes": full_path,
                        "path_edges": path_edges,
                        "steps": steps,
                        "source": self.nodes_map[source_id],
                        "target": self.nodes_map[target_id],
                    }

                if neighbor not in visited and neighbor in self.nodes_map:
                    visited.add(neighbor)
                    queue.append((neighbor, path + [neighbor]))

        return {
            "found": False,
            "hops": -1,
            "path_nodes": [],
            "path_edges": [],
            "steps": [],
            "message": f"No dependency path exists from '{source_id}' to '{target_id}'."
        }

