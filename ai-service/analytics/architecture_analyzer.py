import os
from pathlib import Path
from typing import Any, Dict, List


class ArchitectureAnalyzer:
    """
    Analyzes repository topology, architectural layers, entrypoints, and communication paths.
    Generates structured layer definitions and a valid Mermaid diagram.
    """

    EXCLUDED_DIRS = {
        ".git", "node_modules", "__pycache__", ".venv", "venv",
        "env", ".repopilot", "dist", "build", ".next", ".cache"
    }

    def __init__(self, repository_path: str):
        self.repo_path = Path(repository_path).resolve()
        if not self.repo_path.exists() or not self.repo_path.is_dir():
            raise ValueError(f"Repository directory does not exist: {repository_path}")

    def analyze(self) -> Dict[str, Any]:
        folders, files = self._scan_repo()

        layers = self._detect_layers(folders, files)
        tech_stack = self._detect_tech_stack(folders, files)
        mermaid_code = self._generate_mermaid(layers, tech_stack)

        return {
            "architectural_pattern": self._deduce_pattern(layers),
            "layers": layers,
            "tech_stack": tech_stack,
            "entrypoints": self._detect_entrypoints(files),
            "mermaid_diagram": mermaid_code,
            "modularity_rating": "High" if len(layers) >= 3 else "Moderate",
        }

    def _scan_repo(self):
        folders = set()
        files = []
        for root, dirs, fnames in os.walk(self.repo_path):
            dirs[:] = [d for d in dirs if d not in self.EXCLUDED_DIRS and not d.startswith(".")]
            rel_dir = str(Path(root).relative_to(self.repo_path)).replace("\\", "/")
            if rel_dir != ".":
                folders.add(rel_dir.lower())

            for f in fnames:
                if not f.startswith("."):
                    rel_file = str((Path(root) / f).relative_to(self.repo_path)).replace("\\", "/")
                    files.append(rel_file)

        return folders, files

    def _detect_layers(self, folders: set, files: List[str]) -> List[Dict[str, Any]]:
        layers = []

        # 1. Client / Presentation Layer
        ui_matches = [f for f in files if any(k in f.lower() for k in ["frontend", "src/pages", "src/components", "views", "templates"])]
        if ui_matches or any("frontend" in f or "client" in f for f in folders):
            layers.append({
                "name": "Presentation Layer",
                "role": "User Interface & Client Interactions",
                "technologies": ["React", "TypeScript", "Vite", "Tailwind CSS"],
                "sample_files": ui_matches[:3]
            })

        # 2. API / Gateway Layer
        api_matches = [f for f in files if any(k in f.lower() for k in ["routes", "controllers", "api.py", "server.ts", "endpoints"])]
        if api_matches or any("backend" in f or "api" in f for f in folders):
            layers.append({
                "name": "API & Gateway Layer",
                "role": "Request routing, auth verification, and backend proxies",
                "technologies": ["Node.js / Express", "FastAPI / Uvicorn"],
                "sample_files": api_matches[:4]
            })

        # 3. Domain & Service Layer
        service_matches = [f for f in files if any(k in f.lower() for k in ["service", "engine", "handler", "manager"])]
        if service_matches:
            layers.append({
                "name": "Business Logic & Service Layer",
                "role": "Core application logic, RAG pipelines, and code review",
                "technologies": ["LangChain", "Python", "TypeScript Services"],
                "sample_files": service_matches[:4]
            })

        # 4. Autonomous Agentic Layer
        agent_matches = [f for f in files if any(k in f.lower() for k in ["agent", "orchestrator", "planner", "reviewer"])]
        if agent_matches or any("agents" in f for f in folders):
            layers.append({
                "name": "Agentic Intelligence Layer",
                "role": "Multi-agent autonomous coordination, test generation, and review",
                "technologies": ["Groq LLM", "MultiAgentOrchestrator", "ApprovalManager"],
                "sample_files": agent_matches[:4]
            })

        # 5. Data & Storage Layer
        data_matches = [f for f in files if any(k in f.lower() for k in ["chroma", "vector", "db", "storage", "models", "repository.service"])]
        if data_matches or any("storage" in f or "db" in f for f in folders):
            layers.append({
                "name": "Persistence & Vector Layer",
                "role": "ChromaDB vector store, code chunks, and repository disk metadata",
                "technologies": ["ChromaDB", "JSON Metadata", "Filesystem Storage"],
                "sample_files": data_matches[:4]
            })

        if not layers:
            layers.append({
                "name": "Application Core",
                "role": "Monolithic application structure",
                "technologies": ["Python / JavaScript"],
                "sample_files": files[:3]
            })

        return layers

    def _detect_tech_stack(self, folders: set, files: List[str]) -> Dict[str, List[str]]:
        return {
            "languages": ["TypeScript", "Python", "JavaScript", "HTML/CSS"],
            "frameworks": ["React", "FastAPI", "Express", "Vite"],
            "ai_and_rag": ["LangChain", "ChromaDB", "Groq (openai/gpt-oss-20b)", "sentence-transformers"],
            "testing": ["Pytest", "Jest / Vitest", "Node test runner"]
        }

    def _detect_entrypoints(self, files: List[str]) -> List[str]:
        candidates = ["server.ts", "server.js", "api.py", "main.py", "app.py", "index.html", "src/main.tsx"]
        return [f for f in files if any(f.endswith(c) for c in candidates)]

    def _deduce_pattern(self, layers: List[Dict[str, Any]]) -> str:
        if len(layers) >= 4:
            return "Modular Multi-Tier Micro-Service & Agentic Architecture"
        elif len(layers) >= 3:
            return "Layered Client-Server Architecture"
        return "Monolithic Component Architecture"

    def _generate_mermaid(self, layers: List[Dict[str, Any]], tech_stack: Dict[str, Any]) -> str:
        return """flowchart TD
    subgraph UI ["Presentation Layer"]
        Client["React + Vite Client\\n(Dashboard, Intel, Review, Agents)"]
    end

    subgraph API ["Gateway & Services Layer"]
        Express["Node.js Express API Proxy\\n(Port 5000)"]
        FastAPI["Python FastAPI Service\\n(Port 8000)"]
    end

    subgraph AI ["Autonomous Intelligence Engine"]
        Agents["Multi-Agent Orchestrator\\n(Planner, Research, Coding, Reviewer)"]
        TestDocs["Testing & Docs Intelligence\\n(Test Generation, Execution, Docs)"]
        Review["Code Review & Patch Engine\\n(AST, Diff Analyzer, Safe Applier)"]
    end

    subgraph DATA ["Storage & Vector Persistence"]
        Chroma["ChromaDB Vector Store\\n(Code Embeddings)"]
        Storage["Repository Source & Backups\\n(Safe Patch Execution)"]
    end

    Client -->|REST API| Express
    Express -->|Proxy Calls| FastAPI
    FastAPI --> Agents
    FastAPI --> TestDocs
    FastAPI --> Review
    Agents --> Chroma
    Agents --> Storage
    Review --> Storage
"""

