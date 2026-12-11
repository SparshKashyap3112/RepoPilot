
import json
import re

from chatbot.llm import LLM


class FixRecommendationEngine:

    def __init__(self):

        # STEP 1: Initialize existing Groq LLM
        self.llm = LLM()

        print("Fix Recommendation Engine initialized successfully!")

    def build_code_context(self, relevant_code: list) -> str:

        # STEP 1: Prepare retrieved repository code
        context = []

        for index, record in enumerate(relevant_code, start=1):

            metadata = record.get("metadata", {})

            file_path = metadata.get(
                "relative_path",
                metadata.get("file_path", "Unknown")
            )

            start_line = metadata.get("start_line", "Unknown")
            end_line = metadata.get("end_line", "Unknown")

            content = record.get("content", "")

            context.append(
                f"""
SOURCE {index}

File: {file_path}
Lines: {start_line}-{end_line}

Code:
{content[:3000]}
"""
            )

        return "\n".join(context)

    def build_prompt(
        self,
        error_details: dict,
        root_cause_analysis: dict,
        code_context: str
    ) -> str:

        prompt = f"""
You are RepoPilot's Fix Recommendation Engine.

Your task is to recommend a safe and technically correct
code fix using the supplied error analysis and repository code.

ERROR DETAILS:

{json.dumps(error_details, indent=4)}

ROOT CAUSE ANALYSIS:

{json.dumps(root_cause_analysis, indent=4)}

RETRIEVED REPOSITORY CODE:

{code_context}

INSTRUCTIONS:

1. Analyze the actual retrieved source code.
2. Identify the exact file that needs modification.
3. Generate a minimal and targeted fix.
4. Do not invent existing methods, variables, or classes.
5. Check whether the proposed fix matches the actual code.
6. If there is insufficient evidence, explain what additional
   code or information is required.
7. Do not modify any repository files.
8. Do not claim that the fix has been tested.
9. Provide a unified diff only when the available source
   code is sufficient to construct a reliable patch.
10. Include relevant test cases.

Return valid JSON only in this format:

{{
    "fix_summary": "Short description of the recommended fix",

    "files_to_change": [
        "path/to/file.py"
    ],

    "problematic_code": "Existing code identified from the supplied context",

    "recommended_code": "Suggested replacement code",

    "patch": "Unified diff or empty string if insufficient evidence",

    "explanation": "Why this fix addresses the root cause",

    "tests": [
        "Test case 1",
        "Test case 2"
    ],

    "risks": [
        "Potential side effect or compatibility concern"
    ],

    "confidence": "High / Medium / Low",

    "requires_more_context": false
}}

Return JSON only.
"""

        return prompt

    def parse_response(self, response: str) -> dict:

        # STEP 1: Remove Markdown code fences
        cleaned = response.strip()

        cleaned = re.sub(
            r"^```(?:json)?\s*",
            "",
            cleaned
        )

        cleaned = re.sub(
            r"\s*```$",
            "",
            cleaned
        )

        # STEP 2: Parse JSON
        try:
            return json.loads(cleaned)

        except json.JSONDecodeError:

            # Attempt to extract JSON from surrounding text
            match = re.search(
                r"\{.*\}",
                cleaned,
                re.DOTALL
            )

            if match:

                try:
                    return json.loads(match.group(0))

                except json.JSONDecodeError:
                    pass

        # STEP 3: Preserve unstructured response
        return {
            "fix_summary": "Could not parse structured fix.",
            "files_to_change": [],
            "problematic_code": "",
            "recommended_code": "",
            "patch": "",
            "explanation": response,
            "tests": [],
            "risks": [
                "The LLM response was not valid JSON."
            ],
            "confidence": "Low",
            "requires_more_context": True,
            "raw_response": response
        }

    def recommend_fix(self, analysis_result: dict) -> dict:

        print("\nGenerating fix recommendation...")

        # STEP 1: Extract analysis results
        error_details = analysis_result.get(
            "error_details", {}
        )

        root_cause = analysis_result.get(
            "root_cause_analysis", {}
        )

        relevant_code = analysis_result.get(
            "relevant_code", []
        )

        # STEP 2: Check retrieved context
        if not relevant_code:

            return {
                "fix_summary": "Insufficient repository context.",
                "files_to_change": [],
                "patch": "",
                "explanation": (
                    "No relevant repository code was retrieved. "
                    "A reliable fix cannot be recommended."
                ),
                "tests": [],
                "risks": [],
                "confidence": "Low",
                "requires_more_context": True
            }

        # STEP 3: Build code context
        code_context = self.build_code_context(
            relevant_code
        )

        # STEP 4: Build prompt
        prompt = self.build_prompt(
            error_details,
            root_cause,
            code_context
        )

        # STEP 5: Generate recommendation
        print("Sending fix request to Groq...")

        response = self.llm.generate_response(prompt)

        # STEP 6: Parse recommendation
        recommendation = self.parse_response(response)

        print("Fix recommendation generated!")

        return recommendation


if __name__ == "__main__":

    print("\nInitializing RepoPilot fix recommendation test...")

    # Import here to avoid unnecessary initialization at module import
    from debugger.root_cause_analyzer import RootCauseAnalyzer

    root_analyzer = RootCauseAnalyzer()

    sample_error = """
    Traceback (most recent call last):
      File "retrieval/hybrid_search.py", line 50, in search
        results = self.vector_store.search(query)

    AttributeError: 'CodeVectorStore' object has no attribute 'search'
    """

    # STEP 1: Perform root cause analysis
    analysis_result = root_analyzer.analyze(sample_error)

    # STEP 2: Generate fix recommendation
    fix_engine = FixRecommendationEngine()

    recommendation = fix_engine.recommend_fix(
        analysis_result
    )

    # STEP 3: Display recommendation
    print("\n" + "=" * 60)
    print("          REPOPILOT FIX RECOMMENDATION")
    print("=" * 60)

    print(json.dumps(
        recommendation,
        indent=4
    ))

    print("\n" + "=" * 60)
    print("Recommendation generated. No files were modified.")
