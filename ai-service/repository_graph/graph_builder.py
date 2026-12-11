from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional

from repository_graph.community_detector import CommunityDetector
from repository_graph.dependency_extractor import DependencyExtractor
from repository_graph.graph_analyzer import GraphAnalyzer
from repository_graph.path_finder import PathFinder


class RepositoryGraphBuilder:
    """
    Coordinates repository dependency extraction, community clustering,
    topological analysis, and cytoscape-ready graph generation.
    """

    def __init__(self, repository_path: str):
        self.repo_path = Path(repository_path).resolve()
        if not self.repo_path.exists() or not self.repo_path.is_dir():
            raise ValueError(f"Repository directory does not exist: {repository_path}")

        self.extractor = DependencyExtractor(str(self.repo_path))
        self.community_detector = CommunityDetector()

        # Cached analysis state
        self._cache: Optional[Dict[str, Any]] = None

    def build_graph(self, include_external: bool = False, max_nodes: int = 500) -> Dict[str, Any]:
        """
        Builds the complete interactive dependency graph with nodes, edges,
        communities, and topological metrics.
        """
        raw_extraction = self.extractor.extract_all()
        files_data = raw_extraction["files"]
        external_packages = raw_extraction["external_packages"]

        # 1. Build initial internal edges and adjacency lists
        internal_edges: List[Dict[str, Any]] = []
        adj_out: Dict[str, List[str]] = defaultdict(list)
        adj_in: Dict[str, List[str]] = defaultdict(list)

        for src_path, file_meta in files_data.items():
            for target_path in file_meta["internal_dependencies"]:
                if target_path in files_data:
                    edge_id = f"edge_{src_path}->{target_path}"
                    internal_edges.append({
                        "id": edge_id,
                        "source": src_path,
                        "target": target_path,
                        "type": "internal",
                        "weight": 1
                    })
                    adj_out[src_path].append(target_path)
                    adj_in[target_path].append(src_path)

        # 2. Detect architectural communities
        community_results = self.community_detector.detect_communities(files_data, internal_edges)
        communities = community_results["communities"]
        assignments = community_results["assignments"]

        # 3. Create nodes
        nodes: List[Dict[str, Any]] = []
        for rel_path, file_meta in files_data.items():
            comm_name = assignments.get(rel_path, "Core Module")
            comm_info = communities.get(comm_name, {})
            comm_color = comm_info.get("color", "#94A3B8")
            comm_border = comm_info.get("border_color", "#64748B")

            in_deg = len(adj_in.get(rel_path, []))
            out_deg = len(adj_out.get(rel_path, []))
            total_deg = in_deg + out_deg

            # Node size scaled by connectivity (between 26px and 64px)
            node_size = min(68, max(28, 28 + (total_deg * 4)))

            nodes.append({
                "id": rel_path,
                "label": file_meta["name"],
                "name": file_meta["name"],
                "path": rel_path,
                "extension": file_meta["extension"],
                "type": "file",
                "community": comm_name,
                "community_id": comm_info.get("id", "core"),
                "color": comm_color,
                "border_color": comm_border,
                "size": node_size,
                "lines": file_meta["lines_count"],
                "size_bytes": file_meta["size_bytes"],
                "in_degree": in_deg,
                "out_degree": out_deg,
                "total_degree": total_deg,
                "internal_dependencies": file_meta["internal_dependencies"],
                "external_dependencies": file_meta["external_dependencies"],
            })

        # 4. Optional: Add external package nodes
        all_edges = list(internal_edges)
        if include_external:
            for pkg in external_packages[:50]:  # Limit external nodes to avoid overload
                pkg_id = f"pkg:{pkg}"
                nodes.append({
                    "id": pkg_id,
                    "label": pkg,
                    "name": pkg,
                    "path": pkg,
                    "extension": ".pkg",
                    "type": "package",
                    "community": "External Packages",
                    "community_id": "external-packages",
                    "color": "#64748B",
                    "border_color": "#475569",
                    "size": 22,
                    "lines": 0,
                    "size_bytes": 0,
                    "in_degree": 0,
                    "out_degree": 0,
                    "total_degree": 0,
                    "internal_dependencies": [],
                    "external_dependencies": [],
                })

            for src_path, file_meta in files_data.items():
                for pkg in file_meta["external_dependencies"]:
                    pkg_id = f"pkg:{pkg}"
                    if any(n["id"] == pkg_id for n in nodes):
                        all_edges.append({
                            "id": f"edge_{src_path}->{pkg_id}",
                            "source": src_path,
                            "target": pkg_id,
                            "type": "external",
                            "weight": 1
                        })

        # 5. Run Graph Analytics (Circular dependencies, isolated nodes, coupling)
        analyzer = GraphAnalyzer(nodes, internal_edges, adj_out, adj_in)
        analytics_result = analyzer.analyze()

        # Tag circular status on nodes
        circular_set = set(analytics_result["circular_nodes"])
        for n in nodes:
            n["is_circular"] = n["id"] in circular_set

        # Tag circular edges for visual alert
        for edge in all_edges:
            is_edge_circular = False
            for cycle in analytics_result["circular_dependencies"]:
                for i in range(len(cycle) - 1):
                    if cycle[i] == edge["source"] and cycle[i + 1] == edge["target"]:
                        is_edge_circular = True
                        break
                if is_edge_circular:
                    break
            edge["is_circular"] = is_edge_circular

        # Format elements for Cytoscape.js
        cytoscape_elements = []
        for n in nodes:
            cytoscape_elements.append({
                "group": "nodes",
                "data": n
            })
        for e in all_edges:
            cytoscape_elements.append({
                "group": "edges",
                "data": e
            })

        summary = {
            "total_nodes": len(nodes),
            "file_nodes": len(files_data),
            "external_packages_count": len(external_packages),
            "total_edges": len(all_edges),
            "internal_edges_count": len(internal_edges),
            "communities_count": len(communities),
            "circular_dependencies_count": analytics_result["circular_count"],
            "isolated_files_count": analytics_result["isolated_count"],
            "density": analytics_result["density"],
        }

        result = {
            "summary": summary,
            "nodes": nodes,
            "edges": all_edges,
            "elements": cytoscape_elements,
            "communities": communities,
            "analytics": analytics_result,
        }

        self._cache = {
            "nodes": nodes,
            "edges": internal_edges,
            "adj_out": adj_out,
            "adj_in": adj_in,
            "analyzer": analyzer,
        }

        return result

    def trace_path(self, source_id: str, target_id: str) -> Dict[str, Any]:
        """Traces the shortest dependency path between source_id and target_id."""
        if not self._cache:
            self.build_graph()

        finder = PathFinder(
            self._cache["nodes"],
            self._cache["edges"],
            self._cache["adj_out"]
        )
        return finder.find_shortest_path(source_id, target_id)

    def calculate_impact(self, target_file_id: str, max_depth: int = 5) -> Dict[str, Any]:
        """Calculates cascading downstream blast radius for target_file_id."""
        if not self._cache:
            self.build_graph()

        analyzer: GraphAnalyzer = self._cache["analyzer"]
        return analyzer.calculate_downstream_impact(target_file_id, max_depth)

