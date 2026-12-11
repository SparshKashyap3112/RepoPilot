import json
import re
from pathlib import Path
from typing import Any, Optional

from agents.base_agent import BaseAgent
from agents.agent_state import AgentState
from chatbot.llm import LLM


class DocumentationAgent(BaseAgent):
    """
    Analyzes codebase structure, modules, and changes to generate
    structured READMEs, API documentation, and architecture diagrams.
    Proposes documentation updates without direct unauthorized overwrites.
    """

    def __init__(self, llm: Optional[LLM] = None, repository_path: Optional[str] = None):
        super().__init__(name="DocumentationAgent", llm=llm or LLM())
        self.repository_path = Path(repository_path) if repository_path else None

    def generate_documentation(
        self,
        doc_type: str = "readme",
        repo_structure_summary: str = "",
        code_context: str = "",
        target_file: Optional[str] = None
    ) -> dict[str, Any]:
        target = target_file or ("README.md" if doc_type == "readme" else f"docs/{doc_type}.md")

        prompt = f"""
You are RepoPilot's expert Technical Documentation Agent.
Generate clear, elegant, enterprise-grade developer documentation for the specified repository context.

DOCUMENTATION TYPE:
{doc_type} (options: readme, api, architecture)

TARGET FILE:
{target}

REPOSITORY SUMMARY & STRUCTURE:
{repo_structure_summary or 'Multi-tiered AI Software Engineering Platform'}

CODE CONTEXT & KEY MODULES:
{code_context[:3000] if code_context else 'Core codebase modules, services, and endpoints'}

INSTRUCTIONS:
1. Provide a clear, professional technical breakdown.
2. If doc_type is "architecture", include a clean Mermaid flowchart diagram (`graph TD` or `flowchart TD`).
3. If doc_type is "api", document endpoints, methods, parameters, and return types.
4. If doc_type is "readme", provide Overview, Quick Start, Features, and Architecture sections.
5. Return valid JSON only with this schema:
{{
    "doc_type": "{doc_type}",
    "target_file": "{target}",
    "title": "Title of Document",
    "summary": "Brief executive summary of documentation",
    "sections": [
        {{
            "heading": "Section Heading",
            "content": "Markdown text for section"
        }}
    ],
    "mermaid_diagram": "graph TD\\n... (or null if none)",
    "content": "Complete assembled Markdown document as a single string"
}}
"""
        try:
            response = self.llm.generate_response(prompt)
            return self._parse_json_response(response, doc_type, target)
        except Exception as err:
            # Fallback generator if LLM fails or is unavailable
            return self._generate_fallback(doc_type, target, repo_structure_summary, code_context)

    def _generate_fallback(
        self,
        doc_type: str,
        target: str,
        repo_structure_summary: str,
        code_context: str
    ) -> dict[str, Any]:
        title = f"{doc_type.upper()} Documentation"
        sections = [
            {
                "heading": "Overview",
                "content": f"Automated technical documentation for {target}.\n\nRepository Context:\n{repo_structure_summary or 'Multi-tier system architecture.'}"
            },
            {
                "heading": "Architecture & Modules",
                "content": f"Key system modules:\n```text\n{code_context[:500] if code_context else 'Core codebase modules'}\n```"
            }
        ]
        mermaid = "graph TD\n    Client[Client App] --> API[FastAPI & Express]\n    API --> Engine[Intelligence Engine]"
        content = f"# {title}\n\n## Overview\n{sections[0]['content']}\n\n## Architecture\n```mermaid\n{mermaid}\n```\n\n## Modules\n{sections[1]['content']}"

        return {
            "doc_type": doc_type,
            "target_file": target,
            "title": title,
            "summary": f"Generated {doc_type} documentation.",
            "sections": sections,
            "mermaid_diagram": mermaid,
            "content": content
        }

    def _parse_json_response(self, response: str, doc_type: str, target: str) -> dict[str, Any]:
        cleaned = response.strip()
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)

        try:
            data = json.loads(cleaned)
            if isinstance(data, dict) and "content" in data:
                return data
        except Exception:
            pass

        # Extract mermaid diagram if present
        mermaid = None
        mermaid_match = re.search(r"```mermaid\s*([\s\S]*?)```", cleaned)
        if mermaid_match:
            mermaid = mermaid_match.group(1).strip()

        return {
            "doc_type": doc_type,
            "target_file": target,
            "title": f"Documentation: {target}",
            "summary": "Automated technical documentation generated for codebase.",
            "sections": [{"heading": "Overview", "content": cleaned}],
            "mermaid_diagram": mermaid,
            "content": cleaned
        }

    def run(self, state: AgentState) -> dict[str, Any]:
        doc_type = "readme"
        req_lower = state.user_request.lower()
        if "api" in req_lower:
            doc_type = "api"
        elif "arch" in req_lower or "diagram" in req_lower:
            doc_type = "architecture"

        code_context = ""
        proposal = state.context.get("code_proposal")
        if isinstance(proposal, dict):
            code_context = proposal.get("summary", "")

        result = self.generate_documentation(
            doc_type=doc_type,
            code_context=code_context
        )
        state.update_context("documentation", result)
        return result
