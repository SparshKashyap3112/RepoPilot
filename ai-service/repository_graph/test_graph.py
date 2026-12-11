import os
import shutil
import tempfile
import unittest
from pathlib import Path

from repository_graph.community_detector import CommunityDetector
from repository_graph.dependency_extractor import DependencyExtractor
from repository_graph.graph_analyzer import GraphAnalyzer
from repository_graph.graph_builder import RepositoryGraphBuilder
from repository_graph.path_finder import PathFinder


class TestRepositoryGraph(unittest.TestCase):
    def setUp(self):
        self.test_dir = tempfile.mkdtemp(prefix="repopilot_graph_test_")
        self.root = Path(self.test_dir)

        # Create synthetic repo structure
        # A imports B and C
        # B imports C
        # C imports A (circular dependency: A -> B -> C -> A)
        # D is isolated
        # E is a JS/TS file importing F
        (self.root / "services").mkdir()
        (self.root / "ui").mkdir()

        (self.root / "services" / "a.py").write_text("import services.b\nimport services.c\n", encoding="utf-8")
        (self.root / "services" / "b.py").write_text("import services.c\n", encoding="utf-8")
        (self.root / "services" / "c.py").write_text("import services.a\n", encoding="utf-8")
        (self.root / "services" / "d.py").write_text("# Isolated file\nx = 10\n", encoding="utf-8")

        (self.root / "ui" / "Header.tsx").write_text("import { Button } from './Button';\nimport React from 'react';\n", encoding="utf-8")
        (self.root / "ui" / "Button.tsx").write_text("export const Button = () => null;\n", encoding="utf-8")

    def tearDown(self):
        shutil.rmtree(self.test_dir, ignore_errors=True)

    def test_dependency_extraction(self):
        extractor = DependencyExtractor(str(self.root))
        result = extractor.extract_all()
        files = result["files"]

        self.assertIn("services/a.py", files)
        self.assertIn("services/b.py", files)
        self.assertIn("ui/Header.tsx", files)

        # Verify Header.tsx internal dependency on Button.tsx and external on react
        header_deps = files["ui/Header.tsx"]["internal_dependencies"]
        self.assertIn("ui/Button.tsx", header_deps)
        self.assertIn("react", files["ui/Header.tsx"]["external_dependencies"])

    def test_community_detection(self):
        detector = CommunityDetector()
        files = {
            "services/a.py": {"name": "a.py"},
            "ui/Header.tsx": {"name": "Header.tsx"}
        }
        res = detector.detect_communities(files, [])
        self.assertIn("services/a.py", res["assignments"])
        self.assertIn("ui/Header.tsx", res["assignments"])

    def test_graph_builder_and_circular_detection(self):
        builder = RepositoryGraphBuilder(str(self.root))
        graph = builder.build_graph(include_external=True)

        summary = graph["summary"]
        self.assertGreaterEqual(summary["total_nodes"], 6)
        self.assertGreaterEqual(summary["circular_dependencies_count"], 1)
        self.assertGreaterEqual(summary["isolated_files_count"], 1)

        # Test isolated node detection
        isolated_ids = [n["id"] for n in graph["analytics"]["isolated_nodes"]]
        self.assertIn("services/d.py", isolated_ids)

    def test_path_finder(self):
        builder = RepositoryGraphBuilder(str(self.root))
        graph = builder.build_graph()

        # Find path from Header.tsx to Button.tsx
        trace = builder.trace_path("ui/Header.tsx", "ui/Button.tsx")
        self.assertTrue(trace["found"])
        self.assertEqual(trace["hops"], 1)
        self.assertEqual(trace["path_nodes"], ["ui/Header.tsx", "ui/Button.tsx"])

        # No path from Button.tsx to Header.tsx
        no_trace = builder.trace_path("ui/Button.tsx", "ui/Header.tsx")
        self.assertFalse(no_trace["found"])

    def test_impact_analysis(self):
        builder = RepositoryGraphBuilder(str(self.root))
        builder.build_graph()

        # Blast radius of Button.tsx (Header imports Button, so Header is affected)
        impact = builder.calculate_impact("ui/Button.tsx")
        self.assertIn("ui/Header.tsx", impact["direct_dependents"])
        self.assertGreaterEqual(impact["total_affected_count"], 1)


if __name__ == "__main__":
    unittest.main()

