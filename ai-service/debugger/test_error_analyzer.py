from debugger.error_analyzer import ErrorAnalyzer


sample_error = r"""
Traceback (most recent call last):
  File "debugger/test_cases/sample_bug.py", line 14, in <module>
    print(service.get_user(3))
  File "debugger/test_cases/sample_bug.py", line 9, in get_user
    return users[user_id]
KeyError: 3
"""


analyzer = ErrorAnalyzer()

result = analyzer.analyze(sample_error)


print("\n========== ERROR DETAILS ==========")
print(result["error_details"])


print("\n========== RELEVANT CODE ==========")

for index, item in enumerate(result["relevant_code"], start=1):

    metadata = item.get("metadata", {})

    print(f"\nResult {index}")
    print("File:", metadata.get("file_path", "Unknown"))
    print("Lines:",
          metadata.get("start_line"),
          "-",
          metadata.get("end_line"))

    print("\nSource Code:")
    print(item.get("content", "No source code found"))
    print("-" * 60)


print("\nTotal results:", result["results_found"])
