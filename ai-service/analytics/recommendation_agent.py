from typing import Any, Dict, List, Optional
from chatbot.llm import LLM


class RecommendationAgent:
    """
    Synthesizes multi-dimensional telemetry (health, debt, dependencies, architecture)
    into prioritized, actionable engineering recommendations.
    """

    def __init__(self, llm: Optional[LLM] = None):
        self.llm = llm

    def generate_recommendations(
        self,
        health_data: Dict[str, Any],
        debt_data: Dict[str, Any],
        dependency_data: Dict[str, Any],
        architecture_data: Dict[str, Any]
    ) -> List[Dict[str, Any]]:
        recommendations: List[Dict[str, Any]] = []

        rec_counter = 1

        # 1. Test Coverage Recommendations
        test_ratio = health_data.get("summary", {}).get("test_to_source_ratio", 0.0)
        if test_ratio < 0.2:
            recommendations.append({
                "id": f"rec_{rec_counter:03d}",
                "title": "Establish Automated Unit Test Coverage",
                "category": "Testing",
                "priority": "P1",
                "impact": "Prevents regressions and accelerates safe refactoring by establishing automated CI verification.",
                "effort": "Medium",
                "description": f"Test files represent only {round(test_ratio * 100, 1)}% of repository files. Critical modules lack unit test suites.",
                "action_steps": [
                    "Use RepoPilot Test Generation Agent to scaffold unit test suites for core business modules.",
                    "Integrate pytest or Jest test runner into CI/CD pipeline.",
                    "Set minimum coverage threshold to 75% for pull requests."
                ],
                "code_example": "# Generate and run unit tests with RepoPilot\npython -m pytest tests/ -v --cov=source"
            })
            rec_counter += 1

        # 2. Unpinned Dependencies Recommendation
        unpinned = dependency_data.get("unpinned_dependencies", 0)
        if unpinned > 0:
            recommendations.append({
                "id": f"rec_{rec_counter:03d}",
                "title": "Pin Dependency Versions to Prevent Upstream Breakages",
                "category": "Dependencies",
                "priority": "P1" if unpinned > 5 else "P2",
                "impact": "Eliminates non-deterministic builds and protects against unexpected breaking changes in upstream packages.",
                "effort": "Low",
                "description": f"Discovered {unpinned} unpinned dependencies in manifest files without exact version specifiers.",
                "action_steps": [
                    "Specify exact version numbers or compatible release operators (e.g. `==` in Python, `^` with package-lock in Node).",
                    "Commit lockfiles (`package-lock.json` or `poetry.lock`) to version control.",
                    "Automate vulnerability scanning using Dependabot or npm audit."
                ],
                "code_example": "# Before (risky)\nrequests\n\n# After (pinned)\nrequests==2.31.0"
            })
            rec_counter += 1

        # 3. High Technical Debt / Smells Recommendation
        high_debt = debt_data.get("severity_breakdown", {}).get("high", 0)
        if high_debt > 0 or debt_data.get("estimated_effort_hours", 0) > 15:
            recommendations.append({
                "id": f"rec_{rec_counter:03d}",
                "title": "Refactor High-Complexity & Long Functions",
                "category": "Maintainability",
                "priority": "P2",
                "impact": "Decreases cognitive load, reduces defect rates, and makes functions simpler to unit test.",
                "effort": "Medium",
                "description": f"Detected {high_debt} high-severity code smells and long methods with deep branching nesting.",
                "action_steps": [
                    "Decompose functions exceeding 60 LOC into smaller single-responsibility helper functions.",
                    "Replace deep nested if/else blocks with early return guard clauses.",
                    "Use RepoPilot Code Review to analyze and patch complex functions."
                ],
                "code_example": "# Guard Clause Pattern\ndef process_data(data):\n    if not data:\n        return None\n    if not data.is_valid():\n        raise ValueError('Invalid payload')\n    return transform(data)"
            })
            rec_counter += 1

        # 4. Documentation Recommendation
        doc_score = health_data.get("category_scores", {}).get("documentation", 100.0)
        if doc_score < 70:
            recommendations.append({
                "id": f"rec_{rec_counter:03d}",
                "title": "Generate Standardized API and Architecture Documentation",
                "category": "Documentation",
                "priority": "P3",
                "impact": "Onboards new contributors 5x faster and provides a clear technical reference for team members.",
                "effort": "Low",
                "description": f"Repository documentation score is {doc_score}/100. Missing comprehensive API specifications or architecture overview.",
                "action_steps": [
                    "Use RepoPilot Documentation Agent to auto-generate markdown README and API documentation.",
                    "Document environment variables in `.env.example`.",
                    "Add interactive Mermaid architecture diagrams to repository root."
                ],
                "code_example": "# Generate documentation via RepoPilot API\nPOST /api/documentation/generate\n{\n  \"docType\": \"readme\",\n  \"repositoryId\": \"your-repo\"\n}"
            })
            rec_counter += 1

        # 5. Security & Secret Hygiene
        sec_score = health_data.get("category_scores", {}).get("security_hygiene", 100.0)
        if sec_score < 85:
            recommendations.insert(0, {
                "id": "rec_000",
                "title": "Audit Repository for Hardcoded Secrets and Insecure Configurations",
                "category": "Security",
                "priority": "P0",
                "impact": "Protects infrastructure and data against credential leakage and unauthorized access.",
                "effort": "Low",
                "description": "Detected potential secret, token, or password string literals in source code.",
                "action_steps": [
                    "Extract all secrets, API keys, and connection strings into environment variables.",
                    "Ensure `.env` files are included in `.gitignore`.",
                    "Rotate any exposed credentials immediately."
                ],
                "code_example": "# Secure Config Pattern\nimport os\nfrom dotenv import load_dotenv\nload_dotenv()\nAPI_KEY = os.environ['SERVICE_API_KEY']"
            })

        # If clean repo, provide positive reinforcement
        if not recommendations:
            recommendations.append({
                "id": "rec_001",
                "title": "Continuous Maintenance & Dependency Auditing",
                "category": "Maintainability",
                "priority": "P3",
                "impact": "Maintains excellent codebase quality and proactively defends against technical debt accrual.",
                "effort": "Low",
                "description": "Repository health is outstanding with clean modular architecture and low technical debt.",
                "action_steps": [
                    "Maintain continuous automated code review on all pull requests.",
                    "Perform monthly dependency vulnerability checks.",
                    "Keep test coverage high as new features are added."
                ],
                "code_example": "# Periodic hygiene check\nnpm audit && pip check"
            })

        return recommendations

