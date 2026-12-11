from typing import Any, Dict, List, Set


# Distinct color palette inspired by dark SaaS developer dashboards and Screenshot 1 & 2
COMMUNITY_COLORS = [
    {"name": "Lime Accent", "color": "#B7FF55", "border": "#85D924"},
    {"name": "Electric Cyan", "color": "#22D3EE", "border": "#06B6D4"},
    {"name": "Neon Purple", "color": "#A855F7", "border": "#9333EA"},
    {"name": "Vibrant Orange", "color": "#FF9F1C", "border": "#E8890B"},
    {"name": "Hot Pink", "color": "#EC4899", "border": "#DB2777"},
    {"name": "Cobalt Blue", "color": "#3B82F6", "border": "#2563EB"},
    {"name": "Amber Gold", "color": "#F59E0B", "border": "#D97706"},
    {"name": "Mint Emerald", "color": "#10B981", "border": "#059669"},
    {"name": "Rose Crimson", "color": "#F43F5E", "border": "#E11D48"},
    {"name": "Indigo Light", "color": "#6366F1", "border": "#4F46E5"},
]


class CommunityDetector:
    """
    Detects architectural communities and subsystem clusters within a codebase
    based on directory hierarchy, path semantics, and dependency graph connectivity.
    """

    def __init__(self):
        pass

    def detect_communities(
        self, files: Dict[str, Dict[str, Any]], edges: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Groups files into communities and returns a map of community metadata
        and file-to-community assignments.
        """
        file_to_comm: Dict[str, str] = {}
        communities: Dict[str, Dict[str, Any]] = {}

        # 1. Determine base subsystem for each file
        for rel_path in files.keys():
            comm_name = self._classify_subsystem(rel_path)
            file_to_comm[rel_path] = comm_name

            if comm_name not in communities:
                communities[comm_name] = {
                    "id": comm_name.lower().replace(" ", "-"),
                    "name": comm_name,
                    "file_count": 0,
                    "files": [],
                    "color": "#94A3B8",
                    "border_color": "#64748B"
                }
            communities[comm_name]["file_count"] += 1
            communities[comm_name]["files"].append(rel_path)

        # 2. Assign aesthetic palette colors to each detected community
        sorted_comms = sorted(
            communities.keys(),
            key=lambda c: communities[c]["file_count"],
            reverse=True
        )

        for idx, cname in enumerate(sorted_comms):
            palette_item = COMMUNITY_COLORS[idx % len(COMMUNITY_COLORS)]
            communities[cname]["color"] = palette_item["color"]
            communities[cname]["border_color"] = palette_item["border"]

        # 3. Calculate cross-community couplings
        comm_edges: Dict[str, int] = {}
        for edge in edges:
            src_comm = file_to_comm.get(edge["source"], "External")
            tgt_comm = file_to_comm.get(edge["target"], "External")
            if src_comm != tgt_comm:
                key = f"{src_comm}->{tgt_comm}"
                comm_edges[key] = comm_edges.get(key, 0) + 1

        return {
            "communities": communities,
            "assignments": file_to_comm,
            "inter_community_edges": comm_edges
        }

    def _classify_subsystem(self, rel_path: str) -> str:
        """Classifies a file path into a high-level architectural subsystem."""
        lower = rel_path.lower()
        parts = [p.lower() for p in lower.split("/") if p]

        # Explicit layer heuristics
        if any(p in ["agents", "agent"] for p in parts) or "agent" in lower:
            return "Autonomous Agents"

        if any(p in ["review", "code_review", "patch", "reviewer"] for p in parts):
            return "Code Review & Patches"

        if any(p in ["debugger", "debug"] for p in parts):
            return "AI Debugger"

        if any(p in ["retrieval", "ingestion", "vector", "chroma", "rag"] for p in parts):
            return "RAG & Vector Retrieval"

        if any(p in ["analytics", "metrics", "health"] for p in parts):
            return "Codebase Analytics"

        if any(p in ["testing", "test", "tests"] for p in parts) or lower.startswith("test_") or "test" in parts:
            return "Testing & QA"

        if any(p in ["controllers", "routes", "api", "endpoints"] for p in parts):
            return "API & Gateway"

        if any(p in ["components", "pages", "views", "frontend", "ui"] for p in parts):
            return "UI & Presentation"

        if any(p in ["services", "service"] for p in parts):
            return "Domain Services"

        if any(p in ["storage", "db", "models", "schemas", "types"] for p in parts):
            return "Data & Storage"

        if any(p in ["config", "constants", "utils", "helpers"] for p in parts):
            return "Utilities & Config"

        # Fallback to top-level folder name capitalized
        if len(parts) > 1:
            return parts[0].replace("-", " ").replace("_", " ").title()

        return "Core Module"

