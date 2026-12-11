class ReviewScorer:

    SEVERITY_WEIGHTS = {
        "critical": 100,
        "high": 75,
        "medium": 50,
        "low": 25
    }

    def score_review(self, review: dict) -> dict:

        findings = review.get("findings", [])

        if not isinstance(findings, list):
            raise ValueError("Review findings must be a list.")

        scored_findings = []

        for finding in findings:

            if not isinstance(finding, dict):
                continue

            severity = str(
                finding.get("severity", "low")
            ).lower()

            confidence = finding.get("confidence", 0)

            try:
                confidence = float(confidence)
            except (TypeError, ValueError):
                confidence = 0

            confidence = max(0.0, min(1.0, confidence))

            weight = self.SEVERITY_WEIGHTS.get(severity, 25)

            priority_score = round(weight * confidence, 2)

            if priority_score >= 90:
                priority = "P0 - Immediate"
            elif priority_score >= 65:
                priority = "P1 - High"
            elif priority_score >= 40:
                priority = "P2 - Normal"
            else:
                priority = "P3 - Low"

            scored_finding = {
                **finding,
                "confidence": confidence,
                "priority_score": priority_score,
                "priority": priority
            }

            scored_findings.append(scored_finding)

        # Highest priority findings appear first.
        scored_findings.sort(
            key=lambda item: item["priority_score"],
            reverse=True
        )

        summary = {
            "critical": 0,
            "high": 0,
            "medium": 0,
            "low": 0
        }

        for finding in scored_findings:

            severity = finding["severity"].lower()

            if severity in summary:
                summary[severity] += 1

        total_findings = len(scored_findings)

        if summary["critical"] > 0:
            overall_risk = "critical"
        elif summary["high"] > 0:
            overall_risk = "high"
        elif summary["medium"] > 0:
            overall_risk = "medium"
        elif summary["low"] > 0:
            overall_risk = "low"
        else:
            overall_risk = "none"

        return {
            **review,
            "findings": scored_findings,
            "overall_risk": overall_risk,
            "total_findings": total_findings,
            "severity_summary": summary
        }


if __name__ == "__main__":

    scorer = ReviewScorer()

    sample_review = {
        "review_summary": "Multiple issues detected.",
        "overall_risk": "medium",
        "findings": [
            {
                "title": "SQL Injection",
                "category": "security",
                "severity": "high",
                "file_path": "app.py",
                "line_number": 12,
                "confidence": 0.99
            },
            {
                "title": "Unused variable",
                "category": "code_quality",
                "severity": "low",
                "file_path": "utils.py",
                "line_number": 8,
                "confidence": 0.90
            },
            {
                "title": "Uncaught exception",
                "category": "reliability",
                "severity": "medium",
                "file_path": "service.py",
                "line_number": 35,
                "confidence": 0.85
            }
        ]
    }

    result = scorer.score_review(sample_review)

    print("\n========== REVIEW PRIORITIZATION ==========")

    print("Overall Risk:", result["overall_risk"])
    print("Total Findings:", result["total_findings"])

    print("\nSeverity Summary:")

    for severity, count in result["severity_summary"].items():
        print(f"{severity}: {count}")

    print("\nPrioritized Findings:")

    for finding in result["findings"]:

        print(
            finding["priority"],
            "|",
            finding["title"],
            "| Score:",
            finding["priority_score"]
        )
