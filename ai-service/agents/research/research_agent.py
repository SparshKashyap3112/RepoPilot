from pathlib import Path
import re
from typing import Any

from agents.base_agent import BaseAgent
from agents.agent_state import AgentState
from retrieval.hybrid_search import HybridSearch


class ResearchAgent(BaseAgent):

    def __init__(
        self,
        repository_path: str = "../",
        persist_directory: str = "data/chroma_db",
        top_k: int = 5,
        hybrid_search=None
    ):

        super().__init__(name="ResearchAgent")

        self.repository_path = repository_path
        self.persist_directory = persist_directory
        self.top_k = top_k

        # Allow dependency injection for testing.
        self.hybrid_search = hybrid_search

    def _get_hybrid_search(self, repository_id: str):

        if self.hybrid_search is not None:
            return self.hybrid_search

        return HybridSearch(
            repository_path=self.repository_path,
            persist_directory=self.persist_directory,
            collection_name=f"repo_{repository_id}"
        )

    def _build_queries(self, state: AgentState) -> list[str]:

        queries = []

        plan = state.context.get("execution_plan", {})

        task_summary = plan.get("task_summary", "")

        # Include the original user request.
        base_query = state.user_request

        if task_summary:
            base_query = f"{base_query}\n{task_summary}"

        queries.append(base_query)

        # Extract research-specific steps from the planner.
        steps = plan.get("steps", [])

        for step in steps:

            if not isinstance(step, dict):
                continue

            if step.get("agent") == "ResearchAgent":

                description = step.get("description", "")

                if description:

                    query = f"{base_query}\n{description}"

                    if query not in queries:
                        queries.append(query)

        # Avoid excessive retrieval calls.
        return queries[:3]

    CODE_EXTENSIONS = {".py", ".js", ".jsx", ".ts", ".tsx", ".java", ".go", ".rs", ".cpp", ".c"}

    def _is_code_file(self, rel_path: str) -> bool:
        return Path(rel_path).suffix.lower() in self.CODE_EXTENSIONS

    def _targeted_code_scan(
        self,
        state: AgentState,
        search_engine: Any,
        seen_results: set
    ) -> list[dict]:
        """
        Performs a targeted symbol/operator scan over indexed repository source files
        when semantic/word queries miss code expressions (e.g. arithmetic `/` for division-by-zero).
        """
        keyword_search = getattr(search_engine, "keyword_search", None)
        files = getattr(keyword_search, "files", None)
        if not isinstance(files, list):
            return []

        query_lower = (state.user_request or "").lower()
        is_division_query = any(
            kw in query_lower for kw in ["division", "divide", "zero", "zerodivision"]
        )
        if not is_division_query:
            return []

        division_pattern = re.compile(r"[A-Za-z0-9_)\]]\s*/\s*([A-Za-z0-9_(]+)")
        matched_items = []

        for file_info in files:
            rel_path = (file_info.get("relative_path") or "").replace("\\", "/")
            if self._is_code_file(rel_path):
                pass
            else:
                continue

            fpath = Path(file_info["file_path"])
            try:
                content = fpath.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue

            lines = content.splitlines()
            best_score = 0
            best_line_idx = 0
            for idx, line in enumerate(lines):
                stripped = line.strip()
                # Ignore comments, imports, quotes, URLs, and JSX closing tags
                if (
                    not stripped
                    or stripped.startswith(("//", "#", "/*", "*", "<!--", "import ", "from "))
                    or "http://" in stripped
                    or "https://" in stripped
                    or "</" in stripped
                    or "/>" in stripped
                ):
                    continue

                # Strip single/double quoted string literals to avoid matching paths like '../services'
                code_only = re.sub(r"(['\"`])(?:(?=(\\?))\2.)*?\1", "", stripped)
                match = division_pattern.search(code_only)
                if not match:
                    continue

                divisor = match.group(1).strip()
                line_score = 1
                # Variable/identifier divisor (higher risk than dividing by numeric constant like 2 or 100)
                if divisor and (divisor[0].isalpha() or divisor[0] == "_"):
                    line_score += 5

                # Check if nearby lines already guard against zero
                window_text = "\n".join(lines[max(0, idx - 2) : min(len(lines), idx + 1)]).lower()
                if not any(g in window_text for g in ("== 0", "=== 0", "!= 0", "!== 0", "> 0", "zerodivision")):
                    line_score += 4

                if any(folder in rel_path.lower() for folder in ("service", "util", "helper", "controller", "model")):
                    line_score += 2

                if line_score > best_score:
                    best_score = line_score
                    best_line_idx = idx

            if best_score <= 0:
                continue

            # Extract a compact window around the best matching line preserving exact source text
            win_start = max(0, best_line_idx - 20)
            win_end = min(len(lines), best_line_idx + 25)
            chunk_content = "\n".join(lines[win_start:win_end])[:2500]
            result_id = (rel_path, win_start + 1, max(win_start + 1, win_end), chunk_content)
            if result_id in seen_results:
                continue

            seen_results.add(result_id)
            matched_items.append({
                "content": chunk_content,
                "metadata": {
                    "relative_path": rel_path,
                    "file_path": str(fpath),
                    "start_line": win_start + 1,
                    "end_line": max(win_start + 1, win_end),
                    "language": file_info.get("language", "unknown")
                },
                "score": float(best_score),
                "sources": ["pattern_scan"]
            })

        matched_items.sort(key=lambda item: item.get("score", 0), reverse=True)
        return matched_items[:3]

    def run(self, state: AgentState) -> dict[str, Any]:

        search_engine = self._get_hybrid_search(
            state.repository_id
        )

        queries = self._build_queries(state)

        all_results = []
        seen_results = set()

        for query in queries:

            results = search_engine.search(
                query=query,
                top_k=self.top_k
            )

            for result in results:

                metadata = result.get("metadata", {})

                content = result.get("content", "")

                # Create a stable identifier to avoid duplicates.
                result_id = (
                    metadata.get("relative_path", ""),
                    metadata.get("start_line"),
                    metadata.get("end_line"),
                    content
                )

                if result_id in seen_results:
                    continue

                seen_results.add(result_id)

                all_results.append({
                    "content": content,
                    "metadata": metadata,
                    "score": result.get("score"),
                    "sources": result.get("sources", [])
                })

        # Augment real repository searches with targeted code pattern scan if needed
        if self.hybrid_search is None:
            pattern_matches = self._targeted_code_scan(state, search_engine, seen_results)
            if pattern_matches:
                all_results = pattern_matches + all_results

            # Prioritize source code files ahead of docs/config files for CodingAgent
            all_results.sort(
                key=lambda item: (
                    0 if "pattern_scan" in (item.get("sources") or []) else (
                        1 if self._is_code_file(item.get("metadata", {}).get("relative_path", "")) else 2
                    )
                )
            )

        # Store repository evidence in shared state.
        research_output = {
            "repository_id": state.repository_id,
            "queries": queries,
            "total_sources": len(all_results),
            "results": all_results
        }

        state.update_context(
            "research_results",
            research_output
        )

        return research_output


if __name__ == "__main__":

    state = AgentState.create(
        user_request=(
            "Find the authentication implementation "
            "and identify password validation logic."
        ),
        repository_id="default"
    )

    agent = ResearchAgent()

    result = agent.execute(state)

    print("\n========== RESEARCH AGENT ==========")

    print("Success:", result["success"])

    if result["success"]:

        research = result["result"]

        print("Queries:", len(research["queries"]))
        print("Sources found:", research["total_sources"])

        for item in research["results"]:

            metadata = item["metadata"]

            print("\nFile:", metadata.get("relative_path"))
            print(
                "Lines:",
                metadata.get("start_line"),
                "-",
                metadata.get("end_line")
            )

            print("Code:", item["content"][:300])

    else:

        print("Error:", result["error"])
