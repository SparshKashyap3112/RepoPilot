import json

from debugger.root_cause_analyzer import RootCauseAnalyzer


sample_error = r"""
Traceback (most recent call last):
  File "debugger/test_cases/sample_bug.py", line 14, in <module>
    print(service.get_user(3))
  File "debugger/test_cases/sample_bug.py", line 9, in get_user
    return users[user_id]
KeyError: 3
"""


analyzer = RootCauseAnalyzer()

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


print("\nRETRIEVED SOURCE CODE:")

for index, record in enumerate(result["relevant_code"], start=1):

    metadata = record.get("metadata", {})

    print(f"\nResult {index}")
    print("File:", metadata.get("file_path", "Unknown"))
    print("Lines:",
          metadata.get("start_line"),
          "-",
          metadata.get("end_line"))

    print(record.get("content", ""))


print("\nResults found:", result["results_found"])
