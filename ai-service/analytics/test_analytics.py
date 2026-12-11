from pathlib import Path
from analytics.health_analyzer import RepositoryHealthAnalyzer
from analytics.tech_debt_analyzer import TechnicalDebtAnalyzer
from analytics.dependency_analyzer import DependencyAnalyzer
from analytics.architecture_analyzer import ArchitectureAnalyzer
from analytics.recommendation_agent import RecommendationAgent


def test_health_analyzer():
    # Test on ai-service itself or existing test repo
    analyzer = RepositoryHealthAnalyzer("ai-service")
    report = analyzer.analyze()

    assert "health_score" in report
    assert 0 <= report["health_score"] <= 100
    assert report["grade"] in ("A", "B", "C", "D", "F")
    assert "category_scores" in report
    assert "maintainability" in report["category_scores"]
    assert "summary" in report
    assert report["summary"]["total_files"] > 0


def test_technical_debt_analyzer():
    analyzer = TechnicalDebtAnalyzer("ai-service")
    debt = analyzer.analyze()

    assert "total_debt_items" in debt
    assert "estimated_effort_hours" in debt
    assert "maintainability_index" in debt
    assert "severity_breakdown" in debt
    assert isinstance(debt["items"], list)


def test_dependency_analyzer():
    analyzer = DependencyAnalyzer("ai-service")
    deps = analyzer.analyze()

    assert "total_dependencies" in deps
    assert "hygiene_score" in deps
    assert "manifest_files" in deps
    assert isinstance(deps["dependencies"], list)


def test_architecture_analyzer():
    analyzer = ArchitectureAnalyzer("ai-service")
    arch = analyzer.analyze()

    assert "architectural_pattern" in arch
    assert "layers" in arch
    assert "mermaid_diagram" in arch
    assert "flowchart" in arch["mermaid_diagram"] or "graph" in arch["mermaid_diagram"]


def test_recommendation_agent():
    health = {"summary": {"test_to_source_ratio": 0.05}, "category_scores": {"documentation": 50.0, "security_hygiene": 95.0}}
    debt = {"severity_breakdown": {"high": 2}, "estimated_effort_hours": 18.0}
    dep = {"unpinned_dependencies": 4}
    arch = {}

    agent = RecommendationAgent()
    recs = agent.generate_recommendations(health, debt, dep, arch)

    assert len(recs) >= 3
    priorities = {r["priority"] for r in recs}
    assert any(p in ("P0", "P1", "P2") for p in priorities)
    assert "action_steps" in recs[0]
