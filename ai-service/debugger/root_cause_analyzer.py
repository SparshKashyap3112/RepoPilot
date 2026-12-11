
import json
import re

from debugger.error_analyzer import ErrorAnalyzer
from chatbot.llm import LLM


class RootCauseAnalyzer:

    def __init__(self):

        # STEP 1: Initialize repository error analyzer
        self.error_analyzer = ErrorAnalyzer()

        # STEP 2: Initialize existing Groq LLM
        self.llm = LLM()

        print("Root Cause Analyzer initialized successfully!")

    def build_context(self, investigation_result: dict) -> str:

        # STEP 1: Extract error details
        error_details = investigation_result.get(
            "error_details", {}
        )

        relevant_code = investigation_result.get(
            "relevant_code", []
        )

        context = []

        context.append("ERROR DETAILS:")
        context.append(json.dumps(error_details, indent=4))

        context.append("\nRETRIEVED SOURCE CODE:")

        # STEP 2: Add retrieved code chunks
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
{content[:2500]}
"""
            )

        return "\n".join(context)

    def build_prompt(self, error_text: str, context: str) -> str:

        prompt = f"""
You are RepoPilot's Root Cause Analysis Engine.

Your task is to investigate software errors using:
1. The provided error traceback.
2. The retrieved repository source code.
3. The relationship between the error and the source code.

IMPORTANT RULES:

- Analyze the actual retrieved code.
- Do not invent functions, variables, files, or code.
- Do not assume the error is caused by a particular line
  unless the evidence supports it.
- Clearly distinguish confirmed facts from hypotheses.
- If the retrieved code is insufficient, say so.
- Do not modify the repository.
- Do not generate a complete code patch yet.
  That will be handled by the Fix Recommendation Engine.

ERROR TRACEBACK:

{error_text}

REPOSITORY INVESTIGATION:

{context}

Return your analysis in the following JSON format:

{{
    "summary": "Short explanation of the error",

    "root_cause": "Most likely underlying cause",

    "faulty_code": "Relevant faulty code or unknown",

    "explanation": "Detailed technical explanation",

    "evidence": [
        "Evidence from retrieved repository code"
    ],

    "suggested_steps": [
        "Step 1",
        "Step 2",
        "Step 3"
    ],

    "confidence": "High / Medium / Low",

    "confidence_reason": "Why this confidence level was assigned"
}}

Return valid JSON only.
"""

        return prompt

    def parse_response(self, response: str) -> dict:

        # STEP 1: Remove Markdown code fences if present
        cleaned_response = response.strip()

        cleaned_response = re.sub(
            r"^```(?:json)?\s*",
            "",
            cleaned_response
        )

        cleaned_response = re.sub(
            r"\s*```$",
            "",
            cleaned_response
        )

        # STEP 2: Parse JSON
        try:
            return json.loads(cleaned_response)

        except json.JSONDecodeError:

            # Try extracting JSON from surrounding text
            match = re.search(
                r"\{.*\}",
                cleaned_response,
                re.DOTALL
            )

            if match:
                try:
                    return json.loads(match.group(0))

                except json.JSONDecodeError:
                    pass

        # STEP 3: Preserve response if JSON parsing fails
        return {
            "summary": "Root cause analysis generated.",
            "root_cause": "See raw analysis.",
            "faulty_code": "Not structured.",
            "explanation": response,
            "evidence": [],
            "suggested_steps": [],
            "confidence": "Low",
            "confidence_reason": "The LLM response could not be parsed as JSON.",
            "raw_response": response
        }

    def analyze(self, error_text: str) -> dict:

        print("\nStarting root cause analysis...")

        # STEP 1: Investigate repository
        investigation_result = self.error_analyzer.analyze(
            error_text
        )

        # STEP 2: Build repository context
        context = self.build_context(
            investigation_result
        )

        # STEP 3: Build LLM prompt
        prompt = self.build_prompt(
            error_text,
            context
        )

        # STEP 4: Generate root cause analysis
        print("\nSending repository context to Groq LLM...")

        response = self.llm.generate_response(prompt)

        # STEP 5: Parse structured response
        analysis = self.parse_response(response)

        print("\nRoot cause analysis completed!")

        return {
            "error_details": investigation_result["error_details"],
            "relevant_code": investigation_result["relevant_code"],
            "results_found": investigation_result["results_found"],
            "root_cause_analysis": analysis
        }


if __name__ == "__main__":

    analyzer = RootCauseAnalyzer()

    sample_error = """
    Traceback (most recent call last):
      File "retrieval/hybrid_search.py", line 50, in search
        results = self.vector_store.search(query)

    AttributeError: 'CodeVectorStore' object has no attribute 'search'
    """

    result = analyzer.analyze(sample_error)

    print("\n" + "=" * 60)
    print("           REPOPILOT ROOT CAUSE ANALYSIS")
    print("=" * 60)

    print("\nERROR DETAILS:")
    print(json.dumps(
        result["error_details"],
        indent=4
    ))

    print("\nROOT CAUSE ANALYSIS:")
    print(json.dumps(
        result["root_cause_analysis"],
        indent=4
    ))

    print("\nResults found:", result["results_found"])
